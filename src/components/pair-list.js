function investment(x,showRating=true){
  const v=ratingFor(x)
  return [showRating&&v?.stars?(v.stars===6?'EX':v.stars+'★'):'',v?.energy?'+'+v.energy+'E':''].filter(Boolean).join(' · ')
}
const rosterText=new WeakMap()
function searchText(x){
  if(copyNumbers.has(x.key))return x.name.toLowerCase()
  if(!rosterText.has(x))rosterText.set(x,(x.species||x.name).toLowerCase())
  return rosterText.get(x)
}
// Filter and sort the whole catalog first. Only mount the next batch of portraits on demand.
function pairList(container,rows,card,bind,{depth=0,all=false,empty='No matching pairs.',root=null,onAppend}={}){
  const batch=48
  let offset=all?rows.length:Math.max(batch,depth)
  const item=x=>({key:x,html:card(x)})
  syncCards(container,rows.slice(0,offset).map(item),bind,'<p>'+empty+'</p>')
  if(rows.length<=offset)return
  const more=document.createElement('button')
  more.id=root?'pickerMore':'rosterMore'
  more.textContent='Show more pairs'
  container.append(more)
  const observer=window.IntersectionObserver?new IntersectionObserver(entries=>{
    if(entries.some(e=>e.isIntersecting))append()
  },{root,rootMargin:'600px'}):null
  function stop(){
    observer?.disconnect()
    more.remove()
  }
  function append(){
    if(!more.isConnected)return
    observer?.unobserve(more)
    const next=rows.slice(offset,offset+batch).map(item)
    const fragment=document.createElement('template')
    fragment.innerHTML=next.map(x=>x.html).join('')
    Array.from(fragment.content.children).forEach((el,i)=>{
      cardInfo.set(el,next[i])
      bind(el,next[i].key)
    })
    more.before(fragment.content)
    offset+=next.length
    onAppend?.(offset)
    if(offset<rows.length)observer?.observe(more)
    else stop()
  }
  more.onclick=append
  observer?.observe(more)
  return stop
}
function matchesPair(x,role,type,terms){
  return matchesFilters(x,role,type)&&terms.every(term=>searchText(x).includes(term))
}
let stopRoster,stopPicker
