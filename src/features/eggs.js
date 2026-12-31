const eggChoice=new Map()
function eggCard(family,variants,selected,team){
  const card=document.createElement('section')
  card.className='card egg'
  function show(x){
    const roles=variants.filter(v=>v.species===x.species)
    const others=variants.filter(v=>v.species!==x.species&&isOwned(v))
    const alternate=others.find(v=>v.role===x.role)||others[0]
    const toggle=alternate?'<button class="swap" aria-label="Switch to '+esc(alternate.species)+'">⇄ '+esc(alternate.species)+'</button>':''
    const controls=
      '<div class="roles" role="group" aria-label="'+esc(x.species)+' role">'+roles.map(v=>
      '<button '+(isOwned(v)?'':'disabled ')+'aria-pressed="'+(v===x&&isOwned(v))+'">'+esc(v.role)+'</button>').join('')+'</div>'
    card.innerHTML='<div class="line">'+portrait(x)+'<b>'+esc(x.species)+'</b>'+toggle+'</div>'+controls+allocationButton(x,team)
    function choose(next,focus){
      eggChoice.set(family,next)
      show(next)
      card.querySelector(focus).focus({preventScroll:true})
    }
    if(alternate)card.querySelector('.swap').onclick=()=>choose(alternate,'.swap')
    card.querySelectorAll('.roles button').forEach((btn,i)=>{
      btn.onclick=()=>choose(roles[i],'.roles [aria-pressed=true]')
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
    const selected=matches.includes(saved)?saved:matches.find(x=>x.species===family)||matches[0]
    list.append(eggCard(family,variants,selected,team))
  }
  $('#heading').innerHTML='<h2>Eggmons</h2><small>'+list.childElementCount+(list.childElementCount===1?' result':' results')+'</small>'
  rosterButton(true)
  if(!list.childElementCount)list.innerHTML=terms.some(Boolean)?'<p>No matching Eggmons.</p>':'<p>No Eggmons yet. Choose Edit roster → Add Eggmon.</p>'
}
