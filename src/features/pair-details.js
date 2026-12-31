function stats(obj){
  const names={hp:'HP',sp_attack:'Sp. Atk',sp_defense:'Sp. Def'}
  return Object.entries(obj).map(([key,value])=>{
    const label=names[key]??key.split('_').map(word=>word[0].toUpperCase()+word.slice(1)).join(' ')
    return tag(label+' '+value)
  }).join(' ')
}
function details(x){
  const editable=x.data&&!state.planAll&&state.roster
  let html
  if(x.bars){
    html='<h2>'+arenaName(x.name)+'</h2><h3>Sync Move</h3>'+tag(x.sync_move.type+' · '+x.sync_move.category+' · '+x.sync_move.power+' BP')
    html+='<h3>Condition Mitigation</h3>'+stats(x.condition_mitigation)+'<h3>Stat Mitigation</h3>'+stats(x.stat_mitigation)
    for(const r of x.special_rules)html+='<p>'+esc(r.filter(Boolean).join('  '))+'</p>'
    for(const s of x.sides)html+='<details><summary>'+esc(s.name)+' · Weak to '+esc(s.weakness)+'</summary>'+stats(s.stats)+'<p>'+stats(s.condition_mitigation)+'</p>'+stats(s.stat_mitigation)+'</details>'
    for(const b of x.bars){
      html+='<details '+(b.number===1?'open':'')+'><summary>Bar '+b.number+' · '+b.stats.hp.toLocaleString()+' HP · Weak to '+esc(b.weakness)+'</summary>'+stats(b.stats)+'<p>'+esc(b.turn_order||'')+'</p>'
      for(const [name,p] of Object.entries(b.patterns)){
        html+='<h3>'+esc(name)+'</h3><ul>'+p.skills.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ul>'
        for(const [k,v] of Object.entries({'Opening':p.start,'Moves':p.moves,'Half HP':p.half_hp,'Following Moves':p.moves_after_half}))if(v)html+='<b>'+k+'</b><p>'+esc(v)+'</p>'
      }
      html+='</details>'
    }
    html+='<a href="'+esc(x.source)+'" target="_blank" rel="noopener">Source Spreadsheet ↗</a>'
  }else{
    html='<h2 class="pairTitle">'+esc(x.name)+'</h2>'+(editable?ownershipFields(x,true):portrait(x))
  }
  openEditor(html)
  if(editable)bindOwnership(x,()=>modal.close())
}
$('#credits').onclick=()=>{menu.open=false;openEditor($('#creditText').innerHTML)}
$('#close').onclick=()=>modal.close()
