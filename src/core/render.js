function arenaSprite(name){
  const src=arenaIcons[name]
  return src?'<img class="arenaSprite" alt="" width="40" height="30" src="'+src+'">':''
}
function compactArena(name){
  const src=arenaIcons[name]
  return src?'<img class="arenaSprite compactArena" alt="'+esc(name)+'" title="'+esc(name)+'" width="40" height="30" src="'+src+'">':esc(name)
}
function arenaName(name){
  return arenaSprite(name)+esc(name)
}
function arenaShortcut(x,team){
  const label=esc(allocationLabel(team)+' · View team for '+x.name)
  const icon=arenaIcons[team.boss]
  return '<button class="arenaShortcut" data-view-team="'+esc(x.key)+'" aria-label="'+label+'" title="'+label+'">'+
    (icon?'<img src="'+icon+'" alt="'+esc(team.boss)+'" width="40" height="30">':esc(team.boss))+'</button>'
}
function render(){
  $('#savedBuilder')?.remove()
  stopRoster?.()
  stopRoster=null
  renderCommander()
  syncImportControls()
  const roster=!state.planAll&&state.roster
  $('#planAll').parentElement.hidden=!!state.planAll
  $('#useMine').parentElement.hidden=!state.planAll
  const shared=tab===4&&viewingShared
  $('#libraryMode').hidden=tab!==4
  $('#sharedPanel').hidden=!shared
  if(tab===4)$('#tools').style.display=shared?'none':'flex'
  $('#trackerIntro').hidden=shared||tab===5||tab===7||tab===8||tab===10||(Boolean(roster)&&tab!==0&&tab!==1)
  $('#teamOrder').hidden=streakName.hidden=tab!==3
  $('#runStats').hidden=tab!==3
  $('#list').classList.toggle('teamGrid',[4,7,10].includes(tab))
  $('#list').classList.toggle('pairGrid',tab===0)
  $('#list').classList.toggle('board',tab===3||tab===6)
  if(tab===5)return renderGauge()
  if(tab===3)return teams()
  if(tab===4)return savedTeams()
  if(tab===6)return showSolos()
  if(tab===7)return showCommunity()
  if(tab===8)return showHistory()
  if(tab===10)return showAutos()
  const terms=$('#search').value.toLowerCase().trim().split(/\s+/)
  if(tab===1)return renderEggs(terms)
  const role=$('#role').value,type=$('#pairType').value
  const assigned=allocatedTeams(),usage=$('#usage').value
  let source=catalog.pairs
  if(tab===2){
    const arena=$('#arenaView').value
    source=arena==='rotation'
      ?state.rotation.map(name=>catalog.bosses.find(b=>b.name===name)).filter(Boolean)
      :catalog.bosses.filter(b=>!arena||b.name===arena)
  }
  const rows=tab===2?source:source.filter(x=>{
    if(tab===0&&(!isOwned(x)||!matchesUsage(allocationStatus(assigned.get(allocationId(x))),usage)))return false
    return matchesPair(x,role,type,terms)
  })
  if(tab===0)rows.sort(rosterOrder)
  $('#heading').innerHTML='<h2>'+[roster?'My roster':'All sync pairs','Eggmons','Legendary Arenas'][tab]+'</h2><small>'+rows.length+(rows.length===1?' result':' results')+'</small>'
  if(tab===0)rosterButton()
  function card(x){
    if(x.bars)return '<button class="card legendaryArena">'+
      '<span class="arenaTitle">'+arenaSprite(x.name)+'<b>'+esc(x.name)+'</b><span aria-hidden="true">↗</span></span>'+
      '<small>Weakness by bar</small><span class="barTypes">'+x.bars.map(b=>tag(b.weakness)).join(' ')+'</span></button>'
    const team=assigned.get(allocationId(x))
    const profile=portrait(x)+'<b>'+esc(x.name)+'</b>'
    if(!team)return '<button class="card">'+profile+'</button>'
    return '<section class="card assignedCard '+(team.status===2?'usedPair':'plannedPair')+'">'+
      '<button class="rosterProfile">'+profile+'</button>'+
      arenaShortcut(x,team)+'</section>'
  }
  const list=$('#list')
  const unfiltered=tab===0&&!$('#search').value&&!role&&!type&&!usage
  const depth=unfiltered?Number(history.state?.rosterDepth||savedView?.depth)||0:0
  stopRoster=pairList(list,rows,card,(b,x)=>{(b.querySelector('.rosterProfile')||b).onclick=()=>details(x)},{
    depth,all:tab!==0,empty:'No matching pairs.',
    onAppend:unfiltered?offset=>{
      try{history.replaceState({...history.state,rosterDepth:offset},'')}catch{ /* Optional scroll restoration. */ }
    }:null
  })
}
