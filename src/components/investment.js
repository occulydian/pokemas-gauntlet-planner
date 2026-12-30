function moveLevelOptions(){
  return Array.from({length:10},(_,i)=>'<option value="'+(i+1)+'">'+levelLabel(i+1)+'</option>').join('')
}
function levelPicker(rosterLevel,planned){
  const choice=n=>'<button type="button" value="'+n+'" aria-pressed="'+(planned===String(n))+'">'+
    moveBadge(n||rosterLevel)+(n?'':'Use roster')+'</button>'
  return '<div class="levelPicker"><div class="levelRow"><span id="levelLabel">Planned move level:</span>'+
    '<button type="button" id="level" aria-expanded="false" aria-controls="levelOptions"></button></div>'+
    '<div id="levelOptions" role="group" aria-labelledby="levelLabel" hidden>'+
    Array.from({length:10},(_,i)=>choice(i+1)).join('')+choice('')+'</div></div>'
}
function bindLevelPicker(trigger,rosterLevel,planned,preview){
  const panel=$('#levelOptions'),buttons=[...panel.children]
  function select(value){
    trigger.value=value
    trigger.innerHTML=moveBadge(value||rosterLevel)
    trigger.setAttribute('aria-label',$('#levelLabel').textContent+' '+(value?'':'use roster, ')+levelLabel(value||rosterLevel))
    for(const button of buttons)button.setAttribute('aria-pressed',String(button.value===value))
  }
  function expand(open){
    panel.hidden=!open
    trigger.setAttribute('aria-expanded',String(open))
    if(open)buttons.find(b=>b.value===trigger.value)?.focus()
  }
  select(planned)
  trigger.onclick=()=>expand(panel.hidden)
  buttons.forEach((button,i)=>{
    button.onclick=()=>{
      select(button.value)
      expand(false)
      trigger.focus()
      preview()
    }
    button.onkeydown=e=>{
      const step={ArrowDown:5,ArrowUp:-5,ArrowLeft:-1,ArrowRight:1}[e.key]
      if(!step)return
      e.preventDefault()
      buttons[Math.max(0,Math.min(buttons.length-1,i+step))].focus()
    }
  })
  const picker=trigger.closest('.levelPicker')
  picker.onkeydown=e=>{
    if(e.key==='Escape'&&!panel.hidden){
      e.preventDefault()
      expand(false)
      trigger.focus()
    }
  }
  picker.onfocusout=e=>{if(e.relatedTarget&&!picker.contains(e.relatedTarget))expand(false)}
}
function editMember(t,j,saved=false){
  const k=t.keys[j],x=byKey.get(k),v=ratingFor(x),m=t.members[k]||{}
  const canEX=x.data?.images.some(path=>path.endsWith('_EX.png'))
  const roster=saved&&savedRosterInvestment(k)
  const initial=m.level||(saved?String(v?.level||1):'')
  const plannedEX=m.ex??(v?.stars===6)
  openEditor(portrait(x,m.level||v?.level,m.exr??v?.role,plannedEX)+'<h2>'+esc(x.name)+'</h2>'+(x.species&&x.moves?'<p>'+esc(x.moves.join(' · '))+'</p><p>'+esc(x.passives.map(p=>p.name).join(' · '))+'</p>':'')+(investment(x,false)?'<p>'+esc(investment(x,false))+'</p>':'')+
    (saved?'<p>Changes apply only to this saved team.</p>':x.species?'':'<p>Changes apply only to this team unless you update your roster.</p>')+
    (x.species?'':saved?
      '<label>Saved move level <select id="savedLevel">'+moveLevelOptions()+'</select></label>':
      levelPicker(v?.level||1,initial))+
    (saved&&x.data?'<button id="useRoster" '+(roster?'':'disabled')+'>Use roster investment</button>'+
      (roster?'':'<small> No roster investment available.</small>'):'')+
    (canEX?'<label><input id="ex" type="checkbox" '+(plannedEX?'checked':'')+'> '+(saved?'EX':'Plan EX')+'</label>':'')+
    (x.data?.syncPairRoleEX?'<label><input id="exr" type="checkbox" '+((m.exr??v?.role)?'checked':'')+'> '+(saved?'EX Role':'Plan EX Role')+' · '+esc(x.data.syncPairRoleEX)+'</label>':'')+
    (x.data&&!saved?'<label><input type="checkbox" id="updateRoster"> Also update my roster</label>':'')+
    '<label>Target <select id="target">'+options(saved?targets.slice(0,t.keys.filter(Boolean).length):targets,t.targets[j])+'</select></label>'+
    '<button class="primary">Save</button>'+(saved?'':' <button id="replace">Replace</button> <button id="remove">Remove</button>'))
  const level=$(saved?'#savedLevel':'#level'),ex=$('#ex'),exr=$('#exr')
  function preview(){
    $('article .face').outerHTML=portrait(x,level?.value||v?.level,exr?.checked??false,ex?.checked)
  }
  if(level&&saved){
    level.value=initial
    level.onchange=preview
  }else if(level)bindLevelPicker(level,v?.level||1,initial,preview)
  if(roster)$('#useRoster').onclick=()=>{
    level.value=roster.level
    if(ex)ex.checked=roster.ex
    if(exr)exr.checked=roster.exr
    preview()
  }
  if(ex)ex.onchange=()=>{
    if($('#updateRoster')?.checked&&!ex.checked&&exr)exr.checked=false
    preview()
  }
  if(exr)exr.onchange=()=>{
    if($('#updateRoster')?.checked&&exr.checked&&ex)ex.checked=true
    preview()
  }
  if(!saved&&ex&&exr)$('#updateRoster').onchange=e=>{
    if(e.target.checked&&exr.checked){
      ex.checked=true
      preview()
    }
  }
  if(!saved){
    $('#remove').onclick=()=>removePair(t,j)
    $('#replace').onclick=()=>picker(t,j)
  }
  $('article .primary').onclick=async()=>{
    if($('#updateRoster')?.checked){
      if(!state.roster){
        if(!await ask('Start a local roster with all current sync pairs at base investment and this pair at the selected investment?','Start roster'))return
        startAllPairs()
      }
      setRosterPair(x,changedRating(x,level.value||v?.level||1,!!ex?.checked,!!exr?.checked))
    }
    const team=saved?structuredClone(t):t
    if(level)team.members[k]={level:level.value,ex:ex?.checked??m.ex??false,exr:exr?.checked??m.exr??false}
    const dest=t.targets.indexOf(Number($('#target').value))
    ;[team.keys[j],team.keys[dest]]=[team.keys[dest],team.keys[j]]
    if(saved)return replaceSavedTeam(t,team)
    if(state.teams.includes(t))compactTargets(t)
    finish()
  }
}
