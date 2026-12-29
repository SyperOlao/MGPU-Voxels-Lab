import {useEffect,useMemo,useRef,useState} from 'react'
import {Box,Boxes,RotateCcw,Plus,Minus,Pause,Play,Undo2,Scan,Layers,Maximize2,Minimize2,Grid3x3,ExternalLink} from 'lucide-react'
import {Camera,Point,Face,ScreenFace,affected,axes,buildVolume,chunkLabel,chunkOf,generateCells,lookup,maskString,materials,pack,paintVolume,pick,uvAxes} from './volume'
import {Code} from './codeblock'
import {GreedyRunner} from './greedyRunner'
import {repo,sha} from './content'

export function SourceLink({file,lines,label}:{file:string,lines:string,label?:string}){
 return <a className="textlink" target="_blank" rel="noreferrer" href={repo+'/blob/'+sha+'/MGPU-Voxels/'+file+'#L'+lines}>{label||file.split('/').pop()} <ExternalLink size={14}/></a>
}
function ctrl(labels:string[],active:number,select:(i:number)=>void){
 return <div className="volChoice">{labels.map((l,i)=><button key={i} aria-pressed={i===active} onClick={()=>select(i)}>{l}</button>)}</div>
}
const direction=(axis:number,sign:number)=>({a:axis===0?sign*Math.PI/2+.24:axis===2?(sign>0?.25:Math.PI+.25):.57,b:axis===1?sign*1.14:.25})
const initCam={a:.72,b:.55,z:1}
const examples=['Ступени','Заполненный чанк','Шахматный слой 16 × 5 × 16','Три материала','Рельеф по seed','Площадка','Мост']
type Change={point:Point,before:number,after:number}
const fmt=(n:number)=>n.toLocaleString('ru-RU')
export function VolumeView({world=false,seed=17}:{world?:boolean,seed?:number}){
 const [codeTab,setCodeTab]=useState(0)
 const [pattern,setPattern]=useState(world?0:5),[cam,setCam]=useState<Camera>(initCam),[mode,setMode]=useState(world?0:3),[gap,separate]=useState(world?3:0)
 const [traceFace,setTraceFace]=useState<Face|null>(null)
 const [history,save]=useState<Change[]>([]),[tool,setTool]=useState(0),[mat,paint]=useState(3),[view,setView]=useState<Face|null>(null),[error,warn]=useState('')
 const [step,seek]=useState(0),[run,start]=useState(false),[only,isolate]=useState(false),[full,expand]=useState(false)
 const canvas=useRef<HTMLCanvasElement>(null),hits=useRef<ScreenFace[]>([]),drag=useRef<{x:number,y:number,cam:Camera,moved:boolean}|null>(null)
 const {cells,model}=useMemo(()=>{
  const cells=generateCells(pattern,world,seed)
  for(const a of history)cells[pack(...a.point)]=a.after
  return {cells,model:buildVolume(cells,world)}
 },[pattern,world,seed,history])
 const last=history.at(-1),qList=model.quads,max=qList.length
 const done=world||mode===0?0:mode===1?max:Math.min(step,max),focus=world||mode===0?-1:mode===1?(view?.q??-1):done<max?done:-1
 const region=qList[focus],pos=view?.p||last?.point,dirty=useMemo(()=>last?affected(last.point,last.before,last.after):[],[last])
 const selected=world&&pos?chunkOf(pos):0
 const cellStats=model.counts[selected],bits=cellStats.types.size===1?0:cellStats.types.size===2?1:2
 const before=dirty.length&&world?last?.before:0
 const reset=()=>{start(false);setView(null);warn('');isolate(false);seek(0)}
 const align=(k:number)=>{const q=qList[k];if(q)setCam(old=>({...old,...direction(q.axis,q.sign)}))}
 const jump=(n:number)=>{const k=Math.max(0,Math.min(max,n));seek(k);start(false);if(k<max)align(k)}
 const setExample=(k:number)=>{setTraceFace(null);setCodeTab(0);setPattern(k);setCam(initCam);save([]);reset();setTool(0);if(!world&&mode===2)setMode(1)}
 const zoom=(d:number)=>setCam(c=>({...c,z:Math.max(.5,Math.min(3,c.z+d))}))
 const chooseMode=(k:number)=>{
  if(k===mode)return
  if(k===3)setTraceFace(view)
  reset();setCodeTab(0);setMode(k)
  if(!world&&k===2){align(0);isolate(true)}
  else setCam(initCam)
 }
 useEffect(()=>{
  if(!run)return
  if(step>=max){start(false);isolate(false);setCam(initCam);return}
  const tick=setTimeout(()=>{seek(step+1);align(step+1)},520)
  return ()=>clearTimeout(tick)
 },[step,max,run])
 useEffect(()=>{
  const c=canvas.current
  if(!c)return
  let id=0
  const draw=()=>{cancelAnimationFrame(id);id=requestAnimationFrame(()=>{hits.current=paintVolume(c,model,cam,world,gap,mode,done,dirty,focus,pos||null,only)})}
  const watch=new ResizeObserver(draw);watch.observe(c);draw()
  return ()=>{watch.disconnect();cancelAnimationFrame(id)}
 },[model,cam,gap,mode,done,dirty,focus,pos,only,world,full])
 useEffect(()=>{if(!full)return
 const fn=(e:KeyboardEvent)=>{if(e.key==='Escape')expand(false)}
 document.body.style.overflow='hidden';window.addEventListener('keydown',fn)
 return ()=>{document.body.style.overflow='';window.removeEventListener('keydown',fn)}},[full])
 const modify=(p:Point,after:number)=>{
  const size=world?32:16
  if(p.some((v,i)=>v<0||v>=(i===1?16:size))){warn('За границей мира. Выбери другую сторону блока.');return}
  const from=lookup(cells,...p)
  if(from===after){warn('Здесь уже '+materials[after].toLowerCase()+'. Состояние чанка не изменилось.');return}
  reset();if(world)setCodeTab(0);if(!world&&mode===2)setMode(1)
  save(h=>[...h,{point:p,before:from,after}])
 }
 const click=(f?:Face)=>{
  start(false);warn('')
  if(!f){setView(null);return}
  if(!tool||!world&&mode===2){setView(f);if(!world&&mode===2&&f.q>=0)seek(f.q);return}
  const p:Point=[...f.p]
  if(tool===2){p[f.axis]+=f.sign;if(lookup(cells,...p)){warn('Соседняя ячейка занята. Зазор между чанками показан только для наглядности.');return}}
  modify(p,tool===1?0:mat)
 }
 const editCase=(i:number)=>{
  setCodeTab(0);
  const p:Point=[[8,4,8],[15,4,8],[15,4,15],[15,4,15]][i] as Point
  const clean=generateCells(0,true,seed)
  for(let y=15;y>=0;y--)if(lookup(clean,p[0],y,p[2])){p[1]=y;break}
  reset();setPattern(0);setTool(0);setMode(0);separate(5);setCam(initCam);save([{point:p,before:1,after:i===3?3:0}])
 }
 const modes=ctrl(world?['Материалы','Сетка','Чанки']:['Culling','Greedy','Сборка меша','По шагам'],mode,chooseMode)
 const fullscreen=<button className="icon" aria-label={full?'Свернуть модель':'Развернуть модель'} onClick={()=>expand(!full)}>{full?<Minimize2/>:<Maximize2/>}</button>
 if(mode===3)return <section className={'traceShell '+(full?'traceFull':'')}>
   <GreedyRunner key={pattern+'-'+seed} model={model} cells={cells} scene={pattern} examples={examples}
     initial={traceFace} changeScene={setExample} modes={modes} expand={fullscreen}/>
 </section>
 const totals=done===max?max:model.culling-qList.slice(0,done).reduce((s,q)=>s+q.w*q.h-1,0)
 const q=region||qList[0]
 const where=last?.point||pos
 const repaint=last&&last.before&&last.after
 const mask=q?maskString(q.mask&~q.blocked):'0000000000000000'
 type Segment=[string,number,number,number,number[],string,string[]]
 const segments:Segment[]=world?[
 ['Соседи',3,109,125,!last?[114,116,120,121,124,125]:repaint?[114,116,117]:[114,...(where?.[0]===15?[121]:where?.[0]===16?[120]:[]),...(where?.[2]===15?[125]:where?.[2]===16?[124]:[])],
 last?'При последней правке VoxelWorld пометил для перестроения '+dirty.length+' из 4 чанков. '+(repaint?'Оба блока непрозрачны, поэтому функция сразу возвращает true.':'Для каждой общей грани нужно проверить блок с другой стороны. Соседа по диагонали эти проверки пропускают.'):'Выбери «На стыке» или «В углу», затем «Перекрасить». Подсветка в SetBlock покажет, где прерывается проверка соседей.',last?dirty.map(c=>'dirty '+chunkLabel(c)):['dirty = 0']],
 ['Координаты',2,29,45,[31,32,43,44],pos?'Мировую позицию переводим в индекс чанка с округлением вниз. Чтобы получить локальную координату, вычитаем начало чанка.':'Нажми на блок в режиме «Выбрать». Здесь появятся координаты, по которым Locate находит его чанк.',pos?['X = '+(pos[0]-16),'chunk = '+chunkLabel(selected),'local X = '+pos[0]%16]:['size = 16']],
 ['Палитра',0,64,76,[70,71],'Количество типов в чанке '+chunkLabel(selected)+' определяет, сколько бит занимает один индекс. Воздух тоже считается. Память под индексы равна 4 096 × '+bits+' / 8 байт.', ['types = '+cellStats.types.size,'bits = '+bits,'bytes = '+bits*512]]
 ]:mode===0?[
 ['Culling',1,126,138,[129,130,135,136,137],'У каждой твёрдой ячейки проверяем шесть соседей. Если сосед твёрдый, грань между блоками скрыта. После проверки осталось '+fmt(model.culling)+' граней.', ['solid = '+model.solid,'hidden = '+(model.solid*6-model.culling),'faces = '+model.culling]]
 ]:[
 ['Маска',1,275,285,[277,282,285],'Для одной строки берём биты материала и убираем занятые позиции соседнего слоя. В каждой оставшейся единице можно нарисовать грань. '+(q?'Бит 0 находится справа.':'В этой модели все ячейки пусты.'),['visible = '+mask]],
 ['MergeRows',1,84,95,[87,88,92,94,95],q?'Первый свободный участок начинается с u = '+q.u+'. Забираем '+q.w+' бит подряд и продлеваем участок на все подходящие строки. Получается '+q.w+' × '+q.h+'. Использованные биты стираются.':'Пустая маска не создаёт прямоугольников.',q?['run = '+maskString(((1<<q.w)-1)<<q.u),'height = '+q.h,'area = '+q.w*q.h]:['area = 0']],
 ['Геометрия',1,292,298,[294,295,297],'После обработки всех направлений CPU заранее выделяет место для четырёх вершин и шести индексов на каждый прямоугольник. Здесь показан итог сборки целого чанка.', ['quads = '+max,'vertices = '+max*4,'indices = '+max*6]]
 ]
 const [title,source,from,to,active,text,values]=segments[codeTab]||segments[0]
 const comparison=world?[['Чанков','4'],['Блоков',fmt(model.solid)],['Граней',fmt(model.culling)],['Greedy',fmt(max)]]:[['Граней до Culling',fmt(model.solid*6)],['Culling',fmt(model.culling)],['Binary Greedy',fmt(max)],['Треугольников',fmt(totals*2)]]
 return <section className={'volume card '+(full?'volFull':'')}>
 <div className="volTop"><div className="volTitle">{world?<Boxes/>:<Box/>}<h2>{world?'Мир 2 × 2':'Чанк 16³'}</h2></div>
 {modes}{fullscreen}</div>
 <div className="volMain">
 <div className="volLeft">
 <div className="labCanvas">
 <canvas ref={canvas} tabIndex={0} aria-label="Трёхмерная модель. Потяни для поворота, нажми на грань для выбора." onPointerDown={e=>{start(false);e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,cam,moved:false}}} onPointerMove={e=>{const d=drag.current;if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
 const dx=e.clientX-d.x,dy=e.clientY-d.y
 if(Math.hypot(dx,dy)>4)d.moved=true
 if(d.moved)setCam({...d.cam,a:d.cam.a+dx*.009,b:Math.max(-1.54,Math.min(1.54,d.cam.b+dy*.008))})
 }} onPointerCancel={()=>drag.current=null} onPointerUp={e=>{if(drag.current&&!drag.current.moved){const rect=e.currentTarget.getBoundingClientRect();click(pick(hits.current,e.clientX-rect.left,e.clientY-rect.top))}drag.current=null}}
 onKeyDown={e=>{if(e.key.startsWith('Arrow')){e.preventDefault();setCam({...cam,a:cam.a+(e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0),b:Math.max(-1.54,Math.min(1.54,cam.b+(e.key==='ArrowUp'?.2:e.key==='ArrowDown'?-.2:0)))})}}}/>
 <div className="volZoom"><button title="Приблизить" onClick={()=>zoom(.2)}><Plus/></button><button title="Отдалить" onClick={()=>zoom(-.2)}><Minus/></button><button title="Сбросить камеру" onClick={()=>{setCam(initCam);isolate(false);start(false)}}><RotateCcw/></button></div>
 <span className="volFloat">{world?'32 × 16 × 32':mode===2?done+' / '+max+' quads':mode===1?fmt(max)+' quads':fmt(model.culling)+' граней'}</span>
 <span className="volBottom">{error||(model.solid===0?'Мир пуст. Отмени удаление.':(only&&region?'Срез '+axes[region.axis]+' = '+region.layer+' · ':'')+'Потяни для поворота · нажми на грань')}</span>
 </div>
 <div className="volStats">{comparison.map(([l,n])=><div key={l}><small>{l}</small><b>{n}</b></div>)}</div>
 </div>
 <div className="volPanel">
 {!world&&<label>Пример<select value={pattern} onChange={e=>setExample(+e.target.value)}>{examples.map((l,i)=><option key={l} value={i}>{l}</option>)}</select></label>}
 {world&&<><label>Раздвинуть чанки <b>{gap}</b><input aria-label="Раздвинуть чанки" type="range" min="0" max="10" value={gap} onChange={e=>separate(+e.target.value)}/></label>
 <h3>Пример правки</h3><div className="volPresets">{['В центре','На стыке','В углу','Перекрасить'].map((s,i)=><button key={i} onClick={()=>editCase(i)}>{s}</button>)}</div></>}
 {!world&&mode===2?<><div className="runControls"><button className="primary" aria-label={run?'Пауза':'Воспроизвести'} onClick={()=>{if(step>=max){seek(0);align(0)}start(!run)}}>{run?<Pause size={17}/>:<Play size={17}/>}</button><button className="nextStep" onClick={()=>jump(step-1)} disabled={!step}>Назад</button><button className="nextStep" onClick={()=>jump(step+1)} disabled={step>=max}>Шаг</button></div>
 <input type="range" aria-label="Собранные прямоугольники" min="0" max={max} value={done} onChange={e=>jump(+e.target.value)}/>
 <label className="only"><input type="checkbox" checked={only} onChange={e=>{isolate(e.target.checked);if(e.target.checked)align(step)}}/>Только активный срез</label></>:<>
 <h3>Действие по клику</h3>{ctrl(['Выбрать','Убрать','Добавить','Красить'],tool,i=>{warn('');setTool(i)})}
 {tool>=2&&ctrl(materials.slice(1),mat-1,i=>paint(i+1))}
 <div className="volActions"><button disabled={!history.length} onClick={()=>{reset();save(h=>h.slice(0,-1))}}><Undo2 size={15}/>Отменить</button><button onClick={()=>setExample(pattern)}><RotateCcw size={15}/>Сбросить</button></div></>}
 <div className="readBlock">
 {world?<><h3>{pos?'Чанк '+chunkLabel(selected):'Выбери блок'}</h3>
 {pos&&<code>Мир {pos[0]-16}, {pos[1]}, {pos[2]-16}<br/>Локально {pos[0]%16}, {pos[1]}, {pos[2]%16}</code>}
 {last&&<><p>{materials[before||0]} → {materials[last.after]}. Перестроить {dirty.length} из 4.</p><code>{dirty.map(chunkLabel).join(' · ')}</code></>}
 <p>{!last?'Выбери пример правки или нажми на блок. Серые стенки в разрезе скрыты, пока чанки соприкасаются.':last.before&&last.after?'При смене материала видимость соседних граней не меняется. Меняется только свой меш.':dirty.length===1?'Правка не задела общую грань с другим чанком.':'Синим показан изменённый чанк, оранжевым — соседи по грани. Диагональный сосед не затронут.'}</p>
 {pos&&<p>Типов в палитре — {cellStats.types.size}. Индексы занимают {bits*512} Б.</p>}</>:
 region?<><h3>{region.sign>0?'+':'−'}{axes[region.axis]} · {materials[region.mat]} · {region.w} × {region.h}</h3>
 <code>u = {region.u} · v = {region.v} · слой {region.layer}</code>
 <p>Оси U и V — {axes[uvAxes[region.axis][0]]} и {axes[uvAxes[region.axis][1]]}. В строке v = {region.v} проверяем биты от младшего справа.</p>
 <div className="bits">{[['Материал',region.mask],['Сосед',region.blocked],['Видно',region.mask&~region.blocked],['Область',((1<<region.w)-1)<<region.u]].map(([label,b])=><div key={label}>{label}<code>{maskString(+b)}</code></div>)}</div>
 <p>Площадь в блоках — {region.w*region.h}. На весь прямоугольник нужны два треугольника.</p></>:
 <><h3>{mode===0?'Скрытые грани удалены':mode===2?'Все прямоугольники готовы':'Как читать сетку'}</h3><p>{mode===0?'На границе с воздухом остаётся одна грань на блок. Сравни эту сетку с режимом Greedy.':'Соседние грани на одной плоскости объединяются, если совпадают нормаль и материал. Нажми на прямоугольник, чтобы увидеть его размеры и битовые маски.'}</p>{view&&<code>Блок {view.p.join(', ')} · {materials[view.mat]}</code>}</>}
 </div>
 </div></div>
 <div className="volFoot"><span>{world?'Зазор только для просмотра. Координаты и смежность сохраняются.':'Тёмные линии показывают границы прямоугольников. Оранжевым выделена выбранная область.'}</span>
 <SourceLink file={'src/Voxels/'+(world?'VoxelWorld.cpp':'VoxelMesher.cpp')} lines={world?'102-L126':'229-L298'}/></div>
 <div className="liveSource panel">
 <div className="split"><h2>Что делает код</h2><div className="tabs">{segments.map(([t],i)=><button key={i} className={title===t?'on':''} onClick={()=>setCodeTab(i)}>{t}</button>)}</div></div>
 <div className="tourSplit"><div>{!world&&mode!==0&&q&&codeTab!==2&&<h3>{region?(mode===2?'Текущий':'Выбранный'):'Первый'} прямоугольник · {q.sign>0?'+':'−'}{axes[q.axis]}</h3>}
 <p>{text}</p>{!world&&mode!==0&&q&&codeTab!==2&&<div className="outBox">{materials[q.mat]} · слой {q.layer} · (u, v) = ({q.u}, {q.v})</div>}</div>
 <Code s={{source,from,to,active,title,text,values,phase:0}}/></div></div>
 </section>
}
