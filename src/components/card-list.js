// Keep unchanged nodes (including decoded portraits) mounted. Keys are the
// underlying objects, so restoring a plan cannot reuse an old team's handlers.
const cardInfo=new WeakMap()
function syncCards(container,items,bind,empty=''){
  if(!items.length){
    container.innerHTML=empty
    return
  }
  const existing=new Map()
  for(const el of container.children){
    const info=cardInfo.get(el)
    if(info)existing.set(info.key,el)
  }
  function attach(el,item){
    cardInfo.set(el,item)
    bind(el,item.key)
  }
  if(!existing.size){
    container.innerHTML=items.map(item=>item.html).join('')
    Array.from(container.children).forEach((el,i)=>attach(el,items[i]))
    return
  }
  const wanted=new Set(items.map(item=>item.key))
  for(const [key,el] of existing)if(!wanted.has(key))el.remove()
  let next=container.firstElementChild
  for(const item of items){
    let el=existing.get(item.key)
    if(!el||cardInfo.get(el).html!==item.html){
      if(el===next)next=el.nextElementSibling
      el?.remove()
      if(next)next.insertAdjacentHTML('beforebegin',item.html)
      else container.insertAdjacentHTML('beforeend',item.html)
      el=next?next.previousElementSibling:container.lastElementChild
      attach(el,item)
    }else if(el!==next)container.insertBefore(el,next)
    next=el.nextElementSibling
  }
}
