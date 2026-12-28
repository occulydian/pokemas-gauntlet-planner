// Standalone Google Apps Script. Deploy as the spreadsheet owner, never as a bound public editor.
const sheetId='10HDfhwcbbx1LRKZ9tRBmWdobGYGNvR_mhF3WzgfQMaA'
const schema='arena contributor pair1 investment1 pair2 investment2 grid_url video_url pair1_key pair2_key status review_reason source_row source_pair1 source_pair2 source_sheet_id source_tab first_target original_grid1 original_grid2 target_order_status verification'.split(' ')
// Only the public response has a verification field. The tab is authoritative.
const fields=[...schema.slice(0,10),'source_pair1','source_pair2']
const approvals=['Approve',...fields]
const autoFields='arena contributor pair1 investment1 pair2 investment2 pair3 investment3 grid_url pair1_key pair2_key pair3_key video_url consistency'.split(' ')
const autoApprovals=['Approve',...autoFields]
const reportFields='Unflag reported_utc reason category arena contributor pair1 investment1 pair2 investment2 pair3 investment3 grid_url video_url pair1_key pair2_key pair3_key'.split(' ')
function checkedSheet(book,name,columns){
  const sheet=book.getSheetByName(name)
  if(!sheet)throw Error('Missing '+name)
  checkHeader(sheet.getRange(1,1,1,columns.length).getValues()[0],columns)
  return sheet
}
function checkHeader(header,columns){
  if(!columns.every((v,i)=>v===header[i]))throw Error('Check Community Clears headers')
}
function tables(book){
  const verified=book.getSheetById(0),pending=book.getSheetByName('Unverified')
  if(verified.getName()!=='Verified'||!pending)throw Error('Run setupCommunity first')
  const header=verified.getRange(1,1,1,fields.length).getValues()[0]
  checkHeader(header,fields)
  checkHeader(pending.getRange(1,1,1,approvals.length).getValues()[0],approvals)
  return {verified,pending}
}
function autoTables(book){
  return {verified:checkedSheet(book,'Verified Autos',autoFields),
    pending:checkedSheet(book,'Unverified Autos',autoApprovals)}
}
function autoRecords({verified,pending}){
  return [...records(verified,1,autoFields.length).map(row=>['TRUE',...row]),
    ...records(pending,2,autoFields.length).map(row=>['FALSE',...row])].filter(r=>r[1])
}
function records(sheet,start=1,width=fields.length){
  const n=sheet.getLastRow()-1
  return n>0?sheet.getRange(2,start,n,width).getDisplayValues():[]
}
function sameTeam(a,b){
  return a[0]===b[0]&&((a[8]===b[8]&&a[9]===b[9])||(a[8]===b[9]&&a[9]===b[8]))
}
function appendClear(sheet,row,pending=false){
  const n=sheet.getLastRow()+1
  if(n>sheet.getMaxRows())sheet.insertRowAfter(n-1)
  const range=sheet.getRange(n,pending?2:1,1,row.length)
  if(pending)sheet.getRange(n,1).insertCheckboxes()
  range.setNumberFormat('@').setValues([row])
  SpreadsheetApp.flush()
  if(JSON.stringify(range.getDisplayValues()[0])!==JSON.stringify(row))throw Error('Check copied data in '+sheet.getName())
}
function locked(action){
  const lock=LockService.getScriptLock()
  lock.waitLock(30000)
  try{return action()}finally{lock.releaseLock()}
}
function setupCommunity(){
  locked(()=>{
    const book=SpreadsheetApp.openById(sheetId)
    const {pending}=tables(book)
    checkedSheet(book,'Reports',reportFields)
    checkedSheet(book,'Verified Autos',autoFields)
    const legacy=book.getSheetByName('Autos')
    if(legacy){
      if(book.getSheetByName('Unverified Autos'))throw Error('Both Auto queues exist. Check the tabs before setup.')
      const first=legacy.getRange(1,1).getValues()[0][0]
      if(!['Verified','Approve'].includes(first))throw Error('Unexpected Autos header')
      checkedSheet(book,'Autos',[first,...autoFields])
      legacy.getRange(1,1).setValues([['Approve']])
      legacy.setName('Unverified Autos')
      SpreadsheetApp.flush()
    }
    const autos=autoTables(book)
    // Existing checked Autos were already verified. Retain their approval on conversion.
    if(legacy)moveApproved(book,autos,true)
    pending.setFrozenColumns(1)
    if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='approveCommunity'&&t.getTriggerSourceId()===sheetId))
      ScriptApp.newTrigger('approveCommunity').forSpreadsheet(book).onEdit().create()
    SpreadsheetApp.flush()
  })
}
function approveCommunity(e){
  if(!e||e.source.getId()!==sheetId||e.range.getColumn()!==1)return
  const name=e.range.getSheet().getName()
  if(!['Unverified','Unverified Autos'].includes(name))return
  const auto=name==='Unverified Autos'
  locked(()=>moveApproved(e.source,auto?autoTables(e.source):tables(e.source),auto))
}
function validAuto(row){
  const keys=row.slice(9,12).filter(Boolean)
  return (!row[13]||autoRatings.includes(row[13]))&&arenas.includes(row[0])&&row[1]&&keys.length&&new Set(keys).size===keys.length&&
    [0,1,2].every(i=>i<keys.length?row[9+i]&&row[2+i*2]&&row[3+i*2]:!row[9+i]&&!row[2+i*2]&&!row[3+i*2])&&
    clearLink(row[8],'grid')&&(!row[12]||clearLink(row[12],'video'))
}
function moveApproved(book,{verified,pending},auto){
  const width=auto?autoFields.length:fields.length
  // Read current checks under lock. Queued edit events may reference shifted rows.
  const count=pending.getLastRow()-1
  if(count<1)return
  const checks=pending.getRange(2,1,count,1).getValues()
  let existing
  for(let i=count-1;i>=0;i--){
    if(checks[i][0]!==true||pending.getRange(i+2,1).isChecked()!==true)continue
    const row=pending.getRange(i+2,2,1,width).getDisplayValues()[0]
    if(row.some(v=>/^\s*=/.test(v))||(auto?!validAuto(row):!row[0]||!row[8]||!row[9]||!clearLink(row[6],'grid')||!clearLink(row[7],'video'))){
      pending.getRange(i+2,1).uncheck()
      book.toast('Check the pending pair IDs and links.')
      continue
    }
    if(!existing)existing=records(verified,1,width)
    const match=existing.find(r=>auto?autoKey(r)===autoKey(row):sameTeam(r,row))
    if(match&&JSON.stringify(match)!==JSON.stringify(row)){
      pending.getRange(i+2,1).uncheck()
      book.toast('This team already has a different verified clear for this arena.')
      continue
    }
    if(!match){appendClear(verified,row);existing.push(row)}
    pending.deleteRow(i+2)
    SpreadsheetApp.flush()
  }
}
function reply(data){
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)
}
function doGet(e){
  if(e?.parameter?.view==='autos'){
    return reply({autos:autoRecords(autoTables(SpreadsheetApp.openById(sheetId)))})
  }
  const {verified,pending}=tables(SpreadsheetApp.openById(sheetId))
  const data=[schema]
  for(const [sheet,start,label] of [[pending,2,'Unverified'],[verified,1,'Verified']]){
    for(const row of records(sheet,start)){
      if(!row[0])continue
      // Keep the deployed Companion's feed compatible without storing legacy columns.
      data.push([...row.slice(0,10),'matched','','',row[10],row[11],'','','pair1','','','confirmed',label])
    }
  }
  return reply(data)
}
function submissionRow(data){
  const {boss,credit,units}=data
  if(!arenas.includes(boss)||typeof credit!=='string'||!credit.trim()||credit.length>20||
    /^[=+@'-]/.test(credit.trim())||/[\x00-\x1f\x7f<>\u202a-\u202e\u2066-\u2069]/.test(credit))return
  const auto=data.action==='ratedAuto'
  if(auto&&!autoRatings.includes(data.consistency))return
  if(!Array.isArray(units)||(auto?units.length<1||units.length>3:units.length!==2))return
  const grid=clearLink(data.grid,'grid'),video=clearLink(data.video,'video')
  const optional=auto&&(data.video===undefined||data.video==='')
  if(!grid||data.grid.length>500||(!optional&&(!video||data.video.length>250)))return
  const ids=new Set(),fields=[]
  for(const u of units){
    if(!u||typeof u.key!=='string'||!Object.prototype.hasOwnProperty.call(cards,u.key))return
    const [name,id,role]=cards[u.key]
    if(ids.has(id))return
    ids.add(id)
    if(!role&&(!Number.isInteger(u.level)||u.level<1||u.level>10||
      typeof u.ex!=='boolean'||typeof u.exr!=='boolean'||(u.exr&&!u.ex)))return
    fields.push(name,role||String(u.level)+(u.ex?' EX':'')+(u.exr?' R':''))
  }
  if(auto){
    while(fields.length<6)fields.push('')
    return [boss,credit.trim(),...fields,grid,...[0,1,2].map(i=>units[i]?.key||''),video,data.consistency]
  }
  // Units arrive in target order. Only the sheet determines approval.
  return [boss,credit.trim(),...fields,grid,video,units[0].key,units[1].key,
    '','']
}
function autoKey(r){
  return JSON.stringify([r[0],r.slice(9,12).filter(Boolean).sort()])
}
function reportClear(book,data){
  const {category,reason,source}=data
  const auto=category==='Auto'
  if(auto&&Array.isArray(source)&&source.length===12)source.push('')
  if((!auto&&category!=='Duo')||!['Broken link','Incorrect team or investment','Clear does not work','Inappropriate content','Other'].includes(reason)||
    !Array.isArray(source)||source.length!==(auto?13:10)||!source[0]||
    source.some(v=>typeof v!=='string'||/^\s*=/.test(v)))return {error:'Invalid report.'}
  // Only copy exact published values. Never use a mutable sheet row number.
  const matches=r=>r.every((v,i)=>v===source[i])
  let found
  // The rating may be corrected in moderation. It is not part of the report identity.
  if(auto)found=autoRecords(autoTables(book)).some(r=>matches(r.slice(1,14)))
  else{
    const {pending,verified}=tables(book)
    found=records(pending,2,10).some(matches)||records(verified,1,10).some(matches)
  }
  if(!found)return {error:'Clear changed or removed. Refresh and try again.'}
  const reports=checkedSheet(book,'Reports',reportFields)
  const snapshot=auto?[...source.slice(0,9),source[12],...source.slice(9,12)]:[...source.slice(0,6),'','',...source.slice(6),'']
  const item=[category,...snapshot]
  if(records(reports,1,reportFields.length).some(r=>r[0]!=='TRUE'&&item.every((v,i)=>r[i+3]===v)))
    return {ok:true,duplicate:true}
  appendClear(reports,[new Date().toISOString(),reason,...item],true)
  return {ok:true}
}
function doPost(e){
  let row,data
  try{
    if(e.postData.contents.length<=12000)data=JSON.parse(e.postData.contents)
    if(data&&[undefined,'duo','ratedAuto'].includes(data.action))row=submissionRow(data)
  }catch{}
  const report=data?.action==='report'
  if(['auto','autoVideo'].includes(data?.action))return reply({error:'Reload the Companion to select an Auto consistency rating.'})
  if(data?.action==='ratedAuto'&&!autoRatings.includes(data.consistency))return reply({error:'Select a consistency rating.'})
  if(!row&&!report)return reply({error:'Check your name, arena, team, investments and links.'})
  const lock=LockService.getScriptLock()
  if(!lock.tryLock(5000))return reply({error:'Busy. Please retry shortly.'})
  try{
    const cache=CacheService.getScriptCache(),bucket=(report?'reports':'recent')+Math.floor(Date.now()/60000)
    const count=Number(cache.get(bucket))
    if(count>=10)return reply({error:'Submission limit reached. Try again in a minute.'})
    const book=SpreadsheetApp.openById(sheetId)
    if(report){
      cache.put(bucket,String(count+1),60)
      return reply(reportClear(book,data))
    }
    if(data.action==='ratedAuto'){
      const sheets=autoTables(book)
      const key=autoKey(row)
      if(autoRecords(sheets).some(r=>autoKey(r.slice(1))===key))return reply({error:'This auto team already has a clear for that arena.'})
      appendClear(sheets.pending,row,true)
    }else{
      const {verified,pending}=tables(book)
      if(records(verified,1,10).some(r=>sameTeam(r,row))||records(pending,2,10).some(r=>sameTeam(r,row)))
        return reply({error:'This duo already has a clear for that arena.'})
      appendClear(pending,row,true)
    }
    cache.put(bucket,String(count+1),60)
    return reply({ok:true})
  }finally{lock.releaseLock()}
}
