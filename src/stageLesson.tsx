import {useEffect,useMemo,useState} from 'react'
import {useRouteTab} from './useRouteTab'
import {Boxes,Code2,Layers,Maximize2,Minimize2,RotateCcw} from 'lucide-react'
import {Seed} from './scene'
import {Choice,Slider} from './worldMap'
import {generateSection,generateVolume,Stage,Removal,minY,maxY,columns} from './stageRunner'
import {StageSlice} from './stageSlice'
import {StageScene} from './stageScene'
import {StagePlayer,TraceView} from './stagePlayer'
import {stageTrace} from './stageTrace'
import type {Options,Position} from './stageRunner'
import excerpts from './stageSnippets.json'

// Coordinates from the stage builds' tests and README, for seed 17.
const examples={
  6:[
    {name:'Арка',x:81,y:24,z:80,firstX:3,low:-8,base:4,cut:true},
    {name:'Вход',x:-22,y:5,z:35,firstX:-3,low:-24,base:-24,cut:true},
    {name:'Тоннель',x:11,y:-16,z:-13,firstX:-2,low:-32,base:-28,cut:true},
    {name:'Дно мира',x:11,y:-64,z:-13,firstX:-2,low:-64,base:-64,cut:true}
  ],
  7:[
    {name:'Дерево',x:-17,y:11,z:-2,firstX:-2,low:-20,base:1,cut:false},
    {name:'Крона',x:-16,y:16,z:0,firstX:-2,low:-20,base:1,cut:false},
    {name:'Куст',x:2,y:11,z:-2,firstX:-2,low:-20,base:1,cut:false},
    {name:'Жила',x:2,y:-16,z:8,firstX:-2,low:-26,base:-26,cut:true}
  ],
  8:[
    {name:'Глубина',x:-22,y:7,z:32,firstX:-4,low:-36,base:-35,cut:true},
    {name:'Мелководье',x:-48,y:7,z:32,firstX:-4,low:-36,base:-35,cut:true},
    {name:'Листва',x:-17,y:17,z:-2,firstX:-2,low:-20,base:1,cut:false}
  ]
}
const defaults={depth:7,width:4,entrances:20,loaded:4,reverse:false,sea:7,previous:false}

function StageCode({stage,options,target}:{stage:Stage,options:Options,target:Position}) {
  const [index,show]=useState(0)
  const [open,toggle]=useState(false)
  const files=excerpts[stage],file=files[index]
  const trace=useMemo(()=>open?stageTrace(stage,options,target):null,[open,stage,options,target])
  // Some operations are mutually exclusive. Keep the user's world intact when
  // demonstrating a branch that the selected point did not execute.
  const demo=useMemo(()=>{
    if(!trace)return null
    const subset=(t:typeof trace)=>t.frames.filter(f=>f.source===file)
    const own=subset(trace)
    if(own.length)return {frames:own,section:trace.section,label:'Выбранная точка · seed '+options.seed}
    const point=examples[stage][stage===7&&(index===2||index===5)?3:stage===8&&index===2?2:0]
    const fallback=stageTrace(stage,{...defaults,firstX:point.firstX,z:point.z,seed:17},point)
    return {frames:subset(fallback),section:fallback.section,
      label:'В выбранной точке эта ветка не выполнялась. Пример «'+point.name+'» · seed 17'}
  },[trace,stage,file,index,options.seed])
  return <details className="stageCode" onToggle={ev=>toggle(ev.currentTarget.open)}>
    <summary><Code2 size={17}/>Код C++ и 3D-разбор · 6.5.{stage}</summary>
    <Choice names={files.map(s=>s.title)} value={index} set={show}/>
    {demo&&<TraceView key={[index,options.seed,target.x,target.y,target.z,demo.label].join('/')}
      stage={stage} frames={demo.frames} section={demo.section}>
      <div className="stageSelection">{demo.label}</div>
    </TraceView>}
  </details>
}

