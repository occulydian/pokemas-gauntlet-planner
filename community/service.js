// Standalone Google Apps Script. Deploy as the spreadsheet owner, never as a bound public editor.
const sheetId='10HDfhwcbbx1LRKZ9tRBmWdobGYGNvR_mhF3WzgfQMaA'
const schema='arena contributor pair1 investment1 pair2 investment2 grid_url video_url pair1_key pair2_key status review_reason source_row source_pair1 source_pair2 source_sheet_id source_tab first_target original_grid1 original_grid2 target_order_status verification'.split(' ')
// Only the public response has a verification field. The tab is authoritative.
const fields=schema.slice(0,-1)
const approvals=['Approve',...fields]
function checkHeader(header,columns){
  if(!columns.every((v,i)=>v===header[i]))throw Error('Check Community Clears headers')
}
function tables(book){
  const verified=book.getSheetById(0),pending=book.getSheetByName('Unverified')
  if(verified.getName()!=='Verified'||!pending)throw Error('Run setupCommunity first')
  const header=verified.getRange(1,1,1,22).getValues()[0]
  checkHeader(header,fields)
  if(header[21])throw Error('Finish migration before accepting submissions')
  checkHeader(pending.getRange(1,1,1,22).getValues()[0],approvals)
  return {verified,pending}
}
function records(sheet,start=1,width=21){
  const n=sheet.getLastRow()-1
  return n>0?sheet.getRange(2,start,n,width).getDisplayValues():[]
}
function sameTeam(a,b){
  return a[0]===b[0]&&((a[8]===b[8]&&a[9]===b[9])||(a[8]===b[9]&&a[9]===b[8]))
}
function appendClear(sheet,row,pending=false){
  const n=sheet.getLastRow()+1
  if(n>sheet.getMaxRows())sheet.insertRowAfter(n-1)
  const range=sheet.getRange(n,pending?2:1,1,fields.length)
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
    const book=SpreadsheetApp.openById(sheetId),main=book.getSheetById(0)
    const header=main.getRange(1,1,1,22).getValues()[0]
    checkHeader(header,fields)
    if(header[21]&&header[21]!=='verification')throw Error('Unexpected column V')
    const other=book.getSheetByName('Verified')
    if(other&&other.getSheetId()!==0)throw Error('Verified name in use')
    const rows=records(main,1,22)
    if(!header[21]&&rows.some(r=>r[21]))throw Error('Unexpected data in V')
    if(header[21]||main.getName()!=='Verified'){
      const backup=book.copy('Community Clears before migration '+new Date().toISOString())
      console.log('Backup '+backup.getUrl())
      if(JSON.stringify(records(backup.getSheetByName(main.getName()),1,22))!==JSON.stringify(rows))throw Error('Backup mismatch')
    }
    function ensure(name,columns){
      let tab=book.getSheetByName(name)
      if(!tab){
        tab=book.insertSheet(name)
        tab.getRange(1,1,1,columns.length).setValues([columns])
        tab.setFrozenRows(1)
      }
      checkHeader(tab.getRange(1,1,1,columns.length).getValues()[0],columns)
      return tab
    }
    const pending=ensure('Unverified',approvals)
    pending.setFrozenColumns(1)
    if(header[21]){
      for(let i=rows.length-1;i>=0;i--){
        const row=rows[i],status=row[21].trim().toLowerCase()
        if(!row[0]||status==='verified'||(!status&&row[16]!=='Community'))continue
        const queue=status!=='hidden',dest=queue?pending:ensure('Archived',fields)
        const values=row.slice(0,21)
        if(!records(dest,queue?2:1).some(r=>JSON.stringify(r)===JSON.stringify(values)))appendClear(dest,values,queue)
        main.deleteRow(i+2)
      }
      SpreadsheetApp.flush()
      if(records(main,1,22).some(r=>r[0]&&(r[21]?r[21].trim().toLowerCase()!=='verified':r[16]==='Community')))throw Error('New records during migration. Run setup again.')
      main.getRange('V:V').clearDataValidations().clearContent()
    }
    main.setName('Verified')
    tables(book)
    if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='approveCommunity'&&t.getTriggerSourceId()===sheetId))
      ScriptApp.newTrigger('approveCommunity').forSpreadsheet(book).onEdit().create()
    SpreadsheetApp.flush()
  })
}
function approveCommunity(e){
  if(!e||e.source.getId()!==sheetId||e.range.getSheet().getName()!=='Unverified'||e.range.getColumn()!==1)return
  locked(()=>{
    const {verified,pending}=tables(e.source)
    // Read current checks under lock. Queued edit events may reference shifted rows.
    const count=pending.getLastRow()-1
    if(count<1)return
    const checks=pending.getRange(2,1,count,1).getValues()
    let existing
    for(let i=count-1;i>=0;i--){
      if(checks[i][0]!==true||pending.getRange(i+2,1).isChecked()!==true)continue
      const row=pending.getRange(i+2,2,1,21).getDisplayValues()[0]
      if(!row[0]||!row[8]||!row[9]||!clearLink(row[6],'grid')||!clearLink(row[7],'video')){
        pending.getRange(i+2,1).uncheck()
        e.source.toast('Check the pending pair IDs and links.')
        continue
      }
      if(!existing)existing=records(verified)
      const match=existing.find(r=>sameTeam(r,row))
      if(match&&JSON.stringify(match)!==JSON.stringify(row)){
        pending.getRange(i+2,1).uncheck()
        e.source.toast('This duo already has a different verified clear for this arena.')
        continue
      }
      if(!match){appendClear(verified,row);existing.push(row)}
      pending.deleteRow(i+2)
      SpreadsheetApp.flush()
    }
  })
}
function reply(data){
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)
}
function doGet(){
  const {verified,pending}=tables(SpreadsheetApp.openById(sheetId))
  const data=[schema]
  for(const [sheet,start,label] of [[pending,2,'Unverified'],[verified,1,'Verified']]){
    for(const row of records(sheet,start)){
      if(!row[0])continue
      for(const i of [12,15,18,19])row[i]=''
      data.push([...row,label])
    }
  }
  return reply(data)
}
function submissionRow(data){
  const {boss,credit,units}=data
  if(!arenas.includes(boss)||typeof credit!=='string'||!credit.trim()||credit.length>20||
    /^[=+@'-]/.test(credit.trim())||/[\x00-\x1f\x7f<>\u202a-\u202e\u2066-\u2069]/.test(credit))return
  if(!Array.isArray(units)||units.length!==2)return
  const grid=clearLink(data.grid,'grid'),video=clearLink(data.video,'video')
  if(!grid||!video||data.grid.length>500||data.video.length>250)return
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
  // Verification, source, names and target order are generated here. Never accept them from the client.
  return [boss,credit.trim(),...fields,grid,video,units[0].key,units[1].key,
    'matched','','','','','','Community','pair1','','','confirmed']
}
function doPost(e){
  let row
  try{
    if(e.postData.contents.length<=12000)row=submissionRow(JSON.parse(e.postData.contents))
  }catch{}
  if(!row)return reply({error:'Check your name, arena, duo, investments and links.'})
  const lock=LockService.getScriptLock()
  if(!lock.tryLock(5000))return reply({error:'Busy. Please retry shortly.'})
  try{
    const {verified,pending}=tables(SpreadsheetApp.openById(sheetId))
    const cache=CacheService.getScriptCache(),bucket='recent'+Math.floor(Date.now()/60000)
    if(Number(cache.get(bucket))>=10)return reply({error:'Submission limit reached. Try again in a minute.'})
    if(records(verified,1,10).some(r=>sameTeam(r,row))||records(pending,2,10).some(r=>sameTeam(r,row)))
      return reply({error:'This duo already has a clear for that arena.'})
    appendClear(pending,row,true)
    SpreadsheetApp.flush()
    cache.put(bucket,String(Number(cache.get(bucket))+1),60)
    return reply({ok:true})
  }finally{lock.releaseLock()}
}
