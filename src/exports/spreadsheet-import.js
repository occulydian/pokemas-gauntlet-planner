function streakCheck(ok,message){
  if(!ok)throw new RangeError(message||'Choose an intact Companion streak workbook (.xlsx).')
}
function streakError(error){
  return error instanceof RangeError?error.message:'Could not read this workbook. Choose a Companion streak (.xlsx).'
}
// Read only the parts used by a Companion workbook. Never fetch external relationships.
async function streakArchive(file){
  streakCheck(file.size<=10000000,'Choose a streak workbook under 10 MB.')
  const data=new Uint8Array(await file.arrayBuffer()),view=new DataView(data.buffer)
  const word=i=>view.getUint16(i,true),long=i=>view.getUint32(i,true)
  const decoder=new TextDecoder(),files=new Map()
  let end=data.length-22,budget=24000000
  while(end>=0&&end>=data.length-65557&&long(end)!==0x06054b50)end--
  streakCheck(end>=0&&long(end)===0x06054b50&&word(end+10)<=500)
  let pos=long(end+16)
  for(let i=0;i<word(end+10);i++){
    streakCheck(long(pos)===0x02014b50)
    const path=decoder.decode(data.subarray(pos+46,pos+46+word(pos+28)))
    files.set(path,pos)
    pos+=46+word(pos+28)+word(pos+30)+word(pos+32)
  }
  return async(path,optional=false)=>{
    const p=files.get(path)
    if(optional&&p===undefined)return null
    streakCheck(p!==undefined)
    const local=long(p+42),method=word(p+10),size=long(p+24)
    const start=local+30+word(local+26)+word(local+28),stop=start+long(p+20)
    budget-=size
    streakCheck(budget>=0&&long(local)===0x04034b50&&stop<=data.length&&[0,8].includes(method))
    let bytes=data.subarray(start,stop)
    if(method===8){
      const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
      bytes=new Uint8Array(size)
      let offset=0
      while(true){
        const {done,value}=await reader.read()
        if(done)break
        if(offset+value.length>size){await reader.cancel();streakCheck(false)}
        bytes.set(value,offset)
        offset+=value.length
      }
      streakCheck(offset===size)
    }
    streakCheck(bytes.length===size&&workbookCRC(bytes)===long(p+16))
    const text=decoder.decode(bytes)
    streakCheck(!/<!DOCTYPE/i.test(text))
    const doc=new DOMParser().parseFromString(text,'application/xml')
    streakCheck(!doc.querySelector('parsererror'))
    return doc
  }
}
const streakNodes=(node,name)=>node?Array.from(node.getElementsByTagNameNS('*',name)):[]
const streakText=node=>streakNodes(node,'t').map(t=>t.textContent).join('').replace(/_x000D_\n/gi,'\n')
const streakAttr=(node,key)=>node?.getAttribute(key)||''
function streakPairName(x){
  // The on-screen name can hide a copy number based on the viewer's roster.
  if(copyNumbers.has(x.key))return x.trackerName+' #'+copyNumbers.get(x.key)
  if(x.name==='Victor (Academy) & Urshifu')return x.name+' ('+x.type+')'
  return x.species||x.name||x.key
}
// Excel may encode the same solid fill as RGB, a theme accent or an indexed color.
async function streakFillColors(styles,book,part){
  const attr=streakAttr,all=streakNodes
  const palette=all(all(styles,'indexedColors')[0],'rgbColor').map(c=>attr(c,'rgb'))
  const defaults='000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333'.split(' ')
  const theme=[...book.values()].find(r=>attr(r,'Type').endsWith('/theme'))
  const path=theme?new URL(attr(theme,'Target'),'https://local/xl/').pathname.slice(1):'xl/theme/theme1.xml'
  const scheme=all(await part(path,true),'clrScheme')[0]
  const themeColors=['lt1','dk1','lt2','dk2','accent1','accent2','accent3','accent4','accent5','accent6','hlink','folHlink'].map(name=>{
    const color=all(scheme,name)[0]?.firstElementChild
    return attr(color,'lastClr')||attr(color,'val')
  })
  return all(styles,'fill').map(fill=>{
    const pattern=all(fill,'patternFill')[0],kind=attr(pattern,'patternType')
    if(kind==='none'||(pattern&&!kind))return ''
    if(kind!=='solid')return 'unsupported'
    const fg=all(pattern,'fgColor')[0]
    let rgb=attr(fg,'rgb')
    if(attr(fg,'theme'))rgb=themeColors[Number(attr(fg,'theme'))]
    if(attr(fg,'indexed')){
      const i=Number(attr(fg,'indexed'))
      rgb=palette[i]||defaults[i]
    }
    // Tint preserves hue except at the endpoints.
    if(Number(attr(fg,'tint'))===1)return 'FFFFFF'
    if(Number(attr(fg,'tint'))===-1)return '000000'
    return /^[a-f0-9]{6}([a-f0-9]{2})?$/i.test(rgb||'')?rgb.slice(-6).toUpperCase():'unsupported'
  })
}
const streakGreen='146044'
async function readStreak(file){
  await catalogReady
  const part=await streakArchive(file)
  const attr=streakAttr,all=streakNodes
  const id=node=>node.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')
  const relations=async path=>new Map(all(await part(path,true),'Relationship').map(r=>[attr(r,'Id'),r]))
  const book=await relations('xl/_rels/workbook.xml.rels')
  const sheets=all(await part('xl/workbook.xml'),'sheet')
  function sheetPath(name){
    const node=sheets.find(s=>attr(s,'name')===name)
    streakCheck(node,'Keep the Streak and Pair IDs tabs in the exported workbook.')
    return new URL(attr(book.get(id(node)),'Target'),'https://local/xl/').pathname.slice(1)
  }
  const path=sheetPath('Streak'),sheet=await part(path)
  const rels=await relations(path.replace(/([^/]+)$/,'_rels/$1.rels'))
  const strings=all(await part('xl/sharedStrings.xml',true),'si').map(streakText)
  const styles=await part('xl/styles.xml')
  const fills=await streakFillColors(styles,book,part)
  const colors=all(all(styles,'cellXfs')[0],'xf').map(x=>fills[Number(attr(x,'fillId'))])
  function rows(doc){
    return all(doc,'row').map(row=>{
      const cells={number:attr(row,'r')}
      for(const c of all(row,'c')){
        const address=attr(c,'r'),col=address.replace(/[0-9]+$/,'')
        const type=attr(c,'t'),v=all(c,'v')[0]?.textContent||''
        const value=type==='s'?strings[Number(v)]:type==='inlineStr'?streakText(c):v
        streakCheck(typeof value==='string')
        cells[col]={address,value:value.trim(),color:colors[Number(attr(c,'s'))]??'unsupported',formula:all(c,'f')[0]?.textContent}
      }
      return cells
    })
  }
  const meta=rows(await part(sheetPath('Pair IDs')))
  streakCheck(meta[0]?.A?.value==='Companion streak 1')
  const legacyIds=new Set(meta.slice(1).map(row=>row.B?.value))
  const links=new Map(),notes=new Map()
  for(const link of all(sheet,'hyperlink')){
    // Calc and Excel can store the URL fragment separately from the external link.
    const url=attr(rels.get(id(link)),'Target'),location=attr(link,'location')
    links.set(attr(link,'ref'),url+(location&&!url.includes('#')?'#'+location:''))
  }
  for(const r of rels.values()){
    if(!attr(r,'Type').endsWith('/comments'))continue
    const comments=await part(new URL(attr(r,'Target'),'https://local/'+path).pathname.slice(1))
    for(const c of all(comments,'comment'))notes.set(attr(c,'ref'),streakText(c))
  }
  const names=new Map(),taken=new Set()
  const normalize=s=>s.trim().replace(/\s+/g,' ').toLowerCase()
  for(const x of byKey.values()){
    const key=normalize(streakPairName(x))
    if(!names.has(key))names.set(key,[])
    names.get(key).push(x)
  }
  function member(cell,t){
    const [name,...rest]=cell.value.split(/\r?\n/),investment=rest.join(' ').trim()
    const choices=(names.get(normalize(name))||[]).filter(x=>!x.species||normalize(x.role)===normalize(investment))
    let x=choices.length===1?choices[0]:null
    if(!x){
      const copies=[...copyNumbers.keys()].filter(key=>normalize(byKey.get(key)?.trackerName||'')===normalize(name))
      if(copies.length){
        const known=copies.filter(key=>legacyIds.has(key))
        streakCheck(known.length===1,cell.address+' needs #1 or #2 after the pair name. Check the original streak for the copy number.')
        x=byKey.get(known[0])
      }
    }
    if(normalize(name)==='victor (academy) & urshifu'){
      const variants=[...byKey.values()].filter(v=>normalize(v.name||'')===normalize(name)&&legacyIds.has(v.key))
      streakCheck(variants.length===1,cell.address+' needs (Dark) or (Water) after Urshifu.')
      x=variants[0]
    }
    streakCheck(x,cell.address+' needs a known pair name. Include the role below an Eggmon.')
    streakCheck(!taken.has(allocationId(x)),cell.address+' repeats a sync pair or Eggmon family.')
    taken.add(allocationId(x))
    if(!x.species){
      const m=/^(5\+[1-5]|10|[1-9]|\?)?(?:\s*(EX))?(?:\s*(R))?$/i.exec(investment)
      streakCheck(m,cell.address+' needs a move level from 1 to 10, optionally followed by EX and R.')
      const level=m[1]?.includes('+')?String(5+Number(m[1][2])):m[1]==='?'?'':m[1]||''
      t.members[x.key]={level,ex:!!m[2],exr:!!m[3]}
    }
    return x.key
  }
  function readLink(cell){
    if(!cell)return ''
    const formula=cell.formula?.match(/^HYPERLINK\s*\(\s*"([^"]+)"/i)
    const url=formula?.[1]||(validTeamLink(cell.value)?cell.value:links.get(cell.address))
    if(!url&&!cell.value&&!cell.formula)return ''
    streakCheck(validTeamLink(url||'')&&!new URL(url).username&&!new URL(url).password,cell.address+' needs an HTTP or HTTPS link.')
    return url
  }
  const data=rows(sheet),teams=[],arenas=[],columns=['ABCDE','FGHIJ','KLMNO']
  let current=[]
  for(let i=2;i<data.length;i++){
    const row=data[i]
    if(data[i+2]?.A?.value==='Target 1'){
      current=columns.map(cols=>{
        const boss=row[cols[0]]?.value.replace(/\s+(?:\d+\s*\/\s*\d+|·\s*\d+ (?:cleared|completed) at export)$/,'')||''
        if(!boss)return ''
        streakCheck((bosses.includes(boss)||boss==='Unassigned')&&!arenas.includes(boss),'Check the arena name at '+row[cols[0]].address+'.')
        arenas.push(boss)
        return boss
      })
      i+=2
      continue
    }
    columns.forEach((cols,j)=>{
      const cells=[...cols].map(c=>row[c]),pairs=cells.slice(0,3).filter(c=>c?.value)
      if(!pairs.length){
        streakCheck(!cells.some(c=>c?.value),'Remove stray links on empty teams or add a pair.')
        return
      }
      const boss=current[j]
      streakCheck(boss,'Missing arena above '+pairs[0].address+'.')
      const color=pairs[0].color||''
      const [r,g,b]=color.match(/../g)?.map(v=>parseInt(v,16))||[]
      const green=color!=='unsupported'&&g>r&&g>b
      streakCheck(green||!color||color==='FFFFFF',pairs[0].address+' needs a green fill for completed or no fill for planned.')
      const t={boss,targets:[1,2,3],members:{},status:green?2:1,Grids:readLink(cells[3]),Reference:readLink(cells[4]),
        note:[...cols].map(col=>notes.get(col+row.number)).filter(Boolean).join('\n')}
      t.keys=cells.slice(0,3).map(c=>c?.value?member(c,t):null)
      teams.push(t)
    })
  }
  streakCheck(teams.length,'No teams found. Keep the exported arena and target headers.')
  const original=['B','C','D'].map(col=>meta[0][col]?.value)
  const assigned=original.filter(b=>b!=='Unassigned')
  const rotation=validRotation(original)&&assigned.every((b,i)=>arenas[i]===b)?original:arenas.slice(0,3)
  while(rotation.length<3)rotation.push('Unassigned')
  const player=data[0].K?.value.match(/^Trainer\s*·\s*(.+)$/)?.[1]||''
  return {teams:snapshotBattles(teams,streakCheck),rotation,defaultTargets:[1,2,3],player,
    gauntletTitle:data[0].A?.value.slice(0,60)||'Imported streak'}
}
async function importStreak(event){
  const file=event.target.files[0]
  event.target.value=''
  if(!file)return
  try{
    const {teams,rotation,gauntletTitle}=await readStreak(file)
    const count=teams.filter(t=>t.status===2).length
    if(!await ask('Replace your active streak and drafts with '+count+' completed and '+(teams.length-count)+' planned teams? Your roster, Saved Teams and History will stay unchanged.','Replace active streak'))return
    const next={...state,teams,rotation,gauntletTitle,archiveId:null,teamSort:'added',completedLast:false,reverseTeams:false}
    if(!restorePlan(next,'streak import'))return
    state=next
    newTeams={}
    active=0
    listOverrides.clear()
    localStorage.removeItem(recoveryKey('undo'))
    setup();switchTab(tab)
    confirmationNotice('Streak imported.')
  }catch(error){notify(streakError(error))}
}
