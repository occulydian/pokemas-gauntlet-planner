const usageOptions='<option value="">All pairs</option><option value="used">Used</option><option value="unused">Unused</option><option value="allocated">Allocated</option><option value="unallocated">Unallocated</option>'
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
  if(filter==='allocated')return Boolean(status)
  if(filter==='unallocated')return !status
  if(filter==='used')return status==='Used'
  if(filter==='unused')return status!=='Used'
  return true
}
