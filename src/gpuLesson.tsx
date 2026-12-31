import {useMemo,useState} from 'react'
import {Minus,Plus} from 'lucide-react'
import {Diagram,LessonView} from './lessonView'
import {gpuExample,gpuSteps,xs} from './gpuTrace'
import {gpuReadings} from './architectureMesh'
import type {GpuExample} from './gpuTrace'
import {range} from './model'

function Block({x,y,orange=false}:{x:number,y:number,orange?:boolean}) {
  return <g transform={'translate('+x+' '+y+')'} className={orange?'gpuStone gpuNeighbor':'gpuStone'}>
    <path d="M0 0L23 -21H76L53 0Z" fill="var(--stone-top)"/>
    <path d="M53 0L76 -21V32L53 53Z" fill="var(--stone-side)"/>
    <path d="M0 0H53V53H0Z" fill="var(--stone-front)"/>
  </g>
}

function Wall({neighbor}:GpuExample) {
  return <Diagram label="Три блока на краю">
    {xs.map((x,i)=><Block key={x} x={14+53*i} y={38}/>)}
    {neighbor?<Block x={44} y={59} orange/>:
      <path d="M44 112H97L120 91H67Z" className="gpuEmpty"/>}
    <text x="71" y="137" className={neighbor?'gpuOrange':''}>{neighbor?'Сосед':'Воздух'}</text>
  </Diagram>
}

function PaddedSlice({blocks}:GpuExample) {
  return <Diagram label="Срез сверху">
    <g transform="translate(42 4)">
      {range(18).map(z=>range(18).map(x=>{
        const edge=Number(!x||x===17)+Number(!z||z===17)
        const solid=blocks[(x*18+8)*18+z]
        const start=edge?.31+z*.007:x*.01
        return <rect key={x} data-motion={start+' '+(start+.14)} x={x*7} y={z*7} width="6.5" height="6.5"
          fill={edge===2?'none':solid?edge?'#ea791a':'#2364da':edge?'var(--warning-bg)':'var(--diagram-cell)'}/>
      }))}
      <path data-draw="" data-motion="0.28 0.6" d="M7 7H119V119H7Z" stroke="#5288d9" fill="none"/>
      <path d="M7 135v4m0 -2h32m48 0h32m0 -2v4" stroke="#6781a7" fill="none"/>
      <text x="63" y="143">16</text>
      <text x="-3" y="143" className="gpuOrange">1</text>
      <text x="129" y="143" className="gpuOrange">1</text>
    </g>
  </Diagram>
}

function Groups() {
  return <Diagram label="96 групп">
    <text x="36" y="26">0</text><text x="113" y="26">Срез</text><text x="193" y="26">15</text>
    {['−X','+X','−Y','+Y','−Z','+Z'].map((side,i)=>
      <g key={side} data-motion={.045*i+' '+(.16+.045*i)} transform={'translate(0 '+(37+18*i)+')'}>
        <text x="14" y="12" className={i===5?'gpuBlue':''}>{side}</text>
        {range(16).map(slice=><rect key={slice} x={31+slice*10.5} width="9" height="13" rx="1.5"
          fill={i===5&&slice===15?'#1856cf':i===5||slice===15?'#a0c6fb':'var(--diagram-cell)'}/>)}
        {i===5&&<rect x="186" y="-2.5" width="14" height="18" rx="3" fill="none" stroke="#1856cf" strokeWidth="1.5"/>}
      </g>)}
  </Diagram>
}

function Threads() {
  return <Diagram label="Группа +Z · срез 15">
    {range(16).map(v=>range(16).map(u=>
      <rect key={u} data-motion={.43+.021*v+' '+(.62+.021*v)} x={41+u*8} y={3+(15-v)*8} width="7" height="7" rx="1"
        fill={v===7&&xs.includes(u)?'#205eda':'var(--diagram-cell)'}/>))}
    <text x="105" y="148">16 × 16 потоков</text>
  </Diagram>
}

function Row({types,bits=false}:{types:number[],bits?:boolean}) {
  return <Diagram label={bits?'Биты строки':'Передние грани'}>
    {types.map((type,i)=><g key={i} transform={'translate('+(15+i*60)+' 0)'}>
      <text x="30" y="36">x = {xs[i]}</text>
      <rect x="1" y="48" width="58" height="58" rx={bits?8:1} className={type?'gpuQuad':'gpuEmpty'}/>
      {bits?<text x="30" y="85" className="gpuBit">{type?1:0}</text>:type?
        <path data-draw="" data-motion="0.61 0.89" d="M19 77l8 8 15 -17" stroke="#1855b7" fill="none" strokeWidth="3" strokeLinecap="round"/>:
        <path data-draw="" data-motion="0.61 0.89" d="M22 69l16 16m0 -16L22 85" stroke="#b65c15" strokeWidth="3" strokeLinecap="round"/>}
      {bits&&type!==0&&<>
        <rect data-consume="" x="1" y="48" width="58" height="58" rx="8" fill="var(--success-bg)" stroke="#33977c" opacity="0"/>
        <text data-consume="" x="30" y="85" className="gpuBit" opacity="0">0</text>
      </>}
    </g>)}
    <text x="105" y="133">{bits?'1 — есть грань':'Сторона +Z'}</text>
  </Diagram>
}

