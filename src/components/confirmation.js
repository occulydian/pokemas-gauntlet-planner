// The keyboard can shrink and pan the visible area without resizing the layout viewport.
function fitConfirmation(box){
  const view=window.visualViewport
  if(!view)return
  function fit(){
    box.style.left=(view.offsetLeft+view.width/2)+'px'
    box.style.top=(view.offsetTop+view.height/2)+'px'
    box.style.maxWidth=Math.max(0,view.width-24)+'px'
    box.style.maxHeight=Math.max(0,view.height-24)+'px'
  }
  fit()
  view.addEventListener('resize',fit)
  view.addEventListener('scroll',fit)
  box.addEventListener('close',()=>{
    view.removeEventListener('resize',fit)
    view.removeEventListener('scroll',fit)
  },{once:true})
}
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
    fitConfirmation(box)
    box.showModal()
    box.scrollTop=0
    $('#question').scrollTop=0
  })
}
async function clearLocalData(){
  if(await ask('Clear the saved roster, active teams, Saved Teams, shared teams and gauntlet history on this browser?','Clear data')){
    if(!planIsCurrent())return
    try{await archiveStore('clear')}catch{storageWarning('Could not clear gauntlet history. Other data was kept.');return}
    driveSession=null
    localStorage.removeItem(driveStamp)
    modal.close()
    for(const kind of ['undo','backup'])localStorage.removeItem(recoveryKey(kind))
    listOverrides.clear()
    rememberStreak(null)
    localStorage.removeItem(sharedKey);sharedRows=[];resetSharedFilters();viewingShared=false
    savedDraft=null;newTeams={};state={roster:null,teams:[],separateEggStages:true};active=0;notify('');save();switchTab(0)
  }
}
