function assert(ok,msg){if(!ok)throw Error(msg)}

const roles = new Map([
  ['Strike (Physical)', 'Physical Strike'],
  ['Strike (Special)', 'Special Strike'],
  ['Tech', 'Tech'],
  ['Support', 'Support']
])

// Preserve existing team keys. Tracker supplies the selectable stage names.
const legacyStages = new Map([['18000020051', 'Kakuna'], ['18000020421', 'Igglybuff']])
const regionalNames = new Map([['18000020671', 'Persian (Alola Form)']])

function trackerEggs(rows) {
  assert(Array.isArray(rows) && rows.length, 'Missing Tracker eggs')
  const ids = new Set()
  const families = new Set()
  const eggs = []
  for (const row of rows) {
    const {trainerId, pokemonName, pokemonNumber, pokemonForm, pokemonType, pokemonWeak, syncPairRole} = row
    assert([trainerId,pokemonName,pokemonNumber,pokemonType,pokemonWeak,syncPairRole].every(
      value => typeof value === 'string' && value.trim()), 'Invalid Tracker egg metadata')
    assert(Array.isArray(pokemonForm) && pokemonForm.every(s=>typeof s==='string' && s.trim()))
    assert(!ids.has(trainerId), 'Duplicate egg ID '+trainerId)
    ids.add(trainerId)
    const family = pokemonForm.includes('Regional Form')
      ? regionalNames.get(trainerId) : pokemonName.replaceAll('’',"'")
    assert(family && !families.has(family), 'Unresolved egg family '+trainerId)
    families.add(family)
    const forms = pokemonForm.filter(name=>name!=='Regional Form')
    const legacy = legacyStages.get(trainerId)
    if (legacy) assert(forms.includes(legacy), 'Missing legacy stage '+legacy)
    const seen = new Set()
    for (const sourceRole of syncPairRole.split(',').map(s=>s.trim())) {
      const role = roles.get(sourceRole)
      assert(role && !seen.has(role), 'Unknown or duplicate egg role '+sourceRole)
      seen.add(role)
      for (const species of legacy ? [family,legacy] : [family]) {
        const key = 'egg-'+(species+' '+role).toLowerCase().replace(/[^a-z0-9]+/g,'-')
        eggs.push({key,id:key,name:species+' ('+role+')',species,family,role,
          trainerId,pokemonNumber,sourceRole,forms,type:pokemonType,weakness:pokemonWeak,
          moves:null,passives:null})
      }
    }
  }
  assert(new Set(eggs.map(e=>e.key)).size===eggs.length, 'Egg key collision')
  return eggs.sort((a,b)=>a.key<b.key?-1:1)
}

