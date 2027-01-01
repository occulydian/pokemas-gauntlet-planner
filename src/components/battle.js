function focusBoss(name){
  if(!state.rotation.includes(name))state.rotation[active]=name
  active=state.rotation.indexOf(name)
}
const options=(items,value)=>items.map(n=>'<option '+(n===value?'selected':'')+'>'+esc(n)+'</option>').join('')
function slot(t,j){
  const key=t.keys[j],x=byKey.get(key)
  if(!x)return '<button class="slot vacant" aria-label="Add target '+t.targets[j]+'"><span>＋</span>Target '+t.targets[j]+'</button>'
  const m=t.members[key]||{},v=ratingFor(x)
  if(!isOwned(x))return '<button class="slot vacant">Outside roster<br>Replace</button>'
  const level=x.species?null:m.level||v?.level
  const unlocked=(m.exr??v?.role)&&x.data?.syncPairRoleEX
  const title=x.name+(level?' · '+levelLabel(level):'')+((m.ex??(v?.stars===6))?' · EX':'')+(unlocked?' · EX Role '+unlocked:'')
  return '<button class="slot" title="'+esc(title)+'" aria-label="Target '+t.targets[j]+': '+esc(title)+'">'+
    '<span class="badge">'+t.targets[j]+'</span>'+portrait(x,level,unlocked,m.ex)+
    '</button>'
}
function removePair(t,j){
  if(state.teams.includes(t)&&!checkpoint('pair removal','undo'))return
  delete t.members[t.keys[j]]
  t.keys[j]=null
  if(state.teams.includes(t))compactTargets(t)
  if(!t.keys.some(Boolean)){
    t.status=1
    state.teams=state.teams.filter(team=>team!==t)
  }
  finish()
}
function slotBox(t,j){
  const key=t.keys[j]
  if(!key)return slot(t,j)
  const label=byKey.get(key)?.name||'target '+t.targets[j]
  return '<div class="slotBox">'+slot(t,j)+
    '<button class="swapPair" data-slot="'+j+'" aria-pressed="false" aria-label="Swap '+esc(label)+' at target '+t.targets[j]+'" title="Swap positions">'+
    '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8h17l-4-4M21 16H4l4 4"/></svg></button>'+
    '<button class="dropPair" data-slot="'+j+'" aria-label="Remove '+esc(label)+'"></button></div>'
}
const editIcon='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">'+
    '<path d="M3 21l5-1L21 7a2 2 0 0 0 0-3l-1-1a2 2 0 0 0-3 0L4 16zM14 6l4 4"/></svg>'
const notepadIcon='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="16" height="18" rx="2"/><path d="M8 2v4m8-4v4M8 11h8m-8 4h8m-8 4h4"/></svg>'
// Individual exceptions follow the team through sorting without changing plan data.
let teamExceptions=new WeakSet()
function teamNoteButton(t){
  return '<button class="teamNotes'+(t.note?.trim()?'':' emptyNote')+'" aria-haspopup="dialog" aria-label="'+(t.note?.trim()?'View team notes':'Add team notes')+'">'+notepadIcon+'</button>'
}
function battle(t,i){
  const creating=i===undefined
  const populated=t.keys.some(Boolean)
  const collapsible=!creating&&populated
  const library=t===savedDraft
  const compact=creating?foldedDrafts.has(library?'library':t.boss):collapsible&&((state.collapseTeams===false)===teamExceptions.has(t))
  const kind=creating?'newTeam':'battle'
  const attrs=creating?'aria-label="New team for '+esc(t.boss)+'"':'data-row="'+i+'"'
  const start='<section class="teamCard '+kind+(t.status===2?' complete':'')+'" '+attrs+'>'
  const names=collapsible?esc(savedSummary(t)):''
  const drag=collapsible&&!(state.completionOrder&&t.status===2)&&state.teamSort==='custom'&&!state.teamStatus&&!$('#search').value.trim()?'<button class="dragTeam" aria-label="Reorder '+names+'" title="Drag or use arrow keys"><svg aria-hidden="true" width="12" height="20" viewBox="0 0 12 20" fill="currentColor"><circle cx="3" cy="3" r="1.8"/><circle cx="9" cy="3" r="1.8"/><circle cx="3" cy="10" r="1.8"/><circle cx="9" cy="10" r="1.8"/><circle cx="3" cy="17" r="1.8"/><circle cx="9" cy="17" r="1.8"/></svg></button>':''
  const completed=creating?'':'<label class="markUsed"><input type="checkbox" '+(t.status===2?'checked ':'')+(populated?'':'disabled')+'> Completed</label>'
  const number=state.completionOrder&&t.status===2&&collapsible?
    '<label class="clearNumber">#<input class="finishOrder" maxlength="4" inputmode="numeric" enterkeyhint="done" aria-label="Clear number for '+names+'" value="'+(t.finishOrder||'')+'"></label>':''
  const used=compact&&number?'<div class="finishControl">'+completed+number+'</div>':completed
  const arrow=compact?'':disclosureArrow
  const heading=collapsible?
    '<button class="teamToggle" aria-expanded="'+!compact+'" aria-label="'+(compact?'Expand ':'Collapse ')+names+'">'+
    arrow+
    (number&&!compact?'':'<span>'+(compact?compactTeam(t):statusLabel(t))+'</span>')+'</button>':
    creating?'<button class="teamToggle" aria-expanded="'+!compact+'">'+arrow+'<span>'+(library?'New saved team':'New team')+'</span></button>':'<strong>Draft</strong>'
  if(compact){
    const row='<div class="compactRow">'+heading+'</div>'
    return start+drag+(creating?row:'<div class="collapsedTeam">'+row+used+'</div>')+'</section>'
  }
  return start+drag+'<div class="run">'+heading+number+
    (creating?'':'<button class="saveTeam" '+(populated?'':'disabled')+'>Save team</button>')+
    teamNoteButton(t)+
    '<button class="edit" aria-label="'+(creating?'Edit new team':'Edit team '+names)+'">'+
    editIcon+'</button></div>'+
    (library?'<div class="draftArena"><span>'+arenaSprite(t.boss)+'</span><select id="savedArena" aria-label="Saved team arena">'+options([...bosses].sort(),t.boss)+'</select></div>':'')+
    '<div class="slots">'+targets.map((_,j)=>slotBox(t,j)).join('')+'</div>'+
    '<div class="links"><div class="battleTools">'+quickLinks(t)+'</div>'+
    (library?'':creating?'<button class="loadSaved">Load saved</button>':used)+'</div>'+
    (creating?'<button class="saveTeam" '+(populated?'':'disabled')+'><span aria-hidden="true">＋</span> '+(library?'Save team':'Add team')+'</button>':'')+'</section>'
}
