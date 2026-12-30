function ask(message,label,reset=false){
  const box=$('#confirmation')
  box.classList.toggle('deleting',reset||['Delete','Remove','Clear','Clear data'].includes(label))
  $('#resetOptions').hidden=!reset
  $('#archiveOption').hidden=!reset||!state.teams.some(t=>t.keys.some(Boolean))
  $('#archiveOnReset').checked=!$('#archiveOption').hidden
  $('#resetRotation').checked=false
  $('#question').textContent=message
  $('#acceptAction').classList.toggle('primary',!label.startsWith('Replace'))
  $('#acceptAction').textContent=label
  return new Promise(resolve=>{
    box.oncancel=()=>resolve(false)
    $('#cancelAction').onclick=()=>{box.close();resolve(false)}
    $('#acceptAction').onclick=()=>{box.close();resolve(true)}
    box.showModal()
  })
}
$('#forget').onclick=async()=>{
  if(await ask('Clear the saved roster, active teams, Saved Teams, shared teams and gauntlet history on this browser?','Clear data')){
    try{await archiveStore('clear')}catch{notify('Could not clear gauntlet history. Other data was kept.');return}
    for(const kind of ['undo','backup'])localStorage.removeItem(recoveryKey(kind))
    listOverrides.clear()
    rememberStreak(null)
    localStorage.removeItem(sharedKey);sharedRows=[];resetSharedFilters();viewingShared=false
    savedDraft=null;newTeams={};state={roster:null,teams:[]};active=0;notify('');save();switchTab(0)
  }
}
