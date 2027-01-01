function dashboard(){
  const runs=state.teams.filter(t=>t.keys.some(Boolean))
  const cleared=runs.filter(t=>t.status===2).length
  const sizes=[1,2,3].map(n=>runs.filter(t=>t.keys.filter(Boolean).length===n).length)
  const taken=assignments()
  function assignmentRow(label,pairs){
    // A family counts once even when different roles or stages appear in the plan.
    const owned=new Set(pairs.filter(isOwned).map(allocationId))
    const assigned=[...owned].filter(id=>taken.has(id)).length
    return '<tr><th scope="row">'+label+'</th><td>'+(owned.size-assigned)+'</td><td>'+assigned+'</td></tr>'
  }
  const missing=state.planAll?[]:missingFrom(state.roster)
  const counts=[...new Set([...state.rotation,...runs.map(t=>t.boss)])].map(name=>{
    const rows=runs.filter(t=>t.boss===name)
    return tag(name+' · '+rows.filter(t=>t.status===2).length+'/'+rows.length)
  })
  const metrics=[['Planned',runs.length-cleared],['Completed',cleared],['Solos',sizes[0]],['Duos',sizes[1]],['Trios',sizes[2]]]
  $('#runStats').innerHTML='<button type="button" class="metrics" aria-controls="runDetails" title="Team details and backups">'+
    metrics.map(([k,n])=>'<span><b>'+n+'</b> <small>'+k+'</small></span>').join('')+'</button>'+
    '<div id="runDetails"></div>'
  const toggle=$('#runStats .metrics'),details=$('#runDetails')
  function showDetails(expanded){
    toggle.setAttribute('aria-expanded',String(expanded))
    details.hidden=!expanded
  }
  showDetails(!!state.showRunDetails)
  toggle.onclick=()=>{
    state.showRunDetails=details.hidden
    showDetails(state.showRunDetails)
    save()
  }
  details.innerHTML=
    '<div class="streakSummary"><div><h3 class="arenaHeading">Completed / Total</h3><div class="clearCounts">'+counts.join(' ')+'</div></div>'+
    '<table class="assignmentCounts" aria-label="Team assignments"><thead><tr><th></th><th scope="col">Available</th><th scope="col">Assigned</th></tr></thead><tbody>'+
    assignmentRow('Sync pairs',catalog.pairs)+assignmentRow('Eggmons',catalog.eggs)+'</tbody></table></div>'+
    (state.roster&&!state.planAll?'':'<small>Sync pairs at base investment</small>')+
    (missing.length?'<details class="missing"><summary>'+missing.length+' unavailable in Streak or Saved Teams</summary>'+esc(missing.map(k=>byKey.get(k)?.name||k).join(', '))+'</details>':'')
}
document.addEventListener('click',event=>{
  for(const menu of document.querySelectorAll('.teamActions details[open]')){
    if(!menu.querySelector('summary').contains(event.target))menu.open=false
  }
})
document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return
  const menu=$('.teamActions details[open]')
  if(menu){
    menu.open=false
    menu.querySelector('summary').focus()
  }
})
function recoveryControls(){
  const undo=recovery('undo')
  let recoveryAction=''
  try{
    if(localStorage.getItem(recoveryKey('backup')))recoveryAction='<button id="restorePoint">Recovery point</button>'
  }catch{}
  const reset=undo?.reason==='gauntlet reset'
  const restoreControls='<button id="restoreShortcut">Restore backup CSV</button>'+recoveryAction+
    (undo?'<button id="undo">'+(reset?'Undo reset':'Undo deletion')+'</button>':'')
  const actions=
    '<div class="recovery teamActions">'+
      '<details><summary>Export</summary><div><button id="shareStreak">Share streak (.xlsx)</button><button id="streakPNG">Streak PNG</button></div></details>'+
      '<details><summary>Restore</summary><div><button class="positive" id="importStreak">Replace active streak (.xlsx)</button>'+restoreControls+'</div></details><button class="destructive" id="resetGauntlet">Reset streak</button>'
  $('#runDetails').insertAdjacentHTML('beforeend',actions+
    '</div><small>Choose Add team to keep a draft before leaving Streak.</small>'+
    '<details class="streakHelp"><summary>Spreadsheet and backup tips</summary>'+
    '<p>Share streak (.xlsx) exports teams, links and notes. For a full backup, use Menu → Import / Export.</p>'+
    '<p>Keep sheet tabs and headers. Put pair names and investments on separate lines. Copy the formatting of a completed or planned team to change its status. The first filled pair determines the status.</p></details>')
  if($('#undo'))$('#undo').onclick=()=>recover('undo')
  $('#shareStreak').onclick=()=>shareStreak()
  $('#importStreak').onclick=()=>$('#streakFile').click()
  $('#streakPNG').onclick=exportStreak
  $('#resetGauntlet').onclick=resetGauntlet
  $('#restoreShortcut').onclick=()=>$('#planFile').click()
}
