// Retain history navigation as a fallback when device storage is unavailable.
function rememberView(){
  schedulePosition()
  const previous=history.state?.companionView
  if(previous?.tab===tab&&previous.active===active&&previous.shared===viewingShared)return
  try{
    history.replaceState({...history.state,rosterDepth:tab===0?history.state?.rosterDepth:0,companionView:{tab,active,shared:viewingShared,communityTab}},'')
  }catch{ /* Navigation still works when history updates are restricted. */ }
}
const communityScopes=new Map()
function switchTab(i){
  if(tab===5&&i!==5)pauseGauge()
  $('#libraryFilters')?.remove()
  $('#savedUsage')?.remove()
  tab=i
  const community=communityViews.includes(i)
  if(community)communityTab=i
  rememberView()
  const groups=[[3,4,9,8],[0,1],[2,5]]
  const current=groups.find(group=>group.includes(community?9:i))
  function buttons(ids,selected,labels={}){
    return ids.map(id=>'<button data-tab="'+id+'" aria-pressed="'+(id===selected)+'">'+(labels[id]??tabs[id])+'</button>').join('')
  }
  $('#sections').innerHTML=buttons(groups.map(group=>group[0]),current[0])
  $('#subtabs').innerHTML=buttons(current,community?9:i,{3:'Streak'})
  $('#communityTabs').hidden=!community
  $('#communityTabs').innerHTML=community?buttons(communityViews,i):''
  document.querySelectorAll('nav button,#communityTabs button').forEach(b=>b.onclick=()=>{
    const next=Number(b.dataset.tab)
    if(next===9){if(!community)switchTab(communityTab)}
    else if(next!==tab)switchTab(next)
  })
  $('#search').value=''
  $('#search').placeholder=['Search trainers or Pokémon','Search Eggmons','','','Search for pairs'][i]||''
  $('#autoArena')?.remove()
  $('#autoRatingFilter')?.remove()
  if(i===10){
    setup()
    const select=document.createElement('select')
    select.id='autoArena'
    select.setAttribute('aria-label','Filter autos by arena')
    select.innerHTML='<option value="">All arenas</option><option value="rotation">Current rotation</option>'+options([...bosses].sort())
    select.onchange=showAutos
    const filter=document.createElement('select')
    filter.id='autoRatingFilter'
    filter.setAttribute('aria-label','Filter autos by consistency')
    filter.innerHTML='<option value="">All consistency ratings</option>'+options(autoRatings)
    filter.onchange=showAutos
    $('#tools').append(select,filter)
  }
  $('#communityFilters').hidden=i!==6&&i!==7
  $('#communityFilters').classList.toggle('duoFilters',i===7)
  if(i===6||i===7){
    setup()
    const arena=$('#communityArena')
    arena.innerHTML='<option value="rotation">Current rotation</option>'+
      (i===7?'<option value="">All arenas</option>':'')+options([...bosses].sort())
    arena.value=communityScopes.get(i)??(i===6||soloArenas().length?'rotation':'')
    arena.onchange=()=>{communityScopes.set(i,arena.value);render()}
    if(i===7){
      const sort=$('#communitySort')
      sort.value=state.communitySort==='arena'?'arena':'pair'
      sort.onchange=()=>{state.communitySort=sort.value;save();render()}
    }
    const showHidden=$('#showHiddenDuos')
    const unavailableKey=i===6?'showUnavailableSolos':'showHiddenDuos'
    showHidden.checked=state[unavailableKey]===true
    showHidden.onchange=()=>{state[unavailableKey]=showHidden.checked;save();render()}
    $('.unverifiedOption').hidden=i===6
    const include=$('#includeUnverified')
    include.checked=state.includeUnverified!==false
    include.onchange=()=>{state.includeUnverified=include.checked;save();render()}
  }
  $('#ignoreLabel')?.remove()
  const searchable=[3,4,6,7,10].includes(i)
  // Move reusable controls out before another view replaces the team board.
  $('#list').before($('#teamOrder'))
  if(i===3||i===4)$('#teamOrder').before($('#tools'))
  else $('#runStats').before($('#tools'))
  const heading=$('#heading')
  if(i===4||community)$('#trackerIntro').before(heading)
  else $('#runStats').before(heading)
  $('#tools').classList.toggle('sectionSearch',searchable)
  if(searchable)$('#search').placeholder=i===7||i===10?'Trainer, Pokémon or contributor':'Search trainers or Pokémon'
  $('#search').setAttribute('aria-label',$('#search').placeholder||'Search')
  const hideTools=[5,8].includes(i)
  $('#tools').hidden=hideTools
  $('#tools').style.display=hideTools?'none':'flex'
  $('#search').hidden=i===2
  const arenaView=$('#arenaView')
  arenaView.hidden=i!==2
  if(i===2){
    setup()
    if(!arenaView.options.length)arenaView.innerHTML='<option value="rotation">Current rotation</option>'+
      '<option value="">All arenas</option>'+options([...bosses].sort())
  }
  $('#rosterSort').hidden=i!==0
  $('#role').hidden=i!==0
  $('#pairType').hidden=i!==0
  $('#usage').hidden=i!==0&&i!==1
  $('#usage').innerHTML=usageOptions
  pairFilters($('#role'),$('#pairType'),i===0?catalog.pairs.filter(isOwned):[])
  render()
}
$('#arenaView').onchange=$('#usage').onchange=$('#pairType').onchange=$('#role').onchange=render
$('#search').oninput=searchHandler(render)
