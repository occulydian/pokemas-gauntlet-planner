const simpleRole=role=>/strike/i.test(role)?'Strike':role
const eggSkills=catalog.eggSkills||{}
// These in-game copies can be used independently, even when Tracker shares a trainer ID.
const copyNumbers=new Map([['001|0869',1],['001|0869|2',2],['039|0585',1],['039|0585|2',2]])
function simplify(x){
  if(copyNumbers.has(x.key)){
    x.id=x.key
    x.trackerName??=x.name
    // Only the display label follows ownership. IDs and Tracker names stay stable.
    const number=copyNumbers.get(x.key)
    const other=number===1?x.key+'|2':x.key.slice(0,-2)
    Object.defineProperty(x,'name',{enumerable:true,configurable:true,get(){
      return state.roster?.[x.key]&&!state.roster[other]?x.trackerName:x.trackerName+' #'+number
    }})
  }
  if(x.species&&eggSkills[x.key]){
    const {type,weakness,...skills}=eggSkills[x.key]
    x.type??=type
    x.weakness??=weakness
    Object.assign(x,skills)
  }
  x.role=simpleRole(x.role)
  if(x.data)x.data.syncPairRoleEX=simpleRole(x.data.syncPairRoleEX)
  else x.name=x.species+' ('+x.role+')'
}
// Abra shares the corresponding Alakazam role's ownership and allocation.
function includeAbra(eggs){
  const keys=new Set(eggs.map(x=>x.key))
  for(const x of eggs.filter(x=>x.species==='Alakazam')){
    const key=x.key.replace('egg-alakazam-','egg-abra-')
    if(!keys.has(key))eggs.push({...x,key,species:'Abra'})
  }
  return eggs
}
includeAbra(catalog.eggs)
catalog.pairs.forEach(simplify)
catalog.eggs.forEach(simplify)
const all=[...catalog.pairs,...catalog.eggs]
const byKey=new Map(all.map(x=>[x.key,x]))
