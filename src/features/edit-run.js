function editRun(t){
  const creating=t===savedDraft||newTeams[t.boss]===t
  openEditor('<h2>'+(creating?'Edit new team':'Edit team')+'</h2><form>'+
    (creating?'':'<label>Arena<select id="opponent">'+options([...new Set(state.rotation)].filter(b=>b!=='Unassigned'||b===t.boss),t.boss)+'</select></label>')+
    linkFields(t)+
    '<label>Notes<textarea maxlength="500" id="note">'+esc(t.note||'')+'</textarea></label>'+
    '<button class="primary">Save changes</button> <button type="button" class="destructive" id="delete">'+(creating?'Clear draft':'Delete team')+'</button></form>')
  attachFields()
  $('#delete').onclick=async()=>{
    if(creating){
      if(!await ask('Clear the new team for '+t.boss+'?','Clear'))return
      if(t===savedDraft)savedDraft={...newTeam(t.boss),members:{},status:1}
      else delete newTeams[t.boss]
    }else{
      if(!await ask('Delete this team from the plan for '+t.boss+'? Saved teams will stay unchanged.','Delete')||!checkpoint('team deletion','undo'))return
      state.teams.splice(state.teams.indexOf(t),1)
    }
    finish()
  }
  $('article form').onsubmit=e=>{
    e.preventDefault()
    for(const k of linkNames)t[k]=normalizeTeamLink($('#'+k).value)
    t.note=$('#note').value
    if(!creating)t.boss=$('#opponent').value
    if(t!==savedDraft)focusBoss(t.boss)
    finish()
  }
}
