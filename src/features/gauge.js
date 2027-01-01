const openGauge=new URLSearchParams(location.search).get('test')==='gauge'
const bulu=catalog.bosses.find(b=>b.name==='Tapu Bulu')
const knownStarts=new Map([['Tapu Bulu',1.5],['Entei',2.75],['Azelf',2.75],['Cobalion',1.5],['Cresselia',2],['Latias',0.6],['Latios',0.85],['Moltres',1.5],
  ['Raikou',1.5],['Regirock',1.5],['Registeel',1.6],['Terrakion',0.8],['Tornadus',0.6],['Uxie',1.6]])
// Standard costs from Bulbapedia's List of moves in Pokémon Masters EX.
// Enemy variants and decisions based on target status are estimates.
const moveCosts=new Map()
for(const [cost,names] of [
  'Fly,Quick Attack',
  'Confusion,Double Team,Leer,Metal Claw,Mud Slap,Swagger',
  'Aerial Ace,Air Cutter,Air Slash,Body Slam,Brick Break,Brutal Swing,Bulk Up,Calm Mind,Dazzling Gleam,Defog,Dragon Breath,Dragon Claw,Electroweb,Energy Ball,Facade,Fire Fang,Fire Punch,Fire Spin,Flame Charge,Flamethrower,Headbutt,Hidden Power,Ice Beam,Ice Punch,Iron Defense,Power-Up Punch,Psybeam,Rain Dance,Rock Smash,Rock Tomb,Slash,Spark,Steel Wing,Stomp,Stomping Tantrum,Stored Power,Swift,Swords Dance,Telekinesis,Thunder Fang,Thunder Punch,Thunder Wave,Thunderbolt,Toxic,Twister,Water Pulse,X-Scissor,Zen Headbutt',
  'Brave Bird,Bulldoze,Close Combat,Crunch,Discharge,Double-Edge,Draco Meteor,Dragon Pulse,Drain Punch,Earth Power,Earthquake,Eruption,Explosion,Fire Blast,Flare Blitz,Flash Cannon,Focus Blast,Giga Drain,Hammer Arm,Heat Wave,Hurricane,Icy Wind,Iron Head,Iron Tail,Mega Kick,Outrage,Overheat,Poison Jab,Psychic,Rock Slide,Sacred Fire,Sacred Sword,Safeguard,Seed Bomb,Shadow Ball,Stone Edge,Surf,Thunder,Wild Charge,Wood Hammer',
  'Giga Impact,Hyper Beam'
].entries())for(const name of names.split(','))moveCosts.set(name,cost)