function Rectangles({scene,triangles=false}:{scene:GpuExample,triangles?:boolean}) {
  return <Diagram label={triangles?'Передняя сторона':scene.merge?'После MergeRows':'Без объединения'}>
    {scene.neighbor&&<rect x="75" y="46" width="60" height="60" className="gpuEmpty"/>}
    {scene.front.map(({u,w})=><g key={u} transform={'translate('+(15+(u-xs[0])*60)+' 46)'}>
      <rect data-grow="width" data-motion={triangles?'0 0.21':'0.3 0.61'} width={60*w} height="60" className="gpuQuad"/>
      {triangles?<path data-draw="" data-motion="0.16 0.31" d={'M0 60L'+60*w+' 0'} stroke="#1b58b1" strokeWidth="2" strokeDasharray="5 3"/>:
        <text data-motion="0.61 0.8" x={30*w} y="35" className="gpuBlue">{w} × 1</text>}
    </g>)}
    <text x="105" y="133">{triangles?scene.front.length*2+' треугольник'+(scene.front.length===3?'ов':'а'):
      scene.front.length===1?'1 прямоугольник':scene.front.length+' квадрата'}</text>
  </Diagram>
}

function Buffers({front,other,total,merge}:GpuExample) {
  const width=Math.min(23,183/total)
  const sections = [{n:other,name:'Остальные стороны'},{n:front.length,name:'Спереди (+Z)'}]
  return <>
    <Diagram label="Все стороны чанка">
      {sections.map(({n,name},i)=>
        <g key={name} transform={'translate(0 '+(i*68+12)+')'}>
          <text x="105" y="18">{name} · {n}</text>
          {range(n).map(k=><rect key={k} x={105+(k-n/2)*width} y="28" width={width-2}
            height="24" rx="3" fill={i?'#2864dd':'#9abcea'}/>)}
        </g>)}
    </Diagram>
    <Diagram label={merge?'Общий список':'Общий счётчик'}>
      <text x="105" y="44">Весь чанк</text>
      {range(total).map(k=><rect key={k} data-grow="width" data-motion={.30+k*.2/total+' '+(.41+k*.2/total)} x={105+(k-total/2)*width} y="60" width={width-2}
        height="29" rx="3" fill={merge&&k>=other?'#2864dd':'#9abcea'}/>)}
      <text data-motion="0.61 0.86" x="105" y="119" className="gpuBlue">Всего · {total}</text>
    </Diagram>
  </>
}

function Corners({width}:{width:number}) {
  const w=width===3?150:81, h=w/width
  const x=105-w/2, y=75-h/2
  return <Diagram label="Первый прямоугольник">
    <g transform={'translate('+x+' '+y+')'}>
      <path data-motion="0.61 0.76" d={'M0 '+h+'H'+w+'V0Z'} fill="#a5cbff" stroke="#205fc8"/>
      <path data-motion="0.76 0.91" d={'M0 '+h+'V0H'+w+'Z'} fill="var(--diagram-highlight)" stroke="#205fc8"/>
      {[[0,h],[w,h],[w,0],[0,0]].map(([u,v],i)=><g key={i} data-motion={.3+i*.06+' '+(.42+i*.06)}>
        <circle cx={u} cy={v} r="4" fill="#164fab"/>
        <text x={u+(u?14:-14)} y={v+5} className="gpuBlue">{i}</text>
      </g>)}
    </g>
    <text data-motion="0 0.3" x="105" y="143">0, 1, 2 · 0, 2, 3</text>
  </Diagram>
}

function Illustration({index,scene}:{index:number,scene:GpuExample}) {
  switch(index) {
    case 0: return <><PaddedSlice {...scene}/><Wall {...scene}/></>
    case 1: return <><Groups/><Threads/></>
    case 2: return <><Wall {...scene}/><Row types={scene.types}/></>
    case 3: return <><Row types={scene.types} bits={scene.merge}/><Rectangles scene={scene}/></>
    case 4: return <Buffers {...scene}/>
    default: return <><Rectangles scene={scene} triangles/><Corners width={scene.front[0].w}/></>
  }
}

export function GpuLesson({index,merge,extended}:{index:number,merge:boolean,extended?:boolean}) {
  const [neighbor,setNeighbor]=useState(true)
  const scene=useMemo(()=>gpuExample(neighbor,merge),[neighbor,merge])
  const step=gpuSteps(scene)[index]
  const controls=<>
    <button className="secondary" onClick={()=>setNeighbor(!neighbor)}>
      {neighbor?<Minus size={16}/>:<Plus size={16}/>}{neighbor?'Убрать соседа':'Вернуть соседа'}
    </button>
    <span>{neighbor?'Сосед · камень':'Сосед · воздух'}</span>
  </>
  return <LessonView step={{...step,controls,figures:<Illustration index={index} scene={scene}/>}}
    insight={extended?gpuReadings(scene)[index]:undefined}/>
}
