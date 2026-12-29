function syncImportControls(){
  const kind=$('#importKind').value
  $('#allRoster').hidden=!state[kind]
  $('#allRoster').textContent=kind==='eggRoster'?'Use all Eggmons':'Use all sync pairs'
  $('#file').accept=kind==='eggRoster'?'.json,.txt':'.txt,.json'
  $('#importBtn').textContent=kind==='eggRoster'?'Import egg JSON':'Import from Tracker'
}
$('#importKind').onchange=syncImportControls
$('#allRoster').onclick=async()=>{
  const kind=$('#importKind').value
  if(!await ask(kind==='eggRoster'?'Make all Eggmon roles available?':'Use all sync pairs at base investment? Your teams will stay in place.','Use all'))return
  if(!checkpoint('reset roster'))return
  state[kind]=null
  save();switchTab(kind==='eggRoster'?1:0)
}
const menu=$('#mainMenu')
document.addEventListener('click',e=>{if(!menu.contains(e.target))menu.open=false})
document.addEventListener('keydown',e=>{
  if(menu.open&&e.key==='Escape'){menu.open=false;menu.querySelector('summary').focus()}
})
$('#settings').onclick=()=>{menu.open=false;settings()}
const filesDialog=$('#filesDialog')
$('#openFiles').onclick=()=>{
  menu.open=false
  syncImportControls()
  filesDialog.showModal()
  filesDialog.scrollTop=0
}
$('#closeFiles').onclick=()=>filesDialog.close()
$('#backup').onclick=exportPlan
$('#restore').onclick=()=>$('#planFile').click()
$('#planFile').onchange=restore
$('#streakFile').onchange=importStreak
$('#allRoster').addEventListener('click',()=>filesDialog.close())
$('#importBtn').onclick=()=>$('#file').click()
for(const input of [$('#file'),$('#planFile'),$('#streakFile')]){
  input.addEventListener('change',()=>filesDialog.close(),true)
}
$('#file').onchange=async e=>{
  const kind=$('#importKind').value,egg=kind==='eggRoster'
  try{
    const text=await e.target.files[0].text()
    await catalogReady
    if(!egg)await supplement(text)
    const result=egg?readEggRoster(text):await readTracker(text)
    if(!result)return
    const {roster,skipped}=result
    const missing=missingFrom(egg?state.roster:roster,egg?roster:state.eggRoster)
      .filter(k=>Boolean(byKey.get(k)?.species)===egg&&isOwned(byKey.get(k)))
    const warning=missing.length?' '+missing.length+' selections in the plan or Saved Teams will be outside your roster.':''
    if((state[kind]||missing.length)&&!await ask('Replace your '+(egg?'Eggmon':'sync pair')+' roster with this Tracker import? This overwrites local roster edits. Your teams stay in place.'+warning,'Replace roster'))return
    if((state[kind]||state.teams.length||state.library?.length)&&!checkpoint('tracker import'))return
    if(!egg)state.extraCards=catalog.pairs.filter(x=>!originalKeys.has(x.key)&&roster[x.key]).map(x=>x.data)
    state[kind]=roster
    notify('Loaded '+(result.count||Object.keys(roster).length)+(egg?' Eggmons. Gray roles are unavailable.':' sync pairs.')+(skipped.length?' Skipped '+skipped.length+' · '+skipped.slice(0,10).join(', ')+(skipped.length>10?' …':''):''),!skipped.length&&!missing.length)
    save();switchTab(egg?1:0)
  }catch(err){notify(err.message)}
  finally{e.target.value=''}
}
