// Include newly catalogued pairs in portable backups, even on older offline installs.
function setRosterPair(x,rating){
  state.roster[x.key]=rating
  if(!originalKeys.has(x.key)){
    state.extraCards??=[]
    if(!state.extraCards.some(data=>data.dexNumber+'|'+data.pokemonNumber===x.key))state.extraCards.push(x.data)
  }
}
function startAllPairs(){
  const entries=catalog.pairs.map(x=>[x,ratingFor(x)])
  state.roster={}
  for(const [x,rating] of entries)setRosterPair(x,rating)
}
function rosterButton(egg=false){
  const button=document.createElement('button')
  button.id='editRoster'
  button.textContent='Edit roster'
  button.onclick=()=>manageRoster(egg)
  $('#heading').append(button)
}
function manageRoster(egg,adding=false,query='',depth=0){
  const kind=egg?'eggRoster':'roster',label=egg?'Eggmon roles':'sync pairs'
  const catalogRows=egg?catalog.eggs:catalog.pairs
  if(!state[kind]){
    openEditor('<h2>Start a roster</h2><p>All '+label+' are currently available. Keep them all or start empty and add only what you own. Teams stay in place, including pairs outside your roster.</p>'+
      '<p>You can also import a collection from Sync Pairs Tracker. Local edits stay in this browser. Use Menu → Import / Export → Export backup CSV to back them up.</p>'+
      '<div class="savedActions"><button id="keepRoster">Keep all</button><button id="emptyRoster">Start empty</button></div>')
    function start(empty){
      if(!checkpoint('starting a roster'))return
      if(empty)state[kind]={}
      else if(egg)state.eggRoster=Object.fromEntries(catalogRows.map(x=>[x.id,true]))
      else startAllPairs()
      save();render();manageRoster(egg,empty)
    }
    $('#keepRoster').onclick=()=>start(false)
    $('#emptyRoster').onclick=()=>start(true)
    return
  }
  openEditor('<h2>'+(egg?'Edit Eggmon roster':'Edit roster')+'</h2>'+
    '<div class="rosterTools"><input id="rosterQuery" type="search" aria-label="Search '+label+'" placeholder="Search '+label+'">'+
    '<button id="rosterMode">'+(adding?'Owned':egg?'Add role':'Add pair')+'</button></div>'+
    '<small id="rosterCount" role="status"></small><div class="pickerBody" id="rosterRows"></div>')
  const input=$('#rosterQuery'),list=$('#rosterRows')
  input.value=query
  $('#rosterMode').onclick=()=>manageRoster(egg,!adding)
  function draw(scroll=0){
    const terms=input.value.trim().toLowerCase().split(/\s+/)
    const rows=catalogRows.filter(x=>{
      if(isOwned(x)===adding)return false
      const hay=(x.name+' '+x.role+' '+(x.type||'')).toLowerCase()
      return terms.every(word=>hay.includes(word))
    }).sort((a,b)=>a.name.localeCompare(b.name))
    $('#rosterCount').textContent=(adding?'Available to add':'Owned')+' · '+rows.length
    list.replaceChildren()
    if(!rows.length)list.textContent=input.value?'No matches.':adding?'All '+label+' are in your roster.':'No '+label+' yet.'
    const more=document.createElement('button')
    more.textContent='Show more'
    let offset=0
    function append(size){
      more.remove()
      for(const x of rows.slice(offset,offset+size)){
        const button=document.createElement('button')
        button.className='rosterRow'
        const v=ratingFor(x)
        button.innerHTML=portrait(x)+'<span>'+esc(x.name)+(v?'<small>'+esc([levelLabel(v.level),investment(x),v.role?'EX Role':''].filter(Boolean).join(' · '))+'</small>':'')+'</span>'
        button.onclick=()=>{
          const top=list.scrollTop
          editOwnership(x,()=>manageRoster(egg,adding,input.value,top))
        }
        list.append(button)
        offset++
      }
      if(offset<rows.length)list.append(more)
    }
    more.onclick=()=>append(40)
    append(40+Math.ceil(scroll/44))
    list.scrollTop=scroll
  }
  input.oninput=searchHandler(()=>draw())
  draw(depth)
}
function changedRating(x,level,ex,role){
  const prev=ratingFor(x)??{stars:Number(x.data.syncPairRarity),energy:0}
  const stars=ex?6:Math.min(5,prev.stars)
  const next={...prev,level:Number(level),stars,role:Number(ex&&role)}
  if(prev.raw){
    const fields=prev.raw.split('|')
    fields[0]=String(next.level-1)
    fields[4]=String(next.role)
    if(stars!==prev.stars){
      const images=x.data.images
      const original=images[Number(fields[1])]
      const target=original?.replace(/_(?:[1-5]|EX)\.png$/,ex?'_EX.png':'_5.png')
      const index=images.indexOf(target)
      if(index<0){delete next.raw;return next}
      fields[1]=String(index)
    }
    next.raw=fields.join('|')
  }
  return next
}
function editOwnership(x,back){
  const egg=!!x.species,kind=egg?'eggRoster':'roster',owned=isOwned(x)
  const v=ratingFor(x)
  const canEX=x.data?.images.some(path=>path.endsWith('_EX.png'))||v?.stars===6
  openEditor('<h2>'+esc(x.name)+'</h2><div class="ownership">'+portrait(x)+
    (egg?'<p>Ownership applies to this role and its linked evolutions.</p>':
    '<label>Move level <select id="ownedLevel">'+Array.from({length:10},(_,i)=>'<option value="'+(i+1)+'">'+levelLabel(i+1)+'</option>').join('')+'</select></label>'+
    (canEX?'<label><input type="checkbox" id="ownedEX"> EX</label>':'')+
    (canEX&&x.data.syncPairRoleEX?'<label><input type="checkbox" id="ownedRole"> EX Role · '+esc(x.data.syncPairRoleEX)+'</label>':''))+
    '<p>Changes stay in this browser. Use Menu → Import / Export → Export backup CSV to back up your roster.</p>'+
    '<div class="savedActions"><button id="ownedBack">Back</button>'+
    (owned?'<button id="ownedRemove">Remove</button>':'')+
    (egg&&owned?'':'<button class="primary" id="ownedSave">'+(owned?'Save changes':'Add to roster')+'</button>')+'</div></div>')
  $('#ownedBack').onclick=back
  const level=$('#ownedLevel'),ex=$('#ownedEX'),role=$('#ownedRole')
  const value=()=>changedRating(x,level.value,!!ex?.checked,!!role?.checked)
  if(!egg){
    level.value=v?.level||1
    if(ex)ex.checked=v?.stars===6
    if(role)role.checked=!!v?.role
    $('.ownership').onchange=e=>{
      if(e.target===role&&role.checked)ex.checked=true
      if(e.target===ex&&!ex.checked&&role)role.checked=false
      const r=value()
      $('.ownership .face').outerHTML=portrait(x,r.level,r.role,r.stars===6,r)
    }
  }
  function commit(remove){
    const roster=state[kind]
    if(remove){
      if(!checkpoint('roster removal'))return
      if(egg)for(const variant of catalog.eggs)if(variant.id===x.id)delete roster[variant.key]
      delete roster[egg?x.id:x.key]
    }else if(egg)roster[x.id]=true
    else setRosterPair(x,value())
    save();render();back()
    const count=$('#rosterCount')
    if(count)count.textContent=(remove?'Removed':owned?'Updated':'Added')+' · '+count.textContent
  }
  if(owned)$('#ownedRemove').onclick=async()=>{
    if(await ask('Remove '+x.name+' from your roster? Active and saved teams will keep this selection, marked outside your roster.','Remove'))commit(true)
  }
  if($('#ownedSave'))$('#ownedSave').onclick=()=>commit(false)
}
