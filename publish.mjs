// Publish only tested runtime files and public project documentation.
import {execFileSync} from 'node:child_process'
import {copyFileSync,mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const clean=()=>assert(!git('status','--porcelain'),'Commit or set aside local changes first')
clean()
assert.equal(git('branch','--show-current'),'development','Publish from development')
const source=git('rev-parse','HEAD')
const pages='origin/gh-pages'
git('fetch','origin','gh-pages:refs/remotes/origin/gh-pages')
const base=git('rev-parse',pages)
// Refuse to silently overwrite a manual hotfix or a build from unrelated sources.
const previous=git('log','-1','--format=%(trailers:key=Planner-Source,valueonly)',base)
git('merge-base','--is-ancestor',previous||base,source)
const files=['privacy.html','index.html','planner.html','sw.js','.nojekyll','community/index.html',
  'community/Code.txt','community/links.js','community/service.js','community/test.mjs',
  'docs/PROJECT_STATUS.md','docs/ARCHITECTURE.md','AGENTS.md']
// Pin the exact bytes going into the tests, including Git-ignored generated files.
execFileSync(process.execPath,['build.mjs'],{stdio:'inherit'})
const hash=file=>git('hash-object','--no-filters','--',file)
const tested=new Map(files.map(file=>[file,hash(file)]))
execFileSync(process.execPath,['test.mjs','--check','--browser'],{stdio:'inherit'})
clean()
assert.equal(git('rev-parse','HEAD'),source)
git('push','origin',source+':refs/heads/development')
for(const [file,id] of tested)assert.equal(hash(file),id,'Changed during release: '+file)
const dir=mkdtempSync(join(tmpdir(),'companion-pages-'))
git('worktree','add','--detach',dir,base)
const deploy=(...args)=>git('-C',dir,...args)
for(const file of files)copyFileSync(file,join(dir,file))
deploy('add','--',...files)
deploy('diff','--cached','--check')
const tree=deploy('write-tree')
for(const [file,id] of tested){
  assert.equal(deploy('rev-parse',tree+':'+file),id,'Staged file differs from tested build: '+file)
}
if(deploy('diff','--cached','--name-only')){
  console.log(deploy('diff','--cached','--stat'))
  deploy('commit','-m',git('log','-1','--format=%s',source),'-m','Planner-Source: '+source)
  const release=deploy('rev-parse','HEAD')
  assert.equal(deploy('rev-parse',release+'^{tree}'),tree,'Release changed during commit')
  deploy('merge-base','--is-ancestor',pages,release)
  deploy('push','origin',release+':refs/heads/gh-pages')
  console.log('Pages revision:',release)
}else console.log('Pages already matches the tested build.')
git('worktree','remove',dir)
