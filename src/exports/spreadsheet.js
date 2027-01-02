function streakWorkbook(entry,player){
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const pkg='http://schemas.openxmlformats.org/package/2006'
  const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const xml=value=>esc(String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,''))
  const relationships=items=>'<Relationships xmlns="'+pkg+'/relationships">'+items.map(([type,path],i)=>
    '<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/'+type+'" Target="'+xml(path)+'"'+
    (type==='hyperlink'?' TargetMode="External"':'')+'/>').join('')+'</Relationships>'

  const fonts=[],fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>'],formats=[]
  function register(items,item){
    const i=items.indexOf(item)
    return i<0?items.push(item)-1:i
  }
  function style(bg,color='193C39',align='center',bold=false,size=10,link=false){
    const font=register(fonts,'<font>'+(bold?'<b/>':'')+(link?'<u/>':'')+'<sz val="'+size+'"/><color rgb="FF'+color+'"/><name val="Calibri"/></font>')
    const fill=bg?register(fills,'<fill><patternFill patternType="solid"><fgColor rgb="FF'+bg+'"/><bgColor indexed="64"/></patternFill></fill>'):0
    return register(formats,'<xf numFmtId="0" fontId="'+font+'" fillId="'+fill+'" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1">'+
      '<alignment horizontal="'+align+'" vertical="center" wrapText="1"'+(align==='left'?' indent="1"':'')+'/></xf>')
  }
  style(null,'193C39','general',false,11)
  const navy='123B40',white='FFFFFF'
  const heading=style(navy,white,'left',true,16),byline=style(navy,'BFEAE0','left',true,11)
  const header=style('28535A',white,'center',true),blank=style('F4F7F8')
  const colors=['147563','395D9B','815388'],tints=['D3EEE6','DDE9FB','F2E2F5']
  const rows=[],merges=[],links=[],external=[],notes=[],ids=[['Companion streak 1',...entry.rotation]]
  const ref=(col,row)=>String.fromCharCode(65+col)+row
  function row(height,cells){
    const n=rows.length+1
    let column=0
    const body=cells.map(([value,fmt,span=1,investment,formula])=>{
      const addr=ref(column,n)
      column+=span
      if(span>1)merges.push(addr+':'+ref(column-1,n))
      const start='<c r="'+addr+'" s="'+fmt+'"'
      if(formula)return start+' t="str"><f>'+xml(formula)+'</f><v>'+xml(value)+'</v></c>'
      if(!value)return start+'/>'
      // Rich text keeps the pair and its investment together when a sheet is shared.
      const text=investment?
        '<r><rPr><b/><sz val="10"/></rPr><t>'+xml(value)+'</t></r>'+
        '<r><rPr><sz val="9"/></rPr><t xml:space="preserve">&#10;'+xml(investment)+'</t></r>':
        '<t xml:space="preserve">'+xml(value)+'</t>'
      return start+' t="inlineStr"><is>'+text+'</is></c>'
    }).join('')
    rows.push('<row r="'+n+'" ht="'+height+'" customHeight="1">'+body+'</row>')
  }
  const arenas=[...new Set([...entry.rotation.filter(b=>b!=='Unassigned'),...entry.teams.map(t=>t.boss)])]
  const groups=arenas.map(boss=>{
    const teams=entry.teams.filter(t=>t.boss===boss)
    const cleared=teams.filter(t=>t.status===2)
    const sizes=targets.map(size=>teams.filter(t=>t.keys.filter(Boolean).length===size).length)
    return {boss,teams:cleared.concat(teams.filter(t=>t.status!==2)),done:cleared.length,sizes}
  })
  const done=groups.reduce((n,g)=>n+g.done,0)
  // Count occupied target cells, including rows with gaps. Standard formulas cannot read fills.
  const bands=[]
  let first=6
  for(let start=0;start<groups.length;start+=3){
    const blocks=groups.slice(start,start+3)
    const depth=Math.max(...blocks.map(g=>g.teams.length))
    const end=start+3<groups.length?first+depth-1:Math.max(first+depth+500,2000)
    const counts=blocks.map((_,i)=>{
      const occupied=[0,1,2].map(offset=>{
        const col=5*i+offset
        return '('+ref(col,first)+':'+ref(col,end)+'<>"")'
      }).join('+')
      return test=>'SUMPRODUCT(--(('+occupied+')'+test+'))'
    })
    bands.push({blocks,counts})
    first+=depth+3
  }
  const total=bands.flatMap(b=>b.counts.map(count=>count('>0'))).join('+')
  const snapshot='   ·   At export: '+done+' completed, '+(entry.teams.length-done)+' planned'
  row(34,[[entry.gauntletTitle,heading,5],
    [entry.teams.length+' total'+snapshot,style(navy,white,'center',true,12),5,null,'('+total+')&" total'+snapshot+'"'],
    [player?'Trainer   ·   '+player:'Legendary Gauntlet',byline,5]])
  const legend=style('EDF5F4',navy)
  row(21,[['Green = completed     ·     No fill = planned     ·     Notes on Video or Grids',legend,5],
    ['5+2 = move level 5 with Superawakening 2     ·     EX R = EX Role unlocked',legend,5],
    ['Counts by size include all teams. Copy formatting to change status.',legend,5]])

  for(const {blocks,counts} of bands){
    row(27,blocks.map(({boss,done},i)=>[boss+'     ·     '+done+' completed at export',style(colors[i],white,'center',true,13),5]))
    row(22,blocks.map(({teams,sizes},i)=>{
      const labels=[' total   ·   ',' solo   ·   ',' duo   ·   ',' trio']
      const values=[teams.length,...sizes]
      const formula=labels.map((label,j)=>counts[i](j?'='+j:'>0')+'&"'+label+'"').join('&')
      return [labels.map((label,j)=>values[j]+label).join(''),style(tints[i],navy,'center',true),5,null,formula]
    }))
    row(22,blocks.flatMap(()=>['Target 1','Target 2','Target 3','Grids','Video'].map(v=>[v,header])))
    const depth=Math.max(...blocks.map(g=>g.teams.length))
    for(let index=0;index<depth;index++){
      const cells=[],n=rows.length+1
      let lines=2
      for(const {teams} of blocks){
        const t=teams[index]
        if(!t){
          for(let i=0;i<5;i++)cells.push(['',blank])
          continue
        }
        const cleared=t.status===2,bg=cleared?streakGreen:null
        const center=style(bg,cleared?white:'193C39')
        for(const rank of targets){
          const key=t.keys[t.targets.indexOf(rank)],x=byKey.get(key)
          if(!key){cells.push(['',center]);continue}
          const m=t.members[key]||{},level=Number(m.level)
          const move=level>5?'5+'+(level-5):level||'?'
          const investment=x?.species?x.role:[move,m.ex?'EX':'',m.exr?'R':''].filter(Boolean).join(' ')
          if(copyNumbers.has(key))ids.push([ref(cells.length,n),key])
          const name=x?streakPairName(x):key
          lines=Math.max(lines,1+Math.ceil(name.length/17))
          cells.push([name,center,1,investment])
        }
        if(t.note?.trim())notes.push({col:cells.length+(validTeamLink(t.Reference||"")?1:0),row:n,text:t.note})
        for(const field of linkNames){
          const url=t[field]||''
          if(!validTeamLink(url)){cells.push([url,center]);continue}
          const id=external.push(['hyperlink',url])
          links.push('<hyperlink ref="'+ref(cells.length,n)+'" r:id="rId'+id+'"/>')
          cells.push([teamLinkLabel(t,field),style(bg,cleared?white:'145F93','center',true,10,true)])
        }
      }
      row(lines*15+9,cells)
    }
  }

  // Excel stores plain cell notes in a comments part with a legacy shape per note.
  const noteParts={}
  let drawing='',noteTypes=''
  if(notes.length){
    external.push(['comments','../comments1.xml'],['vmlDrawing','../drawings/vmlDrawing1.vml'])
    drawing='<legacyDrawing r:id="rId'+external.length+'"/>'
    noteTypes='<Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/>'+
      '<Override PartName="/xl/comments1.xml" ContentType="'+mime+'comments+xml"/>'
    noteParts['xl/comments1.xml']='<comments xmlns="'+ns+'"><authors><author>Gauntlet Companion</author></authors><commentList>'+
      notes.map(note=>'<comment ref="'+ref(note.col,note.row)+'" authorId="0"><text><t xml:space="preserve">'+xml(note.text)+'</t></text></comment>').join('')+
      '</commentList></comments>'
    noteParts['xl/drawings/vmlDrawing1.vml']='<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">'+
      '<v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"><v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>'+
      notes.map(({col,row,text},i)=>{
        const height=Math.min(360,Math.max(72,18*(text.split('\n').length+Math.ceil(text.length/40))))
        return '<v:shape id="_x0000_s'+(1025+i)+'" type="#_x0000_t202" style="position:absolute;margin-left:60pt;margin-top:2pt;width:240pt;height:'+height+'pt;visibility:hidden" fillcolor="#ffffe1" o:insetmode="auto">'+
          '<v:textbox><div style="text-align:left"/></v:textbox><x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:AutoFill>False</x:AutoFill>'+
          '<x:Row>'+(row-1)+'</x:Row><x:Column>'+col+'</x:Column></x:ClientData></v:shape>'
      }).join('')+'</xml>'
  }
  const widths=Array.from({length:3},()=>[22,22,22,8,8]).flat()
  const cols=widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')
  const frozen=groups.length<=3?5:2
  const sheet='<worksheet xmlns="'+ns+'" xmlns:r="'+rel+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:O'+rows.length+'"/>'+
    '<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="'+frozen+'" topLeftCell="A'+(frozen+1)+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
    '<cols>'+cols+'</cols><sheetData>'+rows.join('')+'</sheetData><mergeCells count="'+merges.length+'">'+merges.map(m=>'<mergeCell ref="'+m+'"/>').join('')+
    '</mergeCells>'+(links.length?'<hyperlinks>'+links.join('')+'</hyperlinks>':'')+
    '<pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/>'+
    '<pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>'+drawing+'</worksheet>'
  const group=(tag,items)=>'<'+tag+' count="'+items.length+'">'+items.join('')+'</'+tag+'>'
  const styles='<styleSheet xmlns="'+ns+'">'+group('fonts',fonts)+group('fills',fills)+group('borders',['<border/>'])+
    group('cellStyleXfs',['<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>'])+group('cellXfs',formats)+
    group('cellStyles',['<cellStyle name="Normal" xfId="0" builtinId="0"/>'])+'</styleSheet>'
  const pairIds='<worksheet xmlns="'+ns+'"><sheetData>'+ids.map((values,i)=>
    '<row r="'+(i+1)+'">'+values.map((v,j)=>'<c r="'+ref(j,i+1)+'" t="inlineStr"><is><t>'+xml(v)+'</t></is></c>').join('')+'</row>'
  ).join('')+'</sheetData></worksheet>'
  return workbookZip({
    'xl/worksheets/sheet2.xml':pairIds,
    ...noteParts,
    '[Content_Types].xml':'<Types xmlns="'+pkg+'/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
      '<Default Extension="xml" ContentType="application/xml"/>'+noteTypes+'<Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/>'+
      '<Override PartName="/xl/styles.xml" ContentType="'+mime+'styles+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+mime+'worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="'+mime+'worksheet+xml"/></Types>',
    '_rels/.rels':relationships([['officeDocument','xl/workbook.xml']]),
    'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="Streak" sheetId="1" r:id="rId1"/><sheet name="Pair IDs" sheetId="2" state="hidden" r:id="rId3"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels':relationships([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml'],['worksheet','worksheets/sheet2.xml']]),
    'xl/styles.xml':styles,
    'xl/worksheets/sheet1.xml':sheet,
    'xl/worksheets/_rels/sheet1.xml.rels':relationships(external)
  })
}
function shareStreak(entry=currentSnapshot()){
  if(!entry)return notify('Add a team before sharing.')
  const filename=entry.gauntletTitle.replace(/[^\p{L}\p{N} ._-]/gu,'_').trim()||'Gauntlet'
  download('xlsx',streakWorkbook(entry,entry.player??state.playerName),filename+'-Streak')
}
