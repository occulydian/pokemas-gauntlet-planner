// The viewer stores only battle snapshots. Never restore a visitor's backup into state.
const sharedKey=storageKey+'.sharedBattles'
let viewingShared=false,sharedRows=[]
try{
  const rows=JSON.parse(localStorage.getItem(sharedKey)||'[]')
  if(Array.isArray(rows))sharedRows=rows
}catch{ /* Local storage may be unavailable. */ }

function snapshotBattles(teams,check){
  const readTeam=teamReader(check,byKey,true)
  return teams.map(raw=>{
    const t=readTeam(raw,new Set())
    compactTargets(t)
    if(exceedsTeamLimits(t))throw new RangeError('Shared team exceeds the limits of 500 grid, 250 video or 500 note characters.')
    delete t.customRank
    return t
  }).filter(t=>t.keys.some(Boolean))
}
function resetSharedFilters(){
  $('#sharedSearch').value=''
  $('#sharedDone').checked=false
  $('#sharedArena').innerHTML='<option value="">All arenas</option>'+options([...new Set(sharedRows.map(t=>t.boss))].sort())
}
function positionSharedToggle(){
  const toggle=$('.foldControl:has([data-list="shared"])')
  if(toggle)(singleLane.matches?$('#list'):$('#sharedFilters')).prepend(toggle)
}
singleLane.addEventListener('change',()=>{
  if(tab===4&&viewingShared)positionSharedToggle()
})
function showShared(){
  const loaded=sharedRows.length>0
  $('#sharedClear').hidden=$('#sharedFilters').hidden=!loaded
  const arena=$('#sharedArena').value,done=$('#sharedDone').checked
  const terms=communityText($('#sharedSearch').value).trim().split(/\s+/).filter(Boolean)
  const rows=sharedRows.filter(t=>{
    if((arena&&t.boss!==arena)||(done&&t.status!==2))return false
    if(!terms.length)return true
    const names=communityText(savedSummary(t))
    return terms.every(term=>names.includes(term))
  }).map(source=>{
    // Reorder a display copy so changing settings never rewrites the imported streak snapshot.
    const team={...source}
    applyTargetOrder(team)
    return team
  })
  $('#heading').innerHTML='<h2>Shared Teams</h2><small role="status">'+(loaded?rows.length+' of '+sharedRows.length+' teams':'Read only')+'</small>'
  const list=$('#list')
  list.innerHTML=rows.length?'':(loaded?'<p>No matching teams.</p>':'')
  $('#sharedFilters .foldControl')?.remove()
  const bind=foldControls(list,'shared')
  positionSharedToggle()
  const taken=assignments()
  mountSavedRows(list,rows,(card,t)=>{
    foldTeam(bind,card,t,body=>{
      const {reason:blocked,warning}=loadIssues(t,null,taken)
      const links=linkNames.filter(k=>t[k]).map(k=>
        '<a href="'+esc(t[k])+'" target="_blank" rel="noopener noreferrer">'+teamLinkLabel(t,k)+' · '+esc(new URL(t[k]).hostname)+' ↗</a>').join(' ')
      body.innerHTML='<small class="sharedStatus">'+statusLabel(t)+'</small>'+savedUnits(t,true,'view',taken)+
        savedLinks(t,links)+
        (warning?'<small>'+esc(warning)+'</small>':'')+
        '<div class="savedActions"><button class="applySaved planAction" '+(blocked?'disabled':'')+'>Add to Streak</button>'+
        '<button class="keepShared">Save</button></div>'
      body.querySelector('.applySaved').onclick=()=>loadTeam({...t,title:savedSummary(t)})
      body.querySelector('.keepShared').onclick=()=>saveToLibrary(t)
    })
  })
}
function selectLibrary(shared){
  viewingShared=shared
  rememberView()
  $('#libraryFilters')?.remove()
  $('#savedUsage')?.remove()
  $('#search').value=''
  render()
}
$('#myTeams').onclick=()=>selectLibrary(false)
$('#viewShared').onclick=()=>selectLibrary(true)
$('#sharedSearch').oninput=searchHandler(()=>{if(viewingShared)showShared()})
$('#sharedArena').onchange=$('#sharedDone').onchange=showShared
$('#sharedImport').onclick=()=>$('#sharedFile').click()
$('#sharedFile').onchange=async e=>{
  const file=e.target.files[0]
  e.target.value=''
  if(!file)return
  const button=$('#sharedImport')
  button.disabled=$('#sharedClear').disabled=true
  try{
    const rows=(await readStreak(file)).teams
    try{localStorage.setItem(sharedKey,JSON.stringify(rows))}
    catch{return notify('Could not store these shared teams. Check browser storage.')}
    sharedRows=rows
    listOverrides.delete("shared")
    resetSharedFilters()
    if(tab===4&&viewingShared)showShared()
  }catch(error){notify(streakError(error))}
  finally{button.disabled=$('#sharedClear').disabled=false}
}
$('#sharedClear').onclick=()=>{
  try{localStorage.removeItem(sharedKey)}catch{return notify('Could not clear the shared teams.')}
  sharedRows=[]
  resetSharedFilters()
  showShared()
}
