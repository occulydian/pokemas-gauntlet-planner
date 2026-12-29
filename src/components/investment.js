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
    trigger.setAttribute('aria-label','Planned move level, '+(value?'':'use roster, ')+levelLabel(value||rosterLevel))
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
      buttons[Math.max(0,Math.min(10,i+step))].focus()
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
function editMember(t,j){
  const k=t.keys[j],x=byKey.get(k),v=ratingFor(x),m=t.members[k]||{}
  const canEX=x.data?.images.some(path=>path.endsWith('_EX.png'))
  const plannedEX=m.ex??(v?.stars===6)
  openEditor(portrait(x,m.level||v?.level,m.exr??v?.role,plannedEX)+'<h2>'+esc(x.name)+'</h2>'+(x.species&&x.moves?'<p>'+esc(x.moves.join(' · '))+'</p><p>'+esc(x.passives.map(p=>p.name).join(' · '))+'</p>':'')+(investment(x,false)?'<p>'+esc(investment(x,false))+'</p>':'')+
    (x.species?'':'<p>Changes apply only to this team unless you update your roster.</p>'+levelPicker(v?.level||1,m.level||''))+
    (canEX?'<label><input id="ex" type="checkbox" '+(plannedEX?'checked':'')+'> Plan EX</label>':'')+
    (x.data?.syncPairRoleEX?'<label><input id="exr" type="checkbox" '+((m.exr??v?.role)?'checked':'')+'> Plan EX Role · '+esc(x.data.syncPairRoleEX)+'</label>':'')+
    (x.data?'<label><input type="checkbox" id="updateRoster"> Also update my roster</label>':'')+
    '<label>Target <select id="target">'+options([1,2,3],t.targets[j])+'</select></label>'+
    '<button class="primary">Save</button> <button id="replace">Replace</button> <button id="remove">Remove</button>')
  const level=$('#level'),ex=$('#ex'),exr=$('#exr')
  function preview(){
    $('article .face').outerHTML=portrait(x,level?.value||v?.level,exr?.checked??false,ex?.checked)
  }
  if(level)bindLevelPicker(level,v?.level||1,m.level||'',preview)
  if(ex)ex.onchange=()=>{
    if($('#updateRoster').checked&&!ex.checked&&exr)exr.checked=false
    preview()
  }
  if(exr)exr.onchange=()=>{
    if($('#updateRoster').checked&&exr.checked&&ex)ex.checked=true
    preview()
  }
  if(ex&&exr)$('#updateRoster').onchange=e=>{
    if(e.target.checked&&exr.checked){
      ex.checked=true
      preview()
    }
  }
  $('#remove').onclick=()=>removePair(t,j)
  $('#replace').onclick=()=>picker(t,j)
  $('article .primary').onclick=async()=>{
    if($('#updateRoster')?.checked){
      if(!state.roster){
        if(!await ask('Start a local roster with all current sync pairs at base investment and this pair at the selected investment?','Start roster'))return
        startAllPairs()
      }
      setRosterPair(x,changedRating(x,level.value||v?.level||1,!!ex?.checked,!!exr?.checked))
    }
    if(level)t.members[k]={level:level.value,ex:ex?.checked??false,exr:exr?.checked??false}
    const dest=t.targets.indexOf(Number($('#target').value))
    ;[t.keys[j],t.keys[dest]]=[t.keys[dest],t.keys[j]]
    if(state.teams.includes(t))compactTargets(t)
    finish()
  }
}
