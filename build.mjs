// Assemble one offline page without a runtime loader or third-party dependencies.
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {Script} from 'node:vm'
import assert from 'node:assert/strict'
import {generateService} from './community/generate.mjs'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const check=process.argv.includes('--check')
const read=path=>readFileSync(path,'utf8').replace(/\r\n/g,'\n')
const data=name=>JSON.parse(read('src/data/'+name+'.json'))
// Only the type filter still needs the Eggmon reference data.
const eggTypes=Object.fromEntries(Object.entries(data('egg-skills')).map(([key,row])=>[key,row.type]))
const catalog={pairs:data('pairs'),eggs:data('eggs'),bosses:data('arenas'),eggTypes}
// Generation VII menu icons from PokéAPI/sprites, embedded for offline roster use.
const arenaIcons=Object.fromEntries(catalog.bosses.map(({name})=>[
  name,'data:image/png;base64,'+readFileSync('src/arena-icons/'+name+'.png').toString('base64')
]))
// Tracker's Bettie frames use A/B/C for Strike, Tech and Support.
const eggPng=name=>'data:image/png;base64,'+readFileSync('src/egg-portraits/'+name+'.png').toString('base64')
const eggPortraits=Object.fromEntries(['Abra','Igglybuff','Kakuna'].map(name=>[
  name,{icon:eggPng(name),Strike:eggPng(name+'-A'),Tech:eggPng(name+'-B'),Support:eggPng(name+'-C')}
]))
const links=read('community/links.js')
const sources=new Set()
function collect(dir){
  for(const item of readdirSync(dir,{withFileTypes:true})){
    const path=dir+'/'+item.name
    if(item.isDirectory())collect(path)
    else if(/\.(js|css)$/.test(path))sources.add(path)
  }
}
collect('src')
sources.add('src/../community/links.js')
const page=read('src/index.html')
  .replace(/^<!-- include (\S+) -->\n/gm,(_,name)=>{
    const path='src/'+name
    assert(sources.delete(path),'Missing or repeated include: '+name)
    const text=read(path)
    assert(text.endsWith('\n'),path+' needs a final newline')
    if(name.endsWith('.js')){
      new Script(text,{filename:path})
      assert(!/<\/script/i.test(text),'Escape closing script tags in '+path)
    }
    return text
  })
  .replace('{{eggPortraits}}',()=>JSON.stringify(eggPortraits))
  .replace('{{arenaIcons}}',()=>JSON.stringify(arenaIcons))
  .replace('{{catalog}}',()=>JSON.stringify(catalog).replace(/<(?=\/script|!--)/gi,'\\u003c'))
assert(!sources.size,'Unreferenced files: '+[...sources].join(', '))
assert(page.includes('<script>const catalog={')&&!page.includes('<!-- include '),'Incomplete template')
for(const [,code] of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(code,{filename:'index.html'})
const service=generateService(catalog,read('community/service.js'),links)
new Script(service,{filename:'community/Code.txt'})
new Script(read('sw.js'),{filename:'sw.js'})
for(const [path,text] of [['index.html',page],['planner.html',page],['community/Code.txt',service]]){
  if(existsSync(path)&&readFileSync(path,'utf8')===text)continue
  assert(!check,'Stale output: '+path+'. Run node build.mjs')
  writeFileSync(path,text)
}
console.log('Verified standalone pages and community script ('+Buffer.byteLength(page)+' bytes per page).')
