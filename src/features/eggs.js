const eggChoice=new Map()
function eggCard(family,variants,selected,team){
  const card=document.createElement('section')
  card.className='card egg'
  const assigned=team&&variants.find(v=>team.keys.includes(v.key))
  function roleButton(v,current){
    if(!isOwned(v))return '<button disabled>'+esc(v.role)+'</button>'
    if(assigned?.role===v.role){
      const label=esc(assigned.name+' · '+allocationLabel(team)+' · View team')
      return '<button class="'+(team.status===2?'usedPair':'plannedPair')+'" data-view-team="'+esc(assigned.key)+
        '" aria-label="'+label+'" title="'+label+'"><span>'+esc(v.role)+'</span><small>('+esc(team.boss)+')</small></button>'
    }
    return '<button aria-pressed="'+(v===current)+'">'+esc(v.role)+'</button>'
  }
  function show(x){
    const roles=variants.filter(v=>v.species===x.species)
    const others=variants.filter(v=>v.species!==x.species&&isOwned(v))
    const alternate=others.find(v=>v.role===x.role)||others[0]
    const toggle=alternate?'<button class="swap" aria-label="Switch to '+esc(alternate.species)+'">⇄ '+esc(alternate.species)+'</button>':''
    const controls='<div class="roles" role="group" aria-label="'+esc(x.species)+' role">'+
      roles.map(v=>roleButton(v,x)).join('')+'</div>'
    card.innerHTML='<div class="line">'+portrait(x)+'<b>'+esc(x.species)+'</b>'+toggle+'</div>'+controls
    function choose(next,focus){
      eggChoice.set(family,next)
      show(next)
      card.querySelector(focus).focus({preventScroll:true})
    }
    if(alternate)card.querySelector('.swap').onclick=()=>choose(alternate,'.swap')
    card.querySelectorAll('.roles button').forEach((btn,i)=>{
      if(btn.hasAttribute('aria-pressed'))btn.onclick=()=>choose(roles[i],'.roles [aria-pressed=true]')
    })
  }
  show(selected)
  return card
}
function renderEggs(terms){
  const list=$('#list')
  list.replaceChildren()
  const assigned=allocatedTeams(),usage=$('#usage').value
  for(const [family,variants] of [...eggGroups].sort(([a],[b])=>a.localeCompare(b))){
    const team=assigned.get(allocationId(variants[0]))
    if(!matchesUsage(allocationStatus(team),usage))continue
    variants.sort((a,b)=>['Support','Tech','Strike'].indexOf(a.role)-['Support','Tech','Strike'].indexOf(b.role))
    const matches=variants.filter(x=>{
      const hay=[x.species,...x.forms].join(' ').toLowerCase()
      return isOwned(x)&&terms.every(t=>hay.includes(t))
    })
    if(!matches.length)continue
    const saved=eggChoice.get(family)
    const selected=matches.includes(saved)?saved:matches.find(x=>team?.keys.includes(x.key))||matches.find(x=>x.species===family)||matches[0]
    list.append(eggCard(family,variants,selected,team))
  }
  $('#heading').innerHTML='<h2>Eggmons</h2><small>'+list.childElementCount+(list.childElementCount===1?' result':' results')+'</small>'
  rosterButton(true)
  if(!list.childElementCount)list.innerHTML=terms.some(Boolean)?'<p>No matching Eggmons.</p>':'<p>No Eggmons yet. Choose Edit roster → Add Eggmon.</p>'
}
