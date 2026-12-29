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
execFileSync(process.execPath,['test.mjs','--browser'],{stdio:'inherit'})
clean()
assert.equal(git('rev-parse','HEAD'),source)
git('push','origin',source+':refs/heads/development')
const dir=mkdtempSync(join(tmpdir(),'companion-pages-'))
git('worktree','add','--detach',dir,base)
const deploy=(...args)=>git('-C',dir,...args)
const files=['index.html','planner.html','sw.js','.nojekyll','community/index.html',
  'community/Code.txt','community/links.js','community/service.js','community/test.mjs',
  'docs/PROJECT_STATUS.md','docs/ARCHITECTURE.md','AGENTS.md']
for(const file of files)copyFileSync(file,join(dir,file))
deploy('add','--',...files)
deploy('diff','--cached','--check')
if(deploy('diff','--cached','--name-only')){
  console.log(deploy('diff','--cached','--stat'))
  deploy('commit','-m',git('log','-1','--format=%s',source),'-m','Planner-Source: '+source)
  deploy('merge-base','--is-ancestor',pages,'HEAD')
  deploy('push','origin','HEAD:refs/heads/gh-pages')
  console.log('Pages revision:',deploy('rev-parse','HEAD'))
}else console.log('Pages already matches the tested build.')
git('worktree','remove',dir)
