// Filter the whole library, then mount cards as their list approaches the viewport.
function mountSavedRows(container,rows,draw,depth=0,stops=null){
  const root=container.closest('.pickerBody')
  if(root)stopPairPicker()
  else if(!stops)stopRoster?.()
  if(!rows.length)return
  const appendCard=container===$('#list')?createClearGrid(container):null
  const more=document.createElement('button')
  more.className='moreTeams'
  more.textContent='Show more teams'
  container.append(more)
  let offset=0
  const observer=window.IntersectionObserver?new IntersectionObserver(entries=>{
    if(entries.some(entry=>entry.isIntersecting))append()
  },{root,rootMargin:'450px 0px'}):null
  function stop(){
    observer?.disconnect()
    more.remove()
  }
  function append(size=24){
    if(!more.isConnected)return
    observer?.unobserve(more)
    const batch=document.createDocumentFragment()
    for(const team of rows.slice(offset,offset+size)){
      const card=document.createElement('section')
      card.className='team savedCard'
      draw(card,team)
      if(appendCard)appendCard(card)
      else batch.append(card)
      offset++
    }
    more.before(batch)
    if(offset===rows.length)stop()
    else observer?.observe(more)
  }
  if(root)stopPicker=stop
  else if(stops)stops.push(stop)
  else stopRoster=stop
  more.onclick=()=>append()
  append(Math.max(24,depth))
}
function displaySaved(container,search,into){
  const hidden=hiddenControls(container,'hiddenTeams','teams',()=>displaySaved(container,search,into))
  const arena=$(into?'#loadFilters':'#libraryFilters').value
  const terms=communityText(search.value.trim()).split(/\s+/).filter(Boolean)
  const taken=assignments(into)
  const unplanned=!into&&$('#unplannedOnly').checked
  function matches(t){
    if(unplanned&&t.keys.some(key=>key&&taken.has(allocationId(byKey.get(key)))))return false
    if(arena==='rotation'?!state.rotation.includes(t.boss):arena&&arena!==t.boss)return false
    if(!terms.length)return true
    const text=communityText(into?[t.title,t.boss,t.note,savedSummary(t)].join(' '):savedSummary(t))
    return terms.every(q=>text.includes(q))
  }
  const hiddenTeams=new Map()
  const rows=state.library.filter(t=>{
    if(hidden.ids.size){
      const id=savedId(t)
      if(hidden.ids.has(id)){
        if(!hiddenTeams.get(id))hiddenTeams.set(id,matches(t)?t:null)
        return false
      }
    }
    return matches(t)
  })
  if(into)rows.sort((a,b)=>Number(b.boss===into.boss)-Number(a.boss===into.boss))
  // Keep the mounted depth on edit, hide or delete, but reset it on a new search.
  const filter=JSON.stringify([arena,terms,unplanned])
  const controls=into?container:$('#savedUsage')
  const depth=controls.querySelector('.foldControl')?.dataset.filter===filter?
    container.querySelectorAll('.savedCard').length:0
  container.innerHTML=rows.length?'':(state.library.length?'<p>No matching teams.</p>':'<p>No saved teams yet. Create a team here or save one from Streak.</p>')
  const matchingIds=[...hidden.ids].filter(id=>{
    if(hiddenTeams.has(id))return !!hiddenTeams.get(id)
    const [boss,keys]=JSON.parse(id)
    return matches({boss,keys})
  })
  hidden.mount(matchingIds,(body,ids,start)=>{
    body.insertAdjacentHTML('beforeend',ids.map((id,i)=>{
      const [arena,keys]=JSON.parse(id)
      const team=hiddenTeams.get(id)
      return hiddenRow(arena,team?.keys||keys,start+i,taken,team?.members)
    }).join(''))
  })
  if(!into)controls.querySelector('.foldControl')?.remove()
  const bind=foldControls(controls,into?'load':'saved')
  controls.querySelector('.foldControl').dataset.filter=filter
  mountSavedRows(container,rows,(card,t)=>{
    if(!into)card.classList.add('myTeam','teamCard')
    foldTeam(bind,card,t,el=>{
      bindSavedCard(el,t,into,taken)
      if(into)return
      const share=el.querySelector('.shareSaved')
      if(share)share.onclick=()=>shareDuo(t)
      el.querySelector('.hideSaved').onclick=()=>hidden.hide(savedId(t))
      el.querySelector('.deleteSaved').onclick=async()=>{
        const y=scrollY
        if(document.activeElement===search)search.blur()
        const confirmed=await ask('Delete “'+t.title+'” from Saved Teams? Active teams will stay unchanged.','Delete')
        try{
          if(!confirmed)return
          const index=state.library.indexOf(t)
          if(index<0)return
          const identity=teamIdentity(t)
          const count=state.library.filter(row=>teamIdentity(row)===identity).length
          const library=state.library.slice()
          library.splice(index,1)
          const savedDeletion={team:t,index,count}
          if(!restorePlan({...state,library},'saved team deletion','undo',{savedDeletion}))return
          state.library=library
          render()
        }finally{
          // Restore once after closing, without fighting viewport changes while open.
          if(tab===4&&!viewingShared&&scrollY!==y)window.scrollTo({top:y,behavior:'instant'})
        }
      }
    })
  },depth)
}

function bindSavedCard(el,t,into,taken,archiveEdit){
  el.innerHTML=savedCard(t,into,taken,!!archiveEdit)
  const apply=el.querySelector('.applySaved')
  if(apply)apply.onclick=()=>{
    if(!archiveEdit)return loadTeam(t,into)
    const planned={...t}
    delete planned.customRank
    return loadTeam(planned)
  }
  if(into)return
  const edit=()=>archiveEdit?teamEditor(t,true,copy=>archiveEdit(t,copy),true):saveToLibrary(t,true)
  el.querySelectorAll('[data-saved-slot]').forEach(button=>{
    button.onclick=()=>editMember(t,Number(button.dataset.savedSlot),true,archiveEdit)
  })
  attachQuickLinks(el,edit)
  el.querySelector('.editSaved').onclick=edit
}
