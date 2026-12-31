// Reuse the planner's portrait selection, including alternate artwork and investment.
function streakArtwork(t,key){
  const x=byKey.get(key)
  if(!x)throw Error('Unknown pair')
  const m=t.members[key]||{},v=ratingFor(x)
  const template=document.createElement('template')
  template.innerHTML=portrait(x,m.level||v?.level,m.exr??v?.role,m.ex)
  const src=selector=>template.content.querySelector(selector)?.src
  return [src('.face > img'),src('.eggStars img'),src('.exBadge img'),src('.moveBadge img')]
}
async function streakImage(columns,part,pages,valid,groups){
  const canvas=document.createElement('canvas')
  // Each arena gets its own width. Keep small rotations at native portrait size.
  const rows=Math.max(...columns.map(c=>Math.ceil(c.slice.length/c.across)))
  const contentWidth=columns.reduce((sum,c)=>sum+c.across*500,0)
  const width=Math.max(640,contentWidth),height=202+rows*150
  const scale=Math.min(1,4096/width,4096/height,Math.sqrt(12000000/(width*height)))
  canvas.width=Math.ceil(width*scale)
  canvas.height=Math.ceil(height*scale)
  const ctx=canvas.getContext('2d')
  ctx.scale(scale,scale)
  const center=width/2
  ctx.textAlign='center'
  ctx.lineJoin='round'
  function label(text,x,y,size,width,color='#124e4c'){
    ctx.font='bold '+size+'px system-ui, sans-serif'
    ctx.lineWidth=5
    ctx.strokeStyle='white'
    ctx.strokeText(text,x,y,width)
    ctx.fillStyle=color
    ctx.fillText(text,x,y,width)
  }
  const all=groups.flatMap(c=>c.teams)
  const counts=list=>list.filter(t=>t.status===2).length+' completed · '+list.length+' total'
  label('Legendary Gauntlet'+(state.playerName?' — '+state.playerName:''),center,51,41,width-32)
  label(counts(all)+(pages>1?' · Page '+(part+1)+'/'+pages:''),center,94,28,width-24)
  const images=new Map()
  function load(src){
    if(!src)return null
    if(!images.has(src))images.set(src,new Promise((resolve,reject)=>{
      const img=new Image()
      img.crossOrigin='anonymous'
      img.referrerPolicy='no-referrer'
      img.onload=()=>resolve(img)
      img.onerror=reject
      img.src=src
    }))
    return images.get(src)
  }
  try{
    let start=(width-contentWidth)/2
    for(const c of columns){
      const mid=start+c.across*250
      if(start>0&&columns.length>1){
        ctx.fillStyle='#14645f'
        ctx.fillRect(start-4,116,8,height-136)
      }
      // Keep team dividers lighter than arena boundaries and below the headings.
      ctx.fillStyle='rgba(128,128,128,0.48)'
      const bottom=202+Math.ceil(c.slice.length/c.across)*150-22
      for(let col=1;col<c.across;col++){
        for(let y=206;y<=bottom-4;y+=18){
          ctx.beginPath()
          ctx.arc(start+col*500,y,3,0,2*Math.PI)
          ctx.fill()
        }
      }
      start+=c.across*500
      const sprite=await load(arenaIcons[c.boss])
      if(sprite){
        ctx.font='bold 35px system-ui, sans-serif'
        const nameWidth=Math.min(390,ctx.measureText(c.boss).width)
        ctx.drawImage(sprite,mid-nameWidth/2-30,110,56,42)
      }
      label(c.boss,mid+(sprite?30:0),145,35,sprite?390:450)
      label(counts(c.teams),mid,180,24,450)
      for(const [j,t] of c.slice.entries()){
        if(!valid())return
        const row=Math.floor(j/c.across)
        const y=202+row*150
        const teamCenter=mid+(j%c.across-(c.across-1)/2)*500
        const keys=t.keys.map((key,k)=>({key,rank:t.targets[k]})).filter(s=>s.key).sort((a,b)=>a.rank-b.rank)
        const left=teamCenter-keys.length*70+6
        if(t.status===2)label('✓',left-23,y+75,32,32,'#087754')
        await Promise.all(keys.map(async({key},k)=>{
          const [face,stars,role,level]=await Promise.all(streakArtwork(t,key).map(load))
          if(!valid())return
          const x=left+k*140
          ctx.drawImage(face,x,y,128,128)
          if(stars)ctx.drawImage(stars,x,y,75,75*stars.height/stars.width)
          if(role){
            ctx.save()
            ctx.shadowColor='#ffd565'
            ctx.shadowBlur=3
            ctx.drawImage(role,x+4,y+62,25,18)
            ctx.restore()
          }
          if(level)ctx.drawImage(level,x,y+(level.src.endsWith('_2.png')?85:83),40,40)
        }))
      }
    }
    return await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  }finally{
    canvas.width=canvas.height=0
  }
}
