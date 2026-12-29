// Small, uncompressed ZIP for the standalone offline workbook. All parts are UTF-8 XML.
const workbookCRCTable=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)
  return n
})
function workbookCRC(data){
  let crc=0xffffffff
  for(const b of data)crc=workbookCRCTable[(crc^b)&255]^(crc>>>8)
  return ~crc>>>0
}
function workbookZip(parts){
  const encode=new TextEncoder(),files=[],directory=[]
  const u16=n=>[n&255,n>>>8&255]
  const u32=n=>[...u16(n),...u16(n>>>16)]
  let offset=0
  for(const [path,xml] of Object.entries(parts)){
    const name=encode.encode(path),data=encode.encode(xml)
    const fields=[...u16(20),...u16(0),...u16(0),...u16(0),...u16(33),...u32(workbookCRC(data)),
      ...u32(data.length),...u32(data.length),...u16(name.length),...u16(0)]
    const header=Uint8Array.from([...u32(0x04034b50),...fields,...name])
    files.push(header,data)
    directory.push(Uint8Array.from([...u32(0x02014b50),...u16(20),...fields,
      ...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset),...name]))
    offset+=header.length+data.length
  }
  const count=directory.length,size=directory.reduce((n,d)=>n+d.length,0)
  const end=Uint8Array.from([...u32(0x06054b50),...u16(0),...u16(0),...u16(count),
    ...u16(count),...u32(size),...u32(offset),...u16(0)])
  return new Blob([...files,...directory,end])
}
