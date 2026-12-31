import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {crc32} from 'node:zlib'
import {readFile} from 'node:fs/promises'

const {outputFiles}=await build({
  stdin:{contents:`
    export * from './src/world'
    export * from './src/worldStages'
    export * from './src/worldSave'
    export * from './src/blockGeneration'
    export * from './src/chunkLod'
    export * from './src/weatherSurface'
    export * from './src/flow'
    export * from './src/landscape'
    export * from './src/stageRunner'
    export * from './src/stageMesh'
    export * from './src/stageRender'
    export * from './src/stageTrace'
    export {height} from './src/model'
  `,resolveDir:process.cwd()},
  bundle:true,platform:'node',format:'esm',write:false,loader:{'.wasm':'dataurl'}
})
const world=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const {column,height,chunkWindow,interfaceOwner,textureLayers,paletteBits,worldStage,worldStages}=world

// Checkpoints from MGPU-Voxels/docs/voxels/README-stage-6.5.md, seed 17.
for (const [x,z,y,top,biome,t,h] of [
  [-32,-16,9,4,2,172,50],[-16,28,10,1,1,145,171],
  [16,12,11,1,0,126,115],[32,24,23,5,3,57,93]
]) {
  const c=column(x,z,17)
  assert.deepEqual([c.y,c.top,c.biome,c.temperature,c.humidity],[y,top,biome,t,h])
}
for(const seed of [0,17,3141592653,4294967295]){
  for(let x=-32;x<32;++x)for(let z=-16;z<16;++z){
    const c=column(x,z,seed)
    assert.equal(c.weights.reduce((a,b)=>a+b),255)
    assert.equal(column(x,z,seed,{version:1,step:10,amplitude:5}).y+1,height(x,z,seed))
  }
}
const priority=[0,3,3,3,3,3,3,2,3,1]
for(let i=0;i<10;++i)for(let j=0;j<10;++j)
  assert.equal(interfaceOwner(i,j),priority[i]===priority[j]?0:priority[i]>priority[j]?i:j)
assert.deepEqual(textureLayers(1),[0,9,10])
assert.deepEqual(textureLayers(6),[12,5,12])
assert.deepEqual([1,2,3,4,5,16,17,256].map(paletteBits),[0,1,2,2,4,4,8,8])
assert.equal(chunkWindow(0,3,2).active.count,245)
assert.equal(chunkWindow(0,3,2).reserve,322)
for(const y of [-80,-64,79,95])assert.equal(chunkWindow(y,3,2).active.count,147)
for(const eye of [-80,-64,0,79,95])for(let radius=0;radius<=4;radius++){
  const w=chunkWindow(eye,3,radius,true)
  assert.equal(w.active.count,49*(2*radius+1))
  assert.ok(w.active.bottom>=-4&&w.active.top<=4)
}
assert.equal(chunkWindow(-64,3,2,true).center,-2)
assert.equal(chunkWindow(79,3,2,true).center,2)
const priorityOrder=(movement,edit=false,visible=true)=>world.loadOrder([4,-3,2,1].map(x=>({
  x,y:0,z:0,background:x===4,edit:x===4||x===-3&&edit,visible:x!==-3||visible
})),[movement,0,0]).map(c=>c.x)
assert.deepEqual(priorityOrder(1),[1,2,-3,4])
assert.deepEqual(priorityOrder(-1),[1,-3,2,4])
assert.deepEqual(priorityOrder(-1,false,false),[1,2,-3,4])
assert.deepEqual(priorityOrder(1,true,false),[-3,1,2,4])
assert.equal(chunkWindow(-1,3,2).center,-1)
assert.equal(chunkWindow(79,5,2).requested,605)
assert.equal(chunkWindow(0,128,4).active.count,594441)
assert.equal(chunkWindow(-80,128,4).active.count,257**2*5)

