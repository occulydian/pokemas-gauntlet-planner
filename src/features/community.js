// End community link rules
function shareDuo(team){
  const t={...team}
  compactTargets(t)
  const order=t.targets.map((rank,i)=>({rank,x:byKey.get(t.keys[i])})).filter(s=>s.x).sort((a,b)=>a.rank-b.rank)
  if(!bosses.includes(t.boss))return
  const heading='<h2>Share clear · '+arenaName(t.boss)+'</h2>'
  if(!order.length||order.length>3||order.length!==t.keys.filter(Boolean).length)
    return openEditor(heading+'<p>Check the saved pairs before sharing.</p>')
  const units=order.map(({x})=>{
    if(x.species)return {key:x.key}
    const m=t.members?.[x.key]||{},v=ratingFor(x)
    return {key:x.key,level:Number(m.level||v?.level),ex:m.ex??(v?.stars===6),
      exr:!!(x.data.syncPairRoleEX&&(m.exr??v?.role))}
  })
  const mark=requiredMark
  function linkField(kind,label,value,max,help){
    const id='share-'+kind
    return '<div class="linkHeading"><label for="'+id+'">'+label+' '+mark+'</label>'+
      '<button type="button" class="linkInfo" aria-label="Accepted '+kind+' links" popovertarget="'+id+'-help"><span aria-hidden="true">i</span></button>'+
      '<div popover id="'+id+'-help"><strong>Accepted '+kind+' links</strong><br>'+help+'</div></div>'+
      '<input id="'+id+'" type="text" inputmode="url" autocapitalize="none" spellcheck="false" required maxlength="'+max+'" name="'+kind+'" value="'+
      esc(displayLink(clearLink(normalizeTeamLink(value||''),kind)))+'">'
  }
  openEditor(heading+'<form id="shareDuo">'+
    '<div class="savedCard">'+savedUnits(t)+'</div>'+
    '<label>Contributor name (optional)<input maxlength="20" name="credit" placeholder="Anonymous" autocomplete="off"></label>'+
    linkField('grid',teamLinkLabel(t,'Grids'),t.Grids,500,'Use an HTTPS link to one of the following.<ul><li>A Brybry build</li><li>A PoMaTools team or sync grid</li></ul>')+
    '<div id="videoGroup">'+linkField('video','Video',t.Reference,250,'Use an HTTPS link to one of the following.<ul><li>A video on YouTube, NicoNico, or Bilibili</li><li>A post on X (Twitter) or r/PokemonMasters</li><li>A message in the Pokémon Masters Discord server</li></ul>')+
    '</div>'+
    '<div id="consistencyGroup" hidden><div class="linkHeading"><label for="shareConsistency">Consistency '+mark+'</label>'+
    '<button type="button" class="linkInfo" aria-label="Consistency ratings" popovertarget="consistencyHelp"><span aria-hidden="true">i</span></button></div>'+
    '<div popover id="consistencyHelp"><strong>Auto battle consistency</strong><ul>'+
    '<li><b>Consistent</b> — Rarely, if ever, fails.</li>'+
    '<li><b>Mostly consistent</b> — Occasionally fails but is generally reliable.</li>'+
    '<li><b>Somewhat consistent</b> — Fails regularly but succeeds more often than not.</li>'+
    '<li><b>Inconsistent</b> — Frequently fails and depends heavily on favorable luck.</li></ul></div>'+
    '<select name="consistency" id="shareConsistency"><option value="" disabled selected>Select consistency</option>'+options(autoRatings)+'</select></div>'+
    '<p><small>'+mark+' Required</small></p>'+
    '<p role="status">'+(communityEndpoint?'':'Submissions are not open yet.')+'</p>'+
    '<div class="shareActions"><button class="primary" '+(communityEndpoint?'':'disabled')+'>Submit clear</button>'+
    '<label class="markUsed"><input id="shareAuto" type="checkbox" '+(order.length===2?'':'checked disabled')+'> Auto battle</label></div>'+
    (order.length===2?'':'<small>Only duos can be shared as manual clears.</small>')+'</form>')
  const form=$('#shareDuo'),message=form.querySelector('[role=status]'),button=form.querySelector('button.primary')
  const autoBox=$('#shareAuto')
  autoBox.onchange=()=>{
    $('#consistencyGroup').hidden=!autoBox.checked
    form.elements.consistency.disabled=!autoBox.checked
    form.elements.consistency.required=autoBox.checked
    form.elements.consistency.value=''
    $('#videoGroup .requiredMark').hidden=autoBox.checked
    form.elements.video.required=!autoBox.checked
    message.textContent=''
  }
  autoBox.onchange()
  form.elements.credit.value=state.playerName||''
  form.onsubmit=async e=>{
    e.preventDefault()
    if(!communityEndpoint||button.disabled)return
    const auto=autoBox.checked
    const fields=new FormData(form)
    const consistency=fields.get('consistency')
    if(auto&&!autoRatings.includes(consistency))return message.textContent='Select a consistency rating.'
    const credit=fields.get('credit').trim()||'Anonymous'
    const gridUrl=normalizeTeamLink(fields.get('grid')),videoUrl=normalizeTeamLink(fields.get('video'))
    if(gridUrl.length>500||videoUrl.length>250)return message.textContent='Use up to 500 characters for grids and 250 for videos.'
    const grid=clearLink(gridUrl,'grid'),video=clearLink(videoUrl,'video')
    if(!validContributor(credit))return message.textContent='Use up to 20 characters without leading symbols.'
    if(!grid)return message.textContent='Check your grid link. Use an HTTPS link from Brybry or PoMaTools. Tap ⓘ for accepted formats.'
    if((!auto||videoUrl)&&!video)return message.textContent='Check your video link. Use a direct HTTPS link from a supported source. Tap ⓘ for the list.'
    if(units.some(u=>'level' in u&&(!Number.isInteger(u.level)||u.level<1||u.level>10)))
      return message.textContent='Investment unavailable. Check your roster or update the team in Teams and save it again.'
    if(units.some(u=>u.exr&&!u.ex))return message.textContent='EX Role requires EX. Update the team in Teams and save it again.'
    button.disabled=true
    autoBox.disabled=true
    message.textContent='Submitting…'
    try{
      // Older deployments must reject rated submissions rather than silently discard the rating.
      const response=await postCommunity({boss:t.boss,credit,units,grid,
        ...(auto?{action:'ratedAuto',consistency}:{}),...(video?{video}:{})})
      if(response.error)return message.textContent=response.error
      if(auto){autoRows=null;autoError=false}
      else{communityRows=null;communityError=false}
      if(form.isConnected&&modal.open)modal.close()
      confirmationNotice('Clear submitted · Unverified')
      if(tab===7)showCommunity()
    }catch{
      message.textContent='Could not confirm submission. Refresh '+(auto?'Autos':'Duos')+' before retrying.'
    }finally{button.disabled=false;autoBox.disabled=order.length!==2}
  }
}

