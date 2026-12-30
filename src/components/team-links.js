// Library entries are independent snapshots. Only active teams reserve pairs.
function teamIdentity(t){
  return JSON.stringify([t.boss,t.keys.filter(Boolean).map(k=>byKey.get(k)?.id??k).sort()])
}
function teamMatcher(query){
  const terms=communityText(query).split(/\s+/).filter(Boolean)
  if(!terms.length)return null
  return team=>{
    const names=communityText(team.keys.map(key=>{
      const pair=byKey.get(key)
      return pair?.species||pair?.name||''
    }).join(' '))
    return terms.every(term=>names.includes(term))
  }
}
function savedSummary(t){
  return t.keys.filter(Boolean).map(k=>byKey.get(k)?.name||'Unavailable pair').join(' · ')
}
// Keep the stored keys and CSV headers compatible with earlier backups.
const linkNames=['Grids','Reference']
function teamLinkLabel(team,key){
  if(key==='Reference')return 'Video'
  return team.keys.filter(Boolean).length===1?'Grid':'Grids'
}
const teamLimits={Grids:500,Reference:250,note:500}
function exceedsTeamLimits(team){
  return Object.entries(teamLimits).some(([key,max])=>team[key]?.length>max)
}
// A truncated URL may still look valid. Reject oversized pastes before native clipping.
document.addEventListener('paste',event=>{
  const field=event.target
  if(!field.matches?.('article input[maxlength]:not([type=search]),article textarea[maxlength]')||!event.clipboardData)return
  const text=event.clipboardData.getData('text/plain')
  const selected=field.selectionEnd-field.selectionStart
  if(field.value.length-selected+text.length<=field.maxLength)return
  event.preventDefault()
  field.setCustomValidity('Paste cancelled. Maximum length is '+field.maxLength+' characters.')
  field.reportValidity()
  field.setCustomValidity('')
})
function linkFields(team,prefix=''){
  return linkNames.map(k=>'<div class="linkField"><label for="'+prefix+k+'">'+teamLinkLabel(team,k)+'</label>'+
    '<button type="button" data-clip="copy" aria-label="Copy '+teamLinkLabel(team,k)+'">Copy</button>'+
    '<button type="button" data-clip="paste" aria-label="Paste '+teamLinkLabel(team,k)+'">Paste</button>'+
    '<input type="text" inputmode="url" autocapitalize="none" spellcheck="false" maxlength="'+teamLimits[k]+'" placeholder="Paste link" id="'+prefix+k+'" value="'+esc(displayLink(team[k]||''))+'">'+
    '<small role="status"></small></div>').join('')
}
function normalizeTeamLink(value){
  return value.trim().replace(/^https?:/i,s=>s.toLowerCase()).replace(/^(?:https:\/\/|\/\/)?(pomatools\.github\.io|(?:www\.)?pomatools\.site|(?:www\.|m\.)?youtube\.com|youtu\.be|discord\.com)(?=[/?#]|$)/i,
    (_,host)=>'https://'+host.toLowerCase())
}
// Only hide HTTPS when the same URL can be reconstructed without guessing.
function displayLink(value){
  const bare=value.replace(/^https:\/\//,'')
  return normalizeTeamLink(bare)===value?bare:value
}
function validTeamLink(text){
  if(!/^https?:\/\/[^\s]+$/i.test(text))return false
  try{new URL(text);return true}catch{return false}
}
async function readLink(){
  const text=(await navigator.clipboard.readText()).trim()
  return validTeamLink(normalizeTeamLink(text))?text:null
}
function attachFields(){
  const notes=$('article textarea')
  const counter=document.createElement('small')
  notes.after(counter)
  notes.oninput=()=>{
    counter.hidden=notes.value.length<notes.maxLength*.8
    counter.textContent=notes.value.length+' / '+notes.maxLength
  }
  notes.oninput()
  // Existing longer backup values can stay unchanged, but new edits must fit.
  $('article form').addEventListener('submit',event=>{
    for(const field of event.currentTarget.querySelectorAll('[maxlength]')){
      const link=field.inputMode==='url'
      const value=link?normalizeTeamLink(field.value):field.value
      const invalid=link&&value&&!validTeamLink(value)
      if(!invalid&&(value.length<=field.maxLength||field.value===field.defaultValue))continue
      event.preventDefault()
      event.stopImmediatePropagation()
      field.setCustomValidity(invalid?'Enter a valid HTTP or HTTPS link.':'Use up to '+field.maxLength+' characters including the prefix.')
      field.reportValidity()
      field.setCustomValidity('')
      return
    }
  })
  document.querySelectorAll('article .linkField').forEach(field=>{
    const input=field.querySelector('input'),message=field.querySelector('small')
    const copy=field.querySelector('[data-clip=copy]')
    input.oninput=()=>{
      copy.disabled=!input.value
      message.textContent=''
    }
    input.oninput()
    field.querySelectorAll('button').forEach(button=>button.onclick=async()=>{
      const before=input.value
      try{
        if(button===copy){
          await navigator.clipboard.writeText(normalizeTeamLink(before))
          message.textContent='Copied'
        }else{
          const text=await readLink()
          if(!field.isConnected||input.value!==before)return
          if(!text){message.textContent='Copy one HTTP or HTTPS link first.';return}
          if(normalizeTeamLink(text).length>input.maxLength){message.textContent='Link exceeds '+input.maxLength+' characters.';return}
          input.value=text
          input.oninput()
          message.textContent='Pasted. Save to keep changes.'
        }
      }catch{
        input.focus();input.select()
        message.textContent='Clipboard blocked. Use your device’s '+(button===copy?'Copy':'Paste')+' command.'
      }
    })
  })
}
function quickLinks(t){
  return linkNames.map(k=>{
    if(!t[k])return '<div class="quickLink"><button class="editLink">'+teamLinkLabel(t,k)+'</button></div>'
    return '<div class="quickLink"><a target="_blank" rel="noopener noreferrer" href="'+esc(t[k])+'">'+teamLinkLabel(t,k)+' ↗</a></div>'
  }).join('')
}
function attachQuickLinks(el,edit){
  el.querySelectorAll('.quickLink').forEach((group,i)=>{
    const button=group.querySelector('.editLink')
    if(button)button.onclick=()=>{
      edit()
      const input=$('article .linkField input[id$="'+linkNames[i]+'"]')
      input.focus({preventScroll:true});input.select()
    }
  })
}
