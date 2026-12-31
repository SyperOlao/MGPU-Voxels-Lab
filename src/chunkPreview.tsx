import {useLayoutEffect,useMemo,useRef} from 'react'
import {buildStageMesh} from './stageMesh'
import {renderStage} from './stageRender'
import {generateVolume} from './stageRunner'
import {worldPatch} from './worldPatchModel'
import {chunkSide as size,windowTiles} from './chunkWalkModel'

// The small preview used by the earlier walks sits inside this chunk.
export function chunkMesh(patch:ReturnType<typeof worldPatch>,layers:number,blocks:number){
  const {volume,left,back,added}=patch
  const x0=Math.floor(left/size)*size,z0=Math.floor(back/size)*size
  const edited=(x:number,y:number,z:number)=>added(x-left,y,z-back,blocks)
  const world={...volume,left:x0,right:x0+size-1,back:z0,front:z0+size-1,
    block(x:number,y:number,z:number){
      if(x<x0||x>=x0+size||z<z0||z>=z0+size)return 0
      return edited(x,y,z)?6:volume.block(x,y,z)
    }}
  const mesh=buildStageMesh(world,0,layers-1,world.front,2)
  for(const face of mesh.faces)face.highlight=edited(...face.p)
  return mesh
}

export function ChunkPreview({seed,blocks,layers=16,turned=false}:{seed:number,blocks:number,layers?:number,turned?:boolean}){
  const ref=useRef<HTMLCanvasElement>(null)
  const wire=useRef<SVGPathElement>(null),cut=useRef<SVGPolygonElement>(null)
  const patch=useMemo(()=>worldPatch(seed),[seed])
  const mesh=useMemo(()=>chunkMesh(patch,layers,blocks),[patch,layers,blocks])
  const buffers=useMemo(()=>({image:new ImageData(800,510),depth:new Float32Array(800*510),owner:new Int32Array(800*510)}),[])
  useLayoutEffect(()=>{
    const {image,depth,owner}=buffers
    const cam={a:(turned?-1:1)*Math.PI/4,b:.48,z:1.12,panX:0,panY:0}
    const view=renderStage({...mesh,top:size-1},cam,0,image.width,image.height,image.data,depth,owner)
    ref.current!.getContext('2d')!.putImageData(image,0,0)
    const ring=(y:number)=>[[0,0],[size,0],[size,size],[0,size]].map(([x,z])=>
      view.project([mesh.world.left+x-.5,y-.5,mesh.world.back+z-.5]).join(','))
    const bottom=ring(0),upper=ring(size)
    wire.current!.setAttribute('d','M'+bottom.join('L')+'ZM'+upper.join('L')+'Z'+bottom.map((p,i)=>'M'+p+'L'+upper[i]).join(''))
    cut.current!.setAttribute('points',ring(layers).join(' '))
  },[buffers,mesh,turned,layers])
  return <div className="cw-preview">
    <canvas ref={ref} width={800} height={510} role="img"
      aria-label={'Чанк 16 × 16 × 16. Видно слоёв — '+layers+'. Seed '+seed+'. Блоков игрока — '+blocks+'.'}/>
    <svg viewBox="0 0 800 510" aria-hidden="true">
      <path ref={wire} stroke="#245992" strokeWidth="2" strokeDasharray="7 6" fill="none" opacity=".77"/>
      <polygon ref={cut} stroke="#1268c9" strokeWidth="3" fill="#6fbfff" fillOpacity=".14" opacity={layers===size?0:1}/>
    </svg>
  </div>
}

// One map pixel per block. The two generated volumes cover four columns
// and three rows of chunks around the same patch as the section above.
const colours=['#abd7f7','#88bf61','#b69766','#9faeb5','#f2d594','#eef7ff','#996538','#43945b','#be9147','#59abe2']
export function ChunkWindow({seed,moved}:{seed:number,moved:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const ctx=canvas.current!.getContext('2d')!
    for(let row=0;row<2;row++){
      const volume=generateVolume(8,{seed,firstX:-3,z:-224+row*32})
      for(let z=row*32;z<Math.min(48,(row+1)*32);z++)for(let x=0;x<64;x++){
        let y=31
        while(y>0&&!volume.block(x-48,y,z-240))y--
        ctx.fillStyle=colours[volume.block(x-48,y,z-240)]
        ctx.fillRect(x,z,1,1)
        ctx.fillStyle='rgba(16,54,94,'+Math.max(0,.15-y*.009)+')'
        ctx.fillRect(x,z,1,1)
      }
    }
  },[seed])
  return <div className="cw-map" role="img" aria-label={moved?'Шесть чанков остались, три вошли, три вышли':'В области подгрузки девять чанков'}>
    <canvas ref={canvas} width="64" height="48"/>
    <svg viewBox="-2 -2 324 244" aria-hidden="true">
      {windowTiles(moved).map(({x,z,kind})=><g key={z*4+x} transform={'translate('+x*80+' '+z*80+')'}>
        <rect width="80" height="80" stroke="white" strokeWidth="1.5" fill={
          kind==='left'||kind==='outside'?'#f1f6fcbb':kind==='new'?'#07977955':'#085fac1a'}/>
        {(kind==='left'||kind==='new')&&<>
          <circle cx="40" cy="40" r="13" fill={kind==='new'?'#047958':'#597088'} stroke="white" strokeWidth="1.5"/>
          <path stroke="white" strokeLinecap="round" strokeWidth="3" d={kind==='new'?'M34 40h12m-6 -6v12':'M34 40h12'}/>
        </>}
      </g>)}
      <g className="cw-focus" style={{transform:'translateX('+(moved?80:0)+'px)'}}>
        <rect width="240" height="240" fill="none" stroke="#154fb8" strokeWidth="4" rx="4"/>
        <circle cx="120" cy="120" r="17" fill="#134dba" stroke="white" strokeWidth="2"/>
        <path d="M112 112L131 120L112 128L115 120Z" fill="white"/>
      </g>
    </svg>
  </div>
}