// Separate opening actions from the repeated sequence. Keep independent
// positions for each opponent so removing a side doesn't restart the boss.
function movePlan(text){
  const opener=text.match(/(?:try to use|Uses|to queue) ([A-Z][A-Za-z -]+?)(?= once|,| if | then| \()/)?.[1]
  const line=text.match(/^Sequence\*?: (.+)/m)?.[1]||text
  const loop=line.replace('Wild Charge - Spark','Wild Charge -> Spark')
    .replace('Uses only Draco Meteor.','Draco Meteor').split(/\s*->\s*/).filter(n=>n!=='loop')
  return {opener,loop}
}
function setupRotation(){
  const {arena,phase,half}=gauge
  const bar=arena.bars[phase]
  const plans={}
  for(const [actor,p] of Object.entries(bar.patterns)){
    let text=half&&p.moves_after_half||p.moves
    if(arena.name==='Tornadus'){
      const [normal,paralyzed]=text.split('\nParalyzed\n')
      text=gauge.paralyzed.has(arena)?paralyzed:phase===0?'Hurricane -> Hurricane -> Rain Dance':normal
    }
    if(actor==='Latios'&&half&&phase===0)text='Will try to use Telekinesis once.\nSequence: Draco Meteor'
    plans[actor]={...movePlan(text),position:0}
  }
  const actors=Object.keys(plans)
  const order=bar.turn_order?.toUpperCase().match(/[A-Z]+/g).map(word=>actors.find(n=>n.toUpperCase()===word)).filter(Boolean)
  gauge.rotation={plans,order:order||[arena.name],turn:0}
}
function nextActor(){
  const {turn,order}=gauge.rotation
  for(let i=turn;i<turn+order.length;i++){
    const actor=order[i%order.length]
    if(actor===gauge.arena.name||gauge.arena.sides.some(s=>s.name===actor&&gauge.sides.has(s)))return {actor,i}
  }
}
function plannedMove(){
  const {actor,i}=nextActor()
  const plan=gauge.rotation.plans[actor]
  const {loop,position,opener}=plan
  let name=opener,index=position
  if(!name){
    for(let step=0;step<loop.length;step++){
      const raw=loop[index++%loop.length]
      name=raw.replace(/[*!]/g,'')
      // After two Hurricanes Tornadus checks for rain on every turn.
      if(name==='Rain Dance'&&gauge.weather){
        name='Hurricane'
        index--
      }
      const uses=gauge.uses[name]||0
      if(raw.endsWith('*')||raw==='Heat Wave!'){
        const limit=({ 'Double Team':actor==='Latias'?Infinity:2,'Flame Charge':3,'Air Cutter':2,
          'Quick Attack':gauge.phase===2?3:1,Swagger:gauge.half?Infinity:2,
          Swift:actor==='Terrakion'?2:1,Earthquake:2 })[name]??1
        if(uses>=limit)continue
      }
      break
    }
  }
  return {actor,i,plan,index,name,cost:moveCosts.get(name)}
}
const rotations=bulu.bars.map(bar=>{
  const pattern=bar.patterns['Tapu Bulu']
  return [pattern.moves,pattern.moves_after_half].map(text=>
    Object.fromEntries(text.split('\n')[1].split(' | ').map(entry=>entry.split(': '))))
})
function accelerationDuration(){
  const permanent=gauge.arena.special_rules.flat().some(rule=>/field effects .*are permanent/i.test(rule))
  return permanent?Infinity:50
}
// Conditional gauge passives add level / 4 divided by active team size.
function weatherPassive(){
  const pattern=gauge.arena.bars[gauge.phase].patterns[gauge.arena.name]
  const skill=pattern.skills.find(s=>/^(Speeding Sun|Racing Rain) /.test(s))
  if(!skill)return null
  const [name,level]=skill.match(/^(?:Speeding Sun|Racing Rain) (\d+)/)
  const rain=name.startsWith('Racing Rain')
  return {name,level:Number(level),id:rain?'gRain':'gSun',weather:rain?'Rainy Weather':'Sunny Weather'}
}
function weatherFactor(){
  return 1+gauge.passive.level/(4*(1+gauge.sides.size))
}
function startWeather(){
  gauge.passive=weatherPassive()
  const pattern=gauge.arena.bars[gauge.phase].patterns[gauge.arena.name]
  gauge.weather=!!gauge.passive&&pattern.start.includes(gauge.passive.weather)
}
const gaugeArenas=[...catalog.bosses].sort((a,b)=>a.name.localeCompare(b.name))
const gauge={testFree:true,autoSpeed:true,pace:1,started:null,frame:0,auto:true}
// Experimental zero-cost triggers reported by players. Keys are HP bar numbers.
const freeOpeners=new Set(['Cresselia','Latias','Moltres','Raikou','Registeel','Tornadus','Uxie','Terrakion'])
const freeHalfMoves={
  Cresselia:{3:'Hyper Beam'},
  Uxie:{3:'Thunder'},
  Terrakion:{1:'Swords Dance',2:'Calm Mind',3:'Sacred Sword'}
}
function newBarEvents(){
  return {syncs:0,extra:null,opened:false,halfUsed:false,lastFree:''}
}
function upcoming(){
  const {arena,phase,events}=gauge
  if(arena===bulu){
    const name=rotations[phase][Number(gauge.half)][gauge.count]
    return {name,cost:moveCosts.get(name)}
  }
  const bar=phase+1
  const move=events.extra?{name:events.extra,cost:moveCosts.get(events.extra),extra:true}:plannedMove()
  if(!gauge.testFree)return move
  const start=bar>=2&&(freeOpeners.has(arena.name)||(arena.name==='Regirock'&&bar===3))
  const halfMove=freeHalfMoves[arena.name]?.[bar]
  if(move.extra||(!gauge.half&&!events.opened&&start)||
    (gauge.half&&!events.halfUsed&&move.name===halfMove)){
    move.free=true
    move.cost=0
  }
  return move
}
function grantsAcceleration(event){
  const pattern=gauge.arena.bars[gauge.phase].patterns[gauge.arena.name]
  return /gauge acceleration/i.test(pattern[event])
}
function gaugeRate(){
  return baseRate()*(gauge.boost>0?1.5:1)
}
// Count only the portion of the wait covered by the field effect.
function secondsUntil(points){
  const normal=points/baseRate()
  return normal-0.5*Math.min(normal/1.5,gauge.boost/gauge.pace)
}
// Community Speed multipliers, indexed by rank + 6.
const speedFactors=[0.38,0.41,0.45,0.5,0.55,0.66,1,1.5,1.8,2,2.2,2.4,2.6]
function speedRank(actor){
  return gauge.ranks.get(actor)??0
}
function rankPicker(actor,index){
  const choices=speedFactors.map((_,i)=>{
    const rank=6-i
    return `<option value="${rank}" ${rank===speedRank(actor)?'selected':''}>${rank>0?'+':''}${rank}</option>`
  })
  return `<select data-rank="${index}" aria-label="${esc(actor.name)} Speed rank">${choices.join('')}</select><small data-factor="${index}">${speedFactors[speedRank(actor)+6]}×</small>`
}
function transitionSpeed(event){
  const {arena,phase,ranks,halfRanks}=gauge
  if(event==='half_hp'&&!gauge.half){
    // Undo only the automatic change, including where the rank hit the cap.
    for(const [actor,previous] of halfRanks)ranks.set(actor,previous)
    halfRanks.clear()
    return
  }
  halfRanks.clear()
  if(!gauge.autoSpeed)return
  const text=arena.bars[phase].patterns[arena.name][event]
  if(/opponent's speed/i.test(text))return
  const match=text.match(/Speed ([+-]\d+)|([+-]\d+) Speed/i)
  if(!match)return
  const delta=Number(match[1]||match[2])
  const targets=/all allies/i.test(text)?[arena,...gauge.sides]:[arena]
  for(const actor of targets){
    if(event==='half_hp')halfRanks.set(actor,speedRank(actor))
    ranks.set(actor,Math.max(-6,Math.min(6,speedRank(actor)+delta)))
  }
}
function paralysisRank(actor){
  const base=actor.condition_mitigation.paralysis
  return base==='Immune'?10:Math.min(10,base+(actor===gauge.arena?gauge.resistanceGain:0))
}
// Estimate: paralysis halves Speed before mitigation. Each rank removes
// one tenth of that penalty, so rank 5 leaves 75% of normal Speed.
function paralysisFactor(actor){
  return (10+paralysisRank(actor))/20
}
function paralysisControl(actor,index){
  const id=index?'gParalyzed'+index:'gParalyzed'
  const rank=paralysisRank(actor)
  const note=rank===10?'Immune':'Est. −'+(10-rank)*5+'% Speed'
  return `<label title="Paralysis mitigation ${rank}"><input type="checkbox" id="${id}" data-paralysis="${index}"
    aria-label="${esc(actor.name)} paralyzed" ${rank===10?'disabled':''} ${gauge.paralyzed.has(actor)?'checked':''}>Paralyzed <small>${note}</small></label>`
}
function mitigationPicker(arena){
  if(!['Cobalion','Uxie'].includes(arena.name))return ''
  const ranks=arena.name==='Cobalion'?[1,3,5,7,9,10]:[8,9,10]
  const choices=ranks.map(rank=>`<option value="${rank}" ${rank===paralysisRank(arena)?'selected':''}>${rank===10?'Immune':rank}</option>`)
  return `<label>Paralysis mitigation <select id="gMitigation">${choices.join('')}</select></label>`
}
function setMitigation(rank){
  const actor=gauge.arena
  gauge.resistanceGain=rank-actor.condition_mitigation.paralysis
  if(rank===10)gauge.paralyzed.delete(actor)
  $('#gParalysis').innerHTML=paralysisControl(actor,0)
  if($('#gMitigation'))$('#gMitigation').value=rank
}
function cleanseParalysis(){
  if(!gauge.paralyzed.delete(gauge.arena))return
  const skills=gauge.arena.bars[gauge.phase].patterns[gauge.arena.name].skills
  const gain=skills.find(s=>s.startsWith('Lessen Affliction '))?.match(/Lessen Affliction (\d+)/)
  setMitigation(Math.min(10,paralysisRank(gauge.arena)+Number(gain?.[1]??0)))
}
function baseRate(){
  const speeds=[gauge.arena,...gauge.sides].map(actor=>{
    const stats=actor===gauge.arena?actor.bars[gauge.phase].stats:actor.stats
    return stats.speed*speedFactors[speedRank(actor)+6]*(gauge.paralyzed.has(actor)?paralysisFactor(actor):1)
  })
  speeds.sort((a,b)=>b-a)
  const weighted=speeds.reduce((total,speed,i)=>total+speed*(3-i),0)/3
  return (750+weighted)/7500*gauge.pace*(gauge.weather?weatherFactor():1)
}
// A sync consumes no gauge or regular move slot. Apply its effects and
// immediately expose the next attack to both manual and automatic queueing.
function advanceSync(){
  const {arena,phase,events}=gauge
  gauge.count=4
  events.syncs++
  if(arena.name==='Uxie'&&events.syncs===2&&phase<2){
    events.extra=phase===0?'Power-Up Punch':'Calm Mind'
  }
  if(arena.bars[phase].patterns[arena.name].skills.some(s=>s.startsWith('Sync Cure:')))cleanseParalysis()
}
function spendMove(skip=false){
  const {name,cost,actor,i,plan,index,free,extra}=upcoming()
  const events=gauge.events
  if(extra)events.extra=null
  else if(gauge.half)events.halfUsed=true
  else events.opened=true
  if(!skip){
    gauge.amount-=cost
    gauge.last=(actor?actor+' · ':'')+name+(free?' (free)':' (−'+cost+')')
    if(free)events.lastFree=name
  }
  if(plan){
    if(!plan.opener)gauge.uses[name]=(gauge.uses[name]||0)+1
    plan.opener=null
    plan.position=index
    gauge.rotation.turn=i+1
    if(name==='Explosion'&&!skip)gauge.sides.delete(gauge.arena.sides.find(s=>s.name===actor))
  }
  if(!skip||gauge.arena===bulu){
    gauge.count--
    if(gauge.count===0)advanceSync()
  }
}
// Settle elapsed time before any control changes the rate or rotation.
function tickGauge(){
  if(gauge.started===null)return
  const now=performance.now()
  const elapsed=(now-gauge.started)/1000
  const boosted=Math.min(gauge.boost,elapsed*gauge.pace)
  gauge.amount+=(elapsed+0.5*boosted/gauge.pace)*baseRate()
  gauge.boost-=boosted
  gauge.started=now
  while(gauge.auto&&gauge.count&&gauge.amount>=upcoming().cost)spendMove()
  gauge.amount=Math.min(6,gauge.amount)
}
function pauseGauge(){
  cancelAnimationFrame(gauge.frame)
  tickGauge()
  gauge.started=null
}
function updateGauge(){
  cancelAnimationFrame(gauge.frame)
  paintGauge()
}
function paintGauge(){
  tickGauge()
  const running=gauge.started!==null,value=gauge.amount
  const {name,cost,actor,free}=upcoming()
  $('#gPlay').textContent=running?'Pause':'Play'
  if(Number($('#gCount').value)!==gauge.count)$('#gCount').value=gauge.count
  const prefix=gauge.arena.sides.length?actor+' · ':'Next · '
  const moveLabel=prefix+name+' · '+(free?'Free (0 gauge)':(cost??'?')+' gauge')
  if($('#gMove').textContent!==moveLabel)$('#gMove').textContent=moveLabel
  $('#gLast').textContent=gauge.last?'Last · '+gauge.last:''
  const events=gauge.events
  $('#gFreeNote').textContent=events.lastFree&&!gauge.last.includes('(free)')?'Last free move on this bar · '+events.lastFree:''
  if($('#gSyncTotal'))$('#gSyncTotal').textContent='Syncs this bar · '+events.syncs
  $('#gQueue').hidden=gauge.auto
  $('#gQueue').disabled=cost==null||value<cost
  document.querySelectorAll('#gSides [data-side]').forEach(box=>box.checked=gauge.sides.has(gauge.arena.sides[box.dataset.side]))
  $('#gAmount').textContent=(Math.floor(value*100+1e-9)/100).toFixed(2)
  const meter=$('#gProgress')
  meter.style.setProperty('--position',value/6*100+'%')
  meter.setAttribute('aria-valuenow',$('#gAmount').textContent)
  Array.from(meter.children).forEach((segment,i)=>{
    segment.classList.toggle('cost',i<cost)
    segment.style.setProperty('--fill',Math.min(1,Math.max(0,value-i)))
  })
  $('#gAdd').disabled=value===6
  $('#gSpend').disabled=value===0
  $('#gTime').textContent=cost==null?'Unknown cost. Adjust manually and skip.':value>=cost?'Move ready':
    secondsUntil(cost-value).toFixed(2)+' s until affordable'
  if(gauge.passive)$('#gFactor').textContent='('+Number(weatherFactor().toFixed(3))+'×)'
  $('#gRate').textContent=gaugeRate().toFixed(4)
  $('#gBoost').checked=gauge.boost>0
  $('#gRemaining').textContent=gauge.boost===Infinity?'Permanent':gauge.boost>0?Math.ceil(gauge.boost)+'s':''
  if(running&&(value<6||(gauge.boost>0&&Number.isFinite(gauge.boost))))gauge.frame=requestAnimationFrame(paintGauge)
}
function renderOrder(){
  const bar=gauge.arena.bars[gauge.phase]
  const lines=Object.entries(bar.patterns).map(([name,pattern])=>{
    const moves=gauge.half&&pattern.moves_after_half||pattern.moves
    if(!moves)return ''
    return '<p><b>'+esc(name)+'</b><br>'+esc(moves.replace(/->/g,'→'))+'</p>'
  })
  $('#gOrder').innerHTML='<b>Move order · '+(gauge.half?'HP ≤ 50%':'HP > 50%')+'</b>'+
    (bar.turn_order?'<p>'+esc(bar.turn_order.replace(/->/g,'→'))+'</p>':'')+lines.join('')
}
function initializeGauge(arena){
  Object.assign(gauge,{arena,events:newBarEvents(),sides:new Set(arena.sides),phase:0,count:4,half:false,last:'',
    ranks:new Map(),halfRanks:new Map(),uses:{},paralyzed:new Set(),resistanceGain:0,boost:0,amount:knownStarts.get(arena.name)??0})
  startWeather()
  setupRotation()
}
function resetGauge(arena){
  pauseGauge()
  initializeGauge(arena)
  renderGauge()
}
// Move only the order panel when resizing so a running battle stays intact.
const wideGauge=matchMedia('(min-width:1200px)')
function positionGaugeOrder(){
  const order=$('#gOrder')
  if(!order)return
  if(wideGauge.matches)$('#gauge .gSetup').append(order)
  else $('#gControls').after(order)
}
wideGauge.addEventListener('change',positionGaugeOrder)
function renderGauge(){
  cancelAnimationFrame(gauge.frame)
  const arena=gauge.arena,bar=arena.bars[gauge.phase]
  $('#heading').innerHTML='<h2>Gauge Viewer</h2><button id="gReset">Reset battle</button>'
  $('#list').innerHTML=`<section id="gauge">
    <div class="gSetup">
    <div class="line"><select id="gArena" aria-label="Legendary arena">${options(gaugeArenas.map(b=>b.name),arena.name)}</select><select class="tag" id="gStatus" aria-label="Battle speed">
      <option value="1">1×</option><option value="1.5">1.5×</option><option value="2">2×</option>
    </select></div>
    <div id="gToggles">
      <label><input id="gAuto" type="checkbox">Auto-spend</label>
      ${freeOpeners.has(arena.name)||arena.name==='Regirock'?'<label><input id="gFree" type="checkbox">Enable free moves</label>':''}
      ${gauge.passive?`<label><input type="checkbox" id="${gauge.passive.id}" ${gauge.weather?'checked':''}>${gauge.passive.weather} · ${gauge.passive.name} <span id="gFactor"></span></label>`:''}
      ${arena.name==='Tornadus'&&gauge.passive?'<small>Toggle rain when it starts or ends.</small>':''}
      <label title="${accelerationDuration()===Infinity?'Permanent 1.5× refill':'1.5× refill for 50 battle seconds'}"><input id="gBoost" type="checkbox">Gauge acceleration (1.5×) <span id="gRemaining"></span></label>
    </div>
    <p>HP bar ${bar.number} of ${arena.bars.length} · Speed ${bar.stats.speed} · <span id="gRate">${gaugeRate().toFixed(4)}</span> gauge/s</p>
    <div class="gRanks">
      <label>Speed rank ${rankPicker(arena,0)}</label>
      ${mitigationPicker(arena)}
      <div id="gParalysis">${paralysisControl(arena,0)}</div>
      <label><input type="checkbox" id="gAutoSpeed">Auto-apply Speed at bar start and 50% HP</label>
    </div>
    ${arena.sides.length?`<div id="gSides">${arena.sides.map((side,i)=>`<div class="line"><label><input type="checkbox" data-side="${i}" ${gauge.sides.has(side)?'checked':''}>${esc(side.name)} · Speed ${side.stats.speed}</label>${rankPicker(side,i+1)}${paralysisControl(side,i+1)}</div>`).join('')}</div><small>Include active allies in the estimated refill rate.</small>`:''}
    </div>
    <div class="gBattle">
    <div class="gMeter">
      <b id="gMove" aria-live="polite"></b>
      <div style="display:flex;align-items:baseline;gap:8px"><b id="gAmount"></b> / 6</div>
      <div id="gProgress" role="slider" tabindex="0" aria-label="Move gauge" title="Drag to adjust gauge" aria-valuemin="0" aria-valuemax="6">${'<span></span>'.repeat(6)}</div>
      <div id="gTime"></div><div id="gLast"></div><div id="gFreeNote"></div>
    </div>
    <div class="gActions"><button class="primary" id="gPlay"></button>
      <button id="gNext" ${gauge.phase===arena.bars.length-1?'disabled':''}>Next HP bar</button></div>
    <div id="gControls">
      <button type="button" id="gHalf" aria-pressed="${gauge.half}" title="HP ≤ 50%">Half bar</button>
      <label>Sync countdown <select id="gCount"><option>4</option><option>3</option><option>2</option><option>1</option><option value="0">Sync now</option></select></label>
      <button id="gSkip">Skip move</button>
      <button id="gQueue">Queue move</button>
      ${arena.name==='Uxie'?'<small id="gSyncTotal"></small>':''}
    </div>
    <div id="gOrder"></div>
    <p>Pause during cutscenes. Advancing an HP bar pauses the timer and keeps the current gauge.</p>
    <div class="gActions"><button id="gSpend">Spend 0.25 gauge</button><button id="gAdd">Add 0.25 gauge</button></div>
    </div>
    <small>Based on the single-player formula. Enemy refill and capacity are unverified. Auto-spend uses standard move costs and assumes immediate queueing. Use Skip move or adjust the countdown for interruptions and conditional moves.</small>
  </section>`
  positionGaugeOrder()
  function changeGauge(change){
    cancelAnimationFrame(gauge.frame)
    tickGauge()
    change()
    updateGauge()
  }
  renderOrder()
  $('#gArena').onchange=e=>resetGauge(catalog.bosses.find(b=>b.name===e.target.value))
  document.querySelectorAll('#gSides [data-side]').forEach(box=>box.onchange=()=>changeGauge(()=>{
    const side=arena.sides[box.dataset.side]
    if(box.checked)gauge.sides.add(side)
    else gauge.sides.delete(side)
  }))
  const actors=[arena,...arena.sides]
  function showRank(select){
    const rank=speedRank(actors[select.dataset.rank])
    select.value=rank
    select.nextElementSibling.textContent=speedFactors[rank+6]+'×'
  }
  if(gauge.passive)document.getElementById(gauge.passive.id).onchange=e=>changeGauge(()=>gauge.weather=e.target.checked)
  $('#gAutoSpeed').checked=gauge.autoSpeed
  $('#gAutoSpeed').onchange=e=>gauge.autoSpeed=e.target.checked
  document.querySelectorAll('#gauge [data-rank]').forEach(select=>{
    const actor=actors[select.dataset.rank]
    select.onchange=()=>changeGauge(()=>{
      gauge.ranks.set(actor,Number(select.value))
      gauge.halfRanks.delete(actor)
      showRank(select)
    })
  })
  $('#gStatus').value=gauge.pace
  $('#gStatus').onchange=e=>changeGauge(()=>{
    gauge.pace=Number(e.target.value)
  })
  $('#gBoost').onchange=e=>changeGauge(()=>{
    gauge.boost=e.target.checked?accelerationDuration():0
  })
  $('#gHalf').onclick=()=>changeGauge(()=>{
    gauge.half=!gauge.half
    $('#gHalf').setAttribute('aria-pressed',String(gauge.half))
    if(gauge.half)gauge.events.opened=true
    if(gauge.half&&bar.patterns[arena.name].half_hp.includes('Cleanses Status'))cleanseParalysis()
    transitionSpeed('half_hp')
    document.querySelectorAll('#gauge [data-rank]').forEach(showRank)
    if(gauge.half&&gauge.passive&&bar.patterns[arena.name].half_hp.includes(gauge.passive.weather)){
      gauge.weather=true
      document.getElementById(gauge.passive.id).checked=true
    }
    setupRotation()
    if(grantsAcceleration("half_hp"))gauge.boost=gauge.half?accelerationDuration():0
    renderOrder()
  })
  if($('#gMitigation'))$('#gMitigation').onchange=e=>changeGauge(()=>setMitigation(Number(e.target.value)))
  $('#gauge').onchange=e=>{
    const box=e.target
    if(!box.hasAttribute('data-paralysis'))return
    changeGauge(()=>{
      const actor=actors[box.dataset.paralysis]
      if(box.checked)gauge.paralyzed.add(actor)
      else gauge.paralyzed.delete(actor)
      if(actor.name==='Tornadus')setupRotation()
    })
  }
  if($('#gFree')){
    $('#gFree').checked=gauge.testFree
    $('#gFree').onchange=e=>changeGauge(()=>gauge.testFree=e.target.checked)
  }
  $('#gAuto').checked=gauge.auto
  $('#gAuto').onchange=e=>changeGauge(()=>gauge.auto=e.target.checked)
  $('#gCount').onchange=e=>changeGauge(()=>{
    const count=Number(e.target.value)
    if(count===0)advanceSync()
    else gauge.count=count
  })
  $('#gSkip').onclick=()=>changeGauge(()=>{if(gauge.count)spendMove(true)})
  $('#gQueue').onclick=()=>changeGauge(()=>{if(gauge.amount>=upcoming().cost)spendMove()})
  $('#gPlay').onclick=()=>{
    if(gauge.started===null)gauge.started=performance.now()
    else pauseGauge()
    updateGauge()
  }
  $('#gNext').onclick=()=>{
    pauseGauge()
    gauge.half=false
    gauge.phase++
    gauge.events=newBarEvents()
    if(arena.bars[gauge.phase].patterns[arena.name].start.includes('Cleanses Status'))cleanseParalysis()
    startWeather()
    transitionSpeed('start')
    gauge.uses={}
    setupRotation()
    if(grantsAcceleration("start"))gauge.boost=accelerationDuration()
    renderGauge()
  }
  $('#gReset').onclick=()=>resetGauge(arena)
  function adjust(delta){
    changeGauge(()=>gauge.amount=Math.min(6,Math.max(0,gauge.amount+delta)))
  }
  const slider=$('#gProgress')
  const ticksPerGauge=20 // 0.05 gauge per slider step
  let drag=null
  function slide(event){
    if(event.pointerId!==drag?.id)return
    const {left,width}=slider.getBoundingClientRect()
    const fraction=Math.max(0,Math.min(1,(event.clientX-left)/width))
    gauge.amount=Math.round(fraction*6*ticksPerGauge)/ticksPerGauge
    updateGauge()
  }
  slider.onpointerdown=event=>{
    if(drag||event.button!==0||!event.isPrimary)return
    drag={id:event.pointerId,resume:gauge.started!==null}
    slider.setPointerCapture(event.pointerId)
    pauseGauge()
    drag.original=gauge.amount
    slide(event)
  }
  slider.onpointermove=slide
  slider.onpointerup=slider.onpointercancel=slider.onlostpointercapture=event=>{
    if(event.pointerId!==drag?.id)return
    if(event.type==='pointerup')slide(event)
    else gauge.amount=drag.original
    if(drag.resume&&slider.isConnected)gauge.started=performance.now()
    drag=null
    updateGauge()
  }
  slider.onkeydown=event=>{
    const steps={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1,Home:-6*ticksPerGauge,End:6*ticksPerGauge}
    if(drag||!Object.hasOwn(steps,event.key))return
    event.preventDefault()
    changeGauge(()=>{
      const tick=Math.round(gauge.amount*ticksPerGauge)+steps[event.key]
      gauge.amount=Math.max(0,Math.min(6,tick/ticksPerGauge))
    })
  }
  $('#gSpend').onclick=()=>adjust(-0.25)
  $('#gAdd').onclick=()=>adjust(0.25)
  updateGauge()
}
