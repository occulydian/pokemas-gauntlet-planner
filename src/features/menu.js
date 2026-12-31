function syncImportControls(){
  const kind=$('#importKind').value
  $('#file').accept=kind==='eggRoster'?'.json,.txt':'.txt,.json'
  $('#importBtn').textContent=kind==='eggRoster'?'Import egg JSON':'Import from Tracker'
}
$('#importKind').onchange=syncImportControls
$('#planAll').onclick=()=>{
  if(!state.roster&&!state.eggRoster)return switchTab(3)
  if(commitPlan({planAll:true}))render()
}
$('#useMine').onclick=()=>{
  if(commitPlan({planAll:false}))render()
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
    state.planAll=false
    state[kind]=roster
    notify('Loaded '+(result.count||Object.keys(roster).length)+(egg?' Eggmon roles.':' sync pairs.')+(skipped.length?' Skipped '+skipped.length+' · '+skipped.slice(0,10).join(', ')+(skipped.length>10?' …':''):''),!skipped.length&&!missing.length)
    save();switchTab(egg?1:0)
  }catch(err){notify(err.message)}
  finally{e.target.value=''}
}
