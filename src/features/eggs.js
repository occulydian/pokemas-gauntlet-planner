function eggCard(family,variants,selected,assigned){
  const card=document.createElement('section')
  card.className='card egg'
  function show(x){
    const roles=variants.filter(v=>v.species===x.species)
    const alternate=variants.find(v=>v.species!==x.species&&v.role===x.role)
    const toggle=alternate?'<button class="swap" aria-label="Switch to '+esc(alternate.species)+'">⇄ '+esc(alternate.species)+'</button>':''
    const controls=
      '<div class="roles" role="group" aria-label="'+esc(x.species)+' role">'+roles.map(v=>
      '<button '+(isOwned(v)?'':'disabled ')+'aria-pressed="'+(v===x&&isOwned(v))+'">'+roleName(v)+'</button>').join('')+'</div>'
    card.innerHTML='<div class="line">'+portrait(x)+'<b>'+esc(x.species)+'</b>'+toggle+'</div>'+controls+
      '<button class="inspect">'+(assigned.has(allocationId(x))?'In team · ':'')+'View</button>'
    function choose(next,focus){
      eggChoice.set(family,next)
      show(next)
      card.querySelector(focus).focus({preventScroll:true})
    }
    if(alternate)card.querySelector('.swap').onclick=()=>choose(alternate,'.swap')
    card.querySelectorAll('.roles button').forEach((btn,i)=>{
      btn.onclick=()=>choose(roles[i],'.roles [aria-pressed=true]')
    })
    card.querySelector('.inspect').onclick=()=>details(x)
  }
  show(selected)
  return card
}
function renderEggs(terms){
  const assigned=assignments(), list=$('#list')
  list.replaceChildren()
  for(const [family,variants] of [...eggGroups].sort(([a],[b])=>a.localeCompare(b))){
    variants.sort((a,b)=>['Support','Tech','Strike'].indexOf(a.role)-['Support','Tech','Strike'].indexOf(b.role))
    const matches=variants.filter(x=>{
      const hay=[x.species,...x.forms].join(' ').toLowerCase()
      return terms.every(t=>hay.includes(t))
    })
    if(!matches.length)continue
    const saved=eggChoice.get(family)
    const selected=matches.includes(saved)&&isOwned(saved)?saved:matches.find(x=>x.species===family&&isOwned(x))||matches.find(isOwned)||matches[0]
    list.append(eggCard(family,variants,selected,assigned))
  }
  $('#heading').innerHTML='<h2>Egg Pokémon</h2><small>'+list.childElementCount+' results</small>'
  rosterButton(true)
  if(!list.childElementCount)list.textContent='No matches. Try a different search.'
}
