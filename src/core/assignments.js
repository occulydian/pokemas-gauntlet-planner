const usageOptions='<option value="">All pairs</option><option value="available">Available</option><option value="planned">Planned</option><option value="used">Used</option>'
// Keep variant keys for portraits, ownership and exports. A streak spends the whole Eggmon family.
function allocationId(x){
  return x?.family?'egg-family:'+x.family:x?.id
}
function assignments(except){
  const result=new Map()
  for(const team of state.teams){
    if(team===except)continue
    for(const key of team.keys){
      const id=allocationId(byKey.get(key))
      if(id&&result.get(id)!=='Used')result.set(id,team.status===2?'Used':'Planned')
    }
  }
  return result
}
function matchesUsage(status,filter){
  return !filter||(status||'Available').toLowerCase()===filter
}
