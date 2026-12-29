function stats(obj){
  return Object.entries(obj).map(([k,v])=>tag(k.replaceAll('_',' ')+' '+v)).join(' ')
}
function details(x){
  let html='<h2>'+esc(x.species||x.name)+'</h2>'
  if(x.bars){
    html+='<h3>Sync Move</h3>'+tag(x.sync_move.type+' · '+x.sync_move.category+' · '+x.sync_move.power+' BP')
    html+='<h3>Condition Mitigation</h3>'+stats(x.condition_mitigation)+'<h3>Stat Mitigation</h3>'+stats(x.stat_mitigation)
    for(const r of x.special_rules)html+='<p>'+esc(r.filter(Boolean).join('  '))+'</p>'
    for(const s of x.sides)html+='<details><summary>'+esc(s.name)+' · Weak to '+esc(s.weakness)+'</summary>'+stats(s.stats)+'<p>'+stats(s.condition_mitigation)+'</p>'+stats(s.stat_mitigation)+'</details>'
    for(const b of x.bars){
      html+='<details '+(b.number===1?'open':'')+'><summary>Bar '+b.number+' · '+b.stats.hp.toLocaleString()+' HP · Weak to '+esc(b.weakness)+'</summary>'+stats(b.stats)+'<p>'+esc(b.turn_order||'')+'</p>'
      for(const [name,p] of Object.entries(b.patterns)){
        html+='<h3>'+esc(name)+'</h3><ul>'+p.skills.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'
        for(const [k,v] of Object.entries({'Opening':p.start,'Moves':p.moves,'Half HP':p.half_hp,'Following moves':p.moves_after_half}))if(v)html+='<b>'+k+'</b><p>'+esc(v)+'</p>'
      }
      html+='</details>'
    }
    html+='<a href="'+esc(x.source)+'" target="_blank" rel="noopener">Source spreadsheet ↗</a>'
  }else{
    html+=portrait(x)+(investment(x)?' '+tag(investment(x),true):'')
    if(x.data){
      const p=x.data
      html+='<h3>Weak to '+esc(p.pokemonWeak)+'</h3><p>EX Role · '+esc(p.syncPairRoleEX||'None')+'</p><p>'+esc(p.syncPairRegion)+' · '+esc(p.syncPairAcquisition)+'</p><p>'+esc((p.themes||[]).join(' · '))+'</p><p>'+(p.tags||[]).map(t=>tag(t)).join(' ')+'</p><p>Tracker key · '+esc(x.key)+'</p><a target="_blank" rel="noopener" href="https://scipocketex.com/en/detail.html?id='+encodeURIComponent(x.id)+'">Moves, passives and grid on PokéMas Lab ↗</a>'
    }else{
      html+='<p>'+tag(x.role)+' '+(x.type?tag(x.type):'')+' '+(x.weakness?tag('Weak to '+x.weakness):'')+'</p>'
      if(x.moves)html+='<h3>Moves</h3><p>'+esc(x.moves.join(' · '))+'</p><p>Sync move · '+esc(x.sync)+'</p><h3>Passives</h3>'+
        x.passives.map(p=>'<p><b>'+esc(p.name)+'</b> — '+esc(p.effect)+'</p>').join('')+
        '<a href="https://bulbapedia.bulbagarden.net/wiki/Egg_Pok%C3%A9mon_(Masters)" target="_blank" rel="noopener">Egg data ↗</a>'
      else html+='<p>Move data pending for this variant.</p>'
    }
    if(state[x.species?'eggRoster':'roster'])html+='<p><button id="editOwned">'+(isOwned(x)?'Edit roster entry':'Add to roster')+'</button></p>'
    html+=!isOwned(x)?'<p>Outside your roster.</p>':assignments().has(allocationId(x))?'<p>Already assigned to a team.</p>':'<div><button id="add" class="primary">Add to team</button></div>'
  }
  $('article').innerHTML=html
  if($('#editOwned'))$('#editOwned').onclick=()=>editOwnership(x,()=>modal.close())
  if($('#add'))$('#add').onclick=()=>{
    $('article').innerHTML='<h2>Assign '+esc(x.name)+'</h2>'+state.teams.map((t,i)=>t.boss!=='Unassigned'&&state.rotation.includes(t.boss)&&t.keys.filter(Boolean).length<3?'<button data-team="'+i+'">Team '+(i+1)+' · '+esc(t.boss)+'</button>':'').join(' ')+
      (state.rotation[active]==='Unassigned'?'<p>Choose an arena in Teams to create a new team.</p>':' <button class="primary" data-team="'+state.teams.length+'">New team</button>')
    document.querySelectorAll('[data-team]').forEach(btn=>btn.onclick=()=>{
      const i=+btn.dataset.team
      if(!state.teams[i])state.teams.push(newTeam(state.rotation[active]))
      assignPair(i,x.key);modal.close();switchTab(3)
    })
  }
  modal.showModal();modal.scrollTop=0
}
$('#credits').onclick=()=>{menu.open=false;openEditor($('#creditText').innerHTML)}
$('#close').onclick=()=>modal.close()
