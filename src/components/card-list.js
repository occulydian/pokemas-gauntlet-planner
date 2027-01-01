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

// Keep sort order across the screen, with independent stacks below each card.
const singleLane=matchMedia('(max-width:900px)')
const clearRows=new WeakMap()
function arrangeClears(matrix){
  const single=matrix.matches('.singleSolos,.clearGrid')
  const count=singleLane.matches?1:single?(innerWidth>=1280?4:innerWidth>=1080?3:2):innerWidth>=1320?3:2
  if(matrix.dataset.columns===String(count))return
  const rows=clearRows.get(matrix)||Array.from(matrix.children)
  clearRows.set(matrix,rows)
  const focused=matrix.contains(document.activeElement)?document.activeElement:null
  const stacks=Array.from({length:count},()=>document.createElement('div'))
  rows.forEach((row,i)=>stacks[i%count].append(row))
  matrix.replaceChildren(...stacks)
  matrix.dataset.columns=count
  focused?.focus({preventScroll:true})
}
window.addEventListener('resize',()=>{
  if(tab===4||tab===6||tab===7)document.querySelectorAll('#list .matrix,#list .clearGrid').forEach(arrangeClears)
})

function createClearGrid(list){
  const grid=document.createElement('div')
  grid.className='clearGrid'
  list.append(grid)
  const cards=[]
  clearRows.set(grid,cards)
  arrangeClears(grid)
  return card=>{
    grid.children[cards.length%grid.children.length].append(card)
    cards.push(card)
  }
}
