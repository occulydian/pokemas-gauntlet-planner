async function resetGauntlet(){
  const warning='Reset this streak? This removes all active teams and unhides solos, duos and saved teams. Drafts cannot be recovered. Your rosters, saved teams, shared teams and settings stay intact.'
  if(!await ask(warning,'Reset streak',true))return
  const rotation=$('#resetRotation').checked?Array(3).fill('Unassigned'):state.rotation
  const hasDraft=Object.values(newTeams).some(t=>t.keys.some(Boolean)||hasTeamDetails(t))
  if(!state.archiveId&&!state.gauntletTitle&&!state.teams.length&&!hasDraft&&!state.skippedSolos?.length&&!state.hiddenTeams?.length&&!state.hiddenDuos?.length&&rotation.every((b,i)=>b===state.rotation[i])){
    return
  }
  const before=JSON.stringify(state.teams)
  if($('#archiveOnReset').checked&&!await archiveStreak())return
  if(before!==JSON.stringify(state.teams))return notify('Teams changed during save. Check your streak and reset again.')
  const next={...state,gauntletTitle:'',archiveId:null,teamStatus:'',teams:[],skippedSolos:[],hiddenTeams:[],hiddenDuos:[],rotation}
  if(!checkpoint('gauntlet reset','undo')){
    notify('Could not save an undo copy. Nothing was reset.')
    return
  }
  if(!persistPlan(next,'Could not save the reset. Your teams were kept.'))return
  state=next
  newTeams={}
  active=0
  listOverrides.clear()
  teams()
}
