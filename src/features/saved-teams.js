function savedTeams(){
  setup()
  $('#myTeams').setAttribute('aria-pressed',String(!viewingShared))
  $('#viewShared').setAttribute('aria-pressed',String(viewingShared))
  if(viewingShared)return showShared()
  $('#heading').innerHTML='<h2>Saved Teams</h2><button id="chooseBattle" class="positive">Save from plan</button>'
  if(new Set(state.library.map(teamIdentity)).size<state.library.length){
    $('#heading').insertAdjacentHTML('beforeend','<small>Older duplicate teams found. Both versions will be included in the CSV.</small>')
  }
  $('#chooseBattle').onclick=()=>{
    const rows=state.teams.filter(t=>t.keys.some(Boolean))
    const groups=new Map()
    rows.forEach((t,i)=>{
      if(!groups.has(t.boss))groups.set(t.boss,[])
      groups.get(t.boss).push('<div class="sourceEntry" data-index="'+i+'"></div>')
    })
    const sections=Array.from(groups,([boss,buttons])=>
      '<section class="sourceArena"><h3>'+esc(boss)+'</h3>'+buttons.join('')+'</section>')
    const select='<select id="sourceFilter" aria-label="Filter plan by arena"><option value="">All arenas</option>'+options([...groups.keys()])+'</select>'
    openEditor('<h2>Save from plan</h2><div class="pickerBody">'+(sections.length?select+sections.join(''):'<p>Add pairs to a team first.</p>')+'</div>')
    if(sections.length)$('#sourceFilter').onchange=e=>{
      for(const section of document.querySelectorAll('.sourceArena'))
        section.hidden=!!e.target.value&&section.querySelector('h3').textContent!==e.target.value
    }
    if(sections.length){
      const bind=foldControls($('.pickerBody'),'source')
      document.querySelectorAll('.sourceEntry').forEach(card=>{
        const t=rows[card.dataset.index]
        const toggle=document.createElement('button')
        toggle.className='teamToggle listToggle'
        toggle.setAttribute('aria-label',savedSummary(t))
        const action=document.createElement('button')
        action.className='saveSource positive'
        action.textContent='Save team'
        action.onclick=async()=>{
          action.disabled=true
          if(await saveToLibrary(t,false,"plan"))action.textContent='Saved'
          else action.disabled=false
        }
        card.append(toggle,action)
        bind(card,savedId(t),toggle,folded=>{
          toggle.innerHTML=disclosureArrow+(folded?'<span>'+compactTeam(t)+'</span>':
            '<span class="sourceTeam">'+portraitSlots(t)+'</span>')
          action.hidden=folded
        })
      })
    }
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
  openEditor('<h2>Load saved team</h2><div class="pickerBody"><p>The loaded team will face '+esc(t.boss)+'.</p><input type="search" maxlength="50" id="savedSearch" placeholder="Search saved teams" aria-label="Search saved teams"><select id="loadFilters" aria-label="Filter saved teams by arena"></select><div id="savedChoices"></div></div>')
  const search=$('#savedSearch')
  const refresh=()=>displaySaved($('#savedChoices'),search,t)
  search.oninput=searchHandler(refresh)
  arenaFilters($('#loadFilters'),refresh)
}
