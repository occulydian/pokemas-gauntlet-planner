const eggGroups=new Map()
const eggChoice=new Map()
const roleName=x=>x.role
const roleOrder=['Strike','Tech','Support','Sprint','Field','Multi']
function pairFilters(roleSelect,typeSelect,pairs,roles=roleOrder){
  const types=[...new Set(pairs.map(x=>x.type).filter(Boolean))].sort()
  roleSelect.innerHTML='<option value="">All roles</option>'+options(roles,'')
  typeSelect.innerHTML='<option value="">All types</option>'+options(types,'')
}
function matchesFilters(x,role,type){
  return (!role||x.role===role)&&(!type||x.type===type)
}
const nameOrder=new Intl.Collator('en',{numeric:true,sensitivity:'base'})
const pickerSort={mode:'release',direction:1}
function pairSorter(container,refresh,preference={mode:'release',direction:1}){
  container.innerHTML='<select aria-label="Sort by" title="Default order: release date"><option value="" disabled hidden>Sort by</option><option value="release">Release date</option><option value="role">Role</option><option value="name">Alphabetical</option></select><button type="button"></button>'
  const select=container.querySelector('select'),arrow=container.querySelector('button')
  select.value=preference.chosen?preference.mode:''
  function update(){
    const {direction}=preference
    arrow.textContent=direction===1?'↑':'↓'
    arrow.title=direction===1?'Ascending · Switch to descending':'Descending · Switch to ascending'
    arrow.setAttribute('aria-label',arrow.title)
  }
  update()
  arrow.onclick=()=>{preference.direction*=-1;update();refresh()}
  select.onchange=()=>{preference.mode=select.value;preference.chosen=true;refresh()}
  const date=x=>Number(x.data?.releaseDate??x.releaseDate)||0
  return (a,b)=>{
    const primary=preference.mode==='role'?byRole(a,b):preference.mode==='release'?date(a)-date(b):0
    return preference.direction*(primary||nameOrder.compare(a.name,b.name)||a.key.localeCompare(b.key))
  }
}
const rosterOrder=pairSorter($('#rosterSort'),render)
function byRole(a,b){
  const rank=x=>roleOrder.includes(x.role)?roleOrder.indexOf(x.role):roleOrder.length
  return rank(a)-rank(b)
}
for(const egg of catalog.eggs){
  if(!eggGroups.has(egg.family))eggGroups.set(egg.family,[])
  eggGroups.get(egg.family).push(egg)
}
