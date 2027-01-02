function isOwned(x){
  if(state.planAll)return Boolean(x?.species||x?.data)
  if(x?.species)return !state.eggRoster||Boolean(state.eggRoster[x.id]||state.eggRoster[x.key])
  return Boolean(x?.data&&(!state.roster||state.roster[x.key]))
}
function ratingFor(x){
  if(!x?.data)return
  return !state.planAll&&state.roster?state.roster[x.key]:{level:1,stars:Number(x.data.syncPairRarity),role:0,energy:0}
}
function addMissing(rows,index=byKey){
  for(const data of rows){
    const key=data.dexNumber+'|'+data.pokemonNumber
    if(index.has(key)||!Array.isArray(data.images)||!data.images.every(path=>typeof path==='string')||
       ![data.trainerName,data.pokemonName,data.trainerId,data.syncPairRole].every(v=>typeof v==='string'&&v))continue
    const alt=data.trainerAlt?' ('+data.trainerAlt+')':''
    const x={key,id:data.trainerId,name:data.trainerName+alt+' & '+data.pokemonName,
      data,type:data.pokemonType,role:data.syncPairRole}
    simplify(x)
    if(index===byKey)catalog.pairs.push(x)
    index.set(key,x)
  }
}
const originalKeys=new Set(catalog.pairs.map(x=>x.key))
addMissing(state.extraCards||[])
// All-pairs planning can use refreshed cards without ever adding them to a roster.
function portableCards(teams,roster,extras=[]){
  const cards=new Map(extras.map(data=>[data.dexNumber+'|'+data.pokemonNumber,data]))
  const keys=new Set([...Object.keys(roster||{}),...teams.flatMap(t=>t.keys)])
  for(const key of keys){
    const data=byKey.get(key)?.data
    if(data&&!originalKeys.has(key))cards.set(key,data)
  }
  return [...cards.values()]
}
async function supplement(text){
  await catalogReady
  const keys=text.trim().startsWith('{')?Object.keys(JSON.parse(text)):null
  const known=()=>keys?keys.every(k=>byKey.has(k)):text.trim().split(/\r?\n/).every(line=>
    catalog.pairs.some(p=>line.toLowerCase().startsWith((p.trackerName||p.name).toLowerCase()+' [')))
  if(known())return
  await checkCatalog(true)
  if(known()||snapshot?.checked>=lastCheck)return
  // Keep the direct import fallback if the metadata service or storage is unavailable.
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),10000)
  try{
    const res=await fetch('https://raw.githubusercontent.com/pomasters/SyncPairsTracker/main/js/syncpairs.json',
      {credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal})
    if(res.ok)addMissing((await res.json()).SYNCPAIRS)
  }catch{ /* Preserve offline imports against the embedded catalog. */ }
  finally{clearTimeout(timer)}
}
