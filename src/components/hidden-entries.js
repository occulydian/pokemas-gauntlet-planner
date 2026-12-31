function arenaFilters(select,refresh){
  select.innerHTML='<option value="">All arenas</option><option value="rotation">Current rotation</option>'+
    options([...bosses].sort())
  select.onchange=refresh
  refresh()
}
// Hide by arena and stable pair keys, independent of investment and targeting.
function hiddenId(arena,keys){
  return JSON.stringify([arena,keys.filter(Boolean).sort()])
}
const savedId=t=>hiddenId(t.boss,t.keys)
const duoUnitId=u=>u.anyAlcremie?'Player & Alcremie':u.key
const duoId=g=>hiddenId(g.boss,g.versions[0].units.map(duoUnitId))
function hiddenPortraits(keys,taken,members){
  return '<span class="hiddenPortraits">'+keys.filter(Boolean).map(key=>{
    const x=byKey.get(key)
    if(!x)return '<span class="missingPortrait">'+esc(key)+'</span>'
    const usage=taken.get(allocationId(x))
    const member=members?.[key]
    const investment=member&&!x.species?savedInvestmentLabel(x,member.level,member.ex,member.exr):''
    const name=esc(x.name+(investment?' · '+investment:'')+(usage?' · Already '+usage.toLowerCase():''))
    return '<span class="slot" role="img" title="'+name+'" aria-label="'+name+'"'+
      (usage?' data-usage="'+usage+'"':'')+'>'+portrait(x,null,false,member?.ex)+'</span>'
  }).join('')+'</span>'
}
function hiddenRow(arena,keys,index,taken,members){
  return '<div class="hiddenRow"><b>'+arena.split(' · ').map(compactArena).join('')+'</b>'+hiddenPortraits(keys,taken,members)+
    '<button data-unhide="'+index+'">Unhide</button></div>'
}
function hiddenDepth(container,label){
  const panel=container.querySelector('.hiddenList[data-section='+label+'][open]')
  return panel?Number(panel.dataset.depth)||1:0
}
function hiddenList(container,label,ids,restore,depth,renderRows){
  const panel=document.createElement('details')
  panel.className='hiddenList'
  panel.dataset.section=label
  panel.innerHTML='<summary>Hidden '+label+' ('+ids.length+')</summary><div></div>'
  const body=panel.lastElementChild
  function populate(){
    if(!panel.open||body.childElementCount)return
    if(!ids.length){body.textContent='No hidden '+label+'.';return}
    body.innerHTML='<button class="unhideAll">Unhide all</button>'
    body.querySelector('.unhideAll').onclick=()=>restore()
    body.addEventListener('click',event=>{
      const button=event.target.closest('[data-unhide]')
      if(button)restore(ids[button.dataset.unhide])
    })
    const more=document.createElement('button')
    more.textContent='Show more'
    more.className='moreHidden'
    let shown=0
    function append(count){
      more.remove()
      const batch=ids.slice(shown,shown+count)
      renderRows(body,batch,shown)
      shown+=batch.length
      panel.dataset.depth=shown
      if(shown<ids.length)body.append(more)
    }
    more.onclick=()=>append(48)
    append(48*Math.max(1,Math.ceil(depth/48)))
  }
  panel.ontoggle=populate
  panel.open=!!depth
  if(depth)populate()
  container.prepend(panel)
}
// Adding a hidden row moves the visible cards below the panel. Restoring a
// row should instead keep the remaining hidden rows at the same scroll offset.
function refreshVisibility(container,refresh,hiding){
  // Replacing a long list can temporarily clamp its scroll offset to zero,
  // even when the hidden section is collapsed. The load picker scrolls separately.
  const scroller=container.closest('.pickerBody')||window
  const offset=()=>scroller===window?scrollY:scroller.scrollTop
  const y=offset()
  const before=container.querySelector('.hiddenList')?.getBoundingClientRect()
  const edge=scroller===window?0:scroller.getBoundingClientRect().top
  refresh()
  const next=container.querySelector('.hiddenList')
  const top=hiding&&next&&before?.top<edge?
    offset()+next.getBoundingClientRect().bottom-before.bottom:y
  scroller.scrollTo({top,behavior:'instant'})
}
function hiddenControls(container,field,label,refresh){
  const depth=hiddenDepth(container,label)
  const ids=new Set(state[field]||[])
  function update(hiding=false){
    commitPlan({[field]:[...ids]})
    refreshVisibility(container,refresh,hiding)
  }
  return {
    ids,
    hide(id){ids.add(id);update(true)},
    mount(matches,renderRows){hiddenList(container,label,matches,id=>{
      if(id===undefined)matches.forEach(key=>ids.delete(key))
      else ids.delete(id)
      update()
    },depth,renderRows)}
  }
}
