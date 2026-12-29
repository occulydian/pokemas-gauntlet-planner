function displaySaved(container,search,into){
  const hidden=hiddenControls(container,'hiddenTeams','teams',()=>displaySaved(container,search,into))
  const arena=$(into?'#loadFilters':'#libraryFilters').value
  const terms=communityText(search.value.trim()).split(/\s+/)
  const rows=state.library.filter(t=>!hidden.ids.has(savedId(t))&&(arena==='rotation'?state.rotation.includes(t.boss):!arena||arena===t.boss)&&terms.every(q=>communityText(into?[t.title,t.boss,t.note,savedSummary(t)].join(' '):savedSummary(t)).includes(q)))
  if(into)rows.sort((a,b)=>Number(b.boss===into.boss)-Number(a.boss===into.boss))
  container.innerHTML='<section class="team savedCard"></section>'.repeat(rows.length)||
    (state.library.length?'<p>No matching teams.</p>':'<p>Choose Save team on a populated battle in Teams to keep a copy here.</p>')
  hidden.mount()
  const bind=foldControls(container,into?'load':'saved')
  container.querySelectorAll('.savedCard').forEach((card,i)=>{
    const t=rows[i]
    foldTeam(bind,card,t,el=>{
      el.innerHTML=savedCard(t,into)
      el.querySelector('.applySaved').onclick=()=>loadTeam(t,into)
      if(into)return
      attachQuickLinks(el,()=>saveToLibrary(t,true))
      const share=el.querySelector('.shareSaved')
      if(share)share.onclick=()=>shareDuo(t)
      el.querySelector('.hideSaved').onclick=()=>hidden.hide(savedId(t))
      el.querySelector('.editSaved').onclick=()=>saveToLibrary(t,true)
      el.querySelector('.deleteSaved').onclick=async()=>{
        if(!await ask('Delete “'+t.title+'” from Saved Teams? Active battles will stay unchanged.','Delete'))return
        if(!checkpoint('saved team deletion','undo'))return
        if(commitPlan({library:state.library.filter(row=>row!==t)}))render()
      }
    })
  })
}
