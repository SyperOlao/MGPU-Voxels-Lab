import {useEffect,useMemo,useRef,useState} from 'react'
import {revealBuffer} from './motionScene'
import {RotateCcw} from 'lucide-react'
import {Seed} from './scene'
import {ColumnWalk} from './columnWalk'
import {biomes,biomeColors,blocks,blockColors,column,defaults,mapSide} from './world'

const points=[[-32,-16],[-16,28],[16,12],[32,24]]
const maps=['Высота','Температура','Влажность','Биомы']
const legends=[['Низины','Вершины'],['Холодно','Тепло'],['Сухо','Влажно']]
const half=mapSide/2
const clamp=(n:number)=>Math.max(-half,Math.min(half-1,n))
const index=(x:number,z:number)=>(z+half)*mapSide+x+half
const scales=[
  ['#22579b','#44b2bd','#aad884','#b18a57','#ffffff'],
  ['#2355b0','#8bd9f7','#ffe199','#e35c3d'],
  ['#ffcc7c','#daecd0','#5bbbc5','#244ea6']
]

export function Choice({names,value,set}:{names:string[],value:number,set:(n:number)=>void}) {
  return <div className="tabs">{names.map((name,i)=><button key={name}
    aria-pressed={i===value} className={i===value?'on':''} onClick={()=>set(i)}>{name}</button>)}</div>
}

export function Slider({label,value,min,max,set}:{label:string,value:number,min:number,max:number,set:(n:number)=>void}) {
  return <label className="slider">{label}<input type="range" aria-label={label} min={min} max={max}
    value={value} onChange={e=>set(+e.target.value)}/><b>{value}</b></label>
}

