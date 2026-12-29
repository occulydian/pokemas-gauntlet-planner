function exportStreak(){
  const entries=state.teams.map((t,i)=>({t,i,size:t.keys.filter(Boolean).length})).filter(e=>e.size).sort(compareTeams)
  const arenas=[...new Set([...state.rotation.filter(b=>b!=='Unassigned'),...entries.map(e=>e.t.boss)])]
  if(!entries.length)return openEditor('<h2>Export streak PNG</h2><p>Add a team first.</p>')
  openEditor('<h2>Export streak PNG</h2>'+
    '<p><label><input type="checkbox" id="pngDone"> Completed teams only</label></p>'+
    '<div hidden><label>Images per arena group <select id="pngCount"></select></label></div>'+
    '<div id="pngPages" class="recovery"></div><div id="pngResult" aria-live="polite"></div>')
  const count=$('#pngCount'),done=$('#pngDone'),nav=$('#pngPages'),result=$('#pngResult')
  let generation=0,url
  function release(){
    generation++
    if(url)URL.revokeObjectURL(url)
    url=null
  }
  modal.addEventListener('close',release,{once:true})
  async function render(part=0){
    release()
    const token=generation
    const valid=()=>token===generation&&modal.open&&result.isConnected
    const groups=arenas.map(boss=>({
      boss,teams:entries.map(e=>e.t).filter(t=>t.boss===boss&&(!done.checked||t.status===2))
    }))
    const busiest=Math.max(0,...groups.map(c=>c.teams.length))
    const maximum=Math.max(1,Math.ceil(busiest/50))
    count.closest('div').hidden=maximum===1
    if(count.options.length!==maximum){
      const selected=Math.min(maximum,Number(count.value)||1)
      count.replaceChildren(...Array.from({length:maximum},(_,i)=>new Option(i+1,i+1)))
      count.value=selected
    }
    // Keep portraits readable by paging extra arenas in groups of three.
    nav.replaceChildren()
    if(!busiest){result.textContent='No completed teams.';return}
    const pageList=[]
    for(let i=0;i<groups.length;i+=3){
      const band=groups.slice(i,i+3)
      const splits=Math.min(Number(count.value),Math.max(...band.map(c=>c.teams.length)))
      for(let segment=0;segment<splits;segment++)pageList.push({band,splits,segment})
    }
    const pages=pageList.length,{band,splits,segment}=pageList[part]
    // Give earlier pages one extra team when an arena doesn't divide evenly.
    const columns=band.map(c=>{
      const size=Math.floor(c.teams.length/splits),extra=c.teams.length%splits
      const start=segment*size+Math.min(segment,extra)
      const slice=c.teams.slice(start,start+size+(segment<extra?1:0))
      const across=Math.max(1,Math.min(4,Math.ceil(c.teams.length/(splits*25))))
      return {...c,slice,across}
    })
    if(pages>1){
      nav.innerHTML='<button>Previous</button> '+(part+1)+' / '+pages+' <button>Next</button>'
      nav.firstChild.disabled=part===0
      nav.lastChild.disabled=part===pages-1
      nav.firstChild.onclick=()=>render(part-1)
      nav.lastChild.onclick=()=>render(part+1)
    }
    result.textContent='Preparing portraits…'
    try{
      const blob=await streakImage(columns,part,pages,valid,groups)
      if(!valid())return
      if(!blob)throw Error('PNG unavailable')
      url=URL.createObjectURL(blob)
      const link=document.createElement('a'),preview=new Image()
      link.href=preview.src=url
      const name=(state.playerName||'').trim()
      link.download=[name?name+"'s":'','Gauntlet-Streak',pages>1?part+1:''].filter(Boolean).join('-').replace(/[\\/:*?"|]/g,'_')+'.png'
      link.textContent=pages>1?'Download PNG · Page '+(part+1):'Download PNG'
      preview.alt='Streak preview'
      preview.style.cssText='display:block;width:100%;margin-top:16px'
      result.replaceChildren(link,preview)
    }catch{
      if(!valid())return
      result.innerHTML='<p>Could not create the PNG. Check your connection and try again.</p><button>Retry</button>'
      result.lastChild.onclick=()=>render(part)
    }
  }
  count.onchange=done.onchange=()=>render()
  render()
}
