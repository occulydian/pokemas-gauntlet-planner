function stopPairPicker(){
  stopPicker?.()
  stopPicker=null
}
modal.addEventListener('close',()=>{if(!modal.open)stopPairPicker()})
function preserveSavedPosition(){
  const y=scrollY
  function restore(){
    if(tab===4&&!viewingShared&&scrollY!==y)
      window.scrollTo({top:y,behavior:'instant'})
  }
  // Native dialog focus and the mobile keyboard can scroll the document behind it.
  function lockBackground(){if(modal.open)restore()}
  window.addEventListener('scroll',lockBackground,{passive:true})
  modal.addEventListener('close',()=>{
    window.removeEventListener('scroll',lockBackground)
    if(!modal.open)restore()
  },{once:true})
}
function openEditor(html){
  if(!modal.open&&tab===4&&!viewingShared)preserveSavedPosition()
  stopPairPicker()
  $('article').innerHTML=html
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
function finish(){save();modal.close();render()}
