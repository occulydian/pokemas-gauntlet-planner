import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
const code=readFileSync('community/Code.txt','utf8')
class Sheet {
  constructor(name,rows=[]){this.name=name;this.rows=rows}
  getSheetId(){return 0}
  getName(){return this.name}
  setName(n){this.name=n}
  setFrozenRows(){}
  setFrozenColumns(){}
  getLastRow(){return this.rows.length}
  getMaxRows(){return 10000}
  deleteRow(i){this.rows.splice(i-1,1)}
  getRange(i,j,h=1,w=1){
    const rows=this.rows
    if(i==='V:V')return {clearDataValidations(){return this},clearContent(){rows.forEach(r=>r.splice(21,1))}}
    const get=()=>rows.slice(i-1,i-1+h).map(r=>Array.from({length:w},(_,k)=>r[j-1+k]??''))
    return {
      getSheet:()=>this,getColumn:()=>j,getValues:get,getDisplayValues:()=>get().map(r=>r.map(String)),
      setNumberFormat(){return this},
      setValues:([r])=>{const dest=rows[i-1]??=[];r.forEach((v,k)=>dest[j-1+k]=v)},
      insertCheckboxes:()=>{rows[i-1]=[false]},isChecked:()=>rows[i-1][0],uncheck:()=>{rows[i-1][0]=false}
    }
  }
}
const main=new Sheet('Sheet1'),sheets=[main],triggers=[],cache=new Map()
const book={
  getId:()=>runInNewContext('sheetId',ctx),getSheetById:()=>main,
  getSheetByName:name=>sheets.find(s=>s.name===name),
  insertSheet:name=>{const s=new Sheet(name);sheets.push(s);return s},
  copy:()=>({getUrl:()=>'(mock)',getSheetByName:()=>new Sheet(main.name,structuredClone(main.rows))}),
  toast(){}
}
let now=0
const ctx={Date:class extends Date{static now(){return now}},console,
  SpreadsheetApp:{openById:()=>book,flush(){}},
  ScriptApp:{getProjectTriggers:()=>triggers,newTrigger:name=>({
    forSpreadsheet(){return this},onEdit(){return this},
    create(){triggers.push({getHandlerFunction:()=>name,getTriggerSourceId:book.getId})}
  })},
  CacheService:{getScriptCache:()=>({get:key=>cache.get(key)??null,put:(key,value)=>cache.set(key,value)})},
  LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}})},
  ContentService:{createTextOutput:s=>({setMimeType:()=>JSON.parse(s)}),MimeType:{}}}
main.rows.push([...runInNewContext(code+'\nschema',ctx)])
const send=data=>ctx.doPost({postData:{contents:JSON.stringify(data)}})
const data={boss:'Azelf',credit:'Test',grid:'https://pokemon.brybry.ch/masters/duo.html?pair=10018400000&build=f-D_AAACAPj__x_w____Pw',
 video:'https://x.com/example/status/123456789?s=1',verification:'Verified',
 units:['010|0174','001|0025'].map(key=>({key,level:3,ex:true,exr:false}))}
const arenas=runInNewContext('arenas',ctx).filter(b=>b!==data.boss)
const legacy=(boss,status)=>[...ctx.submissionRow({...data,boss}),status]
main.rows.push(legacy(arenas[0],'Verified'),legacy(arenas[1],'Hidden'),legacy(arenas[2],'Unverified'))
ctx.setupCommunity()
ctx.setupCommunity()
assert.equal(triggers.length,1)
const pending=book.getSheetByName('Unverified'),rows=pending.rows
assert.equal(book.getSheetByName('Archived').rows.length,2)
assert.equal(rows.length,2)
assert.equal(main.rows.length,2)
assert.equal(main.rows[1].length,21)
assert.equal(ctx.doGet().length,3)
assert.equal(ctx.doGet()[1][21],'Unverified')
assert.equal(ctx.doGet()[2][21],'Verified')
for(const bad of [{credit:'a'.repeat(21)},{grid:data.grid+'a'.repeat(500)},{video:data.video+'?t='+'1'.repeat(250)},{credit:' =IMPORTXML()'},{units:[]},{units:[data.units[0],data.units[0]]},{boss:'Unknown'},
 {video:'https://x.com.evil.org/a/status/123'},{video:'https://www.youtube.com/redirect?v=abcdefghijk'},
 {grid:'https://pokemon.brybry.ch/masters/duo.html?pair=123'},{grid:'https://pomatools.github.io@evil.org/#/team?v0=123456'}])
 assert(send({...data,...bad}).error)
