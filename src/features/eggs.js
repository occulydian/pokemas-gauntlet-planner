function renderEggs(terms){
  const list=$('#list')
  list.replaceChildren()
  const cards=[]
  for(const variants of eggGroups.values()){
    // Linked evolutions share an ownership ID. Keep independently owned forms separate.
    const groups=new Map()
    for(const x of variants.filter(isOwned)){
      const names=variants.filter(v=>v.id===x.id).map(v=>v.species)
      const name=names.join(' / ')
      if(!groups.has(name))groups.set(name,{name,x,roles:new Set()})
      groups.get(name).roles.add(x.role)
    }
    for(const entry of groups.values()){
      const hay=[entry.name,...entry.x.forms].join(' ').toLowerCase()
      if(terms.every(t=>hay.includes(t)))cards.push(entry)
    }
  }
  for(const {name,x,roles} of cards.sort((a,b)=>a.name.localeCompare(b.name))){
    const card=document.createElement('section')
    card.className='card egg'
    const labels=['Support','Tech','Strike'].filter(role=>roles.has(role))
    card.innerHTML=portrait(x)+'<span><b>'+esc(name)+'</b><br><small>'+labels.join(' · ')+'</small></span>'
    list.append(card)
  }
  $('#heading').innerHTML='<h2>Eggmons</h2><small>'+cards.length+(cards.length===1?' result':' results')+'</small>'
  rosterButton(true)
  if(!cards.length)list.innerHTML=terms.some(Boolean)?'<p>No matching Eggmons.</p>':'<p>No owned roles yet. Choose Edit roster to add a role.</p>'
}
