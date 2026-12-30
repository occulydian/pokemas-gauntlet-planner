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
function hiddenLabel(id){
  const [arena,keys]=JSON.parse(id)
  return arena+' · '+keys.map(k=>byKey.get(k)?.name||k).join(' + ')
}
function hiddenList(container,label,ids,describe,restore,open,renderRows){
  const panel=document.createElement('details')
  panel.className='hiddenList'
  panel.dataset.section=label
  panel.innerHTML='<summary>Hidden '+label+' ('+ids.length+')</summary><div></div>'
  const body=panel.lastElementChild
  function populate(){
    if(!panel.open){if(!renderRows)body.replaceChildren();return}
    if(body.childElementCount)return
    if(!ids.length){body.textContent='No hidden '+label+'.';return}
    body.innerHTML='<button class="unhideAll">Unhide all</button>'
    if(renderRows)renderRows(body,ids)
    else body.innerHTML+=ids.map((id,i)=>'<div class="line"><span>'+esc(describe(id))+
        '</span><button data-unhide="'+i+'">Unhide</button></div>').join('')
    body.querySelectorAll('[data-unhide]').forEach(b=>b.onclick=()=>restore(ids[b.dataset.unhide]))
    body.querySelector('.unhideAll').onclick=()=>restore()
  }
  panel.ontoggle=populate
  panel.open=!!open
  // Rebuild an already open panel before the browser lays out the shorter list.
  if(open)populate()
  container.prepend(panel)
}
// Adding a hidden row moves the visible cards below the panel. Restoring a
// row should instead keep the remaining hidden rows at the same scroll offset.
function refreshVisibility(container,refresh,hiding){
  const panel=container.querySelector('.hiddenList[open]')
  if(!panel)return refresh()
  const before=panel.getBoundingClientRect()
  const y=scrollY
  refresh()
  const next=container.querySelector('.hiddenList[open]')
  if(!next)return
  const top=hiding&&before.top<0?
    scrollY+next.getBoundingClientRect().bottom-before.bottom:y
  window.scrollTo({top,behavior:'instant'})
}
function hiddenControls(container,field,label,refresh){
  const open=container.querySelector('.hiddenList[data-section='+label+']')?.open
  const ids=new Set(state[field]||[])
  function update(hiding=false){
    commitPlan({[field]:[...ids]})
    refreshVisibility(container,refresh,hiding)
  }
  return {
    ids,
    hide(id){ids.add(id);update(true)},
    mount(renderRows){hiddenList(container,label,[...ids],hiddenLabel,id=>{
      if(id===undefined)ids.clear()
      else ids.delete(id)
      update()
    },open,renderRows)}
  }
}
