export function generateService(catalog,serviceSource,links){
  const cards={}
  for(const x of [...catalog.pairs,...catalog.eggs]){
    const role=x.species?x.role.replace(/.*Strike/,'Strike'):''
    cards[x.key]=[x.name,x.id,role]
    if(x.species==='Alakazam')cards[x.key.replace('alakazam','abra')]=['Abra ('+role+')',x.id,role]
  }
  return serviceSource+'\n'+links+
    '\nconst arenas='+JSON.stringify(catalog.bosses.map(b=>b.name))+
    '\nconst cards='+JSON.stringify(cards,null,1)+'\n'
}
