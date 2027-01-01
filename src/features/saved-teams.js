function savedTeams(){
  setup()
  $('#myTeams').setAttribute('aria-pressed',String(!viewingShared))
  $('#viewShared').setAttribute('aria-pressed',String(viewingShared))
  if(viewingShared)return showShared()
  $('#heading').innerHTML='<h2>Saved Teams</h2>'
  if(new Set(state.library.map(teamIdentity)).size<state.library.length){
    $('#heading').insertAdjacentHTML('beforeend','<small>Older duplicate teams found. Both versions will be included in the CSV.</small>')
  }
  savedDraft??={...newTeam(bosses.includes(state.rotation[active])?state.rotation[active]:state.rotation.find(b=>bosses.includes(b))||bosses[0]),members:{},status:1}
  applyTargetOrder(savedDraft)
  const builder=document.createElement('div')
  builder.id='savedBuilder'
  $('#tools').before(builder)
  syncCards(builder,[{key:savedDraft,html:battle(savedDraft)}],(el,t)=>bindTeam(el,t,true))
  const refresh=()=>displaySaved($('#list'),$('#search'))
  if(!$('#libraryFilters')){
    $('#tools').insertAdjacentHTML('beforeend','<select id="libraryFilters" aria-label="Filter saved teams by arena"></select>')
    $('#tools').insertAdjacentHTML('beforeend','<div id="savedUsage"><label class="markUsed"><input type="checkbox" id="unplannedOnly"> Unplanned only</label></div>')
    const filter=$('#unplannedOnly')
    try{filter.checked=sessionStorage.getItem('savedUnplanned')==='1'}catch{}
    filter.onchange=()=>{
      try{sessionStorage.setItem('savedUnplanned',filter.checked?'1':'0')}catch{}
      refresh()
    }
    arenaFilters($('#libraryFilters'),refresh)
  }else refresh()
}
function chooseSaved(t){
  openEditor('<h2>Load saved team</h2><div class="pickerBody"><p>The loaded team will face '+arenaName(t.boss)+'.</p><input type="search" maxlength="50" id="savedSearch" placeholder="Search saved teams" aria-label="Search saved teams"><select id="loadFilters" aria-label="Filter saved teams by arena"></select><div id="savedChoices"></div></div>')
  const search=$('#savedSearch')
  const refresh=()=>displaySaved($('#savedChoices'),search,t)
  search.oninput=searchHandler(refresh)
  arenaFilters($('#loadFilters'),refresh)
}