const cold={temperature:57,humidity:206}
assert.deepEqual(world.precipitation(0,cold),{density:0,snow:0})
assert.deepEqual(world.precipitation(1,cold),{density:1,snow:0})
assert.deepEqual(world.precipitation(2,cold),{density:1,snow:1})
assert.deepEqual(world.precipitation(3,cold),{density:1,snow:1})
assert.deepEqual(world.precipitation(3,{temperature:84,humidity:121}),{density:.5,snow:.5})
assert.deepEqual(world.precipitation(3,{temperature:150,humidity:28}),{density:0,snow:0})
assert.deepEqual(world.splash(0,false),{spray:1,ring:false,foam:false})
assert.deepEqual(world.splash(0,true),{spray:0,ring:true,foam:false})
assert.deepEqual(world.splash(4,false),{spray:7,ring:false,foam:false})
assert.deepEqual(world.splash(16,true),{spray:11,ring:true,foam:true})
assert.equal(world.splash(32,true).spray,14)
assert.deepEqual(world.splash(40,true),world.splash(32,true))
for(const i of [0,1,2]){
  const scene=world.landscape(17,i)
  assert.ok(scene.count>0&&scene.blocks>0)
  assert.equal(scene.mesh.world.right-scene.mesh.world.left+1,48)
  assert.equal(scene.mesh.world.front-scene.mesh.world.back+1,32)
  // The weather layer keeps the large viewport's coordinates while its
  // depth-only pass matches the software renderer at the sampled size.
  const cam={a:.71,b:.455,z:1,panX:0,panY:0}
  const large=world.stageProjection(scene.mesh,cam,800,480,true)
  const weather=world.weatherFrame(scene.mesh,large,800,480)
  const depth=new Float32Array(400*240)
  world.renderStage(scene.mesh,cam,0,400,240,new Uint8ClampedArray(depth.length*4),depth,undefined,true)
  assert.deepEqual(weather.depth,depth)
  assert.equal(weather.scale,large.scale)
  assert.equal(world.weatherFrame(scene.mesh,large,800,480,depth).depth,depth)
}
for(let volume=1;volume<=32;volume++){
  for(let step=0;step<=6;step++){
    const {left,right,closed,y}=world.basin(step,volume)
    assert.equal(y,Math.max(1,4-step))
    assert.equal(closed,step<5)
    assert.equal(left+right,volume)
    assert.equal(right,step===6?Math.floor(volume/2):0)
  }
  const spill=world.oneOutlet(volume,true)
  assert.equal(spill.amount,Math.floor((volume+Math.min(volume,8))/2))
  assert.equal(spill.left+spill.right,volume)
  for(const layout of [0,1,2]){
    const frames=world.spread(layout,volume)
    const n=world.basinSide
    for(const [t,{levels,moves}] of frames.entries()){
      assert.equal(levels.reduce((sum,v)=>sum+Math.max(0,v),0),volume*(layout===2?2:1))
      assert.ok(levels.every(v=>Number.isInteger(v)&&v>=-1&&v<=32))
      if(!t)continue
      const before=frames[t-1].levels,available=before.slice(),next=before.slice()
      for(const {from,to,amount} of moves){
        const distance=Math.abs(from%n-to%n)+Math.abs(Math.floor(from/n)-Math.floor(to/n))
        assert.equal(distance,1,'Transfers must cross a shared face')
        assert.ok(before[to]>=0&&before[from]-before[to]>=2)
        assert.ok(amount>0&&amount<=available[from],'Incoming water cannot leave in the same tick')
        available[from]-=amount
        next[from]-=amount
        next[to]+=amount
      }
      assert.deepEqual(next,levels)
    }
    const last=frames.at(-1)
    assert.equal(last.moves.length,0)
    for(const [i,level] of last.levels.entries()){
      for(const j of [i+n,i%n===n-1?-1:i+1]){
        if(level>=0&&last.levels[j]>=0)assert.ok(Math.abs(level-last.levels[j])<=1)
      }
    }
  }
}
assert.equal(world.oneOutlet(1).right,0)
assert.equal(world.oneOutlet(1,true).right,1)
const plaza=world.spread(0,32)[1],channel=world.spread(1,32)[1],meeting=world.spread(2,32)[1]
assert.equal(plaza.levels[24],8)
assert.deepEqual(plaza.moves.map(m=>m.amount),[6,6,6,6])
assert.deepEqual([17,24,31].map(i=>channel.levels[i]),[10,12,10])
assert.deepEqual(meeting.moves.filter(m=>m.to===24).map(m=>m.amount),[6,4])
assert.equal(meeting.levels[24],10)

