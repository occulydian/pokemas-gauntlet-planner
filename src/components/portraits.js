// Tracker stores the five Superawakening levels after the five move levels.
function levelLabel(level){
  return level>5?'Superawakening '+(level-5):'Move level '+level
}
function moveBadge(level){
  level=Number(level)
  if(!Number.isInteger(level)||level<1||level>10)return ''
  const number=level>5?level-5:level
  const file=number+(level>5?'_2':'')+'.png'
  const image='<span class="levelNumber"><span>'+(level>5?'S':'')+number+'</span>'+
    '<img width="24" height="24" referrerpolicy="no-referrer" alt="" src="https://pomasters.github.io/SyncPairsTracker/images/'+file+'"></span>'
  return '<span class="moveBadge'+(level>5?' awakened':'')+'" role="img" aria-label="'+levelLabel(level)+'" title="'+levelLabel(level)+'">'+
    image+'</span>'
}
function exBadge(x,unlocked){
  const role=x.data?.syncPairRoleEX
  if(!unlocked||!roleOrder.includes(role))return ''
  const file=role==='Multi'?'role_multi.png':'role_ex_'+role.toLowerCase()+'_2.png'
  const label='EX Role unlocked · '+role
  return '<span class="exBadge" role="img" aria-label="'+label+'" title="'+label+'">'+
    '<span aria-hidden="true">◆</span><img alt="" referrerpolicy="no-referrer" src="https://pomasters.github.io/SyncPairsTracker/images/'+file+'"></span>'
}
const eggStars='<span class="eggStars"><img alt="5 stars" loading="lazy" referrerpolicy="no-referrer" src="https://pomasters.github.io/SyncPairsTracker/images/star/5.png"></span>'
// Keep the trainer, type frame and role badge intact. A single image also works in canvas exports.
const eggFrames={Abra:'#e56495',Kakuna:'#7c973a',Igglybuff:'#ea84a9'}
function eggPortrait(x){
  if(!Object.hasOwn(eggPortraits,x.species))return ''
  const art=eggPortraits[x.species]
  if(!art[x.role])return ''
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128">
    <image href="${art[x.role]}" width="128" height="128"/>
    <clipPath id="badge"><circle cx="96" cy="99" r="23"/></clipPath>
    <circle cx="96" cy="99" r="25" fill="${eggFrames[x.species]}"/>
    <g clip-path="url(#badge)">
      <circle cx="96" cy="99" r="23" fill="white" opacity=".2"/>
      <image href="${art.icon}" x="73" y="76" width="46" height="46"/>
    </g>
  </svg>`
  return 'data:image/svg+xml;base64,'+btoa(svg)
}
const portraitCache=new WeakMap()
function portrait(x,level=ratingFor(x)?.level,unlocked=ratingFor(x)?.role,ex,rating=ratingFor(x)){
  const cached=portraitCache.get(x)
  if(cached&&cached.level===level&&cached.unlocked===unlocked&&cached.ex===ex&&
    cached.stars===rating?.stars&&cached.raw===rating?.raw)return cached.html
  const label=esc(x.data?x.data.trainerName[0]+x.data.pokemonName[0]:x.species.slice(0,2))
  // Text exports give rarity instead of a portrait index. JSON retains the exact artwork.
  const suffix=rating?.stars===6?'_EX.png':'_'+rating?.stars+'.png'
  const selected=rating?.raw?Number(rating.raw.split('|')[1]):
    rating?.stars?x.data?.images?.findIndex(path=>path.endsWith(suffix)):0
  const original=x.data?.images?.[selected]||x.data?.images?.[0]||x.portrait
  let path=original
  if(x.data&&ex!==undefined&&ex!==original?.endsWith('_EX.png')){
    // Preserve the chosen Player avatar when changing rarity.
    const target=original?.replace(/_(?:[1-5]|EX)\.png$/,ex?'_EX.png':'_5.png')
    if(x.data.images.includes(target))path=target
  }
  const local=x.species&&eggPortrait(x)
  const src=local||(path?.startsWith('icons/')&&!path.includes('..')?'https://pomasters.github.io/SyncPairsTracker/'+path.split('/').map(encodeURIComponent).join('/'):'')
  const html='<span class="face initials">'+label+(src?'<img loading="lazy" width="58" height="58" referrerpolicy="no-referrer" alt="" src="'+esc(src)+'">':'')+(x.species?eggStars:'')+exBadge(x,unlocked)+(x.species?'':moveBadge(level))+'</span>'
  portraitCache.set(x,{level,unlocked,ex,stars:rating?.stars,raw:rating?.raw,html})
  return html
}
document.addEventListener('load',event=>{
  if(event.target.matches?.('.face img,.levelPicker img'))event.target.parentElement.classList.add('loaded')
},true)
document.addEventListener('error',event=>{
  const image=event.target
  if(!image.matches?.('.face img,.levelPicker img'))return
  const host='https://pomasters.github.io/SyncPairsTracker/'
  if(image.src.startsWith(host))image.src=image.src.replace(host,'https://raw.githubusercontent.com/pomasters/SyncPairsTracker/main/')
  else image.remove()
},true)
