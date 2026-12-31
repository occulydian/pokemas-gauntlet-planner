function picker(t,j,onPick){
  const libraryPicker=!!onPick||t===savedDraft
  if(!onPick&&t.boss==='Unassigned')return notify('Assign an arena in Edit team first.')
  const usageFilter=libraryPicker?'':'<select id="pickUsage" aria-label="Pair usage">'+usageOptions+'</select>'
  openEditor('<h2>'+esc(t.boss)+' · Target '+t.targets[j]+'</h2><div class="pickerBody"><input type="search" maxlength="50" id="find" placeholder="Search trainers or Pokémon" aria-label="Find a pair"><div class="pairFilters"><select id="pickRole" aria-label="Role"></select><select id="pickType" aria-label="Type"></select>'+usageFilter+'</div><select id="pickSource" aria-label="Pair source"><option value="">All sources</option><option value="egg">Eggmons</option><option value="trainer">Sync pairs</option></select><div class="pairSort" id="pickSort"></div><div id="choices"></div></div>')
  if(!onPick&&t.keys[j]&&!isOwned(byKey.get(t.keys[j]))){
    $('.pickerBody').insertAdjacentHTML('afterbegin','<button class="destructive" id="clearSlot">Remove unavailable pair</button>')
    $('#clearSlot').onclick=()=>removePair(t,j)
  }
  // A replacement releases only this slot's family, never another slot's allocation.
  const current=byKey.get(t.keys[j])
  const taken=libraryPicker?new Map():allocatedTeams(t)
  t.keys.forEach((key,index)=>{
    if(index===j&&current?.species)return
    const id=allocationId(byKey.get(key))
    if(id&&taken.get(id)?.status!==2)taken.set(id,t)
  })
  const teamFor=x=>x===current?t:taken.get(allocationId(x))
  const statusFor=x=>allocationStatus(teamFor(x))
  const available=[...catalog.pairs.filter(isOwned),...catalog.eggs]
  const pickOrder=pairSorter($('#pickSort'),filter,pickerSort)
  pairFilters($('#pickRole'),$('#pickType'),available)
  const selects=[$('#pickRole'),$('#pickType'),$('#pickUsage'),$('#pickSource')].filter(Boolean)
  for(const select of selects){
    const previous=state.pickerFilters?.[select.id]
    if(previous==='unallocated')select.value='available'
    else if(previous&&Array.from(select.options).some(option=>option.value===previous))select.value=previous
    select.onchange=()=>{
      state.pickerFilters={...state.pickerFilters,[select.id]:select.value}
      save()
      filter()
    }
  }
  function filter(){
    const terms=$('#find').value.toLowerCase().trim().split(/\s+/)
    const role=$('#pickRole').value,type=$('#pickType').value
    const usage=$('#pickUsage')?.value
    const source=$('#pickSource').value
    const matches=available.filter(x=>(!source||Boolean(x.species)===(source==='egg'))&&
      (usage!=='available'||isOwned(x))&&matchesUsage(statusFor(x),usage)&&matchesPair(x,role,type,terms))
    matches.sort(pickOrder)
    function choice(x){
      const status=statusFor(x)
      const meta=[x.species?(isOwned(x)?'Eggmon':'Not owned'):'',status&&!libraryPicker?allocationLabel(teamFor(x)):status,investment(x,false)].filter(Boolean).join(' · ')
      return '<button'+(!isOwned(x)?' disabled class="notOwned"':status?' disabled':'')+(!isOwned(x)?'':status==='Used'?' class="usedPair"':status?' class="plannedPair"':'')+'>'+portrait(x)+'<span>'+esc(x.name)+(meta?'<br><small>'+esc(meta)+'</small>':'')+'</span></button>'
    }
    stopPairPicker()
    stopPicker=pairList($('#choices'),matches,choice,(b,x)=>b.onclick=()=>{
      if(!isOwned(x)||statusFor(x))return
      if(onPick)return onPick(x)
      while(t.keys.length<=j)t.keys.push(null)
      if(t.keys[j]&&state.teams.includes(t)&&!checkpoint('pair replacement'))return
      if(t.keys[j])delete t.members[t.keys[j]]
      t.keys[j]=x.key
      if(state.teams.includes(t))compactTargets(t)
      finish()
    },{root:$('#choices').closest('.pickerBody')})
  }
  $('#find').oninput=searchHandler(filter)
  filter();$('#find').focus()
}
