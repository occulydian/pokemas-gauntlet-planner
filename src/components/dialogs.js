function stopPairPicker(){
  stopPicker?.()
  stopPicker=null
}
modal.addEventListener('close',()=>{if(!modal.open)stopPairPicker()})
function openEditor(html){
  stopPairPicker()
  $('article').innerHTML=html
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
function finish(){save();modal.close();render()}