// Public Tracker data only. Keep browser plans and ownership in their own store.
const day=86400000
let snapshot,checking,updateMessage='',lastCheck=0
function catalogStore(value,key='current'){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('gauntlet-tracker-v1',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('catalog')
    open.onerror=open.onblocked=()=>reject(Error('Cache unavailable'))
    open.onsuccess=()=>{
      const db=open.result
      const tx=db.transaction('catalog',value?'readwrite':'readonly')
      const store=tx.objectStore('catalog')
      const request=value?store.put(value,key):store.get(key)
      tx.oncomplete=()=>resolve(request.result)
      tx.onabort=()=>reject(tx.error)
      db.close()
    }
  })
}
function validateCatalog(raw){
  const check=ok=>{if(!ok)throw Error('Invalid Tracker catalog')}
  const strings=a=>Array.isArray(a)&&a.every(v=>typeof v==='string')
  const pairs=raw.syncpairs.SYNCPAIRS.map(data=>{
    const key=data.dexNumber+'|'+data.pokemonNumber
    check(/^\d{3}\|\d{4}(\|\d+)?$/.test(key)&&
      [data.trainerId,data.trainerName,data.pokemonName,data.pokemonType,data.syncPairRole].every(v=>typeof v==='string'&&v.trim())&&
      strings(data.images)&&data.images.length&&strings(data.tags)&&strings(data.themes)&&
      roleOrder.includes(simpleRole(data.syncPairRole))&&/^[1-6]$/.test(data.syncPairRarity))
    const alt=data.trainerAlt?' ('+data.trainerAlt+')':''
    const pair={key,id:data.trainerId,name:data.trainerName+alt+' & '+data.pokemonName,
      data:{...data},type:data.pokemonType,role:data.syncPairRole}
    simplify(pair)
    return pair
  })
  const source=new Map(raw.eggs.map(x=>[x.trainerId,x]))
  const eggs=includeAbra(trackerEggs(raw.eggs))
  for(const egg of eggs){
    simplify(egg)
    const role={Strike:'A',Tech:'B',Support:'C'}[egg.role]
    egg.trackerKey=source.get(egg.trainerId).dexNumber+'|'+egg.pokemonNumber
    egg.imageRoles=source.get(egg.trainerId).images.map(p=>p.split('_').at(-2)).join('')
    egg.releaseDate=source.get(egg.trainerId).releaseDate
    egg.portrait=source.get(egg.trainerId).images.find(path=>path.endsWith('_'+role+'_1.png'))
    check(egg.portrait?.startsWith('icons/eggs/'))
  }
  const index=new Map([...pairs,...eggs].map(x=>[x.key,x]))
  check(index.size===pairs.length+eggs.length)
  for(const x of [...catalog.pairs,...catalog.eggs])check(index.get(x.key)?.id===x.id)
  return {pairs,eggs}
}
function installCatalog(next){
  Object.assign(catalog,next)
  eggGroups.clear()
  for(const x of [...next.pairs,...next.eggs])byKey.set(x.key,x)
  for(const egg of next.eggs){
    if(!eggGroups.has(egg.family))eggGroups.set(egg.family,[])
    eggGroups.get(egg.family).push(egg)
  }
  if(tab!==5&&tab!==2)render()
}
function updateStatus(){
  if(!$('#checkCatalog'))return
  $('#checkCatalog').disabled=Boolean(checking)
  $('#catalogStatus').textContent=(checking?'Checking Tracker…':updateMessage)
  $('#catalogDate').textContent=snapshot?'Last successful check · '+new Date(snapshot.checked).toLocaleString():'No successful check yet.'
}
async function trackerRequest(url){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),15000)
  try{
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-cache'})
    if(!response.ok)throw Error('Tracker unavailable')
    return await response.arrayBuffer()
  }finally{clearTimeout(timer)}
}
async function refreshCatalog(){
  const decode=bytes=>JSON.parse(new TextDecoder().decode(bytes))
  const files=decode(await trackerRequest('https://api.github.com/repos/pomasters/SyncPairsTracker/contents/js?ref=main'))
  const raw={...snapshot?.raw},hashes={}
  let changed=false
  await Promise.all(['syncpairs','eggs'].map(async name=>{
    const file=files.find(row=>row.name===name+'.json')
    if(!/^[a-f0-9]{40}$/.test(file?.sha))throw Error('Missing catalog metadata')
    hashes[name]=file.sha
    if(snapshot?.hashes[name]===file.sha)return
    const bytes=await trackerRequest('https://raw.githubusercontent.com/pomasters/SyncPairsTracker/main/js/'+name+'.json')
    // Match Git's blob ID so stale CDN responses never replace the cached data.
    const blob=new Blob(['blob '+bytes.byteLength+'\0',bytes])
    const digest=await crypto.subtle.digest('SHA-1',await blob.arrayBuffer())
    const hash=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('')
    if(hash!==file.sha)throw Error('Tracker revision mismatch')
    raw[name]=decode(bytes)
    changed=true
  }))
  const next=changed?validateCatalog(raw):null
  const record={raw,hashes,checked:Date.now()}
  await catalogStore(record)
  snapshot=record
  if(next)installCatalog(next)
  updateMessage=changed?'Updated · '+catalog.pairs.length+' sync pairs · '+catalog.eggs.length+' Eggmon variants.':'Catalog is up to date.'
}
function checkCatalog(manual=false){
  if(checking)return checking
  if(!manual&&Date.now()-lastCheck<day)return
  lastCheck=Date.now()
  checking=refreshCatalog().catch(()=>{
    updateMessage='Could not verify or cache the update. Current data kept. Try again later.'
  }).finally(()=>{checking=null;updateStatus()})
  updateStatus()
  return checking
}
async function startCatalog(){
  try{
    const saved=await catalogStore()
    if(saved){
      installCatalog(validateCatalog(saved.raw))
      snapshot=saved
      lastCheck=saved.checked
    }
  }catch{ /* Embedded catalog remains usable. */ }
  updateStatus()
  const background=()=>{if(!document.hidden&&navigator.onLine)checkCatalog()}
  setTimeout(background,1000)
  setInterval(background,3600000)
  document.addEventListener('visibilitychange',background)
  window.addEventListener('online',background)
}