export function WorldMap({settings,seed,setSeed}:{settings:boolean,seed:number,setSeed:(n:number)=>void}) {
  const [config,configure]=useState(settings?{...defaults,version:5}:defaults)
  const [mode,show]=useState(settings?0:3)
  const [[x,z],pick]=useState(points[3])
  const ref=useRef<HTMLCanvasElement>(null)
  const cells=useMemo(()=>Array.from({length:mapSide**2},(_,i)=>
    column(i%mapSide-half,Math.floor(i/mapSide)-half,seed,config)),[seed,config])
  const cell=cells[index(x,z)]
  useEffect(()=>{
    const ctx=ref.current!.getContext('2d')!
    // Sample a single colour ramp, then draw the 96 × 96 grid in world order.
    const ramp=ctx.createLinearGradient(0,0,256,0)
    const colors=scales[mode]??biomeColors
    colors.forEach((c,i)=>ramp.addColorStop(i/(colors.length-1),c))
    ctx.fillStyle=ramp
    ctx.fillRect(0,0,256,1)
    const lut=ctx.getImageData(0,0,256,1).data
    cells.forEach((c,i)=>{
      const offset=4*[c.elevation,c.temperature,c.humidity][mode]
      ctx.fillStyle=mode===3?biomeColors[c.biome]:'rgb('+lut.slice(offset,offset+3).join(',')+')'
      ctx.fillRect((i%mapSide)*5,Math.floor(i/mapSide)*5,5,5)
    })
    ctx.fillStyle='#132e4738'
    for(let i=80;i<480;i+=80) {
      ctx.fillRect(i,0,1,480)
      ctx.fillRect(0,i,480,1)
    }
    return revealBuffer(ref.current!,mode)
  },[mode,cells])
  function reset(){
    configure(settings?{...defaults,version:5}:defaults)
    setSeed(17)
    pick(points[3])
    show(settings?0:3)
  }
  return <><div className="worldGrid">
    <div className="worldFigure">
      <div className="mapFrame">
        <canvas width={480} height={480} ref={ref} tabIndex={0}
          aria-label={maps[mode]+'. Выбери столбец мышью или стрелками. X '+x+', Z '+z}
          onKeyDown={e=>{
            if(!e.key.startsWith('Arrow'))return
            e.preventDefault()
            pick([clamp(x+Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft')),
              clamp(z+Number(e.key==='ArrowDown')-Number(e.key==='ArrowUp'))])
          }}
          onClick={e=>{
            const rect=e.currentTarget.getBoundingClientRect()
            pick([clamp(Math.floor((e.clientX-rect.left)*mapSide/rect.width)-half),
              clamp(Math.floor((e.clientY-rect.top)*mapSide/rect.height)-half)])
          }}/>
        <span className="mapMarker" style={{left:(x+half+.5)*100/mapSide+'%',top:(z+half+.5)*100/mapSide+'%'}}/>
      </div>
      {mode===3?<div className="worldLegend">{biomes.map((name,i)=><span key={name}><i style={{background:biomeColors[i]}}/>{name}</span>)}</div>
        :<div className="mapRamp">{legends[mode][0]}<i style={{background:'linear-gradient(to right,'+scales[mode].join(',')+')'}}/>{legends[mode][1]}</div>}
      <small>96 × 96 столбцов · X вправо, Z вниз · Выбери точку на карте</small>
    </div>
    <div className="worldControls">
      <div className="split"><Seed seed={seed} setSeed={setSeed}/><button className="textlink" onClick={reset}><RotateCcw size={14}/>Сбросить</button></div>
      {settings?<div>
        <div className="tabs">{[1,2,3,4,5].map(n=><button key={n} className={config.version===n?'on':''} aria-pressed={config.version===n}
          onClick={()=>configure({...config,version:n})}>Версия {n}</button>)}</div>
        <Slider label="Шаг шума" min={2} max={256} value={config.step} set={step=>configure({...config,step})}/>
        <Slider label="Амплитуда" min={0} max={71} value={config.amplitude} set={amplitude=>configure({...config,amplitude})}/>
        <small>Границы Y от −64 до 79 · Уровень моря 7</small>
      </div>:<div className="tabs">{maps.map((name,i)=><button key={name} onClick={()=>show(i)} aria-pressed={mode===i} className={mode===i?'on':''}>{name}</button>)}</div>}
      <div aria-live="polite">
        <h3>X {x} · Z {z} · Y {cell.y}</h3>
        <div className="field">Поверхность<b><i style={{background:blockColors[cell.top]}}/>{blocks[cell.top]}</b></div>
        <div className="field">Грунт под ней<b>{cell.depth?blocks[cell.subsoil]+' × '+cell.depth:'Камень'}</b></div>
        {config.version>=2&&<>
          <div className="field">Биом<b>{biomes[cell.biome]}</b></div>
          <div className="field">Температура / влажность<b>{cell.temperature} / {cell.humidity}</b></div>
          <div className="weightBar" aria-label="Веса биомов">{cell.weights.map((w,i)=>
            <i key={i} style={{width:w*100/255+'%',background:biomeColors[i]}} title={biomes[i]+' · '+w+'/255'}/>)}</div>
        </>}
      </div>
      {settings?<p>{config.version===1?'Версия 1 интерполирует высоты четырёх узлов. При амплитуде 5 профиль этапа 6 даёт Height от 3 до 13.':config.version>=3?'На карте показана высота породы с учётом пещер. Деревья и руду версия 4 добавляет позже, а версия 5 заполняет открытые впадины водой. Сравни их в разделах «Ресурсы» и «Вода».':'Версия 2 учитывает форму хребтов, уклон и климат. Измени шаг шума, чтобы увидеть, как меняется размер областей.'}</p>
        :<div><small>Контрольные точки для seed 17</small><div className="tabs">{points.map(([a,b])=>
          <button key={a} className={x===a&&z===b?'on':''} onClick={()=>pick([a,b])}>{a}, {b}</button>)}</div></div>}
    </div>
  </div>
  <ColumnWalk {...{cell,x,z,seed,settings,config,configure,mode,show,points,pick}}/></>
}
