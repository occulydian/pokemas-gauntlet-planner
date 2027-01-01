// Match the community service's contributor restrictions.
function validContributor(name){
  return name.length<=20&&!/^[=+@'-]|[\x00-\x1f\x7f<>\u202a-\u202e\u2066-\u2069]/.test(name)
}
function settings(){
  const orders=['123','132','213','231','312','321']
  openEditor('<h2>Companion Settings</h2>'+
    '<label>Your name (optional)<input id="playerName" type="text" maxlength="20" autocomplete="off" aria-describedby="nameInfo"></label>'+
    '<small id="nameInfo" role="status">Up to 20 characters. Used for public clear credits and CSV filenames.</small>'+
    '<div class="themeControl"><input type="checkbox" id="darkMode" aria-labelledby="darkModeText"><span id="darkModeText">Dark mode</span></div><div class="themeControl"><input type="checkbox" id="showCommander" aria-labelledby="showCommanderText"><span id="showCommanderText">Display Gauntlet Commander</span></div><label>Target order<select id="defaultOrder">'+
    orders.map(key=>'<option value="'+key+'">'+key.split('').join(' · ')+'</option>').join('')+
    '</select></label><p>Ranks from left to right for all teams, including Saved Teams. Pairs keep their target ranks when the layout changes.</p>'+
    '<p id="settingsMessage" role="status"></p>'+
    '<section id="driveSync"></section>'+
    '<h3>Tracker Catalog</h3><p id="catalogDate"></p><button id="checkCatalog">Check for updates</button>'+
    '<p id="catalogStatus" role="status"></p><p>Checks daily while online. Use Edit roster for individual changes or import a Sync Pairs Tracker export.</p>'+
    '<p><button class="destructive" id="forget">Clear local data</button></p>')
  $('#forget').onclick=clearLocalData
  driveSettings()
  const playerName=$('#playerName'),info=$('#nameInfo'),hint=info.textContent
  playerName.value=state.playerName||''
  playerName.oninput=()=>{
    const name=playerName.value.trim()
    const valid=validContributor(name)
    info.textContent=valid?hint:'Use up to 20 characters. Avoid leading symbols and angle brackets. The previous setting will be kept.'
    playerName.setAttribute('aria-invalid',String(!valid))
  }
  playerName.onchange=()=>{
    const name=playerName.value.trim()
    if(validContributor(name)){
      state.playerName=name
      save()
    }
  }
  const order=$('#defaultOrder')
  $('#checkCatalog').onclick=async()=>{await catalogReady;checkCatalog(true)}
  updateStatus()
  $('#showCommander').checked=!!state.showCommander
  order.value=state.defaultTargets.join('')
  const darkMode=$('#darkMode')
  darkMode.checked=document.documentElement.dataset.theme==='dark'
  darkMode.onchange=()=>{
    const theme=darkMode.checked?'dark':'light'
    document.documentElement.dataset.theme=theme
    try{localStorage.setItem(themeKey,theme)}catch{
      $('#settingsMessage').textContent='Theme changed for this session only. Browser storage is unavailable.'
    }
  }
  $('#showCommander').onchange=e=>{
    state.showCommander=e.target.checked
    save()
    renderCommander()
  }
  order.onchange=()=>{
    state.defaultTargets=Array.from(order.value,Number)
    setup()
    save()
    if(tab!==5)render()
  }
}
