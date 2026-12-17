import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
const code=readFileSync('community/Code.txt','utf8')
const sheet={
  getLastRow:()=>rows.length,getMaxRows:()=>999,
  getRange:(start,col,size,width)=>({
    getValues:()=>rows.slice(start-1,start-1+size),
    getDisplayValues:()=>rows.slice(start-1,start-1+size).map(r=>r.slice(0,width)),
    setNumberFormat:()=>({setValues:([r])=>rows.push([...r])})
  })
}
let now=0
const cache=new Map()
const ctx={Date:{now:()=>now},SpreadsheetApp:{openById:()=>({getSheetById:()=>sheet}),flush(){}},
  CacheService:{getScriptCache:()=>({get:key=>cache.get(key)??null,put:(key,value)=>cache.set(key,value)})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  ContentService:{createTextOutput:s=>({setMimeType:()=>JSON.parse(s)}),MimeType:{}}}
const rows=[runInNewContext(code+'\nschema',ctx)]
const send=data=>ctx.doPost({postData:{contents:JSON.stringify(data)}})
const data={boss:'Azelf',credit:'Test',grid:'https://pokemon.brybry.ch/masters/duo.html?pair=10018400000&build=f-D_AAACAPj__x_w____Pw',
 video:'https://x.com/example/status/123456789?s=1',verification:'Verified',
 units:['010|0174','001|0025'].map(key=>({key,level:3,ex:true,exr:false}))}
for(const bad of [{credit:' =IMPORTXML()'},{units:[]},{units:[data.units[0],data.units[0]]},{boss:'Unknown'},
 {video:'https://x.com.evil.org/a/status/123'},{video:'https://www.youtube.com/redirect?v=abcdefghijk'},
 {grid:'https://pokemon.brybry.ch/masters/duo.html?pair=123'},{grid:'https://pomatools.github.io@evil.org/#/team?v0=123456'}])
 assert(send({...data,...bad}).error)
assert(send(data).ok)
assert.equal(send({...data,units:[...data.units].reverse()}).error,'This duo already has a clear for that arena.')
assert.equal(rows.length,2)
assert.equal(ctx.doGet()[1][21],'Unverified')
rows[1][21]='Verified'
assert.equal(ctx.doGet()[1][21],'Verified')
rows[1][21]='Hidden'
assert.equal(ctx.doGet().length,1)
assert.equal(ctx.clearLink('https://youtu.be/NIAie464Pno?si=abc&t=50','video'),'https://www.youtube.com/watch?v=NIAie464Pno&t=50')
const otherArenas=runInNewContext('arenas',ctx).filter(boss=>boss!==data.boss)
for(const boss of otherArenas.slice(0,9))assert(send({...data,boss}).ok)
const next={...data,boss:otherArenas[9]}
assert.match(send(next).error,/Submission limit reached/)
assert.equal(rows.length,11)
now=60000
assert(send(next).ok)
console.log('Community submission and moderation tests passed')
