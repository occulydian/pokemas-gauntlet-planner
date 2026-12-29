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
  const missing=missingFrom(state.roster)
  const counts=[...new Set([...state.rotation,...runs.map(t=>t.boss)])].map(name=>{
    const rows=runs.filter(t=>t.boss===name)
    return tag(name+' · '+rows.filter(t=>t.status===2).length+'/'+rows.length)
  })
  const metrics=[['Planned',runs.length-cleared],['Cleared',cleared],['Solos',sizes[0]],['Duos',sizes[1]],['Trios',sizes[2]]]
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
    '<h3 class="arenaHeading">Cleared / Total</h3><div class="clearCounts">'+counts.join(' ')+'</div>'+
    '<table class="assignmentCounts" aria-label="Team assignments"><thead><tr><th></th><th scope="col">Available</th><th scope="col">Assigned</th></tr></thead><tbody>'+
    assignmentRow('Sync pairs',catalog.pairs)+assignmentRow('Eggmons',catalog.eggs)+'</tbody></table>'+
    (state.roster?'':'<small>Sync pairs at base investment</small>')+
    (missing.length?'<details class="missing"><summary>'+missing.length+' unavailable in plan or Saved Teams</summary>'+esc(missing.map(k=>byKey.get(k)?.name||k).join(', '))+'</details>':'')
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
  let panel=$('#runDetails')
  if(tab===4){
    if(!$('#savedRecovery')){
      $('#runStats').innerHTML='<details id="savedRecovery"><summary>Recovery</summary><div></div></details>'
    }
    panel=$('#savedRecovery > div')
    panel.replaceChildren()
  }
  const reset=undo?.reason==='gauntlet reset'
  const restoreControls='<button id="restoreShortcut">Restore backup CSV</button>'+recoveryAction+
    (undo?'<button id="undo">'+(reset?'Undo reset':'Undo deletion')+'</button>':'')
  const actions=tab===3?
    '<div class="recovery teamActions">'+
      '<details><summary>Export</summary><div><button id="shareStreak">Share streak (.xlsx)</button><button id="streakPNG">Streak PNG</button></div></details>'+
      '<details><summary>Restore</summary><div><button id="importStreak">Import streak (.xlsx)</button>'+restoreControls+'</div></details><button id="resetGauntlet">Reset streak</button>':
    '<div class="recovery">'+restoreControls
  panel.insertAdjacentHTML('beforeend',actions+
    '</div><small>Select Add team before leaving the page to keep a new team. Export a private backup CSV from Menu → Import / Export. To share just your battles and their notes, use Share streak (.xlsx) in Teams. To edit a streak, keep the sheet tabs and headers. Copy formatting from a cleared or planned team to change status and text color together. The first occupied pair controls status. Keep the pair name and investment on separate lines.</small>')
  if($('#restorePoint'))$('#restorePoint').onclick=()=>recover('backup')
  if($('#undo'))$('#undo').onclick=()=>recover('undo')
  if(tab===3){
    $('#shareStreak').onclick=()=>shareStreak()
    $('#importStreak').onclick=()=>$('#streakFile').click()
    $('#streakPNG').onclick=exportStreak
  }
  if(tab===3)$('#resetGauntlet').onclick=resetGauntlet
  $('#restoreShortcut').onclick=()=>$('#planFile').click()
}
