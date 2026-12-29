function saveToLibrary(t,existing=false,source="editor"){
  if(!t.keys.some(Boolean))return
  const title=existing?t.title:t.boss+' · '+t.keys.filter(Boolean).map(k=>byKey.get(k)?.data?.trainerName||byKey.get(k)?.species||'Pair').join(' / ')
  if(source!=="editor")return commit(structuredClone(t))
  openEditor('<h2>'+(existing?'Edit saved team':'Save team')+'</h2><p>'+esc(savedSummary(t))+'</p>'+
    '<form>'+
    linkFields(t,'saved')+
    '<label>Notes<textarea maxlength="500" id="savedNote">'+esc(t.note||'')+'</textarea></label>'+
    '<button class="primary">Save team</button></form>')
  attachFields()
  $('article form').onsubmit=async e=>{
    e.preventDefault()
    const copy=structuredClone(t)
    copy.note=$('#savedNote').value
    for(const k of ['Grids','Reference'])copy[k]=normalizeTeamLink($('#saved'+k).value)
    await commit(copy)
  }
  async function commit(copy){
    delete copy.customRank
    copy.title=existing?title:title.slice(0,120)
    copy.status=1
    compactTargets(copy)
    const index=state.library.findIndex(row=>teamIdentity(row)===teamIdentity(copy))
    if(!existing&&index>=0&&!await ask('This team is already saved for '+copy.boss+'. Replace “'+state.library[index].title+'” including its links and notes?','Replace'))return
    if((existing||index>=0)&&!checkpoint('saved team replacement'))return
    const library=state.library.slice()
    const replace=existing?library.indexOf(t):index
    if(replace>=0)library[replace]=copy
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
