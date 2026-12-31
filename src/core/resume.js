setup()
const requestedArena=new URLSearchParams(location.search).get('arena')
const linkedArena=openGauge&&catalog.bosses.find(b=>b.name===requestedArena)
resetSharedFilters()
// Device-local navigation only. Never include this in plan exports.
const resumeKey='pokemas-gauntlet-planner.resume.v1'
function readPosition(){
  try{
    const saved=JSON.parse(localStorage.getItem(resumeKey))
    if(Number.isInteger(saved?.tab)&&saved.tab!==9&&tabs[saved.tab]&&Number.isFinite(saved.y))return saved
  }catch{}
}
function teamBookmark(t){
  return JSON.stringify([t.boss,...t.keys.filter(Boolean).sort()])
}
function visibleBattle(){
  const header=$('.laneTabs')
  if(!header)return
  const edge=header.getBoundingClientRect().bottom
  if(edge>=innerHeight)return
  for(const rows of document.querySelectorAll('.teamRows')){
    const bounds=rows.getBoundingClientRect()
    if(bounds.bottom<=edge||bounds.top>=innerHeight)continue
    // Find the first visible battle without scanning a long streak on scroll.
    let low=0,high=rows.children.length
    while(low<high){
      const mid=(low+high)>>1
      if(rows.children[mid].getBoundingClientRect().bottom<=edge)low=mid+1
      else high=mid
    }
    const card=rows.children[low],team=cardInfo.get(card)?.key
    if(team?.keys.some(Boolean)&&card.getBoundingClientRect().top<innerHeight)
      return {key:teamBookmark(team),top:card.getBoundingClientRect().top,expanded:card.querySelector('.teamToggle')?.getAttribute('aria-expanded')==='true'}
  }
}
let resumeTimer,restoring=false
function savePosition(){
  clearTimeout(resumeTimer)
  if(openGauge||restoring)return
  const view={tab,active,shared:viewingShared,communityTab,y:Math.max(0,scrollY),
    depth:tab===0?history.state?.rosterDepth:undefined,
    streak:tab===8?selectedStreak:undefined,
    historyArena:tab===8?historyArenas.get(selectedStreak):undefined,
    battle:tab===3?visibleBattle():undefined}
  try{localStorage.setItem(resumeKey,JSON.stringify(view))}catch{}
}
function schedulePosition(){
  clearTimeout(resumeTimer)
  resumeTimer=setTimeout(savePosition,180)
}
function restorePosition(view,team){
  restoring=true
  // The community and history lists can arrive after first paint.
  const observer=new ResizeObserver(place)
  const events=['pointerdown','touchstart','wheel','keydown']
  function finish(){
    observer.disconnect()
    restoring=false
    for(const event of events)window.removeEventListener(event,finish,true)
    schedulePosition()
  }
  function place(){
    if(!restoring||tab!==view.tab)return
    let y=view.y
    if(team){
      const card=Array.from(document.querySelectorAll('.teamRows .teamCard')).find(el=>cardInfo.get(el)?.key===team)
      if(card)y=scrollY+card.getBoundingClientRect().top-view.battle.top
    }
    window.scrollTo({top:y,behavior:'instant'})
  }
  for(const event of events)window.addEventListener(event,finish,{capture:true,passive:true})
  observer.observe(document.body)
  place()
  setTimeout(()=>{if(restoring)finish()},5000)
}
const savedView=!openGauge&&readPosition()
const lastView=savedView||(!openGauge&&history.state?.companionView)
if([0,1,2].includes(lastView?.active))active=lastView.active
let communityTab=communityViews.includes(lastView?.communityTab)?lastView.communityTab:6
viewingShared=lastView?.shared===true
const initialTab=Number.isInteger(lastView?.tab)&&lastView.tab!==9&&tabs[lastView.tab]?lastView.tab:(openGauge?5:3)
const bookmarked=initialTab===3&&Number.isFinite(savedView?.battle?.top)&&state.teams.find(t=>teamBookmark(t)===savedView.battle.key)
if(bookmarked&&savedView.battle.expanded!==(state.collapseTeams===false))teamExceptions.add(bookmarked)
if(initialTab===8&&savedView?.streak){
  selectedStreak=savedView.streak
  historyArenas.set(selectedStreak,savedView.historyArena)
}
switchTab(initialTab)
if(savedView)history.scrollRestoration='manual'
if(savedView)restorePosition(savedView,bookmarked)
window.addEventListener('scroll',schedulePosition,{passive:true})
window.addEventListener('pagehide',savePosition)
document.addEventListener('visibilitychange',()=>{if(document.hidden)savePosition()})
if(initialTab===5&&linkedArena)resetGauge(linkedArena)
