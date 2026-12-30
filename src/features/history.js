// Keep past gauntlets separate from the live roster, shared viewer and recovery slots.
function archiveStore(action,value){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('gauntlet-history-v1',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('streaks',{keyPath:'id'})
    open.onerror=open.onblocked=()=>reject(Error('History unavailable'))
    open.onsuccess=()=>{
      const db=open.result
      const tx=db.transaction('streaks',action==='getAll'?'readonly':'readwrite')
      const store=tx.objectStore('streaks')
      const request=value===undefined?store[action]():store[action](value)
      tx.oncomplete=()=>resolve(request.result)
      tx.onabort=()=>reject(tx.error)
      db.close()
    }
  })
}
let selectedStreak=history.state?.selectedStreak,writingStreak=false
function rememberStreak(id){
  if(selectedStreak===id)return
  selectedStreak=id
  try{history.replaceState({...history.state,selectedStreak:id},'')}catch{}
}
// Preserve the controls and their handlers when the dashboard is rebuilt.
const streakName=$('#streakName'),titleInput=$('#gauntletTitle'),archiveButton=$('#archiveNow')
titleInput.oninput=e=>{state.gauntletTitle=e.target.value;save()}
archiveButton.onclick=async()=>{
  if(await archiveStreak())confirmationNotice('Gauntlet saved to History.')
}
function historyId(){return crypto.getRandomValues(new Uint32Array(4)).join('-')}
function currentSnapshot(){
  const rows=state.teams.map((t,i)=>({t,i,size:t.keys.filter(Boolean).length})).filter(row=>row.size)
  if(!rows.length)return false
  const now=Date.now()
  const title=state.gauntletTitle?.trim()||'Gauntlet · '+new Date(now).toLocaleDateString()
  const teams=rows.sort(compareTeams).map(({t})=>{
    const copy=structuredClone(t)
    compactTargets(copy)
    copy.members={}
    for(const key of t.keys.filter(Boolean)){
      const x=byKey.get(key)
      if(x?.species)continue
      const m=t.members[key]||{},v=ratingFor(x)
      copy.members[key]={level:String(m.level||v?.level||''),ex:m.ex??(v?.stars===6),exr:m.exr??Boolean(v?.role)}
    }
    return copy
  })
  const id=state.archiveId||historyId()
  const used=new Set(teams.flatMap(t=>t.keys))
  const entry={id,updated:now,gauntletTitle:title,teams,rotation:[...state.rotation],
    defaultTargets:[...state.defaultTargets],library:[],
    extraCards:(state.extraCards||[]).filter(x=>used.has(x.dexNumber+'|'+x.pokemonNumber))}
  return entry
}
async function archiveStreak(){
  if(writingStreak)return false
  const entry=currentSnapshot()
  if(!entry)return false
  const {id,gauntletTitle:title}=entry
  writingStreak=true
  archiveButton.disabled=true
  try{
    const current=state
    await archiveStore('put',entry)
    if(current!==state)return false
    state.archiveId=id
    rememberStreak(id)
    state.gauntletTitle=title
    titleInput.value=title
    save()
    return true
  }catch{
    notify('Could not save history. Your plan was kept. Check browser storage or export a CSV.')
    return false
  }finally{
    writingStreak=false
    archiveButton.disabled=false
  }
}
function exportSnapshot(entry){
  shareStreak(entry)
}
async function importHistory(event){
  const file=event.target.files[0]
  if(!file)return
  event.target.value=''
  let entry
  try{
    entry={...await readStreak(file),id:historyId(),updated:Date.now(),library:[],extraCards:[]}
  }catch(error){return notify(streakError(error))}
  try{await archiveStore('put',entry)}
  catch{return notify('Could not save history. Check browser storage.')}
  rememberStreak(entry.id)
  if(tab===8)showHistory()
}
let historyRequest=0
async function showHistory(){
  const request=++historyRequest
  const list=$('#list')
  $('#heading').innerHTML='<h2>History</h2><button id="historyImport">Import streak (.xlsx)</button><input id="historyFile" type="file" accept=".xlsx" hidden>'
  $('#historyImport').onclick=()=>$('#historyFile').click()
  $('#historyFile').onchange=importHistory
  list.textContent='Loading history…'
  let entries
  try{entries=await archiveStore('getAll')}
  catch{
    if(tab===8&&request===historyRequest)list.textContent='History is unavailable. Check browser storage permissions.'
    return
  }
  if(tab!==8||request!==historyRequest)return
  entries.sort((a,b)=>b.updated-a.updated)
  if(!entries.length){
    rememberStreak(null)
    list.innerHTML='<p id="archivePanel">Name a gauntlet in Teams and choose Save to history, or save it when resetting your streak. History stays on this device.</p>'
    return
  }
  const entry=entries.find(e=>e.id===selectedStreak)||entries[0]
  rememberStreak(entry.id)
  const rows=entry.teams,done=rows.filter(t=>t.status===2).length
  const arenas=[...new Set([...entry.rotation.filter(b=>b!=='Unassigned'),...rows.map(t=>t.boss)])]
  list.innerHTML='<section id="archivePanel"><select id="historyChoice" aria-label="Gauntlet history"></select>'+
    '<p>'+esc(arenas.join(' · '))+'</p><b>'+done+' cleared · '+(rows.length-done)+' uncleared · '+rows.length+' total</b>'+
    '<div class="line"><button id="historyExport">Share streak (.xlsx)</button><button class="destructive" id="historyDelete">Delete from history</button></div>'+
    '<input type="search" id="archiveSearch" maxlength="50" placeholder="Search trainers or Pokémon" aria-label="Search trainers or Pokémon in this gauntlet"></section>'
  const select=$('#historyChoice')
  for(const item of entries)select.add(new Option(item.gauntletTitle+' · '+new Date(item.updated).toLocaleString(),item.id))
  select.value=entry.id
  select.onchange=()=>{rememberStreak(select.value);showHistory()}
  $('#historyExport').onclick=()=>exportSnapshot(entry)
  $('#historyDelete').onclick=async()=>{
    if(!await ask('Delete “'+entry.gauntletTitle+'” from History? Your active teams and saved teams will stay unchanged.','Delete'))return
    try{await archiveStore('delete',entry.id)}
    catch{return notify('Could not delete this history entry.')}
    if(state.archiveId===entry.id){state.archiveId=null;save()}
    if(tab===8)showHistory()
  }
  addMissing(entry.extraCards)
  const bind=foldControls(list,'history')
  $('#archivePanel').after(list.querySelector('.foldControl'))
  const sections=[]
  for(const arena of arenas){
    const group=rows.filter(t=>t.boss===arena)
    if(!group.length)continue
    const count=group.filter(t=>t.status===2).length
    list.insertAdjacentHTML('beforeend','<h3 class="archiveArena">'+esc(arena)+' · '+count+'/'+group.length+'</h3>')
    const section={heading:list.lastElementChild,cards:[]}
    sections.push(section)
    for(const t of group){
      const card=document.createElement('section')
      section.cards.push({card,t})
      const cleared=t.status===2
      card.className='team savedCard'+(cleared?' clearedArchive':'')
      list.append(card)
      const status=cleared?'Cleared':'Uncleared'
      foldTeam(bind,card,t,body=>{
        const links=linkNames.filter(k=>t[k]).map(k=>'<a target="_blank" rel="noopener noreferrer" href="'+esc(t[k])+'">'+teamLinkLabel(t,k)+' ↗</a>').join('')
        body.innerHTML=savedUnits(t,true)+savedLinks(t,links)
      },status,entry.id)
    }
  }
  const empty=document.createElement('p')
  empty.textContent='No matching teams.'
  empty.hidden=true
  list.append(empty)
  const search=$('#archiveSearch')
  search.oninput=searchHandler(()=>{
    const matches=teamMatcher(search.value)
    let found=false
    for(const {heading,cards} of sections){
      for(const {card,t} of cards)card.hidden=!!matches&&!matches(t)
      heading.hidden=cards.every(({card})=>card.hidden)
      if(!heading.hidden)found=true
    }
    empty.hidden=found
  })
}
