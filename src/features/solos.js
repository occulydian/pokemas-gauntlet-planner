const soloSheet='https://docs.google.com/spreadsheets/d/1iDfxrZ9AMQCrSaZDuT0yripAln8QH1QQP9r0g56ANhI'
// Arena tabs get seasonal decorations. Use stable sheet IDs, including Latios (0).
const soloTabIds={
  "Tornadus": 683345424,
  "Cresselia": 457679049,
  "Entei": 1068670487,
  "Azelf": 264507450,
  "Cobalion": 1922313200,
  "Latias": 1691684799,
  "Latios": 0,
  "Moltres": 1380605510,
  "Raikou": 509690471,
  "Regirock": 179961838,
  "Registeel": 689476776,
  "Tapu Bulu": 224035199,
  "Terrakion": 640814143,
  "Uxie": 1824130640
}
const soloIndex=new Map(),pendingSolos=new Set(),soloErrors=new Set()
const soloSources={
  'Trainer Lodge Exchange':'Lodge','Battle Points Exchange':'BP',
  'Training Ticket Exchange':'DC','Mix Scout':'Mix','Variety Scout':'Variety',
  'Event Reward':'Event','Gym Scout':'Gym'
}
// The index uses release order for repeated Variety scouts and short costume names.
const soloAliases=new Map([
  ['Ball Guy & Amoonguss','Ball Guy'],
  ['Professor Oak & Mew','Professor Oak'],
  ['Arven & Skwovet','Arven (Academy)'],['Florian & Lechonk','Florian (Academy)'],
  ['Juliana & Chimecho','Juliana (Academy)'],
  ['Lillie (Anniversary 2021) & Lunala','Lillie (Anni 2021)'],
  ['Lillie (Anniversary 2024) & Solgaleo','Lillie (Anni 2024)'],
  ...['Hilbert & Thundurus','Hilda & Tornadus','Ethan & Gyarados','Lance & Charizard','Hop & Zacian']
    .map(name=>[name,name.split(' & ')[0]+' (Variety 2)'])
])
function soloLabel(x){
  if(soloAliases.has(x.name))return soloAliases.get(x.name)
  if(x.name.startsWith('Player &'))return x.trackerName||x.name
  if(x.name==='Victor (Academy) & Urshifu')return 'Victor (Academy) ('+(x.type==='Dark'?'Single':'Rapid')+')'
  const name=(x.trackerName||x.name).split(' & ')[0]
  const source=soloSources[x.data.syncPairAcquisition]
  if(source&&(!name.includes('(')||['Mix','BP','Variety'].includes(source)))return x.data.trainerName+' ('+source+')'
  return name.replace('’',"'").replace('Dojo Uniform','Dojo')
    .replace(/Sygna Suit \((Alt\.|Aura)\)/,'SSA').replace('Sygna Suit (Renegade)','SSR')
    .replace('Sygna Suit (Thunderbolt)','SST').replace('Sygna Suit','SS').replace('Special Costume','SC')
    .replace('Arc Suit','Arc').replace("New Year's",'NY').replace('Anniversary','Anni')
    .replace(/ 20\d\d\)/,')')
}
function soloInvestmentLabel(text){
  return text.replace(/\bEX\s*\+\s*EX\s+Role\b/gi,'EX R')
}
function soloRequirement(cell){
  // No bonus means base energy. Unreadable bonuses rank after known values.
  const text=soloInvestmentLabel(cell).trim().replace(/\s+(?:[1-9]|1\d|20)[/.]20(?=\s|$)/g,'').replace(/\s+/g,' ')
  const m=text.match(/^(10|[1-9])(?: (EX|[345][★*]))?( R)?(?: [+_](\d+E?|\*?E))?$/i)
  if(!m)return null
  const energy=m[4]?parseInt(m[4],10):0
  return {level:+m[1],stars:m[2]?.toUpperCase()==='EX'?6:Number(m[2]?.[0]||0),
    role:Number(Boolean(m[3])),energy:Number.isNaN(energy)?Infinity:energy}
}
function clearLinks(row){
  const links={}
  for(const value of [row[10],row[11]]){
    if(!value)continue
    try{
      const url=new URL(value.trim())
      if(url.protocol!=='https:'||url.username||url.password)continue
      const host=url.hostname.replace(/^www\./,'')
      if(['pomatools.github.io','pomatools.site','pokemon.brybry.ch','stdk12.github.io','ng-pomatools.web.app'].includes(host))links.grid=url.href
      if(['youtu.be','youtube.com','x.com','twitter.com','nicovideo.jp','reddit.com','bilibili.com','vxx.com','fixvx.com','fxx.com'].includes(host))links.video=url.href
    }catch{ /* Ignore malformed sheet links. */ }
  }
  return links
}
function parseSolos(text,boss){
  const rows=quotedRows(text,ok=>{if(!ok)throw Error('Invalid sheet')})
  if(!rows[1]?.[1]?.startsWith(boss+' ')||rows[2]?.[1]!=='Sync Pair'||rows[2][3]!=='Move level & Upgrades')throw Error('Unexpected arena sheet')
  const names=new Map()
  const headers=rows[2].map(v=>v.trim().replace(/\s+/g,' ').toLowerCase())
  const icons=headers.findIndex(h=>h==='difficulty icons'||h==='difficulty')
  const advice=headers.indexOf('requirements and advice to solo')
  for(const row of rows.slice(3)){
    const label=row[1]?.trim()
    const req=soloRequirement(row[3]||'')
    if(!label||!req)continue
    if(!names.has(label))names.set(label,[])
    names.get(label).push({...req,...clearLinks(row),investment:row[3].trim(),
      difficulty:row[icons]?.trim()||'',advice:row[advice]?.trim()||'',
      pairLevel:/^Level\s*#?$/i.test(rows[2][4]?.trim())?row[4]?.trim():''})
  }
  if(!names.size)throw Error('No clears')
  return names
}
function rankClears(rating,clears){
  let best
  for(const clear of clears){
    if(!rating){
      // No roster investment supplied. Prefer the least demanding documented clear.
      if(!best||lowerSoloInvestment(clear,best.clear))best={clear,rank:[clear.level]}
      continue
    }
    const exact=rating.level===clear.level&&rating.stars===(clear.stars||5)&&
      (rating.role||0)===clear.role
    // Prefer owned upgrades, then missing stars, then a locked EX Role.
    // With a locked role, prefer the closest lower move level before a
    // same-level upgrade (e.g. 3 EX prefers 2 EX R over 3 EX R).
    const missingRole=clear.role>(rating.role||0)
    const tier=exact?0:missingRole?(clear.level===rating.level?4:3):clear.stars>rating.stars?2:1
    const rank=[tier,-clear.level,-clear.stars,-clear.role,clear.energy,
      Number(!clear.grid)+Number(!clear.video),Number(!clear.video)]
    const diff=best&&rank.findIndex((v,i)=>v!==best.rank[i])
    if(!best||(diff>=0&&rank[diff]<best.rank[diff]))best={clear,rank}
  }
  return best
}
// Compare against the displayed clear, independent of the player's upgrades.
// A lower move level takes precedence even if the alternative uses EX Role.
function lowerSoloInvestment(candidate,main){
  const powerUps=c=>Number(c.investment.match(/\s(\d+)[/.]20\b/)?.[1]||0)
  const differences=[candidate.level-main.level,(candidate.stars||5)-(main.stars||5),
    candidate.role-main.role,powerUps(candidate)-powerUps(main)]
  for(const difference of differences)if(difference)return difference<0
  return Number.isFinite(main.energy)&&candidate.energy<main.energy
}
function chooseClear(rating,clears){
  // Only move level limits visibility, including alternate level notes.
  if(rating)clears=clears.filter(c=>c.level<=rating.level)
  const level=c=>/^[1-9]\d*$/.test(c.pairLevel)?Number(c.pairLevel):Infinity
  // Keep power-ups in the comparison even when soloRequirement omits them.
  const investment=c=>c.investment.trim().replace(/\s+/g,' ').toUpperCase()
  function preferred(rows){
    const best=rankClears(rating,rows)
    if(!best)return null
    const label=investment(best.clear)
    const matching=rows.filter(c=>investment(c)===label)
    const lowest=Math.min(...matching.map(level))
    return level(best.clear)===lowest?best:rankClears(rating,matching.filter(c=>level(c)===lowest))
  }
  const selected=preferred(clears)
  if(!selected||!Number.isFinite(level(selected.clear)))return selected
  const other=preferred(clears.filter(c=>Number.isFinite(level(c))&&level(c)>=140&&
    (lowerSoloInvestment(c,selected.clear)||
      (level(c)<level(selected.clear)&&!lowerSoloInvestment(selected.clear,c)))))
  // Annotate a copy so the sheet cache stays independent of the current roster.
  if(other)selected.clear={...selected.clear,lowerClear:other.clear}
  return selected
}
const soloArenas=()=>[...new Set(state.rotation)].filter(b=>bosses.includes(b))
function filteredSoloArenas(){
  const scope=$('#communityArena').value
  return bosses.includes(scope)?[scope]:soloArenas()
}
function refreshSoloResults(boss){
  if(tab===6&&filteredSoloArenas().includes(boss))showSolos()
}
async function retrieveSolos(boss){
  if(!bosses.includes(boss)||pendingSolos.has(boss))return
  pendingSolos.add(boss)
  soloErrors.delete(boss)
  try{
    if(!soloIndex.has(boss))await previousFeed(boss,text=>parseSolos(text,boss),names=>{
      soloIndex.set(boss,names)
      refreshSoloResults(boss)
    })
    async function readTab(query){
      const response=await fetch(soloSheet+'/gviz/tq?tqx=out:csv&'+query,{cache:'no-store',signal:AbortSignal.timeout(20000)})
      if(!response.ok)throw Error('Sheet unavailable')
      const text=await response.text()
      const names=parseSolos(text,boss)
      saveFeed(boss,text)
      return names
    }
    const gid=soloTabIds[boss]
    const byName=()=>readTab('sheet='+encodeURIComponent(boss))
    // A replaced tab may have a new ID. Both paths validate the arena before caching.
    soloIndex.set(boss,await (gid==null?byName():readTab('gid='+gid).catch(byName)))
  }catch{
    soloErrors.add(boss)
  }finally{
    pendingSolos.delete(boss)
    refreshSoloResults(boss)
  }
}
// Request a separate browsing context during the tap, before following any redirects.
document.addEventListener('click',event=>{
  const link=event.target.closest?.('.clearLinks a, .quickLink a, .savedLinks a')
  if(!link||event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return
  if(!navigator.maxTouchPoints&&!navigator.standalone&&!matchMedia('(display-mode: standalone)').matches)return
  event.preventDefault()
  if(!['https:','http:'].includes(link.protocol))return
  let page
  try{
    page=window.open('about:blank','_blank')
    if(page&&page!==window&&!page.closed){
      page.opener=null
      page.location.replace(link.href)
      return
    }
  }catch{
    if(page&&page!==window)page.close()
  }
  notify('Your browser blocked the new tab. Allow pop-ups for this site to open the link.')
})
function clearLinksHTML(clear){
  const link=(href,title)=>href?'<a target="_blank" rel="noopener noreferrer" href="'+esc(href)+'">'+title+'</a>':''
  return '<span class="clearLinks">'+(link(clear.grid,clear.units?.length>1?'Grids':'Grid')+link(clear.video,'Video')||'<small>No links listed</small>')+'</span>'
}
function soloNotes(clear,forTeam=false){
  const rows=clear.lowerClear?[clear,clear.lowerClear]:[clear]
  if(!forTeam&&!rows.some(c=>c.difficulty||c.advice))return []
  return rows.map(c=>({
    heading:forTeam||clear.lowerClear?soloInvestmentLabel(c.investment)+(c.pairLevel?' · Lv. '+c.pairLevel:''):'',
    difficulty:c.difficulty,
    advice:c.advice||(!forTeam&&!c.difficulty?'No notes listed.':'')
  }))
}
function soloTeam({boss,pair,clear}){
  const team=newTeam(boss)
  team.keys[team.targets.indexOf(1)]=pair.key
  return {...team,members:{},Grids:clear.grid||'',Reference:clear.video||'',note:soloPlanNote(clear)}
}
function soloPlanNote(clear){
  return soloNotes(clear,true).map(c=>
    [c.heading,c.difficulty,c.advice].filter(Boolean).join('\n')
  ).join('\n\n')
}
function showSoloNotes({clear}){
  openEditor(soloNotes(clear).map(c=>
    '<section class="soloAdvice">'+
    (c.heading?'<strong>'+esc(c.heading)+'</strong>':'')+
    (c.difficulty?'<div class="soloDifficulty" aria-label="Difficulty">'+esc(c.difficulty)+'</div>':'')+
    (c.advice?'<p>'+esc(c.advice)+'</p>':'')+'</section>'
  ).join(''))
}
function clearInfo(clear,compact=false){
  const other=clear.lowerClear
  const note=other?'<small class="lowerClear">Also cleared at Lv. '+esc(other.pairLevel)+
    ' with '+esc(soloInvestmentLabel(other.investment))+'</small>':''
  const rating=esc(soloInvestmentLabel(clear.investment))
  const level=clear.pairLevel?'Lv. '+esc(clear.pairLevel):'Level unlisted'
  if(compact)return '<small class="soloRating">'+rating+' · '+level+'</small>'+note
  return '<b>'+rating+'</b><small class="clearLevel">'+level+'</small>'+clearLinksHTML(clear)+note
}

// Keep alphabetical order across the screen, with independent stacks below each card.
const soloRows=new WeakMap()
function arrangeSolos(matrix){
  const single=matrix.classList.contains('singleSolos')
  const count=singleLane.matches?1:single?(innerWidth>=1280?4:innerWidth>=1080?3:2):innerWidth>=1320?3:2
  if(matrix.dataset.columns===String(count))return
  const rows=soloRows.get(matrix)||Array.from(matrix.children)
  soloRows.set(matrix,rows)
  const focused=matrix.contains(document.activeElement)?document.activeElement:null
  const stacks=Array.from({length:count},()=>document.createElement('div'))
  rows.forEach((row,i)=>stacks[i%count].append(row))
  matrix.replaceChildren(...stacks)
  matrix.dataset.columns=count
  focused?.focus({preventScroll:true})
}
window.addEventListener('resize',()=>{
  if(tab===6)document.querySelectorAll('#list .matrix').forEach(arrangeSolos)
})
function arenaSoloLabel(pair,names){
  let label=soloLabel(pair)
  const base=pair.data.trainerName
  if(names?.has(base)&&!pair.data.trainerAlt&&!catalog.pairs.some(other=>
    other!==pair&&other.data.trainerName===base&&!other.data.trainerAlt))label=base
  return label
}
function arenaSolos(names,taken){
  if(!names)return {available:[],missed:0}
  const matches=new Map()
  function candidate(pair,label){
    if(!state.showUnavailableSolos&&(!isOwned(pair)||taken.has(allocationId(pair))))return null
    const match=chooseClear(state.ignoreSoloInvestment?null:ratingFor(pair),names.get(label))
    return match?{pair,...match}:null
  }
  for(const pair of catalog.pairs){
    const label=arenaSoloLabel(pair,names)
    if(!names?.has(label))continue
    const previous=matches.get(label)
    if(previous&&copyNumbers.has(previous.key)&&copyNumbers.has(pair.key)){
      const first=candidate(previous,label),second=candidate(pair,label)
      if(second&&(!first||second.rank[0]<first.rank[0]))matches.set(label,pair)
    }else matches.set(label,matches.has(label)?null:pair)
  }
  const known=[...matches].filter(([,pair])=>pair)
  const available=known.map(([label,pair])=>candidate(pair,label)).filter(Boolean).sort((a,b)=>a.pair.name.localeCompare(b.pair.name))
  const missed=names?.size-known.length
  return {available,missed}
}
function showSolos(){
  setup()
  const board=$('#list')
  const arenas=filteredSoloArenas()
  $('#communitySortLabel').hidden=true
  const controls=$('#duoOptions')
  controls.querySelector('.foldControl')?.remove()
  $('#ignoreLabel')?.remove()
  const canBrowse=Boolean(state.planAll||state.roster||state.ignoreSoloInvestment)
  if(canBrowse)for(const boss of arenas){
    if(!soloIndex.has(boss)&&!soloErrors.has(boss)&&!pendingSolos.has(boss))retrieveSolos(boss)
  }
  const retrieving=arenas.some(b=>pendingSolos.has(b))
  $('#heading').innerHTML='<div><h2>Solos</h2>'+
    '<small><a href="'+soloSheet+'/edit" target="_blank" rel="noopener">Solo document</a></small></div>'+
    '<button id="retrieve" '+(retrieving||!canBrowse||!arenas.length?'disabled':'')+'>Refresh</button>'+
    '<label class="markUsed" id="ignoreLabel"><input id="ignoreInvestment" type="checkbox" '+(state.ignoreSoloInvestment?'checked':'')+'>Ignore roster investment</label>'
  $('#showHiddenDuos').closest('label').after($('#ignoreLabel'))
  $('#ignoreInvestment').onchange=e=>{
    state.ignoreSoloInvestment=e.target.checked
    save()
    showSolos()
    $('#ignoreInvestment').focus({preventScroll:true})
  }
  const taken=assignments()
  const cards=[]
  const skipped=state.skippedSolos??=[]
  const terms=communityText($('#search').value).split(/\s+/).filter(Boolean)
  const skipDepth=hiddenDepth(board,'solos')
  // Keep arena-specific records so earlier skips and plan backups remain compatible.
  const current=entry=>arenas.includes(entry.boss)
  const matchesName=name=>terms.every(term=>communityText(name).includes(term))
  const skipKeys=[...new Set(skipped.filter(current).map(entry=>entry.key))]
    .filter(key=>matchesName(byKey.get(key)?.name||key))
  const skipIndex=new Map(skipKeys.map((key,i)=>[key,i]))
  const groups=!canBrowse?[]:arenas.map(boss=>{
    const names=soloIndex.get(boss)
    const hidden=new Set(skipped.filter(s=>s.boss===boss).map(s=>s.key))
    const available=arenaSolos(names,taken).available.filter(item=>!hidden.has(item.pair.key)&&
      matchesName(item.pair.name))
    const status=pendingSolos.has(boss)?(names?'Refreshing saved clears…':'Loading clears…'):soloErrors.has(boss)?
      'Could not retrieve solos. Try again.'+(names?' Showing previous results.':''):
      !names?'Loading clears…':!available.length?(terms.length?'No matching solos.':'No available solos.'):''
    return {boss,available,status}
  })
  const messages=!arenas.length?'Choose an arena above or set your rotation in Teams.':
    !canBrowse?'Import your sync pairs or check Ignore roster investment to browse all pairs.':
    groups.filter(g=>g.status).map(g=>esc(g.boss)+' · '+g.status).join(' · ')
  function soloMatrix(concealed,batch){
    const single=groups.length===1?groups[0].boss:''
    if(!groups.length&&!concealed)return ''
    const rows=new Map()
    for(const {boss,available} of groups){
      function add(pair,clear){
        if(!rows.has(pair.key))rows.set(pair.key,{pair,byBoss:new Map()})
        rows.get(pair.key).byBoss.set(boss,clear)
      }
      if(!concealed){
        for(const {pair,clear} of available)add(pair,clear)
        continue
      }
      // Resolve saved skips only when opened, independent of the visible list search.
      const names=soloIndex.get(boss)
      if(!names)continue
      for(const entry of skipped){
        if(entry.boss!==boss||!batch.includes(entry.key))continue
        const pair=byKey.get(entry.key)
        if(!pair?.data||(!isOwned(pair)&&!state.showUnavailableSolos))continue
        const clears=names.get(arenaSoloLabel(pair,names))
        const match=clears&&chooseClear(state.ignoreSoloInvestment?null:ratingFor(pair),clears)
        if(match)add(pair,match.clear)
      }
    }
    const missing=concealed?batch.filter(key=>!rows.has(key)).map(key=>
      hiddenRow(skipped.filter(e=>e.key===key&&current(e)).map(e=>e.boss).join(' · '),[key],skipIndex.get(key),taken)).join(''):''
    if(!rows.size)return missing
    return '<div class="matrix'+(single?' singleSolos':'')+'" data-arena="'+esc(single)+'" style="--n:'+groups.length+'">'+
      [...rows.values()].sort((a,b)=>a.pair.name.localeCompare(b.pair.name)).map(({pair,byBoss})=>
        '<div class="mRow"><div class="mPair"><button class="mUnit teamToggle" data-pair="'+esc(pair.key)+'"'+(single?' data-card="'+cards.length+'"':'')+'></button>'+
        (concealed?'<button data-unhide="'+skipIndex.get(pair.key)+'" aria-label="Unhide '+esc(pair.name)+'">Unhide</button>':
          '<button class="skipSolo" aria-label="Hide '+esc(pair.name)+'">Hide</button>')+'</div>'+
        groups.map(({boss})=>{
          const clear=byBoss.get(boss)
          if(!clear)return '<div class="mCell"><span class="arenaName">'+compactArena(boss)+'</span><em>—</em></div>'
          const sprite=single?'':compactArena(boss)
          const hasNotes=soloNotes(clear).length
          const notes=hasNotes?
            '<button class="soloNotes" data-card="'+cards.length+'" aria-haspopup="dialog" aria-label="Notes for '+esc(pair.name)+' · '+esc(boss)+'">'+
            sprite+notepadIcon+'</button>':
            sprite?'<span class="soloTitle">'+sprite+'</span>':''
          cards.push({boss,pair,clear})
          const blocked=!isOwned(pair)?'Not owned':taken.get(allocationId(pair))
          const add=state.rotation.includes(boss)?
            '<button class="addSolo" data-card="'+(cards.length-1)+'" '+
            (blocked?'disabled>'+blocked:'aria-label="Add to plan · '+esc(pair.name)+' · '+esc(boss)+'">Add')+'</button>':''
          const saveButton='<button class="saveSolo" aria-haspopup="dialog" data-card="'+(cards.length-1)+'" aria-label="Save '+esc(pair.name)+' · '+esc(boss)+'">Save</button>'
          if(single)return '<div class="soloActions">'+(clear.grid||clear.video?clearLinksHTML(clear):'')+
            notes+'<div class="clearActions">'+saveButton+add+'</div></div>'
          return '<div class="mCell">'+notes+clearInfo(clear)+'<div class="clearActions">'+add+saveButton+'</div></div>'
        }).join('')+'</div>').join('')+'</div>'+missing
  }
  const visible=soloMatrix(false)
  board.innerHTML=visible+(messages?'<small class="soloControls" role="status">'+messages+'</small>':'')
  function restoreSkipped(key){
    state.skippedSolos=skipped.filter(entry=>!current(entry)||!skipIndex.has(entry.key)||(key!==undefined&&entry.key!==key))
    save();refreshVisibility(board,showSolos,false)
  }
  const bind=foldControls(controls,'solos')
  $('#retrieve').onclick=()=>{arenas.forEach(retrieveSolos);showSolos()}
  function bindSolos(root){
    root.querySelectorAll('.matrix').forEach(arrangeSolos)
    root.querySelectorAll('.mUnit').forEach(button=>{
      const pair=byKey.get(button.dataset.pair)
      const arena=button.closest('.matrix').dataset.arena
      bind(button.closest('.mRow'),(root===board?'':'hidden:')+arena+'|'+pair.key,button,folded=>{
        if(arena&&!folded){
          button.innerHTML=portrait(pair)+'<span><b>'+esc(pair.name)+'</b>'+clearInfo(cards[button.dataset.card].clear,true)+'</span>'
          return
        }
        button.innerHTML=folded&&root!==board?hiddenPortraits([pair.key],taken):
          (folded?'':disclosureArrow+portrait(pair))+'<b>'+esc(pair.name)+'</b>'
      })
    })
    root.querySelectorAll('.skipSolo').forEach(button=>button.onclick=()=>{
      const key=button.previousElementSibling.dataset.pair
      const arena=button.closest('.matrix').dataset.arena
      for(const boss of arena?[arena]:arenas){
        if(!skipped.some(entry=>entry.key===key&&entry.boss===boss))skipped.push({boss,key})
      }
      save();refreshVisibility(board,showSolos,true)
    })
    root.querySelectorAll('.soloNotes').forEach(button=>button.onclick=()=>showSoloNotes(cards[button.dataset.card]))
    root.querySelectorAll('.saveSolo').forEach(button=>button.onclick=()=>saveToLibrary(soloTeam(cards[button.dataset.card])))
    root.querySelectorAll('.addSolo').forEach(button=>button.onclick=()=>{
      const card=cards[button.dataset.card]
      if(!state.rotation.includes(card.boss)||assignments().has(allocationId(card.pair))||!isOwned(card.pair))return
      state.teams.push(soloTeam(card))
      focusBoss(card.boss)
      save()
      showSolos()
    })
  }
  bindSolos(board)
  hiddenList(board,'solos',skipKeys,restoreSkipped,skipDepth,(body,batch)=>{
    const section=document.createElement('div')
    section.innerHTML=soloMatrix(true,batch)
    body.append(section)
    bindSolos(section)
  })
}
