// Keep recovery points separate from the active save.
function recoveryKey(kind){
  return storageKey+'.'+kind
}
function checkpoint(reason,kind='backup',data=state){
  if(!planIsCurrent())return false
  try{
    localStorage.setItem(recoveryKey(kind),JSON.stringify({reason,date:Date.now(),data}))
    return true
  }catch{
    storageWarning('Could not save a recovery point. Export a backup and free browser storage first.')
    return false
  }
}
function recovery(kind){
  try{return JSON.parse(localStorage.getItem(recoveryKey(kind)))}catch{return null}
}
async function recover(kind){
  const point=recovery(kind)
  if(!point)return
  const when=new Date(point.date).toLocaleString()
  // Older deletions used full snapshots and still follow the normal restore path.
  if(kind==='undo'&&point.data?.savedDeletion){
    const {team,index,count}=point.data?.savedDeletion
    const matches=state.library.filter(row=>teamIdentity(row)===teamIdentity(team))
    if(matches.length>=count)return notify('This team is already in Saved Teams.')
    if(!await ask('Restore “'+team.title+'” to Saved Teams? Your other changes will be kept.','Restore'))return
    const library=state.library.slice()
    library.splice(index,0,team)
    if(!commitPlan({library}))return
    localStorage.removeItem(recoveryKey('undo'))
    render()
    return
  }
  const reset=point.reason==='gauntlet reset'
  const question=reset?'Restore the teams, hidden entries and arena rotation from before the reset ('+when+')? This replaces your current gauntlet.':
    'Restore the roster, streak and Saved Teams from before '+point.reason+' ('+when+')? This replaces later edits.'
  if(!await ask(question,'Restore'))return
  let next
  if(reset){
    const {teams,skippedSolos,hiddenTeams=[],hiddenDuos=[],rotation,gauntletTitle,archiveId}=point.data
    next={...state,teams,skippedSolos,hiddenTeams,hiddenDuos,rotation,gauntletTitle,archiveId}
  }else{
    next=upgradeEggOwnership(point.data)
    delete next.drafts
  }
  if(!restorePlan(next,'recovery'))return
  state=next
  localStorage.removeItem(recoveryKey('undo'))
  if(reset)modal.close()
  else newTeams={}
  addMissing(state.extraCards||[])
  active=0;setup();switchTab(tab)
}
function missingFrom(roster,eggs=state.eggRoster){
  return [...new Set([...state.teams,...(state.library||[])].flatMap(t=>t.keys.filter(Boolean))
    .filter(key=>byKey.get(key)?.species?eggs&&!eggs[byKey.get(key).id]&&!eggs[key]:roster&&!roster[key]))]
}
