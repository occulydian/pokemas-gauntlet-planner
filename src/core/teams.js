const statuses=['Planned','Completed']
const statusLabel=t=>statuses[t.status===2?1:0]
const targets=[1,2,3]
const legacyTargets=[2,1,3]
let active=0
const bosses=catalog.bosses.map(b=>b.name)
// Size arena columns in the current font, even when the longest name is filtered out.
document.documentElement.style.setProperty('--arena-labels',bosses.map(name=>JSON.stringify(name)).join(' "\\A " '))
// Keep draft slots free while building. Compact by target rank, not screen position.
function compactTargets(t){
  const ordered=targets.map(rank=>t.keys[t.targets.indexOf(rank)]).filter(Boolean)
  t.keys=t.targets.map(rank=>ordered[rank-1]??null)
}
function applyTargetOrder(t){
  const previous=t.targets??legacyTargets
  if(t.keys.length===3&&t.targets?.every((rank,i)=>rank===state.defaultTargets[i]))return
  // Old auto-added solos stored just one key, regardless of the displayed rank.
  const solo=t.keys.length===1&&t.keys[0]
  t.keys=state.defaultTargets.map(rank=>solo?(rank===1?solo:null):t.keys[previous.indexOf(rank)]??null)
  t.targets=[...state.defaultTargets]
}
function setup(){
  state.library??=[]
  state.defaultTargets??=[...targets]
  state.rotation??=Array(3).fill('Unassigned')
  for(const t of state.teams){
    t.status=t.status===2&&t.keys.some(Boolean)?2:1
    t.members??={}
  }
  for(const t of [...state.teams,...state.library,...Object.values(newTeams)]){
    applyTargetOrder(t)
  }
  state.teams.forEach(compactTargets)
  state.library.forEach(compactTargets)
}