type Props={stage:Stage,seed:number,setSeed:(n:number)=>void}
const stageTabs=['','/slice','/code']
export function StageLesson({stage,seed,setSeed}:Props) {
  const points=examples[stage]
  const [index,choose]=useState(0),point=points[index]
  const [x,moveX]=useState(point.x),[y,moveY]=useState(point.y),[z,moveZ]=useState(point.z)
  const [config,configure]=useState(defaults)
  const [removals,edit]=useState<Removal[]>([])
  const [through,skip]=useState(false),[pass,show]=useState(2)
  const [view,switchView]=useRouteTab('#roadmap/world-'+stage,stageTabs)
  const three=view===0,stepping=view===2
  const [mode,setMode]=useState(0),[full,expand]=useState(false)
  const [oreOnly,filterOre]=useState(false)
  const [cut,clip]=useState<number|null>(point.cut?point.z:null)
  const [resetId,resetCamera]=useState(0)
  const world=useMemo(()=>three?generateVolume(stage,{...config,firstX:point.firstX,z:point.z,seed,removals}):null,
    [stage,config,point.firstX,point.z,seed,removals,three])
  const s=useMemo(()=>generateSection(stage,{...config,firstX:point.firstX,z,seed,removals}),
    [stage,config,point.firstX,z,seed,removals])
  const hit=s.hit(x,through),selectedY=hit?.y??y
  const traceOptions=useMemo(()=>({...config,firstX:point.firstX,z:point.z,seed,removals}),
    [config,point,seed,removals])
  const target=useMemo(()=>({x,y:selectedY,z}),[x,selectedY,z])
  const rows=stage===8?60:48
  const low=hit?Math.max(minY,Math.min(selectedY-2,Math.max(point.low,selectedY-rows+3))):point.low
  const removed=removals.find(e=>e.seed===seed&&e.x===x&&e.y===y&&e.z===z)
  const canEdit=s.present(x)&&(removed||s.block(x,y))&&y>minY
  const base=Math.max(minY,Math.min(point.base,selectedY))
  const ceiling=stage===6&&point.y===minY?Math.max(-44,selectedY):maxY
  useEffect(()=>{
    if(!full)return
    const previous=document.body.style.overflow
    const close=(e:KeyboardEvent)=>{if(e.key==='Escape')expand(false)}
    document.body.style.overflow='hidden'
    window.addEventListener('keydown',close)
    return ()=>{document.body.style.overflow=previous;window.removeEventListener('keydown',close)}
  },[full])
  function setPlane(n:number){
    moveZ(n)
    if(cut!==null)clip(n)
  }
  function select(n:number){
    choose(n)
    moveX(points[n].x)
    moveY(points[n].y)
    moveZ(points[n].z)
    clip(points[n].cut?points[n].z:null)
    filterOre(false)
    resetCamera(key=>key+1)
  }
  function reset(){
    select(0)
    setSeed(17)
    configure(defaults)
    edit([])
    skip(false)
    show(2)
    setMode(0)
  }
  return <>
    <div className={'stageViewport'+(full?' stageFull':'')}>
    <div className="volTop">
      <div className="tabs">
        <button className={three?'on':''} aria-pressed={three} onClick={()=>switchView(0)}><Boxes size={16}/>3D-модель</button>
        <button className={view===1?'on':''} aria-pressed={view===1} onClick={()=>switchView(1)}><Layers size={16}/>Срез 2D</button>
        <button className={stepping?'on':''} aria-pressed={stepping} onClick={()=>switchView(2)}><Code2 size={16}/>По шагам</button>
      </div>
      {three&&<div className="volChoice">{['Материалы','Сетка','Чанки'].map((name,i)=>
        <button key={i} aria-pressed={mode===i} onClick={()=>setMode(i)}>{name}</button>)}</div>}
      <button className="icon" aria-label={full?'Свернуть модель':'Развернуть модель'} onClick={()=>expand(!full)}>
        {full?<Minimize2/>:<Maximize2/>}</button>
    </div>
    {stepping?<StagePlayer key={resetId+'-'+seed} stage={stage} options={traceOptions} target={target}
      points={points.map(p=>p.name)} index={index} select={select} setSeed={setSeed} reset={reset}/>:
    <div className={'worldGrid'+(world?' stage3D':' stage2D')}>
      {world?<StageScene key={resetId} stage={stage} world={world} section={s} low={base} high={ceiling}
        front={cut??world.front} mode={mode} pass={pass} oreOnly={oreOnly} x={x} y={selectedY}
        pick={([a,b,c],ctrl)=>{moveX(a);moveY(b);moveZ(c);if(stage===8&&ctrl)skip(true)}}/>:
      <div className="worldFigure">
        <div className="cutVersion">C++ → WebAssembly · Генератор v{s.version}</div>
        <StageSlice section={s} x={x} y={selectedY} low={low} rows={rows} pass={pass} ray={stage===8}
          pick={(a,b,ctrl)=>{moveX(a);moveY(b);if(stage===8&&ctrl)skip(true)}}/>
      </div>}
      <div className="worldControls">
        <div className="split"><Seed seed={seed} setSeed={setSeed}/>
          <button className="textlink" onClick={reset}><RotateCcw size={14}/>Сбросить</button></div>
        <div><small>Контрольные точки для seed 17</small>
          <Choice names={points.map(p=>p.name)} value={index} set={select}/></div>
        {three?<div>
          <Choice names={['Весь объём','Разрез по Z']} value={+(cut!==null)} set={n=>clip(n?z:null)}/>
          {cut!==null&&<Slider label="Срез Z" value={cut} min={point.z-16} max={point.z+16} set={setPlane}/>}
          <small>{mode===2?'Цвет обозначает чанк. ':''}По высоте от Y = {base} до {ceiling}.</small>
        </div>:<Slider label="Срез Z" value={z} min={point.z-16} max={point.z+16} set={setPlane}/>}
        {stage===6&&<>
          <Choice names={['v2 · Высота','v3 · Плотность']} value={+!config.previous}
            set={n=>configure({...config,previous:!n})}/>
          {config.previous?<p>Для каждого X и Z версия 2 заполняет столбец до поверхности. Верни версию 3, чтобы увидеть полости на тех же координатах.</p>:
            <div>
              <Slider label="Толщина свода" min={1} max={64} value={config.depth} set={depth=>configure({...config,depth})}/>
              <Slider label="Ширина тоннеля" min={1} max={8} value={config.width} set={width=>configure({...config,width})}/>
              <Slider label="Шанс входа, %" min={0} max={100} value={config.entrances} set={entrances=>configure({...config,entrances})}/>
              <small>{three?'Сдвигай плоскость разреза, чтобы проследить ход тоннеля.':'Тёмным показан воздух под породой. В областях входа пещеры могут выходить на поверхность.'}</small>
            </div>}
        </>}
        {stage===7&&<>
          <div><small>Порядок загрузки</small>
            <Choice names={['Слева направо','Справа налево']} value={+config.reverse}
              set={n=>configure({...config,reverse:!!n})}/>
            <Slider label="Столбцов чанков" min={0} max={4} value={config.loaded}
              set={loaded=>configure({...config,loaded})}/>
          </div>
          {three&&<label className="gridOpt"><input type="checkbox" checked={oreOnly}
            onChange={e=>filterOre(e.target.checked)}/>Показать только руду</label>}
          <button className="secondary" disabled={!canEdit||three&&oreOnly&&!removed&&s.block(x,y)!==8}
            onClick={()=>edit(removed?removals.filter(e=>e!==removed):[...removals,{seed,x,y,z}])}>
            {removed?'Вернуть блок':'Удалить блок'}</button>
          <small>{!three&&'Серым показаны выгруженные чанки. '}Правки сохраняются для каждого seed до сброса или выхода из этапа.</small>
        </>}
        {stage===8&&<>
          <div><small>Проходы кадра</small>
            <Choice names={['Грунт','+ Листва','+ Вода']} value={pass} set={show}/>
            <Slider label="Уровень моря" min={-1} max={16} value={config.sea} set={sea=>configure({...config,sea})}/>
            <Slider label="Луч · X" min={s.left} max={s.left+columns-1} value={x} set={moveX}/>
          </div>
          <label className="gridOpt"><input type="checkbox" checked={through} onChange={e=>skip(e.target.checked)}/>Ctrl · Выбирать сквозь воду</label>
          <div>
            <div className="field">Попадание луча<b>{hit?'Y = '+hit.y:'Нет'}</b></div>
            <div className="field">Место установки<b>{hit?.placement===undefined?'Нет':'Y = '+hit.placement}</b></div>
            <small>{pass<2?'Луч проверяет все блоки, включая скрытые проходы.':'Ctrl + щелчок включает выбор сквозь воду. Уровень моря влияет и на высоту рельефа.'}</small>
          </div>
        </>}
      </div>
    </div>}
    </div>
    {!stepping&&<StageCode stage={stage} options={traceOptions} target={target}/>}
    <small className="stageOrigin">C++ создаёт чанки{stage===8?', вычисляет попадание луча и сортирует грани воды':stage===7?', затем применяет правки к блокам':''}. Для Canvas слои текстур из игры уменьшены с 512 × 512 до 32 × 32.</small>
  </>
}
