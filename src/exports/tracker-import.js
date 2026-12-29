const isUrshifuChoice=matches=>matches.length===2&&matches.every(x=>['157|0892','157|0892|2'].includes(x.key))
function chooseVariants(rows,roster,skipped){
  const box=document.createElement('dialog')
  box.id='variants'
  box.setAttribute('aria-labelledby','variantTitle')
  if(rows.length===1&&isUrshifuChoice(rows[0].matches)){
    const {matches,settings}=rows[0]
    box.innerHTML='<form method="dialog"><h2 id="variantTitle">Is Victor’s Urshifu Dark or Water?</h2><div class="orderActions">'+
      matches.map(x=>'<button value="'+esc(x.key)+'">'+esc(x.type)+'</button>').join('')+
      '</div><button value="">Cancel</button></form>'
    document.body.append(box)
    return new Promise(resolve=>{
      box.onclose=()=>{
        box.remove()
        if(box.returnValue)roster[box.returnValue]=settings
        resolve(Boolean(box.returnValue))
      }
      box.showModal()
    })
  }
  box.innerHTML=`<form>
    <h2 id="variantTitle">Match sync pairs</h2>
    <p>These names belong to multiple pairs. Check each match or import the Tracker JSON export for exact IDs.</p>
    ${rows.map(({line,matches})=>`<label style="display:block;margin-bottom:16px">${esc(line)} ${requiredMark}
      <select required style="display:block;width:100%">
        <option value="">Choose a variant</option>
        ${matches.map((x,i)=>{
          const date=x.data.releaseDate?new Date(x.data.releaseDate*1000).toISOString().slice(0,10):''
          return '<option value="'+esc(x.key)+'">'+esc(isUrshifuChoice(matches)?x.type:[x.type,date,'Variant '+(i+1)].filter(Boolean).join(' · '))+'</option>'
        }).join('')}
        <option value="skip">Skip this entry</option>
      </select></label>`).join('')}
    <p><small>${requiredMark} Choose a variant or skip each entry.</small></p>
    <button type="button">Cancel</button> <button class="primary">Continue</button>
  </form>`
  document.body.append(box)
  return new Promise(resolve=>{
    box.onclose=()=>{box.remove();resolve(box.returnValue==='apply')}
    box.querySelector('button').onclick=()=>box.close()
    const selects=[...box.querySelectorAll('select')]
    box.onchange=event=>{
      const selected=event.target
      const group=selects.filter(s=>s.options[1].value===selected.options[1].value)
      if(group.length===2&&selected.options.length===4){
        const other=group.find(s=>s!==selected)
        if(other.value!=='skip'&&[1,2].includes(selected.selectedIndex))other.selectedIndex=3-selected.selectedIndex
        return
      }
      const used=new Set(group.map(s=>s.value))
      for(const select of group)for(const option of select.options)
        option.disabled=!!option.value&&option.value!=='skip'&&option.value!==select.value&&used.has(option.value)
    }
    box.querySelector('form').onsubmit=e=>{
      e.preventDefault()
      selects.forEach(({value},i)=>{
        if(value==='skip')skipped.push(rows[i].line)
        else roster[value]=rows[i].settings
      })
      box.close('apply')
    }
    box.showModal()
  })
}
async function readTracker(text){
  text=text.trim()
  const roster={}, skipped=[], variants=[]
  if(text.startsWith('{')){
    for(const [key,raw] of Object.entries(JSON.parse(text))){
      const p=byKey.get(key)?.data
      if(!p){skipped.push(key);continue}
      if(typeof raw!=='string'||!/^\d\|\d+\|\d+\|[0-9a-f]{1,3}\|[01]\|[0-5]$/i.test(raw))throw Error('Invalid tracker settings')
      const [level,image,,,role,grid]=raw.split('|').map(Number)
      if(image>=Math.max(1,p.images.length))throw Error('Invalid portrait selection')
      let stars=Number(p.syncPairRarity)+(p.trainerName==='Player'?Math.floor(image/2):image)
      if(p.trainerName==='Player'&&p.pokemonName==='Alcremie')stars=p.images[image].includes('_5.png')?5:4
      roster[key]={raw,level:level+1,stars,role,energy:grid*2}
    }
  }else{
    for(const line of text.split(/\r?\n/).filter(x=>x.trim())){
      const m=line.trim().match(/^(.+?)\s+\[(10|[1-9])\/5(?: (EX|[1-5]★))?( R)?(?: \+(2|4|6|8|10)E)?\]$/)
      if(!m)throw Error('Use a Sync Pairs Tracker JSON or text export.')
      const matches=catalog.pairs.filter(p=>(p.trackerName||p.name).toLowerCase()===m[1].toLowerCase())
      const settings={level:+m[2],stars:m[3]==='EX'?6:Number(m[3]?.[0]||5),role:+!!m[4],energy:+(m[5]||0)}
      if(!matches.length)skipped.push(m[1])
      else if(matches.length===1)roster[matches[0].key]=settings
      else variants.push({line:line.trim(),matches,settings})
    }
    // Text exports omit copy IDs. Keep each copy’s settings in export order.
    const unresolved=[]
    for(const key of new Set(variants.map(row=>row.matches[0].key))){
      const group=variants.filter(row=>row.matches[0].key===key)
      const {matches,settings}=group[0]
      if(group.length<=matches.length&&matches.every(pair=>copyNumbers.has(pair.key))){
        for(const pair of matches){
          const row=group[copyNumbers.get(pair.key)-1]
          if(row)roster[pair.key]=row.settings
        }
      }else if(group.length===matches.length&&group.every(row=>row.line===group[0].line)){
        for(const pair of matches)roster[pair.key]={...settings}
      }else unresolved.push(...group)
    }
    if(unresolved.length&&!await chooseVariants(unresolved,roster,skipped))return null
  }
  if(!Object.keys(roster).length)throw Error('No eligible pairs found. Previous roster kept. '+skipped.slice(0,10).join(', '))
  return {roster,skipped}
}
function readEggRoster(text){
  if(!text.trim().startsWith('{'))throw Error('Choose a JSON export from Tracker Egg Mode. Text exports omit the selected role.')
  const entries=Object.entries(JSON.parse(text)),roster={}
  for(const [key,raw] of entries){
    const variants=catalog.eggs.filter(x=>x.trackerKey===key)
    if(!variants.length||typeof raw!=='string'||!/^\d\|\d+\|\d+\|[0-9a-f]{1,3}\|[01]\|[0-5]$/i.test(raw))
      throw Error('Unrecognized Eggmon. Check for updates or use an Egg Mode JSON export. Previous selections kept.')
    const code=variants[0].imageRoles[Number(raw.split('|')[1])]
    const matches=variants.filter(x=>x.role===({A:'Strike',B:'Tech',C:'Support'})[code])
    if(!matches.length)throw Error('Unknown Eggmon role. Previous selections kept.')
    for(const x of matches)roster[x.id]=true
  }
  if(!entries.length)throw Error('No Eggmons found. Previous selections kept.')
  return {roster,skipped:[],count:entries.length}
}