// MGVW words in WorldSave::Encode order. Use an independent checksum.
const id='1-17-5--64-79-7-10-28-7-4-20'
assert.equal(world.previewId(17,1),id)
function save(format=1,material=9,level=0,index=0,snow=[]){
  const words=[1,17,5,-64,79,7,10,28,7,4,20, 3,2,0,0,-1, 3,70,25,2,1, 1,
    0,0,0, 0,0,0,0,0,0, 1, -1,1,0,1, (level<<24)|(material<<16)|index,...snow]
  const bytes=Buffer.alloc(12+id.length+words.length*4+4)
  bytes.write('MGVW')
  bytes.writeUInt32LE(format,4)
  bytes.writeUInt32LE(id.length,8)
  bytes.write(id,12)
  words.forEach((v,i)=>bytes.writeUInt32LE(v>>>0,12+id.length+i*4))
  bytes.writeUInt32LE(crc32(bytes.subarray(0,-4)),bytes.length-4)
  return bytes.buffer
}
const original=save(),info=world.readSave(original)
assert.equal(info.id,id)
assert.equal(info.waterUnits,32)
assert.equal(info.materials[9],1)
assert.equal(info.partial,0)
const partial=world.readSave(save(2,9,16))
assert.equal(partial.partial,1)
assert.equal(partial.waterUnits,16)
assert.equal(world.readSave(save(2,0)).materials[0],1)
const snowy=(...data)=>world.readSave(save(3,9,16,0,data))
const quarter=0x3e800000,eighth=0x3e000000
const snow=snowy(quarter,2,-1,0,0,0,0,eighth)
assert.equal(snow.snowDepth,.25)
assert.equal(snow.snowColumns,2)
assert.equal(snow.waterUnits,16)
assert.equal(snowy(eighth,0).snowColumns,0)
for(const bad of [[0,0],[0x3f800000,0],[0x7fc00000,0],[quarter,1],[quarter,0,1],
    [quarter,1,0,0,quarter],[quarter,1,2147483647,0,0],[quarter,2,1,-1,0,1,-1,eighth]]){
  assert.throws(()=>snowy(...bad))
}
for(const invalid of [save(3),save(1,9,1),save(2,9,32),save(2,3,7),save(1,10),save(2,9,0,4096),original.slice(0,8)])
  assert.throws(()=>world.readSave(invalid))
new Uint8Array(original)[24]^=1
assert.throws(()=>world.readSave(original),/CRC-32/)
assert.deepEqual(world.requests.map((_,i)=>world.tickets(i).stale),[false,true,true,true])
const {generateSection}=world
const slice=(stage,firstX,z,options)=>generateSection(stage,{seed:17,firstX,z,...options})
const arch=slice(6,3,80)
assert.equal(arch.block(81,24),0)
assert.equal(arch.block(81,27),3)
assert.equal(slice(6,3,80,{previous:true}).block(81,24),3)
assert.equal(arch.block(81,24),0,'A later call must not change earlier slices')
assert.equal(slice(6,-3,35).block(-22,5),0)
const tunnel=slice(6,-2,-13)
assert.deepEqual([-21,-16,-11].map(y=>tunnel.block(11,y)),[3,0,3])
assert.notDeepEqual(tunnel.cells,slice(6,-2,-13,{depth:64,width:1,entrances:0}).cells)
assert.notDeepEqual(tunnel.cells,slice(6,-2,-13,{depth:1,width:8,entrances:100}).cells)

const plants=slice(7,-2,-2)
assert.equal(plants.block(-17,11),6)
assert.equal(plants.block(2,11),7)
assert.equal(slice(7,-2,8).block(2,-16),8)
assert.equal(slice(7,-2,8,{previous:true}).block(2,-16),3)
const crown=slice(7,-2,0),removals=[{seed:17,x:-16,y:16,z:0}]
assert.equal(crown.block(-16,16),7)
assert.equal(slice(7,-2,0,{loaded:0,removals}).block(-16,16),undefined)
assert.equal(slice(7,-2,0,{loaded:2,reverse:true}).block(-16,16),undefined)
assert.equal(slice(7,-2,0,{loaded:2}).block(-16,16),7)
assert.deepEqual(slice(7,-2,0,{reverse:true}).cells,crown.cells)
const edited=slice(7,-2,0,{reverse:true,removals})
assert.equal(edited.block(-16,16),0)
assert.equal(edited.cells.filter((id,i)=>id!==crown.cells[i]).length,1)
assert.deepEqual(slice(7,-2,0,{removals:[{...removals[0],seed:0}]}).cells,crown.cells)
assert.deepEqual(slice(7,-2,0,{removals:[{...removals[0],z:1}]}).cells,crown.cells)

