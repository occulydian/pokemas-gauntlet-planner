function storageWarning(message){
  if(!modal.open)return notify(message)
  let warning=modal.querySelector('.storageWarning')
  if(!warning){
    warning=document.createElement('p')
    warning.className='storageWarning'
    warning.setAttribute('role','alert')
    const title=$('article h2')
    if(title)title.after(warning)
    else $('article').prepend(warning)
  }
  warning.textContent=message
}
function planIsCurrent(){
  try{
    if(localStorage.getItem(storageKey)===storedPlan)return true
    storageWarning('Another tab changed this plan. Changes here are unsaved. Export a backup CSV to keep your edits, then reload this tab.')
  }catch{
    storageWarning('Cannot check browser storage. Export a backup CSV before reloading.')
  }
  return false
}
function persistPlan(next,message){
  if(!planIsCurrent())return false
  try{
    const text=JSON.stringify(next)
    localStorage.setItem(storageKey,text)
    storedPlan=text
  }catch{storageWarning(message);return false}
  modal.querySelector('.storageWarning')?.remove()
  return true
}
// A failed restore must not consume the recovery point the user was trying to load.
function restorePlan(next,reason,kind='backup',data=state){
  const key=recoveryKey(kind)
  let prior
  try{prior=localStorage.getItem(key)}
  catch{storageWarning('Could not read browser storage. Your current data was kept.');return false}
  if(!checkpoint(reason,kind,data))return false
  if(persistPlan(next,'Could not save changes. Check browser storage. Your current data was kept.'))return true
  try{
    if(prior===null)localStorage.removeItem(key)
    else localStorage.setItem(key,prior)
  }catch{storageWarning('Save failed. Your current streak was kept, but the previous recovery point could not be reinstated.')}
  return false
}
function save(){
  return persistPlan(state,'Storage unavailable. Changes will last only until reload.')
}
// Commit edits that must be retryable before publishing them to the current view.
function commitPlan(changes){
  if(!persistPlan({...state,...changes},'Could not save changes. Check browser storage and try again.'))return false
  Object.assign(state,changes)
  return true
}
