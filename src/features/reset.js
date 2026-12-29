async function resetGauntlet(){
  const warning='Are you sure you want to reset this streak? This removes planned, completed and unfinished teams across every arena. It also unhides all solos, saved teams and duos. Unfinished teams cannot be recovered. Your rosters, saved teams, shared teams and settings will stay intact.'
  if(!await ask(warning,'Reset streak',true))return
  const rotation=$('#resetRotation').checked?Array(3).fill('Unassigned'):state.rotation
  const hasDraft=Object.values(newTeams).some(t=>t.keys.some(Boolean)||hasTeamDetails(t))
  if(!state.archiveId&&!state.gauntletTitle&&!state.teams.length&&!hasDraft&&!state.skippedSolos?.length&&!state.hiddenTeams?.length&&!state.hiddenDuos?.length&&rotation.every((b,i)=>b===state.rotation[i])){
    return
  }
  const before=JSON.stringify(state.teams)
  if($('#archiveOnReset').checked&&!await archiveStreak())return
  if(before!==JSON.stringify(state.teams))return notify('Teams changed during save. Check your plan and reset again.')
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
