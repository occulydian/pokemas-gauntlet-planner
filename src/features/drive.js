// Public OAuth web client ID. No secret or refresh token belongs in this app.
const driveClientId='800046234163-kjiqrhvuh14rgd7ee4etqvoi85adqf63.apps.googleusercontent.com'
const driveScope='https://www.googleapis.com/auth/drive.appdata'
const driveStamp=storageKey+'.drive'
let driveSession=null,driveBusy=false

function drivePreferences(source){
  const pickerFilters={}
  for(const key of ['pickRole','pickType','pickUsage','pickSource']){
    const value=source.pickerFilters?.[key]
    if(typeof value==='string'&&value.length<100)pickerFilters[key]=value
  }
  return {pickerFilters,commanderKey:typeof source.commanderKey==='string'?source.commanderKey:null,
    showRunDetails:!!source.showRunDetails,includeUnverified:source.includeUnverified!==false,
    communitySort:source.communitySort==='arena'?'arena':'pair',
    teamStatus:['planned','completed'].includes(source.teamStatus)?source.teamStatus:''}
}
function driveSnapshot(){
  return JSON.stringify({version:1,preferences:drivePreferences(state),csv:planCSV(state),playerName:state.playerName||'',
    dark:document.documentElement.dataset.theme==='dark',showCommander:!!state.showCommander})
}
function drivePlan(text){
  const check=ok=>{if(!ok)throw Error('Invalid Drive backup')}
  const {version,preferences,csv,playerName,dark,showCommander}=JSON.parse(text)
  check(version===1&&typeof playerName==='string'&&validContributor(playerName)&&
    typeof dark==='boolean'&&typeof showCommander==='boolean')
  const plan=readBackupCSV(csv,check)
  check(plan.version===3&&!plan.teamsOnly&&plan.preferences)
  const index=new Map(byKey)
  addMissing(plan.extraCards,index)
  for(const key of Object.keys(plan.roster||{}))check(index.get(key)?.data)
  const read=teamReader(check,index,true),taken=new Set()
  const {rotation,defaultTargets,roster,eggRoster,extraCards,gauntletTitle}=plan
  return {dark,next:{...state,...drivePreferences(preferences),...plan.preferences,playerName,showCommander,rotation,defaultTargets,
    roster,eggRoster,extraCards,gauntletTitle,archiveId:null,separateEggStages:true,
    teams:plan.teams.map(t=>read(t,taken)),library:plan.library.map(t=>read(t,new Set(),true))}}
}

