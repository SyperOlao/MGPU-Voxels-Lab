import {useEffect,useRef,useState} from 'react'
import {Scan} from 'lucide-react'
import {uvAxes,type Point} from './volume'
import {motionDelta} from './motionSpeed'
import type {OutputQuad} from './greedyTrace'
import {onTop,sampleArea} from './meshPatch'
import {ScenePreview} from './sceneWalk'
import {WorldChoice} from './worldWalk'
import type {OpenWorld,WalkSaves} from './worldWalkModel'
import {withUnit} from './assembly'
import './cpuMeshWalk.css'

export function MeshWorldChoice({library,world,choose,next,original,compare}:{
  library:WalkSaves['library'],world:OpenWorld,choose:(target:OpenWorld)=>void,next:()=>void,
  original:boolean,compare:(original:boolean)=>void
}){
  const {seed,slot,save}=world
  const stored=save?.blocks??0,blocks=original?0:stored
  return <WorldChoice {...{library,world,choose,next}}>
    <ScenePreview seed={seed} blocks={blocks} angle={save?.turned?90:0} outline={sampleArea}>
      <span className="scw-label"><Scan size={15}/>Слот {slot} · {withUnit(8+blocks,'блок','блока','блоков')}</span>
    </ScenePreview>
    {stored>0&&<div className="ww-buttons" role="group" aria-label="Сравнить участок">
      <button aria-pressed={original} onClick={()=>compare(true)}>До правок</button>
      <button aria-pressed={!original} onClick={()=>compare(false)}>С правками</button>
    </div>}
  </WorldChoice>
}

type MeshSample={
  ground:number,blocks:{point:Point}[],stages:OutputQuad[][],quads:OutputQuad[],top:OutputQuad[]
}

type Surface={corners:Point[],axis:number,sign:number,tower:boolean,hidden:boolean,top:boolean,quad?:OutputQuad}

// For the exploded view only, put back the sides hidden by neighbours.
function separate(sample:MeshSample,gap:number){
  const surfaces:Surface[]=[]
  const occupied=new Set(sample.blocks.map(({point})=>point.join()))
  for(const {point} of sample.blocks)for(const axis of [0,1,2])for(const sign of [-1,1]){
    const [u,v]=uvAxes[axis]
    const neighbour:Point=[...point]
    neighbour[axis]+=sign
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{
      const p:Point=[point[0]*(1+.55*gap),point[1]*(1+.35*gap),point[2]*(1+.55*gap)]
      p[axis]+=sign*.5
      p[u]+=i*.5
      p[v]+=j*.5
      return p
    })
    surfaces.push({corners,axis,sign,tower:point[1]>0,hidden:occupied.has(neighbour.join()),top:false})
  }
  return surfaces
}

function useSpacing(split:boolean){
  const [gap,setGap]=useState(Number(split))
  const current=useRef(gap)
  useEffect(()=>{
    const from=current.current,to=Number(split)
    if(from===to)return
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){
      current.current=to
      setGap(to)
      return
    }
    let last=performance.now(),time=0,frame=0
    const draw=(now:number)=>{
      time+=motionDelta(now,last)
      last=now
      const t=Math.min(1,time/300)
      current.current=t===1?to:from+(to-from)*t*t*(3-2*t)
      setGap(current.current)
      if(t<1)frame=requestAnimationFrame(draw)
    }
    frame=requestAnimationFrame(draw)
    return ()=>cancelAnimationFrame(frame)
  },[split])
  return gap
}

function surface(q:OutputQuad):Surface{
  const corners=[0,8,16,24].map((i):Point=>[q.vertices[i],q.vertices[i+1],q.vertices[i+2]])
  return {corners,axis:q.axis,sign:Math.sign(q.key),tower:Math.abs(q.key)===2,hidden:false,top:onTop(q),quad:q}
}

