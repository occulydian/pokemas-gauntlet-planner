const autoRatings=['Consistent','Mostly consistent','Somewhat consistent','Inconsistent']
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
  // Only direct resource paths. Rebuild links on the original host, dropping tracking parameters.
  if(/https?:\/\//i.test(value.slice(8)))return ''
  // Only message links posted in the Pokémon Masters server.
  const discord=value.match(/^https:\/\/discord\.com\/channels\/583120259708616715\/[1-9]\d{16,19}\/[1-9]\d{16,19}\/?$/)
  if(discord)return value.replace(/\/$/,'')
  const nico=value.match(/^https:\/\/(?:(?:www\.|sp\.)?nicovideo\.jp\/watch\/|nico\.ms\/)((?:sm|so|nm)\d{1,12})\/?(?:[?#].*)?$/)
  const bili=value.match(/^https:\/\/(?:www\.|m\.)?bilibili\.com\/video\/(BV[A-Za-z0-9]{10}|av\d{1,14})\/?(?:[?#].*)?$/)
  if(nico||bili){
    const start=value.match(/[?&]t=(\d{1,7})(?=[&#]|$)/)
    const part=bili&&value.match(/[?&]p=([1-9]\d{0,4})(?=[&#]|$)/)
    const params=[part&&'p='+part[1],start&&'t='+start[1]].filter(Boolean)
    const base=nico?'https://www.nicovideo.jp/watch/'+nico[1]:'https://www.bilibili.com/video/'+bili[1]
    return base+(params.length?'?'+params.join('&'):'')
  }
  const reddit=value.match(/^https:\/\/(?:www\.|old\.)?reddit\.com\/r\/pokemonmasters\/comments\/([a-z0-9]{5,12})(?:\/[a-z0-9_-]+)?\/?(?:[?#].*)?$/i)
  if(reddit)return 'https://www.reddit.com/r/PokemonMasters/comments/'+reddit[1].toLowerCase()+'/'
  const post=value.match(/^https:\/\/(?:www\.)?(?:x|twitter|fixvx|vxx|fxx)\.com\/(\w{1,15}|i\/web)\/status\/(\d{1,22})(?:\/video\/\d+)?\/?(?:[?#].*)?$/)
  if(post)return 'https://x.com/'+post[1]+'/status/'+post[2]
  const watch=value.match(/^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#]*&)?v=|(?:watch|shorts|live|embed)\/)|youtu\.be\/)([\w-]{11})(?:[?#&].*)?$/)
  if(!watch)return ''
  const time=value.match(/[?&#](?:t|start)=([^&#]*)/)
  if(time&&!/^(?:\d{1,7}|(?:\d+h)?(?:\d+m)?(?:\d+s)?)$/.test(time[1]))return ''
  return 'https://www.youtube.com/watch?v='+watch[1]+(time?.[1]?'&t='+time[1]:'')
}
