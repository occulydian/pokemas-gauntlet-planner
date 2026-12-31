function portraitSlots(t){
  return t.targets.map((rank,j)=>{
    const key=t.keys[j],x=byKey.get(key),m=t.members[key]
    return '<span class="slot"><span class="badge">'+rank+'</span>'+
      (x?portrait(x,m?.level||ratingFor(x)?.level,m?.exr??ratingFor(x)?.role,m?.ex):'<span class="vacant"></span>')+'</span>'
  }).join('')
}
function portraitBox(rank,label,content,slot,remove='',usage,key){
  const text=esc(label+(usage?' · Already '+usage.toLowerCase():''))
  const tint=usage?' data-usage="'+usage+'"':''
  if(slot!==undefined)return '<span class="slotBox"><button class="slot"'+tint+' data-saved-slot="'+slot+'" aria-haspopup="dialog" aria-label="Edit '+text+'" title="'+text+'">'+
    '<span class="badge">'+rank+'</span>'+content+'</button>'+remove+'</span>'
  const action=usage&&key
  const tagName=action?'button':'span'
  const attrs=action?' type="button" data-show-allocation="'+esc(key)+'" aria-haspopup="dialog"':' role="img"'
  return '<span class="slotBox"><'+tagName+' class="slot"'+tint+attrs+' title="'+text+'" aria-label="'+text+'">'+
    '<span class="badge">'+rank+'</span>'+content+'</'+tagName+'></span>'
}
function savedInvestmentLabel(x,level,ex,role){
  return [level?levelLabel(level):'Investment unavailable',ex?'EX':'',role&&x.data.syncPairRoleEX?'EX Role':''].filter(Boolean).join(' · ')
}
function savedUnits(t,shared=false,mode='view',taken){
  return '<div class="slots">'+t.targets.map((rank,j)=>{
    const key=t.keys[j],x=byKey.get(key),m=t.members[key]||{}
    const remove=mode==='editor'&&key?'<button type="button" class="dropPair" data-slot="'+j+'" aria-label="Remove '+esc(x?.name||'target '+rank)+'"></button>':''
    if(!x&&mode==='editor')return '<span class="slotBox"><button class="slot vacant" data-saved-slot="'+j+'" aria-haspopup="dialog">'+
      (key?'Unavailable pair<br>Replace':'<span>＋</span>Target '+rank)+'</button>'+remove+'</span>'
    if(!x)return '<span class="slot vacant">'+(key?'Unavailable pair':'Target '+rank)+'</span>'
    const rating=shared?{stars:m.ex?6:Number(x.data?.syncPairRarity)}:ratingFor(x)
    const level=x.species?null:m.level||rating?.level,role=m.exr??rating?.role
    const investment=x.species?'Eggmon · '+x.role:
      savedInvestmentLabel(x,level,m.ex??(rating?.stars===6),role)
    return portraitBox(rank,'Target '+rank+': '+x.name+' · '+investment,portrait(x,level,role,m.ex,rating),mode==='view'?undefined:j,remove,taken?.get(allocationId(x)),shared?key:null)
  }).join('')+'</div>'
}
function savedLinks(t,links){
  return '<div class="links savedLinks">'+links+(t.note?.trim()?
    '<button class="teamNotes" aria-label="Team notes" aria-expanded="false">'+notepadIcon+'</button>':'')+'</div>'
}
// Each list has one saved default. Row overrides last through filtering and sorting.
// Preserve the original stored collapse flags. Only explicit false means expanded.
const listOverrides=new Map()
const disclosureArrow='<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5 3l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
function foldControls(container,section){
  if(!listOverrides.has(section))listOverrides.set(section,new Set())
  const exceptions=listOverrides.get(section)
  const updates=[]
  const label=document.createElement('label')
  label.className='markUsed foldControl'
  label.innerHTML='<input type="checkbox"> Expand all'
  const box=label.firstElementChild
  box.checked=state.collapsedLists?.[section]===false
  box.dataset.list=section
  box.onchange=()=>{
    state.collapsedLists={...state.collapsedLists,[section]:!box.checked}
    exceptions.clear()
    save()
    updates.forEach(update=>update())
  }
  container.prepend(label)
  return (card,key,button,draw)=>{
    function update(){
      const folded=box.checked===exceptions.has(key)
      card.classList.toggle('folded',folded)
      button.setAttribute('aria-expanded',String(!folded))
      draw(folded)
    }
    button.onclick=()=>{
      if(!exceptions.delete(key))exceptions.add(key)
      update()
    }
    updates.push(update)
    update()
  }
}
function compactPairs(units,uncertain=false){
  const unknown=uncertain||units.some((_,i)=>!units.some(u=>u.rank===i+1))
  // Vertical summaries always follow target order, independent of portrait positions.
  const ordered=unknown?units:units.slice().sort((a,b)=>a.rank-b.rank)
  return ordered.map(({name,rank})=>'<span class="pairLine">'+
    (units.length===1?'<span aria-hidden="true"></span>':
      unknown?'<span class="targetRank unknown" aria-hidden="true">•</span>':
      '<span class="targetRank" aria-label="Target '+rank+'">'+rank+'</span>')+
    '<span>'+esc(name)+'</span></span>').join('')
}
function compactTeam(t){
  return compactPairs(t.keys.flatMap((key,i)=>key?[{name:byKey.get(key)?.name||'Unavailable pair',rank:t.targets?.[i]}]:[]),
    t.note?.split(' · ').includes('Target order uncertain'))
}
function foldTeam(bind,card,t,draw,summary=t.boss,scope=""){
  const toggle=document.createElement('button')
  toggle.className='teamToggle listToggle'
  const body=document.createElement('div')
  const header=document.createElement('div')
  const personal=card.classList.contains('myTeam')
  const arenaCard=!scope
  const separateActions=arenaCard&&!personal
  card.classList.toggle('arenaCard',arenaCard)
  const arena=arenaCard?'<b class="clearArena">'+compactArena(summary)+'</b>':''
  if(scope)toggle.setAttribute('aria-label',summary+' · '+savedSummary(t))
  header.append(toggle)
  body.className='savedBody'
  card.append(header,body)
  bind(card,scope||savedId(t),toggle,folded=>{
    const showNames=folded||separateActions
    header.className=showNames?'line':'run'
    header.replaceChildren(toggle)
    const detail=showNames?compactTeam(t):''
    toggle.innerHTML=arena+(folded&&arenaCard?'':disclosureArrow)+(detail?'<span>'+detail+'</span>':'')
    body.replaceChildren()
    if(folded)return
    draw(body)
    const actions=separateActions?document.createElement('div'):header
    if(separateActions){
      actions.className='run'
      body.prepend(actions)
    }
    const status=body.querySelector('.sharedStatus')
    if(status)actions.append(status)
    const apply=body.querySelector('.applySaved')
    if(apply&&!personal){apply.classList.add('saveTeam');actions.append(apply)}
    const edit=body.querySelector('.editSaved')
    if(edit){
      edit.classList.add('edit')
      edit.setAttribute('aria-label',scope?'Edit history team':'Edit saved team')
      edit.innerHTML=editIcon
      actions.append(edit)
    }
    const notes=body.querySelector('.teamNotes')
    if(personal)header.insertBefore(notes,edit)
    if(notes)notes.onclick=()=>{
      if(personal&&!t.note?.trim()){
        edit.click()
        $('#savedNote').focus({preventScroll:true})
        return
      }
      if(!card.closest('dialog'))return openEditor('<p class="note">'+esc(t.note)+'</p>')
      const existing=body.querySelector('.note')
      if(existing)existing.remove()
      else notes.parentElement.insertAdjacentHTML('afterend','<p class="note">'+esc(t.note)+'</p>')
      notes.setAttribute('aria-expanded',String(!existing))
    }
  })
}
function savedCard(t,into,taken,archived=false){
  const {reason:blocked,warning:message}=loadIssues(t,into,taken)
  const warning=message?'<small>'+esc(message)+'</small>':''
  const apply='<button class="applySaved'+(into?' positive':' planAction')+'" '+(blocked?'disabled':'')+'>'+(into?'Load':'Add to plan')+'</button>'
  if(into){
    const links=linkNames.filter(k=>t[k]).map(k=>'<a href="'+esc(t[k])+'" target="_blank" rel="noopener noreferrer">'+teamLinkLabel(t,k)+' ↗</a>').join(' ')
    return savedUnits(t,false,'view',taken)+savedLinks(t,links)+warning+apply
  }
  const inRotation=t.boss!=='Unassigned'&&state.rotation.includes(t.boss)
  const actions=archived?'':'<div class="savedActions">'+
    (bosses.includes(t.boss)?'<button class="shareSaved">Share clear</button>':'')+
    '<button class="hideSaved">Hide</button><button class="deleteSaved destructive">Delete</button></div>'
  const canPlan=!archived||inRotation
  return savedUnits(t,archived,'card',canPlan?taken:null)+
    '<div class="links">'+quickLinks(t)+(canPlan?apply:'')+'</div>'+(canPlan?warning:'')+
    actions+teamNoteButton(t)+'<button class="editSaved">Edit</button>'
}
