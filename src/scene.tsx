import {useEffect,useRef,useMemo,useState} from 'react'
import {Box,Boxes,Grid3x3,Maximize2,Minimize2,Plus,Minus,RotateCcw,Layers,Triangle,Shuffle,Dices,Grid2x2,Mountain,TreePine} from 'lucide-react'
import {generate,paint} from './terrain'
export function Seed({seed,setSeed}:{seed:number,setSeed:(n:number)=>void}){
 return <label className="seed"><span>Seed</span><input aria-label="Seed" key={seed} inputMode="numeric" defaultValue={seed} style={{width:Math.max(31,String(seed).length*9+8)}} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={e=>{let n=Number(e.target.value);if(!/^\d+$/.test(e.target.value)||n>4294967295)e.target.value=String(seed);else setSeed(n)}}/><button aria-label="Случайный seed" title="Случайный seed" onClick={()=>setSeed(Math.floor(Math.random()*99999))}><Shuffle size={16}/></button></label>
}
export function Scene({seed,setSeed,overview=false,pass=3}:{seed:number,setSeed:(n:number)=>void,overview?:boolean,pass?:number}){
 const ref=useRef<HTMLCanvasElement>(null),drag=useRef<number[]>([])
 const [decor,setDecor]=useState(overview),[mode,modeSet]=useState(0),[full,expand]=useState(false)
 const initial=[.71,.455,1], [view,change]=useState(initial)
 const model=useMemo(()=>generate(seed,decor),[seed,decor])
 useEffect(()=>{
  let frame=0;const canvas=ref.current!
  const draw=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>paint(canvas,model,view[0],view[1],view[2],mode,pass))}
  const observer=new ResizeObserver(draw);observer.observe(canvas);draw()
  return ()=>{observer.disconnect();cancelAnimationFrame(frame)}
 },[view,mode,model,pass,full])
 useEffect(()=>{if(!full)return
 const exit=(e:KeyboardEvent)=>{if(e.key==='Escape')expand(false)}
 document.body.style.overflow='hidden';window.addEventListener('keydown',exit)
 return ()=>{document.body.style.overflow='';window.removeEventListener('keydown',exit)}},[full])
 const zoom=(d:number)=>change(([a,p,z])=>[a,p,Math.min(3,Math.max(.5,z+d))])
 return <section className={'card scene '+(full?'full ':'')+(overview?'':'compact')}>
 <div className="viewport">
 <canvas ref={ref} aria-label="Воксельный мир. Перетащи для поворота или используй клавиши со стрелками." tabIndex={0} onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current=[e.clientX,e.clientY,...view]}} onPointerMove={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))return;let [x,y,a,p,z]=drag.current;change([a+(e.clientX-x)*.009,Math.max(.12,Math.min(1.48,p+(e.clientY-y)*.007)),z])}} onKeyDown={e=>{if(e.key.startsWith('Arrow')){e.preventDefault();change([view[0]+(e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0),Math.max(.12,Math.min(1.48,view[1]+(e.key==='ArrowUp'?.09:e.key==='ArrowDown'?-.09:0))),view[2]])}}}/>
 <div className="segment">{['3D-вид','Сетка','Чанки'].map((l,i)=>{const Icon=[Box,Grid3x3,Boxes][i];return <button key={i} aria-pressed={i===mode} onClick={()=>modeSet(i)}><Icon size={16}/>{l}</button>})}</div>
 <button className="floater expand" aria-label={full?'Свернуть':'На весь экран'} title={full?'Свернуть':'На весь экран'} onClick={()=>expand(!full)}>{full?<Minimize2/>:<Maximize2/>}</button>
 <div className="tools"><div className="floater"><button aria-label="Приблизить" onClick={()=>zoom(.2)}><Plus/></button><button aria-label="Отдалить" onClick={()=>zoom(-.2)}><Minus/></button></div><button title="Сбросить камеру" aria-label="Сбросить камеру" className="floater" onClick={()=>change(initial)}><RotateCcw/></button></div>
 {overview&&<button className="landscape" title="Переключить между демонстрацией и рельефом из VoxelTerrain" onClick={()=>setDecor(!decor)}>{decor?<TreePine size={15}/>:<Mountain size={15}/>}{decor?'Демо-сцена':'Рельеф проекта'}</button>}
 </div>
 <div className="stats"><span><Boxes/>Чанки <b>4</b></span><span><Box/>Воксели <b>{model.blocks.toLocaleString('ru-RU')}</b></span><span><Triangle/>Треугольники <b>{(model.count*2).toLocaleString('ru-RU')}</b></span><Seed seed={seed} setSeed={setSeed}/></div>
 </section>
}
