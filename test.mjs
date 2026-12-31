// Rebuild first so a clean checkout never tests a stale copy.
import './build.mjs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
const read=path=>readFileSync(path,'utf8')
const html=read('index.html')
const links=read('community/links.js').replace(/\r\n/g,'\n')
assert.equal(html,read('planner.html'))
const catalog=JSON.parse(html.match(/<script>const catalog=(.*);/)[1])
const pairs=[...catalog.pairs,...catalog.eggs]
assert.equal(new Set(pairs.map(x=>x.key)).size,pairs.length,'Duplicate pair keys')
assert(catalog.bosses.length && catalog.eggs.length && catalog.pairs.length)
assert(html.includes(links))
assert(read('community/Code.txt').includes(links))
const result=new Script(read('src/core/teams.js')+`
  const team={targets:[2,1,3],keys:['first',null,'second']}
  compactTargets(team)
  applyTargetOrder(team)
  team.keys.join(',')
`).runInNewContext({catalog,state:{defaultTargets:[1,2,3]},
  document:{documentElement:{style:{setProperty(){}}}}})
assert.equal(result,'first,second,')
execFileSync(process.execPath,['community/test.mjs'],{stdio:'inherit'})
if(process.argv.includes('--browser'))execFileSync('python',['tests/browser.py'],{stdio:'inherit'})
if(process.argv.includes('--browser'))execFileSync('python',['tests/drive.py'],{stdio:'inherit'})
