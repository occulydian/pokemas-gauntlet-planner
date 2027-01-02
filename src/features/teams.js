function hasTeamDetails(t){
  return t.note||t.Grids||t.Reference
}
function compareTeams(a,b){
  const direction=state.reverseTeams?-1:1
  if(state.completedLast&&a.t.status!==b.t.status)return a.t.status-b.t.status
  if(state.teamSort==='custom'){
    const diff=(a.t.customRank??Number.MAX_SAFE_INTEGER)-(b.t.customRank??Number.MAX_SAFE_INTEGER)
    if(diff)return direction*diff
  }
  if(state.teamSort==='size'&&a.size!==b.size)return direction*(a.size-b.size)
  return direction*(a.i-b.i)
}
// Older streaks have no sequence. Use added order for their unnumbered clears.
function finishSlots(except){
  const slots=new Map(),missing=[]
  for(const t of state.teams){
    if(t===except||t.status!==2)continue
    if(Number.isSafeInteger(t.finishOrder)&&t.finishOrder>0&&!slots.has(t.finishOrder))slots.set(t.finishOrder,t)
    else missing.push(t)
  }
  let next=1
  for(const t of missing){
    while(slots.has(next))next++
    slots.set(next,t)
    t.finishOrder=next++
  }
  return slots
}
function setFinishOrder(team,number){
  const slots=finishSlots(team)
  // Close the old gap only up to the first empty slot, preserving future reservations.
  let gap=team.finishOrder
  if(gap){
    delete team.finishOrder
    while(slots.has(gap+1)){
      const row=slots.get(gap+1)
      slots.delete(gap+1)
      slots.set(gap,row)
      row.finishOrder=gap++
    }
  }
  if(team.status!==2)return
  if(number===undefined){
    number=1
    while(slots.has(number))number++
  }
  // Insert at the requested position, pushing occupied numbers forward.
  let row=team
  while(row){
    row.finishOrder=number
    row=slots.get(number)
    number++
  }
}
function orderArenaTeams(entries){
  entries.sort(compareTeams)
  if(state.teamSort!=='completion')return
  // Snapshots can span multiple arenas. Keep each arena's completed slots in place.
  const slots=new Map()
  entries.forEach(({t},i)=>{
    if(t.status!==2)return
    if(!slots.has(t.boss))slots.set(t.boss,[])
    slots.get(t.boss).push(i)
  })
  const direction=state.reverseTeams?-1:1
  for(const indices of slots.values()){
    const finished=indices.map(i=>entries[i])
    finished.sort((a,b)=>direction*(a.t.finishOrder-b.t.finishOrder))
    indices.forEach((index,i)=>entries[index]=finished[i])
  }
}
function bindDrag(handle,card){
  const team=node=>state.teams[Number(node.dataset.row)]
  function orderedCards(){
    const board=card.closest('.singleArena')
    const columns=board?[...board.querySelectorAll('.teamRows')]:[card.parentElement]
    // Reconstruct the displayed order across independent columns before ranking.
    const rows=[]
    columns.forEach((column,i)=>{
      Array.from(column.children).forEach((node,j)=>{
        if(node.querySelector('.dragTeam'))rows[j*columns.length+i]=node
      })
    })
    return rows.filter(Boolean)
  }
  function group(){
    return orderedCards().filter(node=>!state.completedLast||team(node).status===team(card).status)
  }
  function move(nodes,to){
    const from=nodes.indexOf(card)
    if(to===from||to<0||to>=nodes.length)return
    nodes.splice(from,1)
    nodes.splice(to,0,card)
    const ordered=orderedCards()
    let next=0
    const lane=ordered.map(node=>!state.completedLast||team(node).status===team(card).status?nodes[next++]:node)
    if(state.reverseTeams)lane.reverse()
    lane.forEach((node,i)=>team(node).customRank=i)
    save();teams()
    const moved=document.querySelector('.battle[data-row="'+card.dataset.row+'"] .dragTeam')
    moved?.focus({preventScroll:true})
    return moved
  }
  handle.onkeydown=e=>{
    if(!['ArrowUp','ArrowDown'].includes(e.key))return
    e.preventDefault()
    const nodes=group()
    const moved=move(nodes,nodes.indexOf(card)+(e.key==='ArrowDown'?1:-1))
    moved?.scrollIntoView({block:'nearest'})
  }
  handle.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return
    const nodes=group(),from=nodes.indexOf(card)
    if(nodes.length<2)return
    handle.setPointerCapture(e.pointerId)
    card.classList.add('dragging')
    const line=document.createElement('div')
    line.className='dropLine'
    let x=e.clientX,y=e.clientY,to=from,frame
    function draw(){
      // Anchor the indicator to the destination so it scrolls with the team.
      const boxes=nodes.map(node=>node.getBoundingClientRect())
      let target=0
      if(card.closest('.singleArena')){
        // Custom order runs across each row. Pick the closest card in both axes.
        let best=Infinity
        boxes.forEach((box,i)=>{
          const distance=Math.hypot(Math.max(0,box.left-x,x-box.right),Math.max(0,box.top-y,y-box.bottom))
          if(distance<best){best=distance;target=i}
        })
      }else while(target+1<boxes.length&&y>=(boxes[target].bottom+boxes[target+1].top)/2)target++
      if(target!==to){
        to=target
        if(to===from)line.remove()
        else{
          line.style.top=to<from?'0':'auto'
          line.style.bottom=to>from?'0':'auto'
          nodes[to].append(line)
        }
      }
    }
    function scrollEdge(){
      frame=null
      if(!card.isConnected){end();return}
      draw()
      // Only the pointer and page bounds control scrolling, independent of the drop target.
      const delta=y<90?-9:y>innerHeight-70?9:0
      if(!delta)return
      const before=scrollY
      window.scrollBy(0,delta)
      if(scrollY!==before)frame=requestAnimationFrame(scrollEdge)
    }
    function end(event){
      if(event?.type==='pointerup'){x=event.clientX;y=event.clientY;draw()}
      cancelAnimationFrame(frame)
      card.classList.remove('dragging')
      line.remove()
      handle.onpointermove=handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=null
      if(event?.type==='pointerup')move(nodes,to)
    }
    handle.onpointermove=event=>{
      x=event.clientX
      y=event.clientY
      if(frame==null)frame=requestAnimationFrame(scrollEdge)
    }
    handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=end
  }
}
// Move only pair-specific overrides. The arena, links, notes and target slots belong to the team.
function exchangePairs(team,from,other,dest){
  const first=team.keys[from],second=other.keys[dest]
  if(first===second)return
  if(team!==other){
    // Drafts can contain pairs that have since been allocated to a planned team.
    for(const [row,index,key] of [[team,from,second],[other,dest,first]]){
      if(!key)continue
      const pair=byKey.get(key)
      if(!pair||!isOwned(pair))return 'Choose a pair in your roster'
      if(row.keys.some((k,i)=>i!==index&&allocationId(byKey.get(k))===allocationId(pair)))
        return 'That pair is already on this team'
      if(state.teams.includes(row)&&state.teams.some(t=>t!==team&&t!==other&&t.keys.some(k=>allocationId(byKey.get(k))===allocationId(pair))))
        return 'That pair is already assigned to another team'
    }
    if(team.members[first])other.members[first]=team.members[first]
    delete team.members[first]
    if(second&&other.members[second])team.members[second]=other.members[second]
    if(second)delete other.members[second]
  }
  team.keys[from]=second
  other.keys[dest]=first
  if(!team.keys.some(Boolean))team.status=1
  for(const row of new Set([team,other]))if(state.teams.includes(row))compactTargets(row)
}
singleLane.addEventListener('change',()=>{if(tab===3)teams()})
let swapping=null
function startSwap(card,t,source){
  const from=Number(source.dataset.slot),key=t.keys[from]
  swapping={t,from}
  const hint=document.createElement('div')
  hint.className='swapHint'
  hint.setAttribute("role","status")
  hint.textContent="Choose another pair to swap with target "+t.targets[from]+" or press the same arrows to cancel"
  card.querySelector('.slots').after(hint)
  source.setAttribute('aria-pressed','true')
  const events=new AbortController()
  function cancel(){
    events.abort()
    swapping=null
    hint.remove()
    document.querySelector('.swapPair[aria-pressed=true]')?.setAttribute('aria-pressed','false')
    source.setAttribute('aria-pressed','false')
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){cancel();source.focus()}
  },{signal:events.signal})
  document.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(t!==savedDraft&&(tab!==3||t.keys[from]!==key||(!state.teams.includes(t)&&!Object.values(newTeams).includes(t))))return cancel()
    if(button?.matches(".laneTabs button,.teamToggle[aria-expanded=false]"))return
    const target=button?.closest('.teamCard')
    const other=cardInfo.get(target)?.key
    const dest=button?.matches('.swapPair')?Number(button.dataset.slot):
      target?[...target.querySelectorAll('.slot')].indexOf(button):-1
    cancel()
    if(!other||dest<0)return
    e.stopPropagation()
    if(other===t&&(from===dest||!t.keys[dest])){source.focus();return}
    const error=exchangePairs(t,from,other,dest)
    if(error){notify(error);return}
    render()
    save()
    const updated=[...document.querySelectorAll('.teamCard')].find(el=>cardInfo.get(el)?.key===other)
    updated?.querySelectorAll('.slot')[other.keys.indexOf(key)]?.focus({preventScroll:true})
  },{capture:true,signal:events.signal})
}
function teams(){
  rememberView()
  setup()
  if(state.completionOrder||state.teamSort==='completion')finishSlots()
  // Retire blank placeholders from older plans, keeping annotated drafts.
  state.teams=state.teams.filter(t=>t.keys.some(Boolean)||hasTeamDetails(t))
  const matches=teamMatcher($('#search').value)
  const status=state.teamStatus
  const results=matches||status?new Set(state.teams.filter(t=>
    (!matches||matches(t))&&(!status||(t.status===2)===(status==='completed'))
  )):null
  const drafts=state.rotation.map(boss=>boss==='Unassigned'?null:
    (newTeams[boss]??={...newTeam(boss),members:{},status:1}))
  dashboard();recoveryControls()
  $('#runDetails').append(streakName)
  const done=state.teams.filter(t=>t.status===2&&t.keys.some(Boolean)).length
  const hidden=[...new Set(state.teams.map(t=>t.boss).filter(b=>!state.rotation.includes(b)))]
  if(!$('#teamCount'))$('#heading').innerHTML='<h2>Streak</h2><small id="teamCount"></small>'
  titleInput.value=state.gauntletTitle||''
  archiveButton.disabled=writingStreak||!state.teams.some(t=>t.keys.some(Boolean))
  $('#teamCount').textContent=done+' completed · '+state.teams.filter(t=>t.keys.some(Boolean)).length+' total'
  $('#reverseTeams').setAttribute('aria-pressed',String(!!state.reverseTeams))
  $('#reverseTeams').textContent=state.reverseTeams?'↓':'↑'
  function updateOrder(){
    save()
    teams()
  }
  const filter=$('#streakArena')
  const arenas=state.rotation.filter(boss=>boss!=='Unassigned')
  filter.hidden=singleLane.matches
  const focused=!filter.hidden&&filter.value&&arenas.includes(state.rotation[active])
  const choices='<option value="">Current rotation</option>'+options(arenas)
  if(filter.dataset.choices!==choices){
    filter.innerHTML=choices
    filter.dataset.choices=choices
  }
  filter.value=focused?state.rotation[active]:''
  filter.onchange=()=>{
    if(filter.value)active=state.rotation.indexOf(filter.value)
    teams()
  }
  $('#teamStatus').value=status||''
  $('#teamStatus').onchange=e=>{
    state.teamStatus=e.target.value
    updateOrder()
  }
  $('#completedLast').disabled=Boolean(status)
  $('#teamSort').value=state.teamSort||'added'
  $('#teamSort').onchange=e=>{
    if(e.target.value==='custom'){
      const lanes=new Map()
      state.teams.forEach((t,i)=>{
        if(!lanes.has(t.boss))lanes.set(t.boss,[])
        lanes.get(t.boss).push({t,i,size:t.keys.filter(Boolean).length})
      })
      for(const entries of lanes.values()){
        orderArenaTeams(entries)
        entries.forEach(({t},rank)=>t.customRank=rank)
      }
    }
    state.teamSort=e.target.value
    state.reverseTeams=false
    updateOrder()
  }
  $('#reverseTeams').onclick=e=>{
    state.reverseTeams=!state.reverseTeams
    updateOrder()
  }
  $('#expandTeams').checked=state.collapseTeams===false
  $('#expandTeams').onchange=e=>{
    state.collapseTeams=!e.target.checked
    teamExceptions=new WeakSet()
    updateOrder()
  }
  $('#completionOrder').checked=!!state.completionOrder
  $('#completionOrder').onchange=e=>{
    state.completionOrder=e.target.checked
    if(state.completionOrder)finishSlots()
    updateOrder()
  }
  $('#completedLast').checked=!!state.completedLast
  $('#completedLast').onchange=e=>{
    state.completedLast=e.target.checked
    updateOrder()
  }
  const board=$('#list')
  board.classList.toggle('singleArena',Boolean(focused))
  if(!board.firstElementChild?.classList.contains('laneTabs')){
    board.innerHTML='<div class="laneTabs">'+state.rotation.map((boss,lane)=>
      '<div class="boss"><span class="selectSprite" aria-hidden="true"></span><button></button><span class="arenaLabel" aria-hidden="true"></span>'+
      '<select aria-label="Change arena '+(lane+1)+'">'+options(['Unassigned',...bosses],boss)+'</select></div>'
    ).join('')+'</div>'+
      '<div class="draftLane"></div>'.repeat(3)+
      '<div class="streakFilters"></div>'+
      '<div class="lane"><div class="teamRows"></div></div>'.repeat(3)+
      '<div class="others"></div>'+
      '<div class="legend">'+
      '<p>Select a portrait to edit</p></div>'
  }
  const tools=$('#tools')
  if(!board.contains(tools))board.querySelector('.streakFilters').append(tools,$('#teamOrder'))
  const others=board.querySelector('.others')
  others.style.display=hidden.length?'':'none'
  others.innerHTML=hidden.length?'Other saved teams · '+hidden.map(b=>'<button>'+arenaName(b)+'</button>').join(' '):''
  board.querySelectorAll('.others button').forEach(b=>b.onclick=()=>{focusBoss(b.textContent);save();teams()})
  const headers=board.querySelectorAll('.boss'),draftLanes=board.querySelectorAll('.draftLane')
  const columns=Array.from(board.querySelectorAll('.teamRows'),()=>[])
  board.querySelectorAll('.lane').forEach((el,i)=>{
    const header=headers[i],editor=draftLanes[i]
    for(const node of [header,editor,el])node.classList.toggle('current',i===active)
    const arena=header.querySelector('select')
    const b=header.querySelector('button')
    b.onclick=()=>{active=i;teams()}
    if(arena.value!==state.rotation[i])arena.value=state.rotation[i]
    arena.onchange=e=>{
      const j=state.rotation.indexOf(e.target.value)
      if(j>=0&&e.target.value!=='Unassigned')state.rotation[j]=state.rotation[i]
      state.rotation[i]=e.target.value;active=i;save();teams()
    }
    const boss=state.rotation[i],draft=drafts[i]
    if(header.dataset.arena!==boss){
      header.dataset.arena=boss
      b.innerHTML=compactArena(boss)
      header.querySelector('.arenaLabel').innerHTML=compactArena(boss)
      arena.title=boss
      header.querySelector('.selectSprite').innerHTML=arenaSprite(boss)+'<b>'+esc(boss)+'</b>'
    }
    if(singleLane.matches&&i!==active){
      editor.replaceChildren()
      return
    }
    syncCards(editor,draft?[{key:draft,html:battle(draft)}]:[],(card,t)=>bindTeam(card,t,true),
      '<div class="teamCard"><p>Choose an arena above to add a team.</p></div>')
    if(focused&&i!==active)return
    // Keep row IDs tied to the original plan.
    const entries=[],notes=[]
    state.teams.forEach((t,index)=>{
      // Show legacy unassigned battles only once.
      if(t.boss!==boss||state.rotation.indexOf(boss)!==i)return
      const size=t.keys.filter(Boolean).length
      if(size)entries.push({t,i:index,size})
      else notes.push({t,i:index})
    })
    orderArenaTeams(entries)
    const items=notes.concat(entries).filter(({t})=>!results||results.has(t)).map(({t,i})=>({key:t,html:battle(t,i)}))
    if(focused)items.forEach((item,index)=>columns[index%columns.length].push(item))
    else columns[i]=items
  })
  board.querySelectorAll('.teamRows').forEach((container,i)=>{
    const showEmpty=focused?i===0:(!singleLane.matches||i===active)&&drafts[i]
    syncCards(container,columns[i],(card,t)=>bindTeam(card,t,false),
      results&&showEmpty?'<p>No matching teams.</p>':'')
  })
}
function bindTeam(el,t,creating){
    const library=t===savedDraft
    const arena=el.querySelector('#savedArena')
    if(arena)arena.onchange=()=>{t.boss=arena.value;arena.previousElementSibling.innerHTML=arenaSprite(t.boss);el.setAttribute('aria-label','New team for '+t.boss)}
    const handle=el.querySelector('.dragTeam')
    if(handle)bindDrag(handle,el)
    if(swapping?.t===t)el.querySelector('.swapPair[data-slot="'+swapping.from+'"]')?.setAttribute('aria-pressed','true')
    if(!creating)el.querySelector('.markUsed input').onchange=e=>{
      t.status=e.target.checked?2:1
      setFinishOrder(t)
      save()
      teams()
    }
    const order=el.querySelector('.finishOrder')
    if(order){
      order.onfocus=()=>order.select()
      order.onkeydown=e=>{
        if(e.key==='Escape')order.value=t.finishOrder||''
        if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();order.blur()}
      }
      order.onchange=()=>{
        const n=Number(order.value)
        if(!/^\d{1,4}$/.test(order.value)||n<1){
          order.value=t.finishOrder||''
          notify('Enter a clear number from 1 to 9999.')
          return
        }
        if(n===t.finishOrder){order.value=n;return}
        // A forward move must leave space for any clears it displaces.
        if(n>t.finishOrder){
          const slots=finishSlots(t)
          let free=n
          while(slots.has(free))free++
          if(free>9999){
            order.value=t.finishOrder
            notify('That would push another clear past 9999.')
            return
          }
        }
        setFinishOrder(t,n)
        save()
        teams()
      }
    }
    const toggle=el.querySelector('.teamToggle')
    if(toggle)toggle.onclick=()=>{
      if(creating){
        const key=library?'library':t.boss
        if(!foldedDrafts.delete(key))foldedDrafts.add(key)
        render()
        ;[...document.querySelectorAll('.newTeam')].find(card=>cardInfo.get(card)?.key===t)?.querySelector('.teamToggle')?.focus({preventScroll:true})
        return
      }
      if(!teamExceptions.delete(t))teamExceptions.add(t)
      teams()
      document.querySelector('.battle[data-row="'+state.teams.indexOf(t)+'"] .teamToggle')?.focus({preventScroll:true})
    }
    if(el.querySelector('.compactRow'))return
    if(toggle&&!creating){
      const header=toggle.closest('.run')
      header.onclick=e=>{if(e.target===header)toggle.click()}
    }
    el.querySelectorAll('.swapPair').forEach(btn=>btn.onclick=()=>startSwap(el,t,btn))
    el.querySelectorAll('.dropPair').forEach(btn=>btn.onclick=()=>removePair(t,Number(btn.dataset.slot)))
    el.querySelector('.saveTeam').onclick=()=>{
      if(library)return saveToLibrary(t,false,"draft")
      if(!creating)return saveToLibrary(t)
      const reason=loadBlocker(t,t)
      if(reason)return notify(reason)
      if(!t.keys.some(Boolean))return
      compactTargets(t)
      delete newTeams[t.boss]
      state.teams.push(t)
      focusBoss(t.boss)
      save();teams()
    }
    if(creating&&!library)el.querySelector('.loadSaved').onclick=()=>chooseSaved(t)
    const notes=el.querySelector('.teamNotes')
    if(notes)notes.onclick=()=>{
      if(t.note?.trim())return openEditor('<p class="note">'+esc(t.note)+'</p>')
      editRun(t)
      $('#note').focus()
    }
    attachQuickLinks(el,()=>editRun(t))
    el.querySelector('.edit').onclick=()=>editRun(t)
    el.querySelectorAll('.slot').forEach((btn,j)=>btn.onclick=()=>isOwned(byKey.get(t.keys[j]))?editMember(t,j):picker(t,j))
}
