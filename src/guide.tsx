import {useState} from 'react'
import {Activity,Boxes,ArrowRight,Workflow,Network} from 'lucide-react'
import {repo,sha} from './content'
import {range} from './model'
import {SourceLink} from './volumeView'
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
import captures from './captures.json'
const names=['Запуск','Клик по блоку','Меш на CPU','Меш на GPU','Кадр DX12','Стриминг','Палитра','Профайлер']
const modules=['SampleApp','Raycast','MeshScheduler','GpuMesher','VoxelRenderer','TerrainStream','VoxelChunk','Profiler']
const tourPaths=['launch','click','cpu','gpu','frame','stream','palette','profile']
const tourSteps=(merge:boolean)=>[launchTitles,clickTitles,cpuTitles(merge),gpuLabels(merge),frameTitles,streamTitles,paletteTitles,profileTitles]
export function tourTarget(path:string){
 const [section,position='1',extra]=path.split('/')
 const route=tourPaths.indexOf(section),step=Number(position)-1
 if(extra!==undefined||route<0||!Number.isInteger(step)||step<0||step>=tourSteps(true)[route].length)return
 return {route,step}
}
type TourProps={start?:number,path?:string,backToMap?:string,compact?:boolean,merge?:boolean,scenario?:ReturnType<typeof useCpuScenario>,go:(page:number)=>void}
export function Tour({start=0,path,backToMap,compact=false,merge=true,go,scenario}:TourProps){
 const [{route,step:i},select]=useState(()=>tourTarget(path??'')??{route:start,step:0})
 const seek=(step:number,lesson=route)=>{
   select({route:lesson,step})
   if(path!==undefined)history.replaceState(null,'','#architecture/'+tourPaths[lesson]+'/'+(step+1))
 }
 const open=(v:number)=>seek(0,v)
 const stream=useStream(),[k,K]=useState(30)
 const steps=tourSteps(merge)[route]
 const view=[
   <LaunchLesson index={i} go={go}/>,
   <ClickLesson index={i} go={go}/>,
   <CpuLesson index={i} go={go} merge={merge} scenario={scenario}/>,
   <GpuLesson index={i} merge={merge}/>,
   <FrameLesson index={i} go={go}/>,
   <StreamLesson index={i} go={go} state={stream}/>,
   <PaletteLesson index={i} go={go}/>,
   <ProfileLesson index={i} go={go} k={k} K={K}/>
 ][route]
 const next=[[1,5],[2,3],[4],[4],[7],[6,2,3],[2,3],[0]][route]
 return <>
 {compact&&route===5&&<Stream state={stream}/>}
 {compact&&route===7&&<Profile k={k} K={K}/>}
 <div className="tour">
 {!compact&&<section className="card panel mapCard"><div className="split"><h2><Workflow/>От запуска до кадра</h2><a className="textlink" target="_blank" rel="noreferrer" href={repo+'/commit/'+sha}>fc4edda</a></div>
 <div className="mapFlow">{[[0],[1,5,6],[2,3],[4],[7]].map((col,j)=><div key={j}>{col.map(v=><button key={v} aria-pressed={v===route} onClick={()=>open(v)}>{names[v]}<small>{modules[v]}</small></button>)}</div>)}</div>
 <p>Здесь разобран этап 6. На общей схеме показан запуск с сохранениями, генерацией мира и подгрузкой по трём осям.</p>
 <a href={backToMap||'#project-map'} className="textlink"><Network size={16}/>{backToMap?'Вернуться к схеме проекта':'Схема проекта'}<ArrowRight size={15}/></a></section>}
 <section className="card panel tourBody"><div className="split"><h2>{names[route]} · {i+1} из {steps.length}</h2><div className="runControls"><button className="nextStep" disabled={!i} onClick={()=>seek(i-1)}>Назад</button><button className="nextStep" disabled={i===steps.length-1} onClick={()=>seek(i+1)}>Шаг <ArrowRight size={14}/></button></div></div>
 <div className="nodeStrip">{steps.map((t,k)=><button key={k} aria-pressed={i===k} onClick={()=>seek(k)}>{k+1}. {t}</button>)}</div>
 {view}
 {!compact&&<div className="continuation">Дальше {next.map(v=><button key={v} className="secondary" onClick={()=>open(v)}>{names[v]} <ArrowRight size={16}/></button>)}</div>}
 </section>
 {!compact&&<section className="card panel"><h2>Управление в приложении · генератор 5</h2><div className="keys">{[['ЛКМ / СКМ','Убрать / поставить блок'],['B / 1–9','Выбор материала'],['F1','Мир, дальность, погода и слот'],['Ctrl + клик','Выбор сквозь воду'],['F12','Сохранить мир / повторить запись'],['M','Карты рельефа и климата'],['Ctrl+F8','Сброс правок мира'],['G','Сборка на CPU или GPU'],['F2 / F3','Вид отладки / сетка'],['F4','Greedy или Culling'],['F5 / F6','Полный / случайный мир'],['F7 / F8','Шахматный мир / рельеф'],['F9','Подгрузка чанков'],['F10 / F11','Запись / панель профайлера']].map(([key,l])=><div key={key}><kbd>{key}</kbd>{l}</div>)}</div></section>}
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
type Metric='frame_ms'|'gpu_total_ms'|'dirty_after'|'main_chunks'|'upload_bytes'|'gpu_ssao_blur_ms'|'main_quads'
const metrics:Record<Metric,string>={frame_ms:'Кадр, мс',gpu_total_ms:'GPU, мс',dirty_after:'Очередь dirty',main_chunks:'Чанки в кадре',upload_bytes:'Загрузка, Б',gpu_ssao_blur_ms:'SSAO, мс',main_quads:'Quads в кадре'}
function Profile({k,K}:{k:number,K:(n:number)=>void}){
 const [metric,set]=useState<Metric>('frame_ms')
 const max=Math.max(...captures.flatMap(rows=>rows.map(r=>r[metric])),1),colors=['#2563eb','#0eaa84'],names=['CPU Greedy','GPU Merge']
 const X=(i:number)=>40+i*700/119,Y=(v:number)=>190-164*v/max
 const num=(v:number)=>v.toLocaleString('ru-RU',{maximumFractionDigits:3})
 return <section className="card panel profiler"><div className="split"><h2><Activity/>Профиль подгрузки</h2><select aria-label="Метрика" value={metric} onChange={e=>set(e.target.value as Metric)}>{Object.entries(metrics).map(([v,s])=><option key={v} value={v}>{s}</option>)}</select></div>
 <p>Две записи 1920 × 1080 из репозитория. Синхронизация по нажатию F9, 30 кадров до и 90 начиная с переключения. Выбери точку на графике или перемести ползунок.</p>
 <svg viewBox="0 0 760 220" role="img" aria-label="Сравнение CPU Greedy и GPU Merge по кадрам" onClick={ev=>{let b=ev.currentTarget.getBoundingClientRect();K(Math.max(0,Math.min(119,Math.round(((ev.clientX-b.left)/b.width*760-40)*119/700))))}}>
 {range(5).map(i=><g key={i}><path d={'M40 '+Y(max*i/4)+'H740'} stroke="#dce6f3"/><text x="34" y={Y(max*i/4)+4} textAnchor="end" fontSize="12" fill="#5b7598">{max<1000?Number((max*i/4).toFixed(1)):Math.round(max*i/4000)+'k'}</text></g>)}
 <path d={'M'+X(30)+' 15V190'} stroke="#e09124" strokeDasharray="4 3"/><text x={X(30)+5} y="14" fontSize="13" fill="#a66412">F9</text>
 <path d={'M'+X(k)+' 15V190'} stroke="#344665"/>
 {captures.map((rs,i)=><g key={i}><polyline fill="none" stroke={colors[i]} strokeWidth="2.3" points={rs.map((r,j)=>X(j)+','+Y(r[metric])).join(' ')}/><circle cx={X(k)} cy={Y(rs[k][metric])} r="5" stroke="white" fill={colors[i]}/></g>)}
 {[0,15,30,45,60,75,90,105,119].map(i=><text x={X(i)} y="211" key={i} fontSize="13" fill="#5b7598" textAnchor="middle">{i-30}</text>)}</svg>
 <label className="axis">Кадр от F9<input type="range" min={0} max={119} value={k} onChange={ev=>K(+ev.target.value)}/><b>{k-30}</b><button className="secondary" onClick={()=>K(30)}>F9</button></label>
 <div className="samplePair">{captures.map((rs,i)=>{const r=rs[k];return <div key={i}><div className="split"><b style={{color:colors[i]}}>{names[i]}</b><strong>{num(r[metric])}</strong></div><p>Кадр {r.frame} · в мире {r.resident_chunks} · в кадре {r.main_chunks}<br/>Назначено {r.scheduled} · dirty {r.dirty_after} · опубликовано {r.uploads_published}</p><SourceLink file={'analysis/sample-'+(i?'gpu':'cpu')+'.csv'} lines={String(k+2)}/></div>})}</div>
 <p>{metric==='frame_ms'?'frame_ms измеряет интервал между возвратами Present.':metric==='gpu_total_ms'?'gpu_total_ms складывает шесть интервалов графической очереди.':'Обе кривые используют одинаковую шкалу.'} Это примеры одного переключения в каждом режиме. Для оценки производительности на своей машине сравни несколько одинаковых прогонов.</p>
 <details><summary>Как повторить замер и запустить тесты</summary><p>Запусти Release рядом с Data и Shaders. F11 показывает панель, F10 включает и завершает запись. CSV сохраняется в %LOCALAPPDATA%\MGPU-Voxels\Profiles или в MGPU_PROFILE_DIR. Анализ записей доступен в <a className="textlink" href={repo+'/blob/'+sha+'/MGPU-Voxels/analysis/Profiler.ipynb'} target="_blank" rel="noreferrer">Profiler.ipynb</a>.</p><p>Для отдельного бенчмарка запусти из каталога сборки один из вариантов. После каждого запуска перенеси voxel-benchmark.csv, чтобы следующий прогон его не заменил.</p><pre className="cmd">MGPU-Voxels.exe --benchmark-large{'\n'}MGPU-Voxels.exe --benchmark-large --gpu{'\n'}MGPU-Voxels.exe --benchmark-large --culling{'\n'}MGPU-Voxels.exe --benchmark-large --gpu --culling</pre><SourceLink file="tests/CompareMeshing.ps1" lines="1-L12" label="Скрипт сравнения режимов"/></details>
 </section>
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
 <code className="cmd">MGPU-Voxels.exe{gpu?' --gpu':''}{merge?'':' --culling'}</code>
 </section><Tour key={+gpu} compact start={gpu?3:2} merge={merge} go={go} scenario={scenario}/></>
}