const communitySheet='https://docs.google.com/spreadsheets/d/10HDfhwcbbx1LRKZ9tRBmWdobGYGNvR_mhF3WzgfQMaA'
let communityRows=null,communityLoading=false,communityError=false
const communityText=s=>s.normalize('NFD').replace(/[‘’ʼ]/g,"'").replace(/[\u0300-\u036f]/g,'').toLowerCase()
// Corrections for reviewed imports. Leave subsequent edits and moderation intact.
function correctedClear(row){
  if(!row[9]&&row[0]==='Moltres'&&row[8]==='147|0450'&&row[4]==='Egg Hitmonchan'&&row[7]==='https://www.youtube.com/watch?v=SzxgciF2JqE'){
    const copy=row.slice()
    copy[4]='Hitmonchan (Support)'
    copy[5]='Support'
    copy[9]='egg-hitmonchan-support'
    copy[10]='matched'
    copy[11]=''
    return copy
  }
  const id=String(row[7]).split('watch?v=')[1]
  if(row[10]!=='review'||row[16]==='Community')return row
  const clemont=id==='Gu7Ed_tJtXI&t=9409'&&row[9]==='089|0695'&&row[5]==='EX'&&row[11]==='Move level missing'
  const grids=['IqQsj8eEkYc&t=4068','rGtyPAwGUTI&t=16011','Y-AmZFdUDLQ&t=21525','7RQrL94dseQ&t=20136']
  if(!clemont&&!(grids.includes(id)&&row[11]==='Grid links differ'))return row
  const copy=row.slice()
  if(clemont)copy[5]='5 EX'
  copy[10]='matched'
  copy[11]=''
  return copy
}
function communityUnit(key,name,inv){
  return {key,name,inv,level:inv.match(/^(10|[1-9])\b/)?.[1]||'',ex:/\bEX\b/.test(inv),exr:/\bEX R\b/.test(inv)}
}
function parseCommunity(text){
  const rows=Array.isArray(text)?text:quotedRows(text,ok=>{if(!ok)throw Error('Invalid CSV')})
  const header=rows.shift()
  const columns='arena contributor pair1 investment1 pair2 investment2 grid_url video_url pair1_key pair2_key status review_reason source_row source_pair1 source_pair2 source_sheet_id source_tab first_target original_grid1 original_grid2 target_order_status'.split(' ')
  if(!columns.every((name,i)=>header?.[i]===name)||header.length>22||(header[21]&&header[21]!=='verification'))throw Error('Unexpected community sheet')
  const result=[]
  for(const row of rows){
    const [boss,credit,name1,inv1,name2,inv2,rawGrid,rawVideo,k1,k2,status,reason]=correctedClear(row)
    if(row.length!==header.length||!bosses.includes(boss)||!credit||!name1||!name2)continue
    const grid=clearLink(rawGrid,'grid'),video=clearLink(rawVideo,'video')
    const verification=(row[21]||'').trim().toLowerCase()
    if(!grid||!video||verification==='hidden')continue
    const unverified=verification!=='verified'&&(!!verification||(header[21]==='verification'&&row[16]==='Community'))
    const units=[communityUnit(k1,name1,inv1),communityUnit(k2,name2,inv2)]
    for(const unit of units){
      if(!unit.key&&unit.name==='Player & Alcremie'){
        unit.anyAlcremie=true
        unit.key='001|0869'
      }
    }
    if(row[17]==='pair2')units.reverse()
    const search=communityText([name1,name2,row[13],row[14],byKey.get(k1)?.name,byKey.get(k2)?.name].join(' '))
    result.push({source:row.slice(0,10),boss,credit,units,grid,video,search,unverified,uncertain:row[20]!=='confirmed',
      review:status==='matched'?'':reason||'Check source details'})
  }
  if(!result.length)throw Error('No valid clears')
  return result
}
// Store only public source text. Revalidate on every read before rendering.
async function previousFeed(key,parse,show){
  try{
    const saved=await catalogStore(null,'feed:'+key)
    if(saved&&Date.now()-saved.at<7*86400000)show(parse(saved.text))
  }catch{ /* Invalid or unavailable snapshots never block a refresh. */ }
}
function saveFeed(key,text){
  catalogStore({at:Date.now(),text},'feed:'+key).catch(()=>{})
}
async function fetchCommunity(){
  if(communityLoading)return
  communityLoading=true
  communityError=false
  try{
    const parse=text=>groupCommunity(parseCommunity(text.startsWith('[')?JSON.parse(text):text))
    if(!communityRows)await previousFeed('duos',parse,rows=>{
      communityRows=rows
      if(tab===7)showCommunity()
    })
    const read=async(url,json)=>{
      const response=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)})
      if(!response.ok)throw Error('Sheet unavailable')
      const text=json?JSON.stringify(await response.json()):await response.text()
      const rows=parse(text)
      saveFeed('duos',text)
      return rows
    }
    // During migration, retain read-only access while the original feed is still public.
    const publicFeed=()=>read(communitySheet+'/gviz/tq?tqx=out:csv&gid=0&headers=1&range=A:V',false)
    communityRows=await (communityEndpoint?read(communityEndpoint,true).catch(publicFeed):publicFeed())
  }catch{communityError=true}
  finally{
    communityLoading=false
    if(tab===7)showCommunity()
  }
}
function communityPairBlocker(clear,taken){
  const [a,b]=clear.units.map(u=>byKey.get(u.key))
  if(!a||!b||allocationId(a)===allocationId(b))return 'Pair match needs review'
  if(!isOwned(a)||!isOwned(b))return 'Outside roster'
  if(taken.has(allocationId(a))||taken.has(allocationId(b)))return 'Already assigned'
  return ''
}
function communityBlocker(clear,taken){
  return communityPairBlocker(clear,taken)||
    (state.rotation.includes(clear.boss)?'':'Select '+clear.boss+' in Teams first')
}
function visibleClearReview(clear){
  return clear.review.split(', ').filter(note=>note!=='Move level differs from grid'&&note!=='Alcremie copy unspecified').join(', ')
}
function communityTeam(clear){
  const t=newTeam(clear.boss)
  t.members={}
  // Leave investment overrides empty so both views follow the roster until edited.
  clear.units.forEach(({key},i)=>{
    t.keys[t.targets.indexOf(i+1)]=key
  })
  t.Grids=clear.grid
  t.Reference=clear.video
  t.note=[clear.unverified?'Unverified':'',clear.units.map(u=>u.name+' '+u.inv).join(' + '),
    clear.uncertain?'Target order uncertain':'',visibleClearReview(clear)].filter(Boolean).join(' · ')
  return t
}
function groupCommunity(rows){
  const groups=new Map()
  for(const clear of rows){
    const keys=clear.units.map(duoUnitId).sort()
    // Missing IDs may refer to different copies. Keep those records independent.
    const id=keys.every(Boolean)?JSON.stringify([clear.boss,...keys]):clear
    if(!groups.has(id))groups.set(id,{boss:clear.boss,versions:[],selected:0})
    const group=groups.get(id)
    const flexible=clear.units.find(u=>u.anyAlcremie)
    if(flexible)(group.flexible??=[]).push(flexible)
    group.versions.push(clear)
  }
  for(const group of groups.values()){
    const investments=new Map()
    // Prefer a checked match with known targeting when multiple sources agree.
    group.versions.sort((a,b)=>Number(a.unverified)-Number(b.unverified)||
      Number(!!a.review)-Number(!!b.review)||Number(a.uncertain)-Number(b.uncertain))
    for(const clear of group.versions){
      const signature=JSON.stringify(clear.units.map(u=>[u.key,u.inv.trim().toUpperCase().replace(/\s+/g,' ')])
        .sort(([a],[b])=>a.localeCompare(b)))
      const primary=investments.get(signature)
      if(!primary)investments.set(signature,clear)
      else if(!primary.search.includes(clear.search))primary.search+=' '+clear.search
    }
    group.versions=[...investments.values()]
  }
  return [...groups.values()]
}
function dismissClearStatus(event){
  const open=document.querySelector('.duoStatus button[aria-expanded="true"]')
  if(!open||open.parentElement.contains(event.target)&&event.key!=='Escape')return
  open.setAttribute('aria-expanded','false')
  open.nextElementSibling.hidden=true
}
document.addEventListener('pointerdown',dismissClearStatus,true)
document.addEventListener('click',dismissClearStatus,true)
document.addEventListener('focusin',dismissClearStatus)
document.addEventListener('keydown',event=>{if(event.key==='Escape')dismissClearStatus(event)})
async function postCommunity(data){
  const res=await fetch(communityEndpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
    body:JSON.stringify(data),signal:AbortSignal.timeout(35000)})
  if(!res.ok)throw Error()
  const response=await res.json()
  if(response.ok!==true&&!response.error)throw Error()
  return response
}
function reportButton(category,source){
  const button=document.createElement('button')
  button.type='button'
  button.className='reportClear'
  button.textContent='Report'
  button.onclick=()=>{
    const names=(category==='Auto'?[source[2],source[4],source[6]]:[source[2],source[4]]).filter(Boolean)
    openEditor('<h2>Report clear · '+esc(source[0])+'</h2><p>'+esc(names.join(' + '))+'</p>'+
      '<form id="reportClear"><label>Reason '+requiredMark+'<select required name="reason"><option value="">Choose a reason</option>'+
      options(['Broken link','Incorrect team or investment','Clear does not work','Inappropriate content','Other'])+'</select></label>'+
      '<p>This flags the clear for review. Its visibility and verification stay unchanged.</p>'+
      '<small>'+requiredMark+' A reason is required.</small>'+
      '<p role="status"></p><button class="primary">Send report</button></form>')
    const form=$('#reportClear'),send=form.querySelector('button'),message=form.querySelector('[role=status]')
    form.onsubmit=async e=>{
      e.preventDefault()
      if(send.disabled)return
      send.disabled=true
      message.textContent='Sending…'
      try{
        const response=await postCommunity({action:'report',category,source,reason:form.elements.reason.value})
        if(response.error)return message.textContent=response.error
        if(form.isConnected&&modal.open)modal.close()
        confirmationNotice('Report received')
      }catch{message.textContent='Could not confirm report. Try again later.'}
      finally{send.disabled=false}
    }
  }
  return button
}
let autoRows=null,autoLoading=false,autoError=false
async function fetchAutos(){
  if(autoLoading)return
  autoLoading=true
  autoError=false
  try{
    const res=await fetch(communityEndpoint+'?view=autos',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)})
    if(!res.ok)throw Error()
    const {autos}=await res.json()
    if(!Array.isArray(autos))throw Error()
    autoRows=autos.flatMap(row=>{
      if(!Array.isArray(row)||![13,14,15].includes(row.length)||!row.every(v=>typeof v==='string'))return []
      const [verified,boss,credit]=row,grid=clearLink(row[9],'grid')
      if(!bosses.includes(boss)||!credit||!grid||!row[3])return []
      const units=[0,1,2].map(i=>communityUnit(row[10+i],row[3+i*2],row[4+i*2])).filter(u=>u.name)
      const consistency=autoRatings.includes(row[14])?row[14]:''
      return [{source:row.slice(1,14),consistency,boss,credit,grid,video:clearLink(row[13],'video'),units,verified:verified==='TRUE',
        search:communityText([credit,...units.map(u=>u.name)].join(' '))}]
    })
  }catch{autoError=true}
  finally{autoLoading=false;if(tab===10)showAutos()}
}
function communityHeading(clear,folded){
  const members=clear.units.map((u,i)=>({name:byKey.get(u.key)?.name||u.name,rank:i+1}))
  const names='<span class="duoNames">'+compactPairs(members,clear.uncertain)+'</span>'
  const status=clear.verified===undefined?'':'<br>'+(clear.verified?'✓ Verified':'Unverified')+
    (clear.consistency?'<br><span class="autoRating">'+esc(clear.consistency)+'</span>':'')
  return (folded?'':disclosureArrow)+'<span class="duoHeading">'+names+
    (folded?'':'<small>By '+esc(clear.credit)+status+'</small>')+'</span>'
}
function communityPortraits(clear,taken){
  return '<div class="duoMembers" style="--size:'+clear.units.length+'">'+clear.units.map((u,i)=>{
    const x=byKey.get(u.key)
    const rank=clear.uncertain?'?':i+1
    const label=(clear.uncertain?'Target unknown':'Target '+rank)+' · '+(x?.name||u.name)+(u.inv?' · '+u.inv:'')
    const content=x?portrait(x,u.level,u.exr,u.ex):esc(u.name)
    return '<div class="duoUnit">'+portraitBox(rank,label,content,undefined,'',taken.get(allocationId(x)),x?.key)+
      (x?'':'<small>'+esc(u.inv||'—')+'</small>')+'</div>'
  }).join('')+'</div>'
}
function matchesArena(scope,boss,rotation){
  return scope==='rotation'?rotation.includes(boss):!scope||scope===boss
}
function showAutos(){
  if(!autoRows&&!autoError&&!autoLoading)fetchAutos()
  const list=$('#list'),scope=$('#autoArena').value,terms=communityText($('#search').value).split(/\s+/)
  const rating=$('#autoRatingFilter').value
  const rows=(autoRows||[]).filter(r=>(!rating||rating===r.consistency)&&
    matchesArena(scope,r.boss,state.rotation)&&terms.every(t=>r.search.includes(t)))
  $('#heading').innerHTML='<h2>Autos</h2><button id="refreshAutos" '+(autoLoading?'disabled':'')+'>Refresh</button>'
  $('#refreshAutos').onclick=()=>{fetchAutos();showAutos()}
  list.replaceChildren()
  if(autoError||autoLoading||!rows.length){
    const info=document.createElement('p')
    info.className='duoEmpty'
    info.textContent=autoError?'Could not refresh auto clears.':autoLoading?'Loading auto clears…':autoRows.length?'No matching autos.':'There are no auto battle clears yet.'
    list.append(info)
  }
  if(!rows.length)return
  const bind=foldControls(list,'autos'),taken=assignments()
  let shown=0
  function more(){
    $('#moreAutos')?.remove()
    for(const r of rows.slice(shown,shown+24)){
      const card=document.createElement('section')
      card.className='team arenaCard autoCard'
      card.innerHTML='<div class="line"><button type="button" class="teamToggle listToggle"></button></div><div class="duoDetails"></div>'
      const toggle=card.querySelector('button'),details=card.lastElementChild
      const arena='<b class="clearArena">'+compactArena(r.boss)+'</b>'
      bind(card,JSON.stringify([r.source,r.consistency]),toggle,folded=>{
        toggle.innerHTML=arena+communityHeading(r,folded)
        if(folded){details.replaceChildren();return}
        details.innerHTML=communityPortraits(r,taken)+clearLinksHTML(r)
        details.append(reportButton('Auto',r.source))
      })
      list.append(card)
      shown++
    }
    if(shown<rows.length){
      list.insertAdjacentHTML('beforeend','<button id="moreAutos">Show more</button>')
      $('#moreAutos').onclick=more
    }
  }
  more()
}
function showCommunity(keep=0){
  if(!communityRows&&!communityError&&!communityLoading)fetchCommunity()
  const list=$('#list'),rotation=soloArenas(),scope=$('#communityArena').value
  const terms=communityText($('#search').value).split(/\s+/).filter(Boolean)
  const taken=assignments()
  let shown=0
  const hidden=hiddenControls(list,'hiddenDuos','duos',()=>showCommunity(shown))
  const candidates=[],hiddenGroups=new Map()
  const showHidden=$('#showHiddenDuos').checked
  const include=$('#includeUnverified').checked
  // Resolve again after roster or plan changes. Explicit copy IDs stay fixed.
  const copies=['001|0869','001|0869|2'].filter(key=>isOwned(byKey.get(key)))
  const availableAlcremie=copies.find(key=>!taken.has(key))
  for(const group of communityRows||[]){
    const id=hidden.ids.size&&duoId(group)
    const concealed=hidden.ids.has(id)
    if(concealed)hiddenGroups.set(id,null)
    if(group.flexible){
      if(!availableAlcremie&&!showHidden)continue
      for(const unit of group.flexible)unit.key=availableAlcremie||copies[0]||'001|0869'
    }
    if(!matchesArena(scope,group.boss,rotation))continue
    const versions=include?group.versions:group.versions.filter(v=>!v.unverified)
    const matchesQuery=v=>terms.every(term=>v.search.includes(term)||communityText(v.credit).includes(term))
    if(!versions.some(matchesQuery))continue
    const selected=versions.indexOf(group.versions[group.selected])
    const index=selected>=0&&matchesQuery(versions[selected])?selected:versions.findIndex(matchesQuery)
    group.selected=group.versions.indexOf(versions[index])
    const result=include?group:{boss:group.boss,versions,selected:index}
    if(concealed){
      if(showHidden||!communityPairBlocker(versions[0],taken))hiddenGroups.set(id,result)
    }else candidates.push(result)
  }
  const matches=showHidden?candidates:candidates.filter(c=>!communityPairBlocker(c.versions[0],taken))
  const multiple=!scope||scope==='rotation'
  $('#communitySortLabel').hidden=!multiple
  if(multiple){
    const arenaFirst=$('#communitySort').value==='arena'
    const compare=new Intl.Collator('en',{sensitivity:'base',numeric:true}).compare
    // Sort on a copy of the names so searching for target 2 never changes targeting.
    const names=new Map()
    for(const group of matches){
      const pair=group.versions[group.selected].units.map(u=>byKey.get(u.key)?.name||u.name)
      if(terms.length){
        const score=name=>terms.filter(term=>communityText(name).includes(term)).length
        if(score(pair[1])>score(pair[0]))pair.reverse()
      }
      names.set(group,pair)
    }
    matches.sort((a,b)=>{
      const arena=compare(a.boss,b.boss)
      if(arenaFirst&&arena)return arena
      const x=names.get(a),y=names.get(b)
      return compare(x[0],y[0])||compare(x[1],y[1])||arena
    })
  }
  $('#heading').innerHTML='<div><h2>Duos</h2><small role="status">'+
    (communityLoading?(communityRows?'Refreshing saved clears…':'Loading clears…'):communityError?'Could not refresh.'+(communityRows?' Showing previous results.':''):
      matches.length+' '+(matches.length===1?'duo':'duos'))+'</small></div>'+
    '<button id="refreshClears" '+(communityLoading?'disabled':'')+'>Refresh</button>'
  $('#refreshClears').onclick=()=>{fetchCommunity();showCommunity()}
  list.replaceChildren()
  if(!matches.length&&communityRows)list.innerHTML='<p class="duoEmpty">'+
    (!rotation.length&&scope==='rotation'?'Select arenas in Teams or choose All arenas.':
      candidates.length?'No available duos. Matching pairs are outside your roster, already assigned or need review.':
      'No matching duos. Try another pair or change the filters.')+'</p>'
  if(matches.length&&!rotation.length)list.innerHTML='<small class="duoEmpty">Select arenas in Teams to add clears to your plan.</small>'
  const duoOptions=$('#duoOptions')
  duoOptions.querySelector('.foldControl')?.remove()
  const bind=foldControls(duoOptions,'duos')
  // Keep offline entries searchable even when the feed cannot supply a contributor.
  const matchingIds=[...hidden.ids].filter(id=>{
    if(hiddenGroups.has(id))return !!hiddenGroups.get(id)
    const [boss,keys]=JSON.parse(id)
    const names=communityText(keys.map(key=>byKey.get(key)?.name||key).join(' '))
    return matchesArena(scope,boss,rotation)&&terms.every(term=>names.includes(term))
  })
  hidden.mount(matchingIds,(body,ids,start)=>{
    ids.forEach((id,i)=>{
      const group=hiddenGroups.get(id)
      if(group){
        body.append(duoCard(group,start+i))
      }else{
        const [boss,keys]=JSON.parse(id)
        body.insertAdjacentHTML('beforeend',hiddenRow(boss,keys.map(key=>
          key==='Player & Alcremie'?availableAlcremie||copies[0]||'001|0869':key),start+i,taken))
      }
    })
  })
  function duoCard(group,hiddenIndex){
      const concealed=hiddenIndex!==undefined
    const {boss,versions}=group
    const card=document.createElement('div')
    card.className='team duo'
    card.innerHTML='<div class="line"><b class="clearArena">'+compactArena(boss)+'</b><button type="button" class="teamToggle listToggle"></button></div>'
    const action=document.createElement('button')
    action.type='button'
    action.textContent=concealed?'Unhide':'Hide'
    if(concealed)action.dataset.unhide=hiddenIndex
    else{
      action.className='hideDuo'
      action.onclick=()=>hidden.hide(duoId(group))
    }
    card.firstElementChild.append(action)
    const status=document.createElement('div')
    action.before(status)
    status.className='duoStatus'
    status.innerHTML='<button type="button" aria-expanded="false"></button><span hidden></span>'
    const badge=status.firstElementChild,tip=badge.nextElementSibling
    tip.id='clearStatus'+(concealed?'Hidden'+hiddenIndex:shown)
    badge.setAttribute('aria-describedby',tip.id)
    badge.onclick=()=>{
      tip.hidden=!tip.hidden
      badge.setAttribute('aria-expanded',String(!tip.hidden))
    }
    const toggle=card.querySelector('.listToggle')
    const details=document.createElement('div')
    details.className='duoDetails'
    details.setAttribute('aria-live','polite')
    card.append(details)
    function displayVersion(){
      const c=versions[group.selected],block=communityBlocker(c,taken)
      const review=visibleClearReview(c)
      tip.hidden=true
      badge.setAttribute('aria-expanded','false')
      const unverified=c.unverified
      badge.setAttribute('aria-label',unverified?'Unverified':'Verified')
      badge.innerHTML='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">'+
        (unverified?'<circle cx="12" cy="12" r="9.5"/><path d="M12 7v6m0 4h0"/>':'<path d="M4 12l5 5L20 6"/>')+'</svg>'
      tip.textContent=unverified?$('#unverifiedHelp').textContent:
        'Verified — A moderator has reviewed and approved this clear for the database.'
      const folded=card.classList.contains('folded')
      toggle.innerHTML=concealed&&folded?hiddenPortraits(c.units.map(u=>u.key||u.name),taken):communityHeading(c,folded)
      status.hidden=folded
      if(folded){details.replaceChildren();return}
      details.innerHTML=communityPortraits(c,taken)+clearLinksHTML(c)+
        (c.uncertain?'<small>Target order uncertain</small>':'')+
        (review?'<small>Review · '+esc(review)+'</small>':'')+
        (versions.length>1?'<details class="duoOptions"><summary>Other Investments</summary>'+
          versions.map((v,i)=>{
            if(i===group.selected)return ''
            const label=v.units.map(u=>esc(byKey.get(u.key)?.name||u.name)+' · '+esc(u.inv||'—')).join('<br>')
            return '<button type="button" data-version="'+i+'">'+label+'<small>By '+esc(v.credit)+
              (v.unverified?' · Unverified':'')+'</small></button>'
          }).join('')+'</details>':'')+
        '<div class="clearActions"><button class="saveDuo" aria-haspopup="dialog">Save</button>'+
        '<button '+(block?'disabled':'class="planAction"')+'>'+esc(block&&block!=='Already assigned'?block:'Add to plan')+'</button></div>'
      details.querySelectorAll('[data-version]').forEach(button=>button.onclick=()=>{
        group.selected=Number(button.dataset.version)
        displayVersion()
        details.querySelector('summary').focus({preventScroll:true})
      })
      const [keep,add]=details.querySelectorAll('.clearActions>button')
      details.append(reportButton('Duo',c.source))
      add.onclick=()=>{
        if(!communityBlocker(c,assignments()))loadTeam(communityTeam(c))
      }
      keep.disabled=block==='Pair match needs review'
      keep.onclick=()=>saveToLibrary(communityTeam(c))
    }
    bind(card,duoId(group),toggle,displayVersion)
    return card
  }
  if(!matches.length)return
  const grid=document.createElement('div')
  grid.className='duoGrid'
  list.append(grid)
  const cards=[]
  clearRows.set(grid,cards)
  arrangeClears(grid)
  function more(){
    $('#moreClears')?.remove()
    for(const group of matches.slice(shown,Math.max(shown+24,keep))){
      const card=duoCard(group)
      cards.push(card)
      grid.children[shown%grid.children.length].append(card)
      shown++
    }
    if(shown<matches.length){
      list.insertAdjacentHTML('beforeend','<button id="moreClears">Show more</button>')
      $('#moreClears').onclick=more
    }
  }
  more()
}
