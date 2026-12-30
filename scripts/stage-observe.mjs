// Instrument only the temporary WebAssembly sources. Check line anchors so
// a new snapshot cannot silently attach a watch to a different operation.
export function observe(stage,file,source){
  const lines=source.split('\n')
  function at(n,anchor,change){
    if(!lines[n-1]?.includes(anchor))throw Error('Missing trace anchor '+file+':'+n)
    lines[n-1]=change(lines[n-1])
  }
  const after=(n,anchor,code)=>at(n,anchor,s=>s+' '+code)
  const before=(n,anchor,code)=>at(n,anchor,s=>code+' '+s)
  if(stage===6&&file==='Voxels/VoxelTerrain.cpp'){
    before(156,'density < 0','study::field(y,3,density);')
    for(const [n,key,slot] of [[161,'halls',4],[163,'tunnelA',5],[163,'tunnelB',6]]){
      const call=key+'.At(y)'
      at(n,call,s=>s.replace(call,'study::field(y,'+slot+','+call+')'))
    }
    after(174,'const auto runs','if constexpr(Count==16)study::masks(first,raw,runs);')
  }
  if(stage===7&&file==='Voxels/TerrainFeatures.cpp'){
    after(69,'height','study::origin(base.x+x,ground.y,base.z+z,trunk,roll,treeChance);')
    for(const n of [70,72,73,78,79,82,83,84,85])
      before(n,n===70||n===73||n===79?'Put(':'Crown(','study::line='+n+';')
    at(43,'cell = type;',s=>'{ study::write(base,x,y,z,unsigned(type),unsigned(cell)); '+s+' }')
    after(115,'const int bend','study::origin(base.x+x,base.y+y,base.z+z,axis,slope,half);')
    after(119,'const int i=','study::line=102; study::sweep=t;')
    at(102,'cell = BlockType::Ore;',s=>'{ study::write(base,x,y,z,8,unsigned(cell)); '+s+' }')
  }
  if(stage===8&&file==='Voxels/VoxelTerrain.cpp'){
    after(357,'const int first','study::water(base,x,z,tile->At(x,z).y,first,last);')
  }
  if(stage===8&&file==='Voxels/VoxelRaycast.cpp'){
    after(62,'solid(current)','study::ray(current,occupied.value_or(false));')
  }
  return lines.join('\n')
}
