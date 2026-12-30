function validOrder(order){
  return Array.isArray(order)&&order.length===3&&targets.every(n=>order.includes(n))
}
function validRotation(rotation){
  return Array.isArray(rotation)&&rotation.length===3&&
    rotation.every((b,i)=>b==='Unassigned'||(bosses.includes(b)&&rotation.indexOf(b)===i))
}
function newTeam(boss){
  return {boss,keys:[null,null,null],targets:[...(state.defaultTargets??targets)]}
}
function renderCommander(){
  const button=$('#commander'),slot=$('#commanderSlot')
  button.hidden=!state.showCommander
  if(button.hidden)return
  const pair=byKey.get(state.commanderKey)
  const selected=pair?.data?pair:null
  button.setAttribute('aria-label',selected?'Change Gauntlet Commander, '+selected.name:'Choose Gauntlet Commander')
  // Use roster rarity and artwork without move level or EX role overlays.
  const art=selected?portrait(selected,0,false):''
  if(slot.commanderArt===art)return
  slot.commanderArt=art
  slot.className=selected?'commanderArt':'commanderEmpty'
  slot.innerHTML=selected?art:'+'
}
$('#commander').onclick=()=>{
  openEditor('<h2>Gauntlet Commander</h2>'+
    (state.commanderKey?'<button class="destructive" id="removeCommander">Remove commander</button>':'')+
    '<input type="search" maxlength="50" id="commanderSearch" placeholder="Search trainers or Pokémon" aria-label="Search trainers or Pokémon">'+
    '<div id="commanderChoices"></div><button id="commanderMore" hidden>Show more</button>')
  const search=$('#commanderSearch'),choices=$('#commanderChoices'),more=$('#commanderMore')
  const pairs=[...catalog.pairs].sort((a,b)=>a.name.localeCompare(b.name))
  let results,index
  function select(key){
    state.commanderKey=key
    save();renderCommander();modal.close()
  }
  function append(){
    const batch=results.slice(index,index+40)
    index+=batch.length
    choices.insertAdjacentHTML('beforeend',batch.map(pair=>
      '<button data-key="'+esc(pair.key)+'" aria-pressed="'+(pair.key===state.commanderKey)+'">'+
      portrait(pair,0,false)+'<span>'+esc(pair.name)+'</span></button>').join(''))
    more.hidden=index>=results.length
  }
  function filter(){
    const terms=search.value.toLowerCase().trim().split(/\s+/)
    results=pairs.filter(pair=>terms.every(term=>pair.name.toLowerCase().includes(term)))
    index=0
    choices.textContent=results.length?'':'No matching sync pairs.'
    append()
  }
  choices.onclick=e=>{
    const button=e.target.closest('button[data-key]')
    if(button)select(button.dataset.key)
  }
  if($('#removeCommander'))$('#removeCommander').onclick=()=>select(null)
  more.onclick=append
  search.oninput=searchHandler(filter)
  filter()
}
