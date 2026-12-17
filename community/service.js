// Standalone Google Apps Script. Deploy as the spreadsheet owner, never as a bound public editor.
const sheetId='10HDfhwcbbx1LRKZ9tRBmWdobGYGNvR_mhF3WzgfQMaA'
const schema='arena contributor pair1 investment1 pair2 investment2 grid_url video_url pair1_key pair2_key status review_reason source_row source_pair1 source_pair2 source_sheet_id source_tab first_target original_grid1 original_grid2 target_order_status verification'.split(' ')
function database(){
  const sheet=SpreadsheetApp.openById(sheetId).getSheetById(0)
  const header=sheet.getRange(1,1,1,22).getValues()[0]
  if(!schema.every((s,i)=>header[i]===s))throw Error('Check database columns A:V')
  return sheet
}
function setupCommunity(){
  const sheet=SpreadsheetApp.openById(sheetId).getSheetById(0)
  const header=sheet.getRange(1,1,1,22).getValues()[0]
  if(!schema.slice(0,21).every((s,i)=>header[i]===s)||header[21]&&header[21]!=='verification')throw Error('Unexpected headers')
  if(!header[21]){
    if(!sheet.getRange('V:V').isBlank())throw Error('Column V must be empty')
    sheet.getRange('V1').setValue('verification')
  }
  sheet.getRange('V2:V').setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(['Unverified','Verified','Hidden'],true).setAllowInvalid(false).build())
}
function reply(data){
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON)
}
function doGet(){
  const sheet=database()
  const rows=sheet.getRange(1,1,sheet.getLastRow(),22).getDisplayValues()
  // Never expose additional tabs, arbitrary columns, internal IDs or secondary URLs.
  const data=rows.slice(1).filter(r=>r[0]&&r[21].trim().toLowerCase()!=='hidden')
  for(const r of data)for(const i of [12,15,18,19])r[i]=''
  return reply([schema,...data])
}
function submissionRow(data){
  const {boss,credit,units}=data
  if(!arenas.includes(boss)||typeof credit!=='string'||!credit.trim()||credit.length>48||
    /^[=+@'-]/.test(credit.trim())||/[\x00-\x1f\x7f<>\u202a-\u202e\u2066-\u2069]/.test(credit))return
  if(!Array.isArray(units)||units.length!==2)return
  const grid=clearLink(data.grid,'grid'),video=clearLink(data.video,'video')
  if(!grid||!video)return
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
    'matched','','','','','','Community','pair1','','','confirmed','Unverified']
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
    const sheet=database(),last=sheet.getLastRow()
    const cache=CacheService.getScriptCache(),bucket='recent'+Math.floor(Date.now()/60000)
    if(Number(cache.get(bucket))>=10)return reply({error:'Submission limit reached. Try again in a minute.'})
    const rows=sheet.getRange(1,1,last,10).getDisplayValues()
    if(rows.some(r=>r[0]===row[0]&&((r[8]===row[8]&&r[9]===row[9])||(r[8]===row[9]&&r[9]===row[8]))))
      return reply({error:'This duo already has a clear for that arena.'})
    if(last===sheet.getMaxRows())sheet.insertRowAfter(last)
    sheet.getRange(last+1,1,1,22).setNumberFormat('@').setValues([row])
    SpreadsheetApp.flush()
    cache.put(bucket,String(Number(cache.get(bucket))+1),60)
    return reply({ok:true})
  }finally{lock.releaseLock()}
}
