import React,{useEffect,useMemo,useRef} from 'react'
import {Example,Step,chunkInfo,maskPreset,rayPreset,terrainInfo} from './traceSteps'
import {greedy,range,trace} from './model'
import {generate,paint} from './terrain'
import {bindCanvas,revealBuffer} from './motionScene'
import {Seed} from './scene'

type ViewProps={e:Example,step:Step,idx:number,change:(p:Partial<Example>,reset?:boolean)=>void}
function Options({items,on}:{items:string[],on:(i:number)=>void}){
 return <div className="tryChoices">{items.map((s,i)=><button key={i} onClick={()=>on(i)}>{s}</button>)}</div>
}
function Axis({name,value,on}:{name:string,value:number,on:(v:number)=>void}){
 return <label className="axis">{name}<input type="range" min={-16} max={15} aria-label={'Координата '+name} value={value} onChange={ev=>on(+ev.target.value)}/><b>{value}</b></label>
}
function Cubes({e,step}:ViewProps){
 const n=e.blocks,phase=step.phase
 return <><svg className="sampleSvg" viewBox="0 0 360 224" role="img" aria-label="Ряд блоков и общие грани" strokeLinejoin="round">
 <defs>
 <pattern id="floorGrid" width="48" height="24" patternUnits="userSpaceOnUse"><path d="M0 12L24 0 48 12 24 24Z" fill="none" stroke="#c7daf2" strokeWidth=".7"/></pattern>
 </defs>
 <rect width="360" height="224" fill="url(#floorGrid)"/>
 <g transform={'translate('+(180-(n-1)*32)+','+(52-(n-1)*16)+')'}>
 {range(n).map(i=><g key={i} transform={'translate('+i*64+','+i*32+')'} stroke="#f4f9ff" strokeWidth="1.6" opacity={i&&phase===1?.36:1}>
 <path d="M-64 32L0 64V132L-64 100Z" fill="#4180ef"/>
 <path d="M64 32L0 64V132L64 100Z" fill={i===0&&phase===2&&n===1?'#11ba92':'#2454c9'}/>
 <path d="M0 0L64 32 0 64 -64 32Z" fill={phase===3&&i===0?'#29d3aa':'#85b9ff'}/>
 {phase===4&&<path data-draw="" data-motion="0.31 0.88" d="M0 0V64L64 100M0 64L-64 100" fill="none"/>}
 <text x="-32" y="87" fill="white" textAnchor="middle" stroke="none" fontSize="14" fontWeight="600">x={i}</text>
 </g>)}
 {phase===2&&n>1&&<path d="M64 32L0 64V132L64 100Z" fill="#ffb448ab" stroke="#ea7a18" strokeDasharray="5 3" strokeWidth="2.4"/>}
 </g></svg><div className="viewHint">{['Ряд вдоль оси X · остальные ячейки пусты','Для яркого блока GetBlock вернул твёрдый материал',n>1?'Оранжевая плоскость скрыта внутри ряда':'Зелёная грань граничит с воздухом','Зелёная грань получит четыре вершины','Диагональ делит каждую грань на два треугольника'][phase]}</div></>
}
function Mask({e,step,idx,change}:ViewProps){
 const rects=greedy(e.mask),current=rects[step.phase],part=(idx-1)%4
 const done=idx===0?0:Math.min(rects.length,step.phase+(part===3?1:0))
 return <><div className="exampleBoard signBoard">{e.mask.map((row,y)=>row.map((v,x)=><button key={y*8+x} className={v>0?'plusSign':v<0?'minusSign':''} aria-label={'Маска '+x+', '+y+' = '+v} onClick={()=>change({mask:e.mask.map((r,j)=>r.map((t,i)=>j===y&&i===x?t===1?-1:t===-1?0:1:t))},true)}>{v===1?'+':v===-1?'−':''}</button>))}
 {rects.map(({x,y,w,h,d},i)=>{
 const focused=current===rects[i]&&idx>0&&part!==3
 if(i>=done&&!focused)return null
 const width=focused&&part===0?1:w,hh=focused&&part<2?1:h
 return <div key={i} className={'marked '+(focused?'focus':d>0?'blueQuad':'orangeQuad')} style={{top:y/6*100+'%',left:x/8*100+'%',width:width/8*100+'%',height:hh/6*100+'%'}}>{focused||w*h>1?width+'×'+hh:'✓'}</div>
 })}</div><div className="viewHint">Нажми на ячейку, чтобы сменить знак или убрать грань. Рамка выделяет текущую область.</div></>
}
function World({e,step,change}:ViewProps){
 const {x,z}=e,{queue}=chunkInfo(x,z),p=step.phase
 const complete=Math.max(0,Math.floor((p-3)/2))
 return <><div className="exampleBoard worldBoard">{range(4).map(k=>{
 const a=k%2-1,b=Math.floor(k/2)-1,j=queue.findIndex(([i,l])=>i===a&&l===b)
 return <button key={k} aria-label={'Выбрать чанк '+a+', '+b} className={j<0?'':j<complete?'readyZone':p>=4&&p%2===0&&j===complete?'busyZone':j===0&&p<2?'originZone':p>=3||p===2&&j===0?'queuedZone':''} onClick={ev=>{
 const r=ev.currentTarget.getBoundingClientRect(),toLocal=(s:number)=>Math.max(0,Math.min(15,Math.floor(s*16)))
 change({x:a*16+(ev.detail?toLocal((ev.clientX-r.left)/r.width):8),z:b*16+(ev.detail?toLocal((ev.clientY-r.top)/r.height):8)},true)
 }}><span>{a}, 0, {b}</span></button>
 })}<i style={{left:(x+16.5)/32*100+'%',top:(z+16.5)/32*100+'%'}}/></div>
 <div className="viewHint">{p<2?'Выбери ячейку на срезе XZ. Высота Y = 5.':'Очередь FIFO · '+(queue.slice(complete,p===2?1:undefined).map(([a,b])=>'('+a+', 0, '+b+')').join(' · ')||'пусто')}</div></>
}
function Terrain({e,step}:ViewProps){
 const {u,v,h,ns,r,s}=terrainInfo(e),p=step.phase
 return <><svg viewBox="0 0 356 222" className="sampleSvg" aria-label="Узлы, интерполяция и столбец блоков" role="img">
 {range(11).map(k=><path key={k} d={'M26 '+(26+k*17)+'H196 M'+(26+k*17)+' 26V196'} stroke="var(--edge)" fill="none"/>)}
 {p>=2&&<path d="M26 26H196M26 196H196" stroke="#3175ef" strokeWidth="3"/>}
 {p>=3&&<path data-draw="" data-motion="0 0.63" d={'M'+(26+u*17)+' 26V196'} stroke="#2478ea" strokeWidth="3"/>}
 {ns.map((n,k)=><g key={k} transform={'translate('+(26+k%2*170)+','+(26+Math.floor(k/2)*170)+')'}><circle r="14" fill="#23467c"/><text fill="white" fontSize="13" textAnchor="middle" y="5">{p>=1?n:'?'}</text></g>)}
 {p>=2&&[r,s].map((n,k)=><g key={k} transform={'translate('+(26+u*17)+','+(26+k*170)+')'}><circle r="5" fill="#2866ee"/><text fill="var(--link)" fontWeight="600" fontSize="14" x={u>7?-30:7} y={k?-12:21}>{n/10}</text></g>)}
 <circle cx={26+17*u} cy={26+17*v} r="6" fill="#ff9139" stroke="#fff" strokeWidth="2"/>
 {range(16).map(k=><g key={k}><rect x="260" y={187-k*11.3} rx="2" width="54" height="10" fill={p===4&&k<h?k===h-1?'#29b68c':k>=h-3?'#b67c50':'#8599b3':'var(--diagram-cell)'}/>{[0,15,h].includes(k)&&<text x="322" y={196-k*11.3} fontSize="12" fill="var(--secondary)">{k}</text>}</g>)}
 <text x="287" y="216" fontSize="13" fill="var(--secondary)" textAnchor="middle">{p>=3?'h = '+h:'ось Y'}</text>
 </svg><div className="viewHint">Оранжевая точка — выбранный столбец в квадрате 10 × 10. Справа показан срез по высоте.</div></>
}
function Ray({e,step,change,idx}:ViewProps){
 const path=trace(e.grid,e.slope/100),p=step.phase,cur=path[p]
 const next=idx>1&&step.from===59,t=cur.hit?(p?Math.min(path[p-1].tx,path[p-1].ty):0):next?Math.min(cur.tx,cur.ty):p?Math.min(path[p-1].tx,path[p-1].ty):0
 return <><div className="exampleBoard rayBoard">
 {e.grid.map((row,y)=>row.map((val,x)=>{
 const j=path.findIndex(c=>c.x===x&&c.y===y)
 return <button key={12*y+x} aria-label={'Блок '+x+', '+y} onClick={()=>change({grid:e.grid.map((a,b)=>a.map((v,i)=>y===b&&x===i?1-v:v))},true)} className={cur.hit&&y*12+x===cur.prev&&step.source===4&&idx>1?'placed':j===p&&idx>1?val?'hitCell':'currentCell':val?'occupied':j>=0&&j<p?'seen':''}>{j>=0&&j<=p?j+1:''}</button>
 }))}
 <svg viewBox="0 0 120 90"><path d={'M5 45L125 '+(45+1.2*e.slope)} stroke="#ff9935" strokeDasharray="2 2" strokeWidth=".7"/><path data-draw="" data-motion="0.1 0.8" d={'M5 45L'+(5+t*10)+' '+(45+t*e.slope/10)} stroke="#f47e16" strokeWidth="1.1"/><circle data-motion="0.1 0.8" cx={5+t*10} cy={45+t*e.slope/10} r="1.9" fill="#f47e16"/></svg>
 </div><div className="viewHint">Нажми на клетку, чтобы изменить препятствие. Синим показан путь, зелёным — место для установки.</div></>
}
function Render({e,step}:ViewProps){
 const el=useRef<HTMLCanvasElement>(null),world=useMemo(()=>generate(e.seed,false),[e.seed]),p=step.phase
 useEffect(()=>{
 let release:(()=>void)|undefined
 const c=el.current!,draw=()=>{
   release?.()
   if(p===0){
     // RecordFrame visits all five passes inside a single roadmap step.
     let shown=-1
     release=bindCanvas(c,(time,cue)=>{
       const pass=time===1?4:[278,280,282,284,286].indexOf(cue?.lines[0]??286)
       if(pass===shown)return
       shown=pass
       paint(c,world,.7,.5,1.08,e.wire&&pass===3?1:0,pass)
     })
     return
   }
   paint(c,world,.7,.5,1.08,e.wire&&p>=4?1:0,p<4?p-1:3)
   release=revealBuffer(c,p)
 }
 const observer=new ResizeObserver(draw);observer.observe(c);draw();return()=>{observer.disconnect();release?.()}
 },[p,e.wire,world])
 return <><canvas className="frameSample" ref={el} aria-label="Модель прохода кадра"/><div className="viewHint">{['Пример кадра','Глубина · условная визуализация','Нормали · RGB','SSAO · затенение','Цвет · SSAA','Воксельная геометрия','Back buffer · PRESENT'][p]} · модель на Canvas</div></>
}
export function Visual(props:ViewProps&{id:number}){
 const {e,id,change}=props
 const View=[Cubes,Mask,World,Terrain,Ray,Render][id]
 return <div className="lessonVisual"><div className="lessonInputs">
 {id===0&&<Options items={['1 блок','2 блока','3 блока']} on={k=>change({blocks:k+1})}/>}
 {id===1&&<Options items={['Пример','Сплошная','Шахматная']} on={k=>change({mask:maskPreset(k)},true)}/>}
 {id===2&&<Options items={['Центр','Стык','Угол']} on={k=>change({x:[-8,-1,-1][k],z:[-8,6,0][k]},true)}/>}
 {id===3&&<Seed seed={e.seed} setSeed={n=>change({seed:n})}/>}
 {id===4&&<Options items={['Попадание','Угол 45°','Промах']} on={k=>{let s=[-20,100,0][k];change({slope:s,grid:rayPreset(s)},true)}}/>}
 {id===5&&<label className="gridOpt"><input type="checkbox" checked={e.wire} onChange={ev=>change({wire:ev.target.checked})}/>Сетка в основном проходе</label>}
 </div>
 <div className="sceneSample"><View {...props}/></div>
 {(id===2||id===3)&&<div className="axisRow"><Axis name="X" value={e.x} on={x=>change({x},id===2)}/><Axis name="Z" value={e.z} on={z=>change({z},id===2)}/></div>}
 {id===4&&<label className="axis">Наклон<input type="range" min={-100} max={100} value={e.slope} onChange={ev=>change({slope:+ev.target.value},true)}/><b>{e.slope}%</b></label>}
 </div>
}
