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
      // Compare and update inside one transaction so another tab's edits aren't lost.
      const request=action==='edit'?store.get(value.id):value===undefined?store[action]():store[action](value)
      if(action==='edit')request.onsuccess=()=>{
        const current=request.result
        if(!current||current.updated!==value.updated||current.revision!==value.revision){
          reject(Error('This streak changed. Reopen History before editing it.'))
          return
        }
        store.put({...value,revision:(value.revision||0)+1})
      }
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
    notify('Could not save history. Your streak was kept. Check browser storage or export a CSV.')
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
const historyArenas=new Map()
async function showHistory(){
  stopRoster?.()
  stopRoster=null
  const request=++historyRequest
  const list=$('#list')
  $('#heading').innerHTML='<h2>History</h2><button id="historyImport" class="positive">Import to history (.xlsx)</button><input id="historyFile" type="file" accept=".xlsx" hidden>'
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
    list.innerHTML='<p id="archivePanel">No saved streaks yet. Use Save to history in Teams or import a streak here.</p>'
    return
  }
  const entry=entries.find(e=>e.id===selectedStreak)||entries[0]
  rememberStreak(entry.id)
  const rows=entry.teams,done=rows.filter(t=>t.status===2).length
  const arenas=[...new Set([...entry.rotation.filter(b=>b!=='Unassigned'),...rows.map(t=>t.boss)])]
  list.innerHTML='<section id="archivePanel"><select id="historyChoice" aria-label="Gauntlet history"></select>'+
    '<p><b>'+done+' completed · '+(rows.length-done)+' planned · '+rows.length+' total</b></p>'+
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
    historyArenas.delete(entry.id)
    if(state.archiveId===entry.id){state.archiveId=null;save()}
    if(tab===8)showHistory()
  }
  addMissing(entry.extraCards)
  const tabs=document.createElement('div')
  tabs.className='laneTabs historyTabs'
  tabs.setAttribute('role','group')
  tabs.setAttribute('aria-label','History arenas')
  const results=document.createElement('div')
  results.id='historyTeams'
  list.append(tabs,results)
  const search=$('#archiveSearch')
  const groups=new Map(arenas.map(name=>[name,[]]))
  rows.forEach((t,index)=>groups.get(t.boss).push(index))
  const taken=assignments()
  let selected=historyArenas.get(entry.id)
  if(!groups.has(selected))selected=arenas.find(name=>groups.get(name).length)||arenas[0]
  for(const name of arenas){
    const button=document.createElement('button')
    button.innerHTML=arenaSprite(name)+'<span>'+esc(name)+'</span><small></small>'
    button.title=name
    button.onclick=()=>{
      if(selected===name)return
      selected=name
      const sticky=tabs.getBoundingClientRect().top<=0
      display()
      if(sticky)tabs.scrollIntoView({block:'start',behavior:'instant'})
    }
    tabs.append(button)
  }
  const desktop=matchMedia('(min-width: 1100px)')
  const stops=[]
  function stopColumns(){
    for(const stop of stops.splice(0))stop()
  }
  function loadedDepths(){
    const depths=new Map()
    for(const lane of results.querySelectorAll('.archiveLane')){
      depths.set(lane.getAttribute('aria-label'),lane.querySelectorAll('.savedCard').length)
    }
    if(!depths.size)depths.set(selected,results.querySelectorAll('.savedCard').length)
    return depths
  }
  function resizeHistory(){display(false,loadedDepths())}
  desktop.addEventListener('change',resizeHistory)
  stopRoster=()=>{
    desktop.removeEventListener('change',resizeHistory)
    stopColumns()
  }
  search.oninput=searchHandler(()=>display(true))
  display()

  function display(findMatch=false,depths=null){
    stopColumns()
    const columns=desktop.matches&&arenas.length>=2&&arenas.length<=3
    tabs.classList.toggle('columns',columns)
    results.classList.toggle('columns',columns)
    for(const el of [tabs,results])el.style.setProperty('--arenas',arenas.length)
    const match=teamMatcher(search.value)
    const filtered=arenas.map(name=>groups.get(name).filter(i=>!match||match(rows[i])))
    if(findMatch&&!filtered[arenas.indexOf(selected)]?.length){
      const first=filtered.findIndex(group=>group.length)
      if(first>=0)selected=arenas[first]
    }
    historyArenas.set(entry.id,selected)
    schedulePosition()
    arenas.forEach((name,i)=>{
      const button=tabs.children[i],group=filtered[i]
      const count=group.filter(index=>rows[index].status===2).length
      button.disabled=columns
      if(columns)button.removeAttribute('aria-pressed')
      else button.setAttribute('aria-pressed',String(selected===name))
      button.setAttribute('aria-label',name+' · '+count+' completed of '+group.length)
      button.querySelector('small').textContent=count+'/'+group.length
    })
    results.replaceChildren()
    const visible=columns?arenas:[selected]
    const bind=visible.some(name=>filtered[arenas.indexOf(name)]?.length)?foldControls(results,'history'):null
    for(const name of visible){
      const indices=filtered[arenas.indexOf(name)]||[]
      const lane=columns?document.createElement('section'):results
      if(columns){
        lane.className='archiveLane'
        lane.setAttribute('aria-label',name)
        results.append(lane)
      }
      if(!indices.length){
        lane.innerHTML=match?'<p>No matching teams.</p>':'<p>No teams for this arena.</p>'
        continue
      }
      mountSavedRows(lane,indices,draw,depths?.get(name),stops)
    }
    function draw(card,index){
      const t=rows[index]
      card.classList.add('myTeam','teamCard')
      card.classList.add(t.status===2?'clearedArchive':'plannedArchive')
      foldTeam(bind,card,t,body=>{
        bindSavedCard(body,t,null,taken,replaceHistoryTeam)
      },statusLabel(t),entry.id+':'+index)
    }
  }

  async function replaceHistoryTeam(original,copy){
    const index=rows.indexOf(original)
    if(index<0||writingStreak)return
    const used=new Set(rows.flatMap(t=>t===original?[]:t.keys.filter(Boolean).map(k=>allocationId(byKey.get(k)))))
    for(const key of copy.keys.filter(Boolean)){
      const pair=byKey.get(key),id=allocationId(pair)
      if(id&&used.has(id)&&!original.keys.includes(key)){
        storageWarning(pair.name+' is already in this streak.')
        return
      }
      used.add(id)
    }
    const teams=rows.slice()
    teams[index]=copy
    const extras=new Map(entry.extraCards.map(x=>[x.dexNumber+'|'+x.pokemonNumber,x]))
    for(const key of copy.keys.filter(Boolean)){
      const x=byKey.get(key)
      if(x?.data&&!originalKeys.has(key))extras.set(key,x.data)
    }
    const next={...entry,teams,extraCards:[...extras.values()]}
    writingStreak=true
    try{
      await archiveStore('edit',next)
    }catch(error){
      storageWarning(error.name==='Error'?error.message:'Could not save history. Check browser storage.')
      return
    }finally{writingStreak=false}
    rows[index]=copy
    entry.extraCards=next.extraCards
    entry.revision=(entry.revision||0)+1
    // A later save of the active streak must not overwrite an independently edited archive.
    if(state.archiveId===entry.id){state.archiveId=null;save()}
    modal.close()
    if(results.isConnected)display(false,loadedDepths())
  }
}
