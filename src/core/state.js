const storageKey='pokemas-gauntlet-planner.v1'
// New-team slots live only in this page. Add team moves the entry into state.teams.
let savedDraft=null
const foldedDrafts=new Set()
let newTeams={}
// Older rosters stored each Abra role under the corresponding Alakazam key.
function upgradeEggOwnership(plan){
  if(!plan.separateEggStages&&plan.eggRoster){
    for(const key of Object.keys(plan.eggRoster)){
      if(key.startsWith('egg-alakazam-'))plan.eggRoster[key.replace('egg-alakazam-','egg-abra-')]=true
    }
  }
  plan.separateEggStages=true
  return plan
}
let state={roster:null,teams:[],separateEggStages:true},tab=0
// Compare against the exact stored text, before setup or local edits change state.
let storedPlan
try {
  storedPlan=localStorage.getItem(storageKey)
  const saved=JSON.parse(storedPlan)
  if(saved){
    state=upgradeEggOwnership(saved)
    if(state.drafts){
      // Offer pre-update drafts once without persisting them again.
      newTeams=state.drafts
      delete state.drafts
      persistPlan(state,'Could not migrate drafts. Changes may last only until reload.')
    }
  }
} catch { notify('Browser storage unavailable. Changes may last only until reload.') }
