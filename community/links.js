// Shared by the static Companion and Apps Script. No network requests or redirects.
function clearLink(value, kind){
  if(typeof value!=='string'||value.length>4096||!/^https:\/\/[!-~]+$/.test(value)||/[<>"'\\]/.test(value))return ''
  if(kind==='grid'){
    const bry=value.match(/^https:\/\/pokemon\.brybry\.ch\/masters\/duo\.html\?([a-zA-Z0-9_=%&+.-]+)$/)
    if(bry&&/(?:^|&)pair=\d+(?:&|$)/.test(bry[1])&&/(?:^|&)build=[\w%+=.-]+(?:&|$)/.test(bry[1]))return value
    const poma=value.match(/^https:\/\/(?:pomatools\.github\.io\/(?:PoMaTools\/)?#\/|(?:www\.)?pomatools\.site\/#\/|ng-pomatools\.web\.app\/)(team|pairs\/\d+\/\d+|sync)\?([\w%&=+.,~:/-]+)$/)
    if(!poma)return ''
    const params=poma[2]
    if(/(?:^|&)data=[\w%+=.-]+(?:&|$)/.test(params))return value
    if(poma[1]==='team')return /(?:^|&)v[012]=\d{6,12}(?:&|$)/.test(params)?value:''
    return /(?:^|&)g=[\w%+=.-]+(?:&|$)/.test(params)?value:''
  }
  const post=value.match(/^https:\/\/(?:www\.)?x\.com\/(\w{1,15}|i\/web)\/status\/(\d{1,22})(?:\/video\/\d+)?\/?(?:[?#].*)?$/)
  if(post)return 'https://x.com/'+post[1]+'/status/'+post[2]
  const watch=value.match(/^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|(?:shorts|live)\/)|youtu\.be\/)([\w-]{11})(?:[?#&].*)?$/)
  if(!watch)return ''
  const time=value.match(/[?&#](?:t|start)=([^&#]*)/)
  if(time&&!/^(?:\d{1,7}|(?:\d+h)?(?:\d+m)?(?:\d+s)?)$/.test(time[1]))return ''
  return 'https://www.youtube.com/watch?v='+watch[1]+(time?.[1]?'&t='+time[1]:'')
}
