const usageOptions='<option value="">All pairs</option><option value="available">Available</option><option value="planned">Planned</option><option value="used">Used</option>'
// Keep variant keys for portraits, ownership and exports. A streak spends the whole Eggmon family.
function allocationId(x){
  return x?.family?'egg-family:'+x.family:x?.id
}
function allocatedTeams(except){
  const result=new Map()
  for(const team of state.teams){
    if(team===except)continue
    for(const key of team.keys){
      const id=allocationId(byKey.get(key))
      if(id&&result.get(id)?.status!==2)result.set(id,team)
    }
  }
  return result
}
function matchesUsage(status,filter){
  return !filter||(status||'Available').toLowerCase()===filter
}

const allocationStatus=team=>team?.status===2?'Used':team?'Planned':''
function assignments(except){
  const result=allocatedTeams(except)
  for(const [id,team] of result)result.set(id,allocationStatus(team))
  return result
}
function allocationLabel(team){
  return allocationStatus(team)+' · '+team.boss
}
function allocationButton(x,team,view=false){
  if(!team)return ''
  const label=allocationLabel(team)
  return '<button type="button" class="allocationLink '+(team.status===2?'usedPair':'plannedPair')+
    '" data-view-team="'+esc(x.key)+'" aria-label="'+esc(label+' · View team for '+x.name)+'">'+
    esc(label)+(view?' · View team':'')+' <span aria-hidden="true">→</span></button>'
}
async function viewAllocation(team){
  const outside=!state.rotation.includes(team.boss)
  if(outside&&!await ask('Show '+team.boss+' in place of '+state.rotation[active]+' in the rotation? Your teams will be kept.','Show arena'))return
  if(modal.open)modal.close()
  focusBoss(team.boss)
  const status=team.status===2?'completed':'planned'
  const filtered=state.teamStatus&&state.teamStatus!==status
  if(filtered)state.teamStatus=''
  if(outside||filtered)save()
  if(state.collapseTeams===false)teamExceptions.delete(team)
  else teamExceptions.add(team)
  switchTab(3)
  const card=$('.battle[data-row="'+state.teams.indexOf(team)+'"]')
  if(!card)return
  card.querySelector('.teamToggle')?.focus({preventScroll:true})
  card.scrollIntoView({block:'center',behavior:'instant'})
  card.classList.add('allocationTarget')
  setTimeout(()=>card.classList.remove('allocationTarget'),2200)
}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-view-team],[data-show-allocation]')
  if(!button)return
  const x=byKey.get(button.dataset.viewTeam||button.dataset.showAllocation)
  const team=allocatedTeams().get(allocationId(x))
  if(!team)return
  if(button.hasAttribute('data-view-team'))return viewAllocation(team)
  openEditor('<h2>'+esc(x.name)+'</h2>'+allocationButton(x,team,true))
})
