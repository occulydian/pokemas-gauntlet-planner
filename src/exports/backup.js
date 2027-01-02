function exportPlan(){
  setup()
  writePlanCSV(state)
}
function writePlanCSV(plan){
  const data=planCSV(plan)
  const name=(plan.playerName||'').replace(/[\\/:*?"|]/g,'_').replace(/^\.+/,'_')
  download('csv','\uFEFF'+data,(name?name+"'s-Gauntlet-Plan":undefined))
}
function planCSV(plan){
  const rows=[backupHeader]
  function addTeam(t,kind){
    const names=targets.map(rank=>{
      const key=t.keys[t.targets.indexOf(rank)],x=byKey.get(key)
      if(!x)return key||''
      const m=t.members[key]||{},v=(!plan.planAll&&plan.roster?.[key])||ratingFor(x),level=x.species?null:m.level||v?.level
      return x.name+(level?' '+levelLabel(level):'')+((m.ex??(v?.stars===6))?' EX':'')+((m.exr??v?.role)?' EXR':'')
    })
    rows.push([t.boss,statusLabel(t),...names,t.Grids||'',t.Reference||'',t.note||'',kind,t.title||'','',JSON.stringify(t)])
  }
  for(const team of plan.teams)addTeam(team,'Battle')
  for(const team of plan.library)addTeam(team,'Saved team')
  function add(kind,name,summary,data){
    rows.push([...Array(8).fill(''),kind,name,summary,JSON.stringify(data)])
  }
  for(const [key,v] of Object.entries(plan.roster||{})){
    const x=byKey.get(key)
    add('Sync pair',x?.name||key,[levelLabel(v.level),v.stars===6?'EX':v.stars+'★',v.role?'EX Role':'',v.energy?'+'+v.energy+'E':''].filter(Boolean).join(' · '),{key,...v})
  }
  for(const key of Object.keys(plan.eggRoster||{}))add('Eggmon',byKey.get(key)?.name||key,'',{key})
  for(const card of portableCards([...plan.teams,...plan.library],plan.roster,plan.extraCards))add('Catalog pair',card.trainerName,card.pokemonName,card)
  add('Backup','Gauntlet Companion','',{
    version:3,purpose:'backup',separateEggStages:true,gauntletTitle:plan.gauntletTitle||'',rotation:plan.rotation,defaultTargets:plan.defaultTargets,
    hiddenTeams:plan.hiddenTeams||[],hiddenDuos:plan.hiddenDuos||[],
    planAll:!!plan.planAll,ignoreSoloInvestment:!!plan.ignoreSoloInvestment,
    collapsedLists:plan.collapsedLists||{},collapseTeams:plan.collapseTeams!==false,
    teamSort:plan.teamSort||'added',reverseTeams:!!plan.reverseTeams,completedLast:!!plan.completedLast,completionOrder:!!plan.completionOrder,skippedSolos:plan.skippedSolos||[],
    roster:plan.roster!=null,eggRoster:plan.eggRoster!=null,records:rows.length-1
  })
  const quote=value=>'"'+String(value).replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"'
  const data=rows.map(row=>row.map(quote).join(',')).join('\r\n')
  return data
}
function download(ext,data,name='gauntlet-plan'){
  const link=document.createElement('a')
  const type=ext==='xlsx'?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
    ext==='csv'?'text/csv;charset=utf-8':'application/json'
  link.href=URL.createObjectURL(new Blob([data],{type}))
  link.download=name+'.'+ext;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}

// Parse the planner's quoted CSV, including commas, escaped quotes and multiline notes.
function quotedRows(text,check){
  const rows=[]
  const field=/"((?:[^"]|"")*)"(,|\r?\n|$)/y
  let row=[]
  while(field.lastIndex<text.length){
    const match=field.exec(text)
    check(match)
    row.push(match[1].replaceAll('""','"'))
    if(match[2]!==','){
      rows.push(row)
      row=[]
    }
  }
  check(!row.length)
  return rows
}
function readBackupCSV(text,check){
  const rows=quotedRows(text,check)
  check(rows.every(row=>row.length===backupHeader.length)&&rows.length>=2&&backupHeader.every((name,i)=>rows[0][i]===name))
  const last=rows.pop()
  check(last[8]==='Backup')
  const config=JSON.parse(last[11])
  check([2,3].includes(config.version)&&config.records===rows.length-1&&
    typeof config.roster==='boolean'&&typeof config.eggRoster==='boolean')
  check(config.purpose===undefined||['backup','teams'].includes(config.purpose))
  // The first teams-only exports included a title but omitted all sort settings.
  const teamsOnly=config.purpose==='teams'||(config.purpose===undefined&&config.version===3&&
    config.gauntletTitle!==undefined&&config.teamSort===undefined&&!config.roster&&!config.eggRoster&&
    !rows.some(row=>row[8]==='Saved team'))
  const plan={teamsOnly,version:config.version,teams:[],library:[],extraCards:[],roster:config.roster?{}:null,eggRoster:config.eggRoster?{}:null}
  if(config.version===3){
    if(config.gauntletTitle!==undefined){
      check(typeof config.gauntletTitle==='string'&&config.gauntletTitle.length<=60)
      plan.gauntletTitle=config.gauntletTitle
    }
    check(validRotation(config.rotation)&&validOrder(config.defaultTargets))
    plan.rotation=config.rotation
    plan.defaultTargets=config.defaultTargets
    const {teamSort,reverseTeams,completedLast,skippedSolos}=config
    if(teamSort!==undefined){
      check(['added','size','completion','custom'].includes(teamSort)&&typeof reverseTeams==='boolean'&&typeof completedLast==='boolean')
      check(Array.isArray(skippedSolos)&&skippedSolos.every(s=>s&&typeof s.key==='string'&&typeof s.boss==='string'))
      const {hiddenTeams=[],hiddenDuos=[]}=config
      for(const ids of [hiddenTeams,hiddenDuos]){
        check(Array.isArray(ids))
        for(const id of ids){
          check(typeof id==='string')
          const [arena,keys]=JSON.parse(id)
          check(typeof arena==='string'&&Array.isArray(keys)&&keys.length>=1&&keys.length<=3&&
            keys.every(k=>typeof k==='string'&&k)&&id===hiddenId(arena,keys))
        }
      }
      plan.preferences={completionOrder:config.completionOrder===true,teamSort,reverseTeams,completedLast,skippedSolos,hiddenTeams,hiddenDuos}
      plan.preferences.collapsedLists={}
      for(const section of ['saved','shared','load','source','duos','autos','solos','history']){
        const value=config.collapsedLists?.[section]
        if(typeof value==='boolean')plan.preferences.collapsedLists[section]=value
      }
      if(typeof config.collapseTeams==='boolean')plan.preferences.collapseTeams=config.collapseTeams
      plan.preferences.planAll=config.planAll===true
      if(typeof config.ignoreSoloInvestment==='boolean')plan.preferences.ignoreSoloInvestment=config.ignoreSoloInvestment
    }
    plan.drafts={}
  }
  for(const cells of rows.slice(1)){
    const value=JSON.parse(cells[11])
    const {key,level,stars,role,energy,raw}=value
    switch(cells[8]){
      case 'Draft':
        check(plan.drafts&&typeof value.boss==='string'&&bosses.includes(value.boss)&&!Object.hasOwn(plan.drafts,value.boss))
        plan.drafts[value.boss]=value
        break
      case 'Battle':plan.teams.push(value);break
      case 'Saved team':plan.library.push(value);break
      case 'Sync pair':
        check(plan.roster&&typeof key==='string'&&/^\d{3}\|\d{4}(\|\d+)?$/.test(key)&&!Object.hasOwn(plan.roster,key))
        check(Number.isInteger(level)&&level>=1&&level<=10&&Number.isInteger(stars)&&stars>=1&&stars<=6&&
          [0,1].includes(role)&&[0,2,4,6,8,10].includes(energy))
        check(raw===undefined||(typeof raw==='string'&&/^\d\|\d+\|\d+\|[0-9a-f]{1,3}\|[01]\|[0-5]$/i.test(raw)))
        plan.roster[key]={level,stars,role,energy,raw}
        break
      case 'Eggmon':
        check(plan.eggRoster&&byKey.get(key)?.species&&!Object.hasOwn(plan.eggRoster,key))
        plan.eggRoster[key]=true
        break
      case 'Catalog pair':
        check([value.dexNumber,value.pokemonNumber,value.trainerName,value.trainerId,value.pokemonName,value.syncPairRole].every(s=>typeof s==='string'&&s)&&
          /^\d{3}\|\d{4}(\|\d+)?$/.test(value.dexNumber+'|'+value.pokemonNumber)&&
          [value.images,value.tags||[],value.themes||[]].every(a=>Array.isArray(a)&&a.every(s=>typeof s==='string')))
        plan.extraCards.push(value)
        break
      default:check(false)
    }
  }
  plan.separateEggStages=config.separateEggStages===true
  return upgradeEggOwnership(plan)
}
function teamReader(check,index,full){
  const validBoss=b=>bosses.includes(b)||b==='Unassigned'
  return function readTeam(t,taken,library=false){
    check(validBoss(t.boss)&&Array.isArray(t.keys)&&t.keys.length<=3&&Number.isInteger(t.status)&&t.status>=0&&t.status<=7)
    const order=t.targets===undefined?[...legacyTargets]:t.targets
    check(validOrder(order))
    const row={boss:t.boss,keys:t.keys,status:t.status,members:{},targets:order}
    if(!library&&t.status===2&&Number.isSafeInteger(t.finishOrder)&&t.finishOrder>0)row.finishOrder=t.finishOrder
    if(!library&&Number.isSafeInteger(t.customRank)&&t.customRank>=0)row.customRank=t.customRank
    for(const key of t.keys){
      if(key===null)continue
      const x=index.get(key)
      // Preserve distinct variants in legacy records. Live additions use allocationId.
      check(x&&(full||library||isOwned(x))&&!taken.has(x.id))
      taken.add(x.id)
      const m=t.members?.[key]
      if(m){
        check(typeof m.ex==='boolean'&&typeof m.exr==='boolean'&&typeof m.level==='string'&&/^(10|[1-9])?$/.test(m.level))
        row.members[key]={level:m.level,ex:m.ex,exr:m.exr}
      }
    }
    for(const field of ['Grids','Reference','note']){
      const value=t[field]??''
      check(typeof value==='string' && (field==='note'||!value||/^https?:\/\//.test(value)))
      row[field]=value
    }
    if(library){
      check(typeof t.title==='string'&&t.title.trim()&&t.title.length<=120&&t.keys.some(Boolean))
      row.title=t.title
      row.status=1
    }
    return row
  }
}
async function restore(event){
  const file=event.target.files[0]
  if(!file)return
  event.target.value=''
  const check=ok=>{if(!ok)throw Error('Invalid plan')}
  try{
    const text=(await file.text()).trim()
    const full=!text.startsWith('{')
    await catalogReady
    const plan=full?readBackupCSV(text,check):JSON.parse(text)
    if(full&&plan.teamsOnly)return notify('Choose a full backup CSV. This file contains teams only. Your data is unchanged.')
    check((full||(plan.version===1&&validRotation(plan.rotation)))&&Array.isArray(plan.teams))
    const index=new Map(byKey)
    if(full){
      addMissing(plan.extraCards,index)
      for(const key of Object.keys(plan.roster||{}))check(index.get(key)?.data)
    }
    const taken=new Set()
    const readTeam=teamReader(check,index,full)
    const teams=plan.teams.map(t=>readTeam(t,taken))
    const library=plan.library===undefined?state.library:plan.library.map(t=>readTeam(t,new Set(),true))
    if(!full && plan.library && new Set(library.map(teamIdentity)).size!==library.length){
      notify('Backup contains duplicate saved teams for the same arena. Current teams were kept.')
      return
    }
    const migration=full&&plan.version===3
    const drafts={}
    if(migration){
      for(const [boss,draft] of Object.entries(plan.drafts))drafts[boss]=readTeam(draft,new Set())
    }
    const message=migration?
      'Replace both rosters, active teams, Saved Teams, rotation and target order'+(plan.preferences?', including team sorting and hidden entries':'')+'? This CSV contains '+teams.length+' active teams and '+library.length+' saved teams.':
      full?
      'Replace both rosters, active teams and Saved Teams? Settings will stay unchanged. This CSV contains '+teams.length+' active teams and '+library.length+' saved teams.':
      'Replace the current streak with '+teams.length+' teams? '+(plan.library?'Saved Teams will also be replaced with '+library.length+' entries. ':'')+'Your roster will stay unchanged.'
    const warning=[...teams,...library,...Object.values(drafts)].some(exceedsTeamLimits)?
      ' Some fields exceed current limits. Restore their full contents?':''
    const seenFamilies=new Set(),conflicts=new Set()
    for(const team of teams)for(const key of team.keys){
      const family=index.get(key)?.family
      if(!family)continue
      if(seenFamilies.has(family))conflicts.add(family)
      seenFamilies.add(family)
    }
    const duplicates=conflicts.size?' This streak repeats Eggmon families ('+[...conflicts].join(', ')+'). Only one variant per family can be used. Remove extra variants after restoring.':''
    if(!await ask(message+warning+duplicates,'Restore'))return
    const next={...state,teams,library,archiveId:null,gauntletTitle:plan.gauntletTitle||''}
    if(full)Object.assign(next,{planAll:false,roster:plan.roster,eggRoster:plan.eggRoster,extraCards:plan.extraCards})
    else next.rotation=plan.rotation
    if(full)Object.assign(next,{hiddenTeams:[],hiddenDuos:[],skippedSolos:[]})
    if(migration)Object.assign(next,plan.preferences,{rotation:plan.rotation,defaultTargets:plan.defaultTargets})
    if(!restorePlan(next,'streak restore'))return
    state=next
    listOverrides.clear()
    savedDraft=null
    newTeams=drafts // Legacy CSV drafts are temporary too.
    active=0
    localStorage.removeItem(recoveryKey('undo'))
    if(full)addMissing(state.extraCards)
    setup();switchTab(tab)
    confirmationNotice(migration?'CSV restored, including rotation and target order.':full?'CSV restored. Both rosters, active teams and Saved Teams were loaded. Settings were kept.':'Streak restored.')
  }catch{notify('Could not restore. Choose an original full CSV backup or a legacy plan JSON with its matching roster. Older CSV reports cannot be restored.')}
}
