import {useState} from 'react'
import {Boxes,ArrowRight,Workflow,Network} from 'lucide-react'
import {repo,sha} from './content'
import {ConsoleBlock} from './codeHighlight'
import {range} from './model'
import {Profile,useProfilePlayer} from './profile'
import {LaunchLesson,launchTitles} from './launchLesson'
import {ClickLesson,clickTitles} from './clickLesson'
import {GpuLesson} from './gpuLesson'
import {gpuLabels} from './gpuTrace'
import {CpuLesson,cpuTitles,useCpuScenario} from './cpuLesson'
import {schedule} from './lessonModels'
import {withUnit} from './assembly'
import {FrameLesson,frameTitles} from './frameLesson'
import {PaletteLesson,paletteTitles} from './paletteLesson'
import {StreamLesson,streamTitles,useStream} from './streamLesson'
import {ProfileLesson,profileTitles} from './profileLesson'
import {shortcuts,tours} from './architectureModel'
import {Choices} from './lessonView'

const tourSteps=(merge:boolean)=>[launchTitles,clickTitles,cpuTitles(merge),gpuLabels(merge),frameTitles,streamTitles,paletteTitles,profileTitles]
export function tourTarget(path:string){
 const [section,position='1',extra]=path.split('/')
 const route=tours.findIndex(t=>t.id===section),step=Number(position)-1
 if(extra!==undefined||route<0||!Number.isInteger(step)||step<0||step>=tourSteps(true)[route].length)return
 return {route,step}
}

export const tourSearch=tourSteps(true).flatMap((steps,i)=>steps.map((label,j)=>({
 title:tours[i].title+' · '+label, terms:tours[i].module+' '+label,path:tours[i].path+'/'+(j+1)
})))

type TourProps={start?:number,path?:string,onPath?:(path:string)=>void,compact?:boolean,merge?:boolean,scenario?:ReturnType<typeof useCpuScenario>,go:(page:number)=>void}
export function Tour({start=0,path,onPath,compact=false,merge:initialMerge=true,go,scenario}:TourProps){
 const [local,select]=useState({route:start,step:0})
 const {route,step:i}=tourTarget(path??'')??local
 const [combine,setCombine]=useState(initialMerge)
 const merge=onPath?combine:initialMerge
 const props={index:i,go,extended:!!onPath}
 const seek=(step:number)=>{
   if(!onPath){select({route,step});return}
   const target=tours[route].id+'/'+(step+1)
   history.replaceState(null,'','#architecture/'+target)
   onPath(target)
 }
 const open=(v:number)=>{
   if(!onPath)select({route:v,step:0})
   else if(v===route)seek(0)
   else location.hash=tours[v].path
 }
 const stream=useStream(),player=useProfilePlayer()
 const steps=tourSteps(merge)[route]
 const view=[
   <LaunchLesson {...props}/>,
   <ClickLesson {...props}/>,
   <CpuLesson {...props} merge={merge} scenario={scenario}/>,
   <GpuLesson {...props} merge={merge}/>,
   <FrameLesson {...props}/>,
   <StreamLesson {...props} state={stream}/>,
   <PaletteLesson {...props}/>,
   <ProfileLesson {...props} k={player.k} K={player.seek}/>
 ][route]
 const next=[[1,5],[2,3],[4],[4],[7],[6,2,3],[2,3],[0]][route]
 const map=<>
   <div className="mapFlow">{[[0],[1,5,6],[2,3],[4],[7]].map((col,j)=><div key={j}>{col.map(v=>
     <button key={v} aria-pressed={v===route} onClick={()=>open(v)}>{tours[v].title}<small>{tours[v].module}</small></button>
   )}</div>)}</div>
   <p>Разборы относятся к <a className="textlink" target="_blank" rel="noreferrer" href={repo+'/commit/'+sha}>этапу 6 · {sha.slice(0,7)}</a>. На общей схеме проекта видны также сохранения, генерация мира и подгрузка по трём осям.</p>
   <a href="#project-map" className="textlink"><Network size={16}/>Схема проекта<ArrowRight size={15}/></a>
 </>
 return <>
 {compact&&route===5&&<Stream state={stream}/>}
 {compact&&route===7&&<Profile player={player}/>}
 <div className="tour">
 {!compact&&!onPath&&<section className="card panel mapCard"><h2><Workflow/>От запуска до кадра</h2>{map}</section>}
 <section className="card panel tourBody"><div className="split"><h2>{tours[route].title} · {i+1} из {steps.length}</h2><div className="runControls"><button className="nextStep" disabled={!i} onClick={()=>seek(i-1)}>Назад</button><button className="nextStep" disabled={i===steps.length-1} onClick={()=>seek(i+1)}>Шаг <ArrowRight size={14}/></button></div></div>
 {onPath&&(route===2||route===3)&&<div className="arch-mode">
   <span>Алгоритм сборки</span>
   <Choices label="Алгоритм сборки" options={[route===2?'Greedy':'Merge','Culling']} value={merge?0:1} set={n=>setCombine(n===0)}/>
 </div>}
 <div className="nodeStrip">{steps.map((t,k)=><button key={k} aria-pressed={i===k} onClick={()=>seek(k)}>{k+1}. {t}</button>)}</div>
 {view}
 {!compact&&!onPath&&<div className="continuation">Дальше {next.map(v=><button key={v} className="secondary" onClick={()=>open(v)}>{tours[v].title} <ArrowRight size={16}/></button>)}</div>}
 </section>
 {onPath&&<details className="card arch-map"><summary>От запуска до кадра · схема модулей этапа 6</summary>{map}</details>}
 {!compact&&!onPath&&<section className="card panel"><h2>Управление в приложении · генератор 5</h2><div className="keys">{shortcuts.map(([,key,l])=><div key={key}><kbd>{key}</kbd>{l}</div>)}</div></section>}
 </div></>
}