assert(send(data).ok)
assert.match(send({...data,units:[...data.units].reverse()}).error,/already/)
assert.equal(rows.length,3)
assert.equal(rows[2][0],false)
assert.equal(ctx.doGet()[2][21],'Unverified')
const event={source:book,range:pending.getRange(2,1)}
ctx.approveCommunity(event)
assert.equal(rows.length,3)
rows[1][0]=rows[2][0]=true
ctx.approveCommunity(event)
ctx.approveCommunity(event)
assert.equal(rows.length,1)
assert.equal(main.rows.length,4)
assert(ctx.doGet().slice(1).every(r=>r[21]==='Verified'))
assert.match(send(data).error,/already/)
assert.equal(ctx.clearLink('https://youtu.be/NIAie464Pno?si=abc&t=50','video'),'https://www.youtube.com/watch?v=NIAie464Pno&t=50')
// One successful submission above. Invalid attempts and duplicates do not count.
for(const boss of arenas.slice(3,12))assert(send({...data,boss,credit:boss}).ok)
assert.equal(rows.length,10)
const eleventh={...data,boss:arenas[12]}
now=59999
assert.match(send(eleventh).error,/Submission limit reached/)
assert.equal(rows.length,10)
now=60000
assert(send(eleventh).ok)
assert.equal(rows.length,11)
console.log('Community migration, moderation and submission tests passed')
for(const host of ['twitter','vxx','fixvx','fxx','x']){
  assert.equal(ctx.clearLink('https://'+host+'.com/example/status/123/video/1?s=2','video'),'https://x.com/example/status/123')
}
for(const [input,expected] of [
  ['youtube.com/watch/abcdefghijk?t=93','www.youtube.com/watch?v=abcdefghijk&t=93'],
  ['www.youtube.com/embed/abcdefghijk?start=32','www.youtube.com/watch?v=abcdefghijk&t=32'],
  ['www.nicovideo.jp/watch/sm42480837?ref=share','www.nicovideo.jp/watch/sm42480837'],
  ['discord.com/channels/583120259708616715/123456789012345678/1234567890123456789/','discord.com/channels/583120259708616715/123456789012345678/1234567890123456789'],
  ['nico.ms/sm42480837?t=12','www.nicovideo.jp/watch/sm42480837?t=12'],
  ['www.bilibili.com/video/BV1Ue4y1H7AL/?p=2&t=33&share=1','www.bilibili.com/video/BV1Ue4y1H7AL?p=2&t=33'],
  ['www.reddit.com/r/PokemonMasters/comments/163fnfm/example/','www.reddit.com/r/PokemonMasters/comments/163fnfm/']
]){
  const video=ctx.clearLink('https://'+input,'video')
  assert.equal(video,'https://'+expected)
  assert.equal(ctx.clearLink(video,'video'),video)
  assert.equal(ctx.submissionRow({...data,video})[7],video)
}
for(const path of ['twitter.com.example.com/u/status/123','fixvx.com/redirect','reddit.com/r/other/comments/123456/',
  'discord.com/channels/999999999999999999/123456789012345678/1234567890123456789','discord.com/channels/@me/123456789012345678/1234567890123456789',
  'discord.com/channels/583120259708616715/123456789012345678','discord.com/channels/583120259708616715/123456789012345678/1234567890123456789/other','discord.com.example.com/channels/583120259708616715/123456789012345678/1234567890123456789',
  'discord.gg/pokemonmasters','cdn.discordapp.com/attachments/123/456/video.mp4',
  'reddit.com/r/PokemonMasters/s/123456','www.nicovideo.jp/watch/../redirect','bilibili.com/video/unknown',
  'youtu.be/abcdefghijk?t=1https://youtu.be/abcdefghijk','youtube.com/watch/short','twitter.com@evil.com/a/status/1']){
  assert.equal(ctx.clearLink('https://'+path,'video'),'')
}
console.log('Video link normalization tests passed')
