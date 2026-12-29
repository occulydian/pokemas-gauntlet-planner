const storageKey='pokemas-gauntlet-planner.v1'
// New-team slots live only in this page. Add team moves the entry into state.teams.
let savedDraft=null
const foldedDrafts=new Set()
let newTeams={}
let state={roster:null,teams:[]},tab=0
try {
  const saved=JSON.parse(localStorage.getItem(storageKey))
  if(saved){
    state=saved
    if(state.drafts){
      // Offer pre-update drafts once without persisting them again.
      newTeams=state.drafts
      delete state.drafts
      localStorage.setItem(storageKey,JSON.stringify(state))
    }
  }
} catch { notify('Browser storage unavailable. Changes may last only until reload.') }