function Stream({state}:{state:ReturnType<typeof useStream>}){
 const {x,X,z,Z,edit,E}=state
 const [cam,C]=useState<null|number>(null)
 const retained=Math.max(0,7-Math.abs(x))*Math.max(0,7-Math.abs(z)),outside=Math.abs(x)>3||Math.abs(z)>3
 const tiles=range(49).map(n=>({x:n%7-3,z:Math.floor(n/7)-3,n})).sort((a,b)=>a.x+a.z-b.x-b.z)
 const marker=cam===null?null:tiles.find(t=>t.n===cam)
 return <div className="card panel stream"><div className="split"><h2><Boxes/>Окно камеры · F9 · --stage6</h2><button className="secondary" onClick={()=>{X(0);Z(0);C(null)}}>К началу</button></div>
 <div className="tourSplit"><div className="streamView">
 <svg viewBox="0 0 448 273" role="img" aria-label="49 чанков текущего окна камеры">
 {tiles.map(t=>{
 const i=t.x+x,j=t.z+z,added=Math.abs(i)>3||Math.abs(j)>3,mid=t.n===24
 const fill=t.n===cam?'#ffbf4c':mid?'#2765df':added?'#46c9a0':'#b0ccef'
 return <g key={t.n} transform={'translate('+(224+(t.x-t.z)*30)+','+(128+(t.x+t.z)*15)+')'} onClick={()=>C(t.n)} style={{cursor:'pointer'}}>
 <title>{i}, 0, {j}</title><path d="M-29 0L0 14 29 0V12L0 26 -29 12Z" fill={added?'#258771':'#7898c2'}/><path d="M0 -14L29 0 0 14 -29 0Z" fill={fill} stroke="#fff"/>
 {edit&&i===0&&j===0&&<circle r="5" fill="#ed5d46" stroke="white" strokeWidth="2"/>}
 {mid&&<g><path d="M0 -4V-24" stroke="#1b458b" strokeWidth="2.5"/><path d="M0 -26L19 -21 0 -15Z" fill="#134cc2"/></g>}
 </g>})}
 </svg><div className="viewHint">Флажок — камера. Зелёный — новый чанк, голубой — сохранённый. Нажми на плитку для координат.</div></div>
 <div className="streamControls"><h3>Сдвиг от (0, 0, 0) в чанках</h3>
 {[x,z].map((v,i)=><label className="axis" key={i}>{i?'Z':'X'}<input type="range" min={-7} max={7} value={v} onChange={ev=>(i?Z:X)(+ev.target.value)}/><b>{v}</b></label>)}
 <div className="volStats">{['Осталось','Загрузить','Выгрузить'].map((l,i)=><div key={i}><small>{l}</small><b>{i?49-retained:retained}</b></div>)}</div>
 <p>{marker?'Выбранный чанк ('+(x+marker.x)+', 0, '+(z+marker.z)+'). ':''}Окно от ({x-3}, 0, {z-3}) до ({x+3}, 0, {z+3}). Здесь считаем один переход из начального окна.</p>
 <label className="gridOpt"><input type="checkbox" checked={edit} onChange={ev=>E(ev.target.checked)}/>Правка в исходном чанке</label>
 <p>{edit?outside?'Чанк (0, 0, 0) выгружен. В edits_ осталась запись. Верни камеру к началу, чтобы восстановить блок.':'Красная точка отмечает правку в (0, 0, 0). Сдвинь камеру минимум на четыре чанка по любой оси.':'Без правок выгруженный чанк восстанавливается из seed.'}</p>
 </div></div></div>
}
export function Compute({go}:{go:(n:number)=>void}){
 const [gpu,set]=useState(false),[merge,toggle]=useState(true)
 const scenario=useCpuScenario(12,1)
 const {dirty:count,setDirty:N,timing,edit,busy}=scenario
 const scheduled=gpu?Math.min(count,4):schedule(count,busy).count
 const mode=(gpu?'GPU ':'CPU ')+(merge?gpu?'Merge':'Greedy':'Culling')
 return <><section className="card panel compute">
 <div className="split"><h2>{mode}</h2><div className="tabs"><button className={!gpu?'on':''} onClick={()=>set(false)}>CPU</button><button className={gpu?'on':''} onClick={()=>set(true)}>GPU</button></div></div>
 <label className="gridOpt"><input type="checkbox" checked={merge} onChange={ev=>toggle(ev.target.checked)}/>Объединять грани · F4</label>
 <div className="flow">{[gpu?'QueueGpuMesh':'Schedule',gpu?'18³ блоков':'Снимок чанка',gpu?merge?'Build + MergeRows':'EmitUnitFace':merge?'BuildBinaryGreedy':'BuildCulling',gpu?'Finish':'Collect',gpu?'ExecuteIndirect':'Draw'].map((l,i)=><div key={i}>{l}</div>)}</div>
 <p>{gpu?'Шейдер получает материалы и граничный слой. Индексы треугольников загружать с CPU не требуется.':'Фоновые потоки готовят массивы вершин и индексов. Главный поток проверяет версии и ставит данные в очередь загрузки.'} На полном одиночном чанке с одним материалом {merge?'останется 6 прямоугольников, по одному на сторону.':'останутся 1 536 открытых граней.'}</p>
 <label className="axis">Dirty<input type="range" min={1} max={49} value={count} onChange={ev=>N(+ev.target.value)}/><b>{count}</b></label>
 <div className="jobs">{range(count).map(k=><i key={k} className={k<scheduled?'scheduled':''}/>)}</div>
 <p>{!gpu&&busy>0?'Уже занято мест — '+busy+'. ':''}В первый кадр можно назначить {scheduled} из {count}. Для назначения всей очереди потребуется как минимум {withUnit(1+Math.ceil((count-scheduled)/4),'кадр','кадра','кадров')}. Реальное время зависит от выполнения и публикации.</p>
 {!gpu&&<><label className="gridOpt"><input type="checkbox" checked={timing===1} onChange={ev=>edit(ev.target.checked?1:0)}/>Изменить чанк, пока поток строит меш</label>
 <code className="cmd">Job.rev = 7 · World.rev = {timing===1?8:7} · {['передать в QueueMesh','stale, отбросить результат','передать в QueueMesh, правка при загрузке'][timing]}</code></>}
 <ConsoleBlock code={'MGPU-Voxels.exe'+(gpu?' --gpu':'')+(merge?'':' --culling')}/>
 </section><Tour key={+gpu} compact start={gpu?3:2} merge={merge} go={go} scenario={scenario}/></>
}
