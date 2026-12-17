// Run from the Pages root with node community/build.mjs after catalog, service or link changes.
import {readFileSync,writeFileSync} from 'node:fs'
const read=path=>readFileSync(path,'utf8')
const links=read('community/links.js')
const page=read('index.html').replace(/\/\/ Begin community link rules[\s\S]*?\/\/ End community link rules/,
  ()=>'// Begin community link rules\n'+links+'// End community link rules')
const catalog=JSON.parse(page.match(/<script>const catalog=(.*);/)[1])
const cards={}
for(const x of [...catalog.pairs,...catalog.eggs]){
  const role=x.species?x.role.replace(/.*Strike/,'Strike'):''
  cards[x.key]=[x.name,x.id,role]
  if(x.species==='Alakazam')cards[x.key.replace('alakazam','abra')]=['Abra ('+role+')',x.id,role]
}
const service=read('community/service.js')+'\n'+links+
  '\nconst arenas='+JSON.stringify(catalog.bosses.map(b=>b.name))+
  '\nconst cards='+JSON.stringify(cards,null,1)+'\n'
writeFileSync('community/Code.txt',service)
for(const file of ['index.html','planner.html'])writeFileSync(file,page)