function driveSettings(){
  const panel=$('#driveSync')
  panel.innerHTML='<h3>Cloud sync</h3><p>Optional · Sync both rosters, active streak, Saved Teams and settings (including your name) with Google Drive. History, shared teams and drafts stay on this device.</p>'+
    '<p>Only this app’s private Drive folder is accessible. Nothing is sent to community spreadsheets. Sync manually before switching devices.</p>'+
    '<p role="status" id="driveStatus"></p>'+
    '<p><a href="privacy.html" target="_blank" rel="noopener noreferrer">Privacy policy</a></p>'+
    '<div class="fileActions" id="driveActions"></div>'
  const status=$('#driveStatus'),actions=$('#driveActions')
  if(!driveClientId){
    status.textContent='Google Drive sync is unavailable on this installation.'
    return
  }
  const button=(label,fn)=>{
    const b=document.createElement('button')
    b.type='button'
    b.textContent=label
    b.onclick=()=>run(fn)
    actions.append(b)
  }
  function ready(message=''){
    actions.replaceChildren()
    const connected=driveSession&&driveSession.until>Date.now()
    if(!connected)driveSession=null
    let last=''
    try{last=localStorage.getItem(driveStamp)}catch{}
    status.textContent=[message,connected?'Connected for this session.':'',
      last?'Last sync on this device · '+new Date(+last).toLocaleString():''].filter(Boolean).join(' ')
    if(!window.google?.accounts?.oauth2)button('Connect Google Drive',loadGoogle)
    else button('Sync now',sync)
    if(connected)button('Disconnect',()=>{
      const token=driveSession.token
      driveSession=null
      localStorage.removeItem(driveStamp)
      ready('Signed out locally.')
      google.accounts.oauth2.revoke(token,result=>ready(result.success?
        'Disconnected. Both copies were kept.':'Signed out locally. Review access in your Google Account.'))
    })
  }
  async function run(fn){
    if(driveBusy){status.textContent='Another sync is in progress. Try again shortly.';return}
    driveBusy=true
    actions.replaceChildren()
    status.textContent='Connecting…'
    try{await fn()}
    catch(error){
      ready(error?.name==='DriveError'?error.message:'Sync stopped. Check your connection and backup, then try again.')
    }finally{driveBusy=false}
  }
  function stop(message){throw Object.assign(Error(message),{name:'DriveError'})}
  async function loadGoogle(){
    const script=document.createElement('script')
    script.src='https://accounts.google.com/gsi/client'
    await new Promise((resolve,reject)=>{
      script.onload=resolve
      script.onerror=reject
      document.head.append(script)
    })
    ready('Choose Sync now to select your account and review access with Google.')
  }
  function authorize(){
    return new Promise((resolve,reject)=>{
      google.accounts.oauth2.initTokenClient({
        client_id:driveClientId,scope:driveScope,include_granted_scopes:false,
        error_callback:()=>reject(Error()),callback:r=>{
          if(!r.access_token||!google.accounts.oauth2.hasGrantedAllScopes(r,driveScope))return reject(Error())
          driveSession={token:r.access_token,until:Date.now()+r.expires_in*1000-30000}
          resolve()
        }
      }).requestAccessToken({prompt:'select_account'})
    })
  }
  async function request(path,options={}){
    const response=await fetch('https://www.googleapis.com/'+path,{
      ...options,credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',
      signal:AbortSignal.timeout(30000),headers:{...options.headers,Authorization:'Bearer '+driveSession.token}})
    if(response.status===401){driveSession=null;stop('Access expired. Sync again to reconnect.')}
    if(response.status===412)stop('Drive changed. Sync again to compare copies.')
    if(!response.ok)stop('Google Drive could not sync. Check access or try again later.')
    return response
  }
  const name='gauntlet-companion.json'
  async function find(){
    const query=new URLSearchParams({spaces:'appDataFolder',q:"trashed=false and name='"+name+"'",
      fields:'nextPageToken,files(id,version,modifiedTime)'})
    const {files,nextPageToken}=await (await request('drive/v3/files?'+query)).json()
    if(nextPageToken||files.length>1)stop('Multiple Drive copies found. Sync stopped to protect both copies.')
    return files[0]
  }
  function current(){
    if(!panel.isConnected||!modal.open)stop('Settings closed. Sync again.')
  }
  async function sync(){
    if(!planIsCurrent())return ready('Reload before syncing.')
    if(!driveSession||driveSession.until<=Date.now())await authorize()
    await catalogReady
    current()
    status.textContent='Checking Drive…'
    const file=await find()
    const response=file?await request('drive/v3/files/'+encodeURIComponent(file.id)+'?alt=media'):null
    const remote=response?await response.text():null
    current()
    const session=driveSession
    if(!planIsCurrent())return ready('Reload before syncing.')
    const local=driveSnapshot(),stored=storedPlan
    drivePlan(local)
    const backup=file?drivePlan(remote):null
    if(local===remote)return done('Copies match.')
    actions.replaceChildren()
    status.textContent=file?'Copies differ. Drive updated '+new Date(file.modifiedTime).toLocaleString()+
      ' · '+backup.next.teams.length+' active teams, '+backup.next.library.length+' saved. Choose which copy to keep.':
      'No backup found in this account. Save this device’s data to Drive?'
    async function apply(upload){
      if(file&&!await ask(upload?'Replace the Drive copy with this device’s data?':
        'Replace this device’s planner and settings with the Drive copy? Unfinished drafts will be lost. A local recovery point will be saved.',upload?'Replace Drive copy':'Replace local copy'))return ready('Cancelled.')
      if(session!==driveSession||session.until<=Date.now())stop('Access changed. Sync again.')
      status.textContent='Syncing…'
      const latest=await find()
      current()
      if(session!==driveSession||latest?.id!==file?.id||latest?.version!==file?.version||driveSnapshot()!==local||
        localStorage.getItem(storageKey)!==stored)stop('Data changed. Sync again to compare copies.')
      if(!upload){
        if(!restorePlan(backup.next,'Drive sync'))return ready('Could not save the Drive copy.')
        try{localStorage.setItem(themeKey,backup.dark?'dark':'light')}catch{
          // The plan is already committed. Reload to prevent stale edits.
          location.reload()
          return
        }
        localStorage.removeItem(recoveryKey('undo'))
        done('Restored.')
        location.reload()
        return
      }
      if(file){
        const headers={'Content-Type':'application/json'}
        const tag=response.headers.get('ETag')
        if(tag)headers['If-Match']=tag
        await request('upload/drive/v3/files/'+encodeURIComponent(file.id)+'?uploadType=media',
          {method:'PATCH',headers,body:local})
      }else{
        const boundary='gauntlet_'+crypto.randomUUID()
        const metadata=JSON.stringify({name,parents:['appDataFolder'],mimeType:'application/json'})
        const part=data=>'--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+data+'\r\n'
        await request('upload/drive/v3/files?uploadType=multipart',{method:'POST',
          headers:{'Content-Type':'multipart/related; boundary='+boundary},body:part(metadata)+part(local)+'--'+boundary+'--'})
      }
      done('Saved to Drive.')
    }
    button(file?'Keep this device':'Save to Drive',()=>apply(true))
    if(file)button('Use Drive copy',()=>apply(false))
    button('Cancel',()=>ready('Cancelled.'))
  }
  function done(message){
    try{localStorage.setItem(driveStamp,String(Date.now()))}catch{}
    ready(message)
  }
  ready()
}
