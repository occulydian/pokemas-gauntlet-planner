// Only the most recent input should update the list that owns it.
// Select once per focus, after the browser positions the caret on tap.
// Delegate so fields created inside editors and pickers behave the same way.
const filledField=el=>el.matches('textarea,input:not([type]),input[type=text],input[type=search],input[type=url]')&&!el.readOnly&&el.value
let tappedField=null,autoSelected=null
document.addEventListener('pointerdown',({target,pointerType})=>{
  // Release the automatic selection before a second touch places the caret.
  if(pointerType==='touch'&&target===autoSelected&&target.selectionStart===0&&target.selectionEnd===target.value.length)
    target.setSelectionRange(0,0)
  autoSelected=null
  tappedField=target!==document.activeElement&&filledField(target)?target:null
},true)
document.addEventListener('pointercancel',()=>{tappedField=null},true)
document.addEventListener('focusin',({target})=>{
  if(target!==tappedField&&filledField(target)){
    target.select()
    autoSelected=target
  }
})
document.addEventListener('click',({target})=>{
  const firstTap=target===tappedField
  tappedField=null
  if(firstTap&&target===document.activeElement&&target.selectionStart===target.selectionEnd&&filledField(target)){
    target.select()
    autoSelected=target
  }
},true)

function searchHandler(refresh){
  let timer
  return event=>{
    clearTimeout(timer)
    const input=event.target,view=tab,query=input.value
    timer=setTimeout(()=>{
      if(input.isConnected&&view===tab&&input.value===query&&!input.closest("dialog:not([open])"))refresh()
    },75)
  }
}