const pool=slice(8,-4,32)
assert.deepEqual(pool.hit(-22,false),{id:9,y:7,placement:8})
assert.deepEqual(pool.hit(-22,true),{id:3,y:-29,placement:-28})
assert.deepEqual(pool.hit(-48,true),{id:4,y:6,placement:7})
assert.equal(pool.block(-48,-10),0,'An air pocket under the lake must remain dry')
assert.equal(slice(8,-4,32,{previous:true}).cells.includes(9),false)
assert.equal(slice(8,-4,32,{loaded:0}).hit(-22,true),undefined)
assert.equal(pool.order.length,pool.cells.filter(id=>id===9).length)
assert.equal(new Set(pool.order).size,pool.order.length)
assert.ok(pool.order.every(i=>pool.cells[i]===9))
const stride=world.tileSize**2*4
const alpha=(s,id)=>new Set(s.atlas.slice(s.layers[id]*stride,(s.layers[id]+1)*stride).filter((_,i)=>i%4===3))
assert.deepEqual(alpha(plants,7),new Set([0,255]))
assert.deepEqual(alpha(pool,7),new Set([0,255]))
assert.deepEqual(alpha(pool,9),new Set([116]))
for(const stage of [6,7,8])for(const seed of [0,17,4294967295]){
  for(const sea of [-1,16]){
    const s=slice(stage,-4,32,{seed,sea})
    assert.equal(s.version,stage-3)
    assert.ok(s.cells.slice(0,64).every(id=>id===3))
    assert.ok(s.cells.every(id=>id<=9))
    assert.deepEqual(s.layers.slice(1),[1,2,3,4,5,6,7,8,9].map(n=>textureLayers(n)[1]))
    if(stage===8)for(let x=s.left;x<s.left+64;++x)for(const through of [false,true]){
      let y=79
      while(y>=-64&&(!s.block(x,y)||through&&s.block(x,y)===9))--y
      assert.equal(s.hit(x,through).y,y)
    }
  }
}
// Every Z plane must be identical to its independent 2D run, including edits
// on either side of the origin and the first/last rows of a native slab.
const {generateVolume,buildStageMesh,renderStage}=world
const changes=[...removals,{seed:17,x:-17,y:11,z:-2},{seed:17,x:2,y:-16,z:8}]
for(const [stage,firstX,z,low] of [[6,3,80,4],[7,-2,-2,-26],[8,-4,32,-35]]){
  const opts={seed:17,firstX,z,removals:changes}
  const v=generateVolume(stage,opts)
  for(let plane=v.back;plane<=v.front;plane++){
    const ref=slice(stage,firstX,plane,{removals:changes})
    for(let i=0;i<ref.cells.length;i++){
      assert.equal(v.block(v.left+i%64,(i>>6)-64,plane),ref.cells[i])
    }
  }
  const mesh=buildStageMesh(v,low,79,z,2)
  assert.ok(mesh.solid>0&&mesh.chunks>0)
  assert.equal(mesh.counts.reduce((a,b)=>a+b),mesh.solid)
  for(const f of mesh.faces){
    const q=[...f.p]
    q[f.axis]+=f.sign
    const other=q[1]<low||q[2]>z?0:v.block(...q)
    assert.ok(v.visible[f.id][other])
    assert.equal(f.id,v.block(...f.p))
    assert.equal(f.layer,textureLayers(f.id)[f.axis===1?1-f.sign:1])
  }
  const cam={a:0,b:0,z:1,panX:0,panY:0}
  const bitmap=()=>new Uint8ClampedArray(640*480*4)
  const front=bitmap(),view=renderStage(mesh,cam,0,640,480,front)
  assert.ok(front.some(Boolean))
  const check=(p,mat)=>{
    const face=view.pick(...view.project(p))
    assert.equal(face?.id,mat)
    assert.deepEqual(face?.p,p)
  }
  if(stage===6)check([81,27,80],3)
  if(stage===7){
    assert.equal(v.block(-17,11,-2),0)
    assert.equal(v.block(-16,16,0),0)
    assert.equal(v.block(2,-16,8),0)
    check([-17,12,-2],6)
    const ore=buildStageMesh(v,low,79,z,2,true)
    assert.ok(ore.solid>0&&ore.faces.every(f=>f.id===8))
    assert.equal(ore.solid,mesh.counts[8])
    const empty=generateVolume(7,{...opts,loaded:0})
    assert.equal(buildStageMesh(empty,low,79,z,2).faces.length,0)
  }
  if(stage===8){
    check([-22,7,32],9)
    const dry=buildStageMesh(v,low,79,z,1)
    assert.equal(dry.liquid.length,0)
    assert.ok(dry.counts[7]>0)
    assert.equal(buildStageMesh(v,low,79,z,0).counts[7],0)
    for(const dir of [[0,0,1],[0,0,-1],[.5,.75,-.25]]){
      let depth=-Infinity
      const sorted=mesh.order(dir)
      assert.equal(new Set(sorted).size,mesh.liquid.length)
      for(const i of sorted){
        const {p,sign,axis}=mesh.liquid[i]
        const next=p.reduce((a,v,i)=>a+v*dir[i],0)+sign*dir[axis]*.5
        assert.ok(next>=depth)
        depth=next
      }
    }
  }
  const rotated=bitmap()
  const orbit={...cam,a:1.2,b:.6,z:1.4,panX:-.1,panY:.06}
  const angled=renderStage(mesh,orbit,0,640,480,rotated)
  // GPU-backed lessons pick on demand. A translated 1x1 raster must agree
  // with the software depth/owner pass, including empty space and cutouts.
  const projection=world.stageProjection(mesh,orbit,640,480,false)
  for(const x of [3,150,317,490,636])for(const y of [5,130,243,370,476])
    assert.equal(world.pickStagePixel(mesh,projection,x+.25,y+.75),angled.pick(x,y))
  assert.ok(rotated.some(Boolean)&&!rotated.every((v,i)=>front[i]===v))
  for(const mode of [1,2]){
    const pixels=bitmap()
    renderStage(mesh,cam,mode,640,480,pixels)
    assert.ok(pixels.some((v,i)=>front[i]!==v))
  }
}
const {sources}=JSON.parse(await readFile('src/worldSources.json','utf8'))
const originals=JSON.parse(await readFile('scripts/stageSources.json','utf8'))
const excerpts=JSON.parse(await readFile('src/stageSnippets.json','utf8'))
assert.equal(originals.sha,world.worldSha)
assert.equal(JSON.parse(await readFile('src/tiles.json','utf8')).sha,world.worldSha)
for(const name of ['files','recent']){
  const list=JSON.parse(await readFile('src/'+name+'.json','utf8'))
  assert.equal(list.filter(f=>f.binary).length,3)
  assert.ok(list.every(f=>f.binary||Number.isInteger(f.additions)&&Number.isInteger(f.deletions)))
}
// Play the examples against fresh, unobserved generator runs. Read the
// frames again after those runs to catch stale views of shared Wasm buffers.
function play([stage,firstX,x,y,z],settings={}){
  const opts={seed:17,firstX,z,...settings}
  const {frames,section}=world.stageTrace(stage,opts,{x,y,z})
  const expected=generateVolume(stage,opts)
  const last=frames.at(-1)
  assert.ok(frames.length>1)
  for(const f of frames){
    assert.ok(f.active.length&&f.values.length&&f.text&&f.title)
    for(const n of f.active)assert.ok(f.source.lines[n-f.source.from]?.trim(),f.source.path+':'+n)
    if(f.ray)assert.equal(f.point[0],x)
  }
  const v=last.world
  const beforePlants=frames.findIndex(f=>f.active.includes(362))-1
  for(let k=v.back;k<=v.front;k++)for(let j=last.low;j<=last.high;j++)for(let i=v.left;i<=v.right;i++){
    const block=expected.block(i,j,k)
    assert.equal(v.block(i,j,k),block)
    if(stage===6&&!opts.previous)assert.equal(!!frames[8].world.block(i,j,k),!!block,'Mask<16>')
    if(stage===8){
      assert.equal(frames[beforePlants].world.block(i,j,k),block===6||block===7?0:block)
    }
  }
  if(stage===8){
    const rays=frames.filter(f=>f.ray).map(f=>f.point[1])
    assert.equal(rays[0],section.hit(x,false).y)
    assert.equal(rays.at(-1),section.hit(x,true).y)
    assert.ok(rays.every((n,i)=>!i||n<=rays[i-1]))
  }
  return frames
}
const bridge=[6,3,81,24,80],leaves=[7,-2,-16,16,0],lake=[8,-4,-22,7,32]
const profile=play(bridge)
const modelAt=f=>buildStageMesh(f.world,f.low,f.high,f.world.front,2,false,f.highlight)
assert.ok(modelAt(profile[2]).faces.some(f=>f.highlight))
assert.ok(profile[2].values.includes('density = -21928'))
assert.deepEqual(profile.slice(0,3).map(f=>f.world.block(81,24,80)),[3,3,0])
assert.ok(profile[5].values.includes('A = пропуск'))
assert.equal(play(bridge,{previous:true}).at(-1).world.block(81,24,80),3)
play([6,-3,-22,5,35])
const tube=play([6,-2,11,-16,-13])
assert.deepEqual(tube.slice(4,6).map(f=>f.world.block(11,-16,-13)),[3,0])
assert.ok(play([6,-2,11,-64,-13]).every(f=>f.world.block(11,-64,-13)===3))
const tree=play([7,-2,-17,11,-2])
assert.deepEqual(tree.filter(f=>f.active.includes(70)).map(f=>f.point[1]),[11,12,13,14,15])
const firstCrown=tree.find(f=>f.active.includes(82))
assert.equal(firstCrown.world.block(-17,15,-2),6)
assert.ok(modelAt(firstCrown).faces.some(f=>f.id===7&&f.highlight))
const replay=play(leaves,{reverse:true,removals})
assert.deepEqual([replay[0],...replay.slice(-2)].map(f=>f.world.block(-16,16,0)),[0,7,0])
play(leaves,{loaded:0})
play([7,-2,2,11,-2])
const vein=play([7,-2,2,-16,8])
assert.equal(vein.filter(f=>f.active.includes(120)).length,7)
const flooded=play(lake)
assert.ok(flooded.find(f=>f.active.includes(70))?.values.includes('alpha = 116 / 255'))
assert.deepEqual(flooded.filter(f=>f.active.includes(76)).map(f=>f.point[1]),[7,0,-8,-16,-24,-28])
assert.ok(modelAt(flooded.find(f=>f.active.includes(359))).liquid.some(f=>f.highlight))
play([8,-4,-48,7,32])
const canopy=play([8,-2,-17,17,-2])
assert.ok(canopy.some(f=>f.source.path==='Assets/BlockTiles.cpp'))
// The code tabs must have a playable trace even when the current point
// skipped the operation, e.g. ore in a tree or a dry view of the leaves.
for(const [stage,groups] of [[6,[profile]],[7,[tree,vein]],[8,[flooded,canopy]]]){
  for(const file of excerpts[stage]){
    const shown=groups.flat().filter(frame=>frame.source.title===file.title)
    assert.ok(shown.length,`Missing walkthrough for ${stage} · ${file.title}`)
    for(const frame of shown)assert.deepEqual(frame.source,file)
  }
}
for(const example of [bridge,leaves,lake])for(const seed of [0,4294967295])play(example,{seed})
assert.equal(worldStages.length,11)
const scaling=JSON.parse(await readFile('src/scalingSources.json','utf8'))
assert.equal(scaling.sha,world.scalingSha)
assert.equal(worldStage('world-9').code.file,'WorldSave.cpp')
worldStages.forEach(({code,build},i)=>{
  assert.equal(worldStage('world-'+(i+1)).number,'6.5.'+(i+1))
  assert.equal(!!code,i<5||i>=8)
  if(!code){
    assert.equal(build,i+1)
    for(const {path,from,to,lines,active} of excerpts[build]){
      assert.deepEqual(lines,originals.files[path].split('\n').slice(from-1,to))
      for(const n of active)assert.ok(lines[n-from]?.trim())
    }
  }
  if(code)for(const n of code.active){
    assert.ok(n>=code.from&&n<=code.to)
    if(i<9)assert.ok(sources[code.file][n].trim())
    else assert.ok(scaling.sources[code.file].some(part=>part.lines[n-part.from]?.trim()))
  }
})
const {cellIndex,cellCoords,generateBlocks,referenceChunk,applyEdits,packHalo,reduceChunk,selectLod,filterReady,fitWindow}=world
const origins=[[0,0,0],[32,16,16],[-32,0,32],[0,-16,0],[-32,0,-16],[80,16,80],[0,-64,0],[-16,16,0],[-16,0,0]]
for(const seed of [0,17,4294967295])for(const origin of origins){
  const {cells}=generateBlocks(seed,origin),cpu=referenceChunk(seed,origin)
  assert.deepEqual(cells,cpu.cells,'ID mismatch at '+origin+' seed '+seed)
  const edits=new Map([[0,0],[1,1],[2,9],[3,7],[4095,4]])
  const {words,packed,readback}=applyEdits(cells,edits)
  assert.equal(words[0],0x07090100)
  assert.equal(readback,8192)
  assert.equal(applyEdits(cells,new Map()).readback,4096)
  const halo=packHalo(packed,cpu.block)
  for(let i=0;i<halo.length;i++){
    const xyz=[Math.floor(i/324)-1,Math.floor(i/18)%18-1,i%18-1]
    const edges=xyz.filter(v=>v<0||v===16).length
    assert.equal(halo[i],edges>1?0:edges?cpu.block(...xyz):edits.get(cellIndex(...xyz))??cpu.block(...xyz))
  }
  for(const level of [1,2]){
    const reduced=reduceChunk(cells,level,[cellIndex(9,9,9)])
    cells.forEach((id,i)=>{
      const xyz=cellCoords(i)
      assert.equal(cellIndex(...xyz),i)
      if(xyz.some(v=>!v||v===15)||xyz.every(v=>v>=8&&v<12)||id===9||id===6||
        [-256,256,-16,16,-1,1].some(d=>cells[i+d]===9))assert.equal(reduced[i],id)
    })
  }
}
const cube=new Uint8Array(4096),idx=cellIndex(4,4,4)
for(let i=0;i<4;i++)cube[idx+(i>>1)*256+i%2]=i%2?3:2
assert.equal(reduceChunk(cube,1)[idx+16],2) // Occupancy tie, then lower surface ID.
cube[idx]=0
assert.equal(reduceChunk(cube,1)[idx+1],0)
assert.equal(reduceChunk(cube,1,[idx])[idx+1],3)
assert.equal(reduceChunk(cube,1,[],5)[idx+1],3)
cube[idx+32]=6
assert.equal(reduceChunk(cube,1)[idx+1],3)
let lod=0
assert.deepEqual([2,3,4,6,7,6,5,3,2].map(x=>lod=selectLod([0,-x,1],lod)),[0,0,1,1,2,2,1,1,0])
assert.equal(selectLod([0,0,10],2,0),0)
assert.equal(selectLod([0,0,10],2,1),1)
assert.deepEqual(filterReady([2,2,2],[0,0,1],[true,true,false]),[2,2,2])
assert.deepEqual(filterReady([2,2,2],[0,0,1],[true,true,true]),[0,0,1])
const budget={xz:128,y:2,ram:128,vram:64,gpuMesh:true,gpuGeneration:false}
assert.equal(fitWindow(budget).plan.radius,6)
assert.equal(fitWindow({...budget,gpuMesh:false}).plan.radius,4)
assert.equal(fitWindow({...budget,gpuGeneration:true}).plan.radius,4)
assert.equal(fitWindow({...budget,xz:6}).plan.ring,true)
assert.equal(fitWindow({...budget,xz:4,gpuGeneration:true}).plan.ring,false)
assert.equal(fitWindow({...budget,xz:4,gpuGeneration:true}).plan.radius,4)
const {snowCover,waterfall,waterDrop,waterContact,waterHeight}=world
assert.equal(snowCover(30,100,0,true).depth,.25)
assert.equal(snowCover(8,100,0,true).columns,1)
assert.equal(snowCover(8,100,5,true).columns,0)
assert.equal(snowCover(8,100,5,true).depth,0)
assert.ok(Math.abs(snowCover(8,50,0,false).depth-.1)<1e-5)
assert.equal(waterfall(4,false).falls.length,2)
assert.equal(waterfall(4,true).falls.length,1)
assert.deepEqual(waterfall(8,false).rows[4].slice(1),[32,28,24,20,16,12,8,4,0])
assert.equal(waterDrop([0,8,0,24]),64)
assert.equal(waterDrop([0,8,0,24],true),0)
const drops=[96,64,32,64]
assert.equal(waterHeight(drops,.5,.5),.5)
assert.equal(waterContact(drops,.5,.25),0)
assert.equal(waterContact(drops,.5,.5625),.75)
assert.equal(waterContact(drops,.5,1),undefined)
console.log('OK: 6.5.1–6.5.11, C++/Wasm v1–5, 99 volume planes, meshing, 3D picking, edits, weather, flow, MGVW v1–3, water sorting, raycast, source lines, LOD, memory budgets and 110592 shader IDs')
