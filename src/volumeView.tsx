import {useEffect,useMemo,useRef,useState} from 'react'
import {Boxes,RotateCcw,Plus,Minus,Undo2,Maximize2,Minimize2,ExternalLink} from 'lucide-react'
import {Camera,Point,Face,ScreenFace,affected,buildVolume,chunkLabel,chunkOf,generateCells,lookup,materials,pack,paintVolume,pick} from './volume'
import {Code} from './codeblock'
import {GreedyRunner} from './greedyRunner'
import {BinaryWalk,CullingWalk} from './meshWalk'
import {MeshAssembly} from './meshAssembly'
import {repo,sha} from './content'

export function SourceLink({file,lines,label}:{file:string,lines:string,label?:string}){
 return <a className="textlink" target="_blank" rel="noreferrer" href={repo+'/blob/'+sha+'/MGPU-Voxels/'+file+'#L'+lines}>{label||file.split('/').pop()} <ExternalLink size={14}/></a>
}
function ctrl(labels:string[],active:number,select:(i:number)=>void){
 return <div className="volChoice">{labels.map((l,i)=><button key={i} aria-pressed={i===active} onClick={()=>select(i)}>{l}</button>)}</div>
}
const initCam={a:.72,b:.55,z:1}
const fmt=(n:number)=>n.toLocaleString('ru-RU')
const examples=['Ступени','Заполненный чанк','Шахматный слой 16 × 5 × 16','Три материала','Рельеф по seed','Площадка','Мост']
type Change={point:Point,before:number,after:number}
export const meshModes=['culling','binary','assembly','steps']
export function VolumeView({world=false,seed=17,startMode=3}:{world?:boolean,seed?:number,startMode?:number}){
 const [codeTab,setCodeTab]=useState(0)
 const [pattern,setPattern]=useState(world?0:5),[cam,setCam]=useState<Camera>(initCam),[mode,setMode]=useState(world?0:startMode),[gap,separate]=useState(world?3:0)
 const [traceFace,setTraceFace]=useState<Face|null>(null)
 const [assemblyIndex,focusAssembly]=useState<number|null>(null)
 const [history,save]=useState<Change[]>([]),[tool,setTool]=useState(0),[mat,paint]=useState(3),[view,setView]=useState<Face|null>(null),[error,warn]=useState('')
 const [full,expand]=useState(false)
 const canvas=useRef<HTMLCanvasElement>(null),hits=useRef<ScreenFace[]>([]),drag=useRef<{x:number,y:number,cam:Camera,moved:boolean}|null>(null)
 const {cells,model}=useMemo(()=>{
  const cells=generateCells(pattern,world,seed)
  for(const a of history)cells[pack(...a.point)]=a.after
  return {cells,model:buildVolume(cells,world)}
 },[pattern,world,seed,history])
 const last=history.at(-1),pos=view?.p||last?.point
 const dirty=useMemo(()=>last?affected(last.point,last.before,last.after):[],[last])
 const selected=world&&pos?chunkOf(pos):0
 const cellStats=model.counts[selected],bits=cellStats.types.size===1?0:cellStats.types.size===2?1:2
 const before=dirty.length&&world?last?.before:0
 const reset=()=>{setView(null);warn('')}
 const setExample=(k:number)=>{setTraceFace(null);focusAssembly(null);setCodeTab(0);setPattern(k);setCam(initCam);save([]);reset();setTool(0)}
 const zoom=(d:number)=>setCam(c=>({...c,z:Math.max(.5,Math.min(3,c.z+d))}))
 const chooseMode=(k:number,face=view)=>{
  if(k===mode)return
  if(!world&&location.hash.startsWith('#greedy'))window.history.replaceState(null,'',k===3?'#greedy':'#greedy/'+meshModes[k])
  if(k===3){
   setTraceFace(face)
   focusAssembly(mode===2&&face?face.q:null)
  }
  if(k===2&&mode!==3)focusAssembly(face?.q??null)
  reset();setCodeTab(0);setMode(k)
  setCam(initCam)
 }
 useEffect(()=>{
  const c=canvas.current
  if(!c)return
  let id=0
  const draw=()=>{cancelAnimationFrame(id);id=requestAnimationFrame(()=>{hits.current=paintVolume(c,model,cam,{world,gap,mode,dirty,selected:pos})})}
  const watch=new ResizeObserver(draw);watch.observe(c);draw()
  return ()=>{watch.disconnect();cancelAnimationFrame(id)}
 },[model,cam,gap,mode,dirty,pos,world,full])
 useEffect(()=>{if(!full)return
 const fn=(e:KeyboardEvent)=>{if(e.key==='Escape')expand(false)}
 document.body.style.overflow='hidden';window.addEventListener('keydown',fn)
 return ()=>{document.body.style.overflow='';window.removeEventListener('keydown',fn)}},[full])
 const modify=(p:Point,after:number)=>{
  const size=world?32:16
  if(p.some((v,i)=>v<0||v>=(i===1?16:size))){warn('За границей мира. Выбери другую сторону блока.');return}
  const from=lookup(cells,...p)
  if(from===after){warn('Здесь уже '+materials[after].toLowerCase()+'. Состояние чанка не изменилось.');return}
  reset();if(world)setCodeTab(0)
  save(h=>[...h,{point:p,before:from,after}])
 }
 const click=(f?:Face)=>{
  warn('')
  if(!f){setView(null);return}
  if(!tool){setView(f);return}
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
     initial={traceFace} fromAssembly={assemblyIndex!==null} changeScene={setExample} modes={modes} expand={fullscreen}/>
 </section>
 if(!world&&mode===2)return <section className={'traceShell '+(full?'traceFull':'')}>
   <MeshAssembly key={pattern+'-'+seed} model={model} cells={cells} scene={pattern} examples={examples}
     modes={modes} expand={fullscreen} initialIndex={assemblyIndex??0} changeScene={setExample} openSlice={face=>chooseMode(3,face)}/>
 </section>
 if(!world){
   const Walk=mode===0?CullingWalk:BinaryWalk
   const editor=<div className="walkEditor">
     <label>Клик<select aria-label="Действие по клику" value={tool} onChange={e=>{setTool(+e.target.value);warn('')}}>
       {['Выбрать','Убрать','Добавить','Красить'].map((l,i)=><option key={i} value={i}>{l}</option>)}
     </select></label>
     {tool>=2&&<select aria-label="Материал" value={mat} onChange={e=>paint(+e.target.value)}>
       {materials.slice(1).map((l,i)=><option key={l} value={i+1}>{l}</option>)}
     </select>}
     <button className="icon" title="Отменить" aria-label="Отменить" disabled={!history.length} onClick={()=>{reset();save(h=>h.slice(0,-1))}}><Undo2/></button>
     <button className="icon" title="Сбросить" aria-label="Сбросить" onClick={()=>setExample(pattern)}><RotateCcw/></button>
     {error&&<span role="alert">{error}</span>}
   </div>
   return <section className={'traceShell '+(full?'traceFull':'')}>
     <Walk key={pattern+'-'+seed+'-'+history.length} model={model} cells={cells} scene={pattern} examples={examples}
       modes={modes} expand={fullscreen} changeScene={setExample} editor={editor} editing={tool!==0}
       select={setView} editFace={click} initial={view} openAssembly={i=>chooseMode(2,model.faces.find(f=>f.q===i))}/>
   </section>
 }
 const where=last?.point||pos
 const repaint=last&&last.before&&last.after
 type Segment=[string,number,number,number,number[],string,string[]]
 const segments:Segment[]=[
 ['Соседи',3,109,125,!last?[114,116,120,121,124,125]:repaint?[114,116,117]:[114,...(where?.[0]===15?[121]:where?.[0]===16?[120]:[]),...(where?.[2]===15?[125]:where?.[2]===16?[124]:[])],
 last?'При последней правке VoxelWorld пометил для перестроения '+dirty.length+' из 4 чанков. '+(repaint?'Оба блока непрозрачны, поэтому функция сразу возвращает true.':'Для каждой общей грани нужно проверить блок с другой стороны. Соседа по диагонали эти проверки пропускают.'):'Выбери «На стыке» или «В углу», затем «Перекрасить». Подсветка в SetBlock покажет, где прерывается проверка соседей.',last?dirty.map(c=>'dirty '+chunkLabel(c)):['dirty = 0']],
 ['Координаты',2,29,45,[31,32,43,44],pos?'Мировую позицию переводим в индекс чанка с округлением вниз. Чтобы получить локальную координату, вычитаем начало чанка.':'Нажми на блок в режиме «Выбрать». Здесь появятся координаты, по которым Locate находит его чанк.',pos?['X = '+(pos[0]-16),'chunk = '+chunkLabel(selected),'local X = '+pos[0]%16]:['size = 16']],
 ['Палитра',0,64,76,[70,71],'Количество типов в чанке '+chunkLabel(selected)+' определяет, сколько бит занимает один индекс. Воздух тоже считается. Память под индексы равна 4 096 × '+bits+' / 8 байт.', ['types = '+cellStats.types.size,'bits = '+bits,'bytes = '+bits*512]]
 ]
 const [title,source,from,to,active,text,values]=segments[codeTab]||segments[0]
 const comparison=[['Чанков','4'],['Блоков',fmt(model.solid)],['Граней',fmt(model.culling)],['Greedy',fmt(model.quads.length)]]
 return <section className={'volume card '+(full?'volFull':'')}>
 <div className="volTop"><div className="volTitle"><Boxes/><h2>Мир 2 × 2</h2></div>
 {modes}{fullscreen}</div>
 <div className="volMain">
 <div className="volLeft">
 <div className="labCanvas">
 <canvas ref={canvas} tabIndex={0} aria-label="Трёхмерная модель. Потяни для поворота, нажми на грань для выбора." onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);drag.current={x:e.clientX,y:e.clientY,cam,moved:false}}} onPointerMove={e=>{const d=drag.current;if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return
 const dx=e.clientX-d.x,dy=e.clientY-d.y
 if(Math.hypot(dx,dy)>4)d.moved=true
 if(d.moved)setCam({...d.cam,a:d.cam.a+dx*.009,b:Math.max(-1.54,Math.min(1.54,d.cam.b+dy*.008))})
 }} onPointerCancel={()=>drag.current=null} onPointerUp={e=>{if(drag.current&&!drag.current.moved){const rect=e.currentTarget.getBoundingClientRect();click(pick(hits.current,e.clientX-rect.left,e.clientY-rect.top))}drag.current=null}}
 onKeyDown={e=>{if(e.key.startsWith('Arrow')){e.preventDefault();setCam({...cam,a:cam.a+(e.key==='ArrowRight'?.2:e.key==='ArrowLeft'?-.2:0),b:Math.max(-1.54,Math.min(1.54,cam.b+(e.key==='ArrowUp'?.2:e.key==='ArrowDown'?-.2:0)))})}}}/>
 <div className="volZoom"><button title="Приблизить" onClick={()=>zoom(.2)}><Plus/></button><button title="Отдалить" onClick={()=>zoom(-.2)}><Minus/></button><button title="Сбросить камеру" onClick={()=>setCam(initCam)}><RotateCcw/></button></div>
 <span className="volFloat">32 × 16 × 32</span>
 <span className="volBottom">{error||(model.solid===0?'Мир пуст. Отмени удаление.':'Потяни для поворота · нажми на грань')}</span>
 </div>
 <div className="volStats">{comparison.map(([l,n])=><div key={l}><small>{l}</small><b>{n}</b></div>)}</div>
 </div>
 <div className="volPanel">
 <label>Раздвинуть чанки <b>{gap}</b><input aria-label="Раздвинуть чанки" type="range" min="0" max="10" value={gap} onChange={e=>separate(+e.target.value)}/></label>
 <h3>Пример правки</h3><div className="volPresets">{['В центре','На стыке','В углу','Перекрасить'].map((s,i)=><button key={i} onClick={()=>editCase(i)}>{s}</button>)}</div>
 <h3>Действие по клику</h3>{ctrl(['Выбрать','Убрать','Добавить','Красить'],tool,i=>{warn('');setTool(i)})}
 {tool>=2&&ctrl(materials.slice(1),mat-1,i=>paint(i+1))}
 <div className="volActions"><button disabled={!history.length} onClick={()=>{reset();save(h=>h.slice(0,-1))}}><Undo2 size={15}/>Отменить</button><button onClick={()=>setExample(pattern)}><RotateCcw size={15}/>Сбросить</button></div>
 <div className="readBlock">
 <h3>{pos?'Чанк '+chunkLabel(selected):'Выбери блок'}</h3>
 {pos&&<code>Мир {pos[0]-16}, {pos[1]}, {pos[2]-16}<br/>Локально {pos[0]%16}, {pos[1]}, {pos[2]%16}</code>}
 {last&&<><p>{materials[before||0]} → {materials[last.after]}. Перестроить {dirty.length} из 4.</p><code>{dirty.map(chunkLabel).join(' · ')}</code></>}
 <p>{!last?'Выбери пример правки или нажми на блок. Серые стенки в разрезе скрыты, пока чанки соприкасаются.':last.before&&last.after?'При смене материала видимость соседних граней не меняется. Меняется только свой меш.':dirty.length===1?'Правка не задела общую грань с другим чанком.':'Синим показан изменённый чанк, оранжевым — соседи по грани. Диагональный сосед не затронут.'}</p>
 {pos&&<p>Типов в палитре — {cellStats.types.size}. Индексы занимают {bits*512} Б.</p>}
 </div>
 </div></div>
 <div className="volFoot"><span>Зазор только для просмотра. Координаты и смежность сохраняются.</span>
 <SourceLink file="src/Voxels/VoxelWorld.cpp" lines="102-L126"/></div>
 <div className="liveSource panel">
 <div className="split"><h2>Что делает код</h2><div className="tabs">{segments.map(([t],i)=><button key={i} className={title===t?'on':''} onClick={()=>setCodeTab(i)}>{t}</button>)}</div></div>
 <div className="tourSplit"><div><p>{text}</p></div>
 <Code s={{source,from,to,active,title,text,values,phase:0}}/></div></div>
 </section>
}
