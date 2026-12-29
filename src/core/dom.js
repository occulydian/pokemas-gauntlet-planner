const $ = s => document.querySelector(s)
const esc = x => String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const tag = (s,alt=false) => '<span class="tag'+(alt?' alt':'')+'">'+esc(s)+'</span>'
// Errors stay visible until dismissed, even when a later operation succeeds.
function notify(message,temporary=false){
  const area=$('#notice')
  if(!message){area.replaceChildren();return}
  if(temporary)area.querySelector('.confirmationNotice')?.remove()
  else if([...area.querySelectorAll('span')].some(el=>el.textContent===message))return
  const row=document.createElement('div')
  const text=document.createElement('span')
  text.textContent=message
  row.append(text)
  if(temporary){
    row.className='confirmationNotice'
    setTimeout(()=>row.remove(),5000)
  }else{
    const close=document.createElement('button')
    close.type='button'
    close.textContent='×'
    close.setAttribute('aria-label','Dismiss notification')
    close.onclick=()=>row.remove()
    row.append(close)
  }
  area.append(row)
  area.scrollTop=area.scrollHeight
}
const confirmationNotice=message=>notify(message,true)
const requiredMark='<span class="requiredMark" aria-hidden="true">*</span>'
const modal=$('dialog'), tabs=['Roster','Eggmons','Legendary Arenas','Teams','Saved Teams','Gauge Viewer','Solos','Duos','History','Community Clears','Autos']
const communityViews=[6,7,10]
