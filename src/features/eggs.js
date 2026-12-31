const eggChoice=new Map()
function eggCard(family,variants,selected,team){
  const card=document.createElement('section')
  const assigned=team&&variants.find(v=>team.keys.includes(v.key))
  card.className='card egg'+(team?(team.status===2?' usedPair':' plannedPair'):'')
  let expanded=false
  card.onclick=event=>{
    if(event.target.closest('.swap,.arenaShortcut'))return
    expanded=!expanded
    card.querySelector('.eggToggle').setAttribute('aria-expanded',expanded)
    card.querySelector('.roles').hidden=!expanded
  }
  function roleLabel(v){
    const owned=isOwned(v)
    const label=v.role+' · '+(owned?'Owned':'Unowned')
    return '<span class="'+(owned?'owned':'unowned')+'" aria-label="'+esc(label)+'">'+esc(v.role)+'</span>'
  }
  function show(x){
    const roles=variants.filter(v=>v.species===x.species)
    const others=variants.filter(v=>v.species!==x.species&&isOwned(v))
    const alternate=others.find(v=>v.role===x.role)||others[0]
    const toggle=alternate?'<button class="swap" title="Switch to '+esc(alternate.species)+'" aria-label="Switch to '+esc(alternate.species)+'">⇄<span> '+esc(alternate.species)+'</span></button>':''
    card.innerHTML='<div class="line"><div class="eggSwitch">'+portrait(x)+toggle+'</div>'+
      '<button class="eggToggle" aria-expanded="'+expanded+'" aria-label="'+esc(x.species)+' roles"><b>'+esc(x.species)+'</b>'+
        (state.eggRoster&&x.species!==family?'<small>'+roles.filter(isOwned).map(v=>esc(v.role)).join(' · ')+'</small>':'')+'</button>'+
      (assigned?arenaShortcut(assigned,team):'')+'</div>'+
      '<div class="roles" '+(expanded?'':'hidden ')+'role="group" aria-label="'+esc(x.species)+' roles">'+roles.map(roleLabel).join('')+'</div>'
    if(alternate)card.querySelector('.swap').onclick=()=>{
      eggChoice.set(family,alternate)
      show(alternate)
      card.querySelector('.swap').focus({preventScroll:true})
    }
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
    // Tracker lists the same form aliases on every stage. Prefer the actual species.
    const owned=variants.filter(isOwned)
    const direct=owned.filter(x=>terms.every(t=>searchText(x).includes(t)))
    const matches=direct.length?direct:owned.filter(x=>{
      const aliases=x.forms.filter(name=>!variants.some(v=>v.species===name))
      const hay=[x.name,...aliases].join(' ').toLowerCase()
      return terms.every(t=>hay.includes(t))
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