type ViewProps={
  sample:MeshSample,turned:boolean,split?:boolean,merge?:number,lines?:boolean,
  highlight?:boolean,rotate?:()=>void,triangle?:number,compare?:MeshSample,
  direction?:number,neighbor?:OutputQuad[]
}
export function MeshPreview({sample,turned,split=false,merge=2,lines=false,highlight=false,rotate,triangle,compare,direction,neighbor=[]}:ViewProps){
  const drag=useRef<{x:number,y:number,azimuth:number,slope:number}|null>(null)
  const [view,setView]=useState({azimuth:0,slope:.55})
  const pose=(azimuth:number,slope:number)=>setView({azimuth,slope:Math.max(.15,Math.min(1.48,slope))})
  const azimuth=view.azimuth
  const angle=direction===undefined?(turned?-.86:.67)+azimuth:[-1.22,1.22,.55,.55,2.78,.36][direction]
  const slope=direction===undefined?view.slope:direction===2?-.98:direction===3?.98:.32
  const sin=Math.sin(angle),cos=Math.cos(angle),up=Math.sin(slope),forward=Math.cos(slope)
  const viewDirection=[sin*forward,up,cos*forward]
  const gap=useSpacing(split)
  const surfaces=gap?separate(sample,gap):[...sample.stages[merge],...neighbor].map(surface)
  const project=(f:Surface)=>{
    const corners=f.corners.map(([x,y,z])=>[x*cos-z*sin,(x*sin+z*cos)*up-y*forward])
    const depth=f.corners.reduce((sum,[x,y,z])=>sum+x*viewDirection[0]+y*up+z*viewDirection[2],0)
    return {...f,corners,depth}
  }
  const visible=(f:Surface)=>viewDirection[f.axis]*f.sign>.001
  const projected=surfaces.filter(visible).map(project).sort((a,b)=>Math.sign(up)*(Number(a.tower)-Number(b.tower))||a.depth-b.depth)
  // Fit both versions to the very same bounds so one added block changes
  // the tower height without moving the base or changing the zoom.
  const bounds=compare?[...projected,...compare.quads.map(surface).filter(visible).map(project)]:projected
  const xs=bounds.flatMap(f=>f.corners.map(p=>p[0])),ys=bounds.flatMap(f=>f.corners.map(p=>p[1]))
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys)
  const scale=Math.min(354/(right-left),202/(bottom-top))
  const label=split?'Кубики раздвинуты, внутренние грани красные':
    lines?'Меш из треугольников, всего '+sample.stages[merge].length*2:'Наружных граней в модели — '+sample.stages[merge].length
  return <svg className="cm-model" viewBox="0 0 390 224" role="img" tabIndex={rotate?0:undefined}
    aria-label={label+(rotate?'. Перетащи модель или нажми стрелку для поворота.':'')}
    onPointerDown={e=>{
      if(!rotate)return
      rotate()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={x:e.clientX,y:e.clientY,azimuth,slope}
    }}
    onPointerMove={e=>{
      const d=drag.current
      if(d&&e.currentTarget.hasPointerCapture(e.pointerId))pose(d.azimuth+(e.clientX-d.x)*.014,d.slope+(e.clientY-d.y)*.01)
    }}
    onLostPointerCapture={()=>drag.current=null}
    onKeyDown={e=>{
      if(!rotate||!e.key.startsWith('Arrow'))return
      e.preventDefault()
      rotate()
      pose(azimuth+(e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0),slope+(e.key==='ArrowDown'?.14:e.key==='ArrowUp'?-.14:0))
    }}>
    <ellipse cx="195" cy="210" rx={Math.min(162,(right-left)*scale*.39)} ry="10" fill="#466ca01a"/>
    {projected.map(({corners,axis,tower,hidden,top:isTop,quad},i)=>{
      const points=corners.map(([x,y])=>[195+(x-(left+right)/2)*scale,110+(y-(top+bottom)/2)*scale])
      const selected=triangle!==undefined&&quad===sample.top[0]
      const outside=quad&&neighbor.includes(quad)
      const accent=!outside&&(direction===undefined?highlight&&isTop||selected&&triangle===-1:quad&&axis*2+Number(quad.key>0)===direction)
      const fill=outside?['#5888d4','#bedcff','#85b7ff'][axis]:hidden?'#f27770':accent?'#69dcca':tower?['#db7727','#ffcf69','#ffa63b'][axis]:
        sample.ground===4?['#c8914f','#ffe0a2','#f6bc68'][axis]:['#518d58','#a2d86c','#74bc72'][axis]
      return <g key={i} strokeLinejoin="round">
        <polygon points={points.join(' ')} fill={fill} stroke={hidden?'#a83739':accent?'#086958':'#254a6f'} strokeWidth={accent?2:1.35}/>
        {selected&&triangle>=0&&[0,1].map(n=><polygon key={n}
          points={Array.from(quad.indices.slice(3*n,3*n+3),index=>points[index-quad.indices[0]]).join(' ')}
          fill={triangleColour(triangle,n)} stroke="#143f77" strokeWidth="2"/>)}
        {lines&&!outside&&<line x1={points[0][0]} y1={points[0][1]} x2={points[2][0]} y2={points[2][1]}
          stroke={accent?'#086958':'#244262'} strokeWidth="1.5"/>}
      </g>
    })}
  </svg>
}

const triangleColour=(part:number,i:number)=>part===2||part===i?i?'#62d9b8':'#7daaff':'#eaf1f9'

export function TriangleDetail({quad,part}:{quad:OutputQuad,part:number}){
  const {indices,w,h}=quad
  const dy=64*h/w
  const points=[[24,75-dy],[24,75+dy],[152,75+dy],[152,75-dy]]
  const groups=[Array.from(indices.slice(0,3)),Array.from(indices.slice(3))]
  return <div className="cm-quad">
    <b>Верх · {w} × {h}</b>
    <svg viewBox="0 0 176 150" role="img" aria-label={'Прямоугольник '+w+' на '+h+'. Диагональ '+indices[0]+'–'+indices[2]}>
      {groups.map((ids,i)=><polygon key={i} points={ids.map(id=>points[id-indices[0]]).join(' ')}
        fill={triangleColour(part,i)} stroke="#1b4d83" strokeWidth="2"/>)}
      {points.map(([x,y],i)=><g key={i}>
        <circle cx={x} cy={y} r={13} fill="#153d6d" stroke="white" strokeWidth="1.5"/>
        <text x={x} y={y+4.5} textAnchor="middle" fill="white" fontSize="13" fontWeight="600">{indices[0]+i}</text>
      </g>)}
    </svg>
    <div>{groups.map((ids,i)=><span key={i} data-active={part===2||part===i}>{ids.join(' · ')}</span>)}</div>
  </div>
}
