// A roster refresh copies current values once. Missing pairs keep their recorded investment.
function savedRosterInvestment(key){
  const v=state.roster?.[key]
  if(!v||!byKey.get(key)?.data)return null
  return {level:String(v.level),ex:v.stars===6,exr:Boolean(v.role)}
}
function replaceSavedTeam(original,copy){
  const identity=teamIdentity(copy)
  if(identity!==teamIdentity(original)&&state.library.some(row=>row!==original&&teamIdentity(row)===identity)){
    storageWarning('This lineup is already saved for '+copy.boss+'. Choose another pair.')
    return false
  }
  if(original.title===defaultSavedTitle(original))copy.title=defaultSavedTitle(copy)
  const index=state.library.indexOf(original)
  if(index<0||!checkpoint('saved team replacement'))return false
  const library=state.library.slice()
  library[index]=copy
  if(!commitPlan({library}))return false
  // A lineup edit changes the key used to remember expanded cards.
  const overrides=listOverrides.get('saved')
  if(overrides&&savedId(original)!==savedId(copy)){
    overrides.delete(savedId(original))
    if(state.collapsedLists?.saved===false)overrides.delete(savedId(copy))
    else overrides.add(savedId(copy))
  }
  modal.close()
  render()
  return true
}
function defaultSavedTitle(t){
  return (t.boss+' · '+t.keys.filter(Boolean).map(k=>byKey.get(k)?.data?.trainerName||byKey.get(k)?.species||'Pair').join(' / ')).slice(0,120)
}
function changeSavedSlot(copy,j,x){
  delete copy.members[copy.keys[j]]
  copy.keys[j]=x?.key??null
  compactTargets(copy)
  const investment=x&&savedRosterInvestment(x.key)
  if(investment)copy.members[x.key]=investment
}
function setSavedPair(t,j,x){
  const copy=structuredClone(t)
  changeSavedSlot(copy,j,x)
  replaceSavedTeam(t,copy)
}
// Keep the form nodes and their unsaved values while the picker uses the dialog.
function pickSavedSlot(draft,j,redraw){
  const article=$('article'),nodes=[...article.childNodes],scroll=modal.scrollTop
  function back(x){
    stopPairPicker()
    article.replaceChildren(...nodes)
    if(x!==undefined)changeSavedSlot(draft,j,x)
    redraw()
    modal.scrollTop=scroll
    $('.savedPreview [data-saved-slot="'+j+'"]').focus({preventScroll:true})
  }
  picker(draft,j,back)
  $('.pickerBody').insertAdjacentHTML('afterbegin','<button id="backToTeam">Back to team</button>')
  $('#backToTeam').onclick=()=>back()
}
function saveToLibrary(t,existing=false,source="editor"){
  if(!t.keys.some(Boolean))return
  const title=existing?t.title:defaultSavedTitle(t)
  if(source!=="editor")return commit(structuredClone(t))
  const copy=structuredClone(t)
  let refresh=false
  openEditor('<h2>'+(existing?'Edit saved team':'Save team')+'</h2>'+
    (existing?'<div class="savedCard savedPreview"></div>':'<p>'+esc(savedSummary(t))+'</p>')+
    '<form>'+
    (existing?'<button type="button" id="refreshSaved">Update from roster</button><p id="refreshSummary" role="status"></p>':'')+
    linkFields(t,'saved')+
    '<label>Notes<textarea maxlength="500" id="savedNote">'+esc(t.note||'')+'</textarea></label>'+
    '<button class="primary">Save team</button></form>')
  attachFields()
  if(existing){
    const preview=$('.savedPreview'),update=$('#refreshSaved'),summary=$('#refreshSummary')
    function redraw(){
      const keys=copy.keys.filter(key=>byKey.get(key)?.data)
      const available=keys.filter(savedRosterInvestment)
      if(refresh)for(const key of available)copy.members[key]=savedRosterInvestment(key)
      preview.innerHTML=savedUnits(copy,false,'editor')
      $('article form .primary').disabled=!copy.keys.some(Boolean)
      update.hidden=!keys.length
      update.disabled=refresh||!available.length
      summary.textContent=!copy.keys.some(Boolean)?'Add a pair before saving.':
        !keys.length?'':!available.length?'No matching roster investments available.':
        !refresh?'Only pairs in your roster will be updated when you save.':
        keys.map(key=>{
          const m=savedRosterInvestment(key)
          const value=m?[levelLabel(m.level),m.ex?'EX':'',m.exr?'EX Role':''].filter(Boolean).join(' · '):'Unchanged'
          return byKey.get(key).name+' — '+value
        }).join('\n')
    }
    preview.onclick=e=>{
      const remove=e.target.closest('.dropPair')
      if(remove){
        const j=Number(remove.dataset.slot)
        changeSavedSlot(copy,j,null)
        redraw()
        preview.querySelector('[data-saved-slot="'+j+'"]').focus({preventScroll:true})
        return
      }
      const slot=e.target.closest('[data-saved-slot]')
      if(slot)pickSavedSlot(copy,Number(slot.dataset.savedSlot),redraw)
    }
    update.onclick=()=>{refresh=true;redraw()}
    redraw()
  }
  $('article form').onsubmit=async e=>{
    e.preventDefault()
    if(!copy.keys.some(Boolean))return
    copy.note=$('#savedNote').value
    for(const k of ['Grids','Reference'])copy[k]=normalizeTeamLink($('#saved'+k).value)
    if(existing)return replaceSavedTeam(t,copy)
    await commit(copy)
  }
  async function commit(copy){
    delete copy.customRank
    copy.title=existing?title:title.slice(0,120)
    copy.status=1
    compactTargets(copy)
    const index=state.library.findIndex(row=>teamIdentity(row)===teamIdentity(copy))
    if(index>=0&&!await ask('This team is already saved for '+copy.boss+'. Replace “'+state.library[index].title+'” including its links and notes?','Replace'))return
    if(index>=0&&!checkpoint('saved team replacement'))return
    const library=state.library.slice()
    if(index>=0)library[index]=copy
    else library.push(copy)
    const id=savedId(copy)
    const hiddenTeams=(state.hiddenTeams||[]).filter(key=>key!==id)
    if(!commitPlan({library,hiddenTeams}))return false
    if(source==="draft")savedDraft={...newTeam(copy.boss),members:{},status:1}
    if(source==="plan"){
      displaySaved($('#list'),$('#search'))
      return true
    }
    modal.close()
    render()
    return true
  }
}
function loadBlocker(t,except,taken=assignments(except)){
  if((except??t).boss==='Unassigned')return 'Choose an arena in Teams first.'
  const reasons=[],planned=[],used=[],missing=[]
  if(!except&&!state.rotation.includes(t.boss))reasons.push('Outside current rotation. Use the arena dropdowns in Teams to add this battle.')
  const local=new Set()
  for(const key of t.keys.filter(Boolean)){
    const x=byKey.get(key)
    if(!isOwned(x)){
      missing.push(x?.name||'Unavailable pair')
      continue
    }
    const id=allocationId(x)
    if(taken.get(id)==='Used')used.push(x.name)
    else if(taken.has(id)||local.has(id))planned.push(x.name)
    else local.add(id)
  }
  if(planned.length)reasons.push('Already planned · '+planned.join(', '))
  if(used.length)reasons.push('Already used · '+used.join(', '))
  if(missing.length)reasons.push('Outside roster · '+missing.join(', '))
  return reasons.join(' · ')
}
async function loadTeam(t,into){
  if(loadBlocker(t,into))return
  if(into&&(into.keys.some(Boolean)||into.note||into.Grids||into.Reference||into.status===2)&&
    !await ask('Replace this battle, links and notes with the saved team? It will be marked Planned.','Replace'))return
  const copy=structuredClone(t)
  compactTargets(copy)
  delete copy.title
  if(into?.customRank!=null)copy.customRank=into.customRank
  copy.status=1
  if(into&&newTeams[into.boss]===into){
    copy.boss=into.boss
    newTeams[copy.boss]=copy
    focusBoss(copy.boss)
    finish()
    return
  }
  if(into){
    if((into.keys.some(Boolean)||into.note||into.Grids||into.Reference)&&!checkpoint('battle replacement'))return
    copy.boss=into.boss
    state.teams[state.teams.indexOf(into)]=copy
    return finish()
  }else state.teams.push(copy)
  focusBoss(copy.boss)
  modal.close()
  save();switchTab(3)
}
