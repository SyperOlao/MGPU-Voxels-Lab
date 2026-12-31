import {useAutoStep} from './stepMotion'
import {useQuickCheck} from './study'
import React,{useState,useMemo} from 'react'
import {useRouteTab} from './useRouteTab'
import {Check,Play,Pause,StepBack,StepForward,RotateCcw,Copy,ExternalLink,Pencil,Lightbulb,BookOpen} from 'lucide-react'
import {hashes,RecordItem,repo,sha,statuses,titles} from './content'
import {LessonTest} from './testing'
import {Code} from './codeblock'
import {Step,initial,frames,Example} from './traceSteps'
import {Tour} from './guide'
import {VolumeView} from './volumeView'
import {EditableSlice} from './lab'
import {Visual} from './stageViews'
import {scalingSha,worldSha,worldStage,worldTotal} from './worldStages'
import {WorldLesson} from './worldLesson'

const labels=['Базовый чанк','Greedy Meshing','Мир из чанков','Рельеф и seed','Raycast','Рендеринг','Палитра','Стриминг','Потоки CPU','GPU Merge','Видимость','Профайлер']
const checks:[string,string[],number,string][]=[
 ['Сколько открытых граней у трёх кубов в одном ряду?',['12','14','16'],1,'У трёх кубов 18 граней до отсечения. Два стыка скрывают по две, остаётся 14.'],
 ['Что получится из сплошной маски 8 × 6 с одинаковой нормалью?',['1 quad','6 quads','48 quads'],0,'Ширина вырастет до 8. Каждая из следующих пяти строк целиком подходит, поэтому хватит одного прямоугольника.'],
 ['В каком чанке находится X = −1 при размере 16?',['0, локально −1','−1, локально 0','−1, локально 15'],2,'Левая граница чанка −1 находится в точке −16. Вычитаем её из −1 и получаем 15.'],
 ['При Height = 8 какой Y у верхнего твёрдого блока?',['7','8','9'],0,'Заполнение начинается с нуля и заканчивается перед height. Это восемь блоков с Y от 0 до 7.'],
 ['Луч вошёл в твёрдый блок через угол сразу по X и Z. Что вернёт placement?',['Прошлую клетку','Пустое значение','Текущий блок'],1,'При crossed = 2 сбрасывается previous. Диагональный сосед не примыкает к блоку по грани.'],
 ['Какое состояние нужно back buffer перед показом кадра?',['DEPTH_WRITE','RENDER_TARGET','PRESENT'],2,'RecordOutput сначала рисует в RENDER_TARGET, потом RecordFrame переводит буфер в PRESENT и фиксирует барьеры.'],
 ['Сколько байт индексов нужно чанку из одного материала?',['0','512','4096'],0,'Индекс всегда нулевой, поэтому тип берётся прямо из палитры. Служебные данные всё равно занимают память.'],
 ['Сколько новых чанков при сдвиге окна 7 × 7 на один чанк по X?',['1','7','49'],1,'Нужен один новый столбец из семи чанков. Остальные 42 уже загружены.'],
 ['Мир изменился, пока поток строил меш. Что сделает Collect?',['Загрузит его','Заменит мир','Отбросит меш'],2,'Проверка ревизии защищает от публикации устаревшей геометрии.'],
 ['Зачем для чанка 16³ нужен массив 18³?',['Для теней','Для проверки соседей','Для камеры'],1,'Шейдер проверяет, есть ли за краем чанка твёрдый блок. Для этого CPU добавляет по одному слою с обеих сторон каждой оси.'],
 ['Может ли чанк за камерой участвовать в теневом проходе?',['Да','Нет'],0,'Условие !shadow && !item.inView пропускает невидимые чанки только вне теневого прохода.'],
 ['Что включает F10 при активном профайлере?',['Бенчмарк','Стриминг','Запись CSV'],2,'F11 показывает панель, F9 включает стриминг, F10 управляет записью.']]
function Quiz({id,world}:{id:number,world?:ReturnType<typeof worldStage>}){
 const [question,options,right,why]=world?[world.question,world.options,world.right,world.why] as const:checks[id]
 const [answer=-1,set]=useQuickCheck('roadmap.'+(world?.number??id),question)
 return <section className="card panel quiz"><h2><Lightbulb/>Проверь себя</h2><p>{question}</p><div className="tabs">{options.map((o,i)=><button key={i} className={answer===i?i===right?'good':'oops':''} onClick={()=>set(i)}>{o}</button>)}</div>{answer>=0&&<p role="status"><b>{answer===right?'Верно. ':'Пока мимо. '}</b>{why}</p>}</section>
}
function Walk({id,seed,setSeed}:{id:number,seed:number,setSeed:(n:number)=>void}){
 const [e,set]=useState<Example>(()=>({...initial(seed),...id===3?{x:-3,z:6}:{}}))
 const [index,seek]=useState(0),[run,play]=useState(false)
 const sequence=useMemo(()=>frames(id,e),[id,e]),end=sequence.length-1,idx=Math.min(index,end),s=sequence[idx]
 const jump=(n:number)=>{play(false);seek(Math.min(end,Math.max(0,n)))}
 const motion=useAutoStep(run,idx,end,3900,()=>seek(idx+1),()=>play(false))
 function change(p:Partial<Example>,reset=false){
  if(p.seed!==undefined)setSeed(p.seed)
  play(false);set(old=>({...old,...p}))
  if(reset)seek(0)
 }
 return <div className="walk" {...motion}>
 <div className="stepTransport">
 <div className="runControls"><button className="icon" aria-label="К началу" title="К началу" onClick={()=>jump(0)}><RotateCcw/></button><button className="icon" disabled={idx===0} aria-label="Предыдущий шаг" title="Предыдущий шаг" onClick={()=>jump(idx-1)}><StepBack/></button>
 <button className="primary" title={run?'Пауза':'Автовоспроизведение'} aria-label={run?'Пауза':'Автовоспроизведение'} onClick={()=>{if(idx===end)seek(0);play(!run)}}>{run?<Pause size={17}/>:<Play size={17}/>}</button>
 <button className="nextStep" aria-label="Следующий шаг" disabled={idx===end} onClick={()=>jump(idx+1)}><StepForward size={17}/>Шаг</button></div>
 <input type="range" min={0} max={end} aria-label="Позиция в разборе" value={idx} onChange={ev=>jump(+ev.target.value)}/><b>Шаг {idx+1} из {end+1}</b>
 </div>
 <div className="explain" aria-live="polite"><h3>{s.title}</h3><p>{s.text}</p></div>
 <div className="sideBySide"><Visual id={id} idx={idx} e={e} step={s} change={change}/><Code key={idx} s={s}/></div>
 <div className="stageJump"><label>Перейти к шагу<select aria-label="Перейти к шагу" value={idx} onChange={ev=>jump(+ev.target.value)}>{sequence.map((v,i)=><option value={i} key={i}>{i+1}. {v.title}</option>)}</select></label>
 <button className="secondary" disabled={!idx} onClick={()=>jump(idx-1)}>Назад</button><button className="primary" onClick={()=>jump(idx===end?0:idx+1)}>{idx===end?'Повторить':'Дальше'}</button></div>
 </div>
}
type Props={tasks:RecordItem[],selected:string,edit:(r:RecordItem)=>void,choose:(id:string)=>void,go:(page:number)=>void,seed:number,setSeed:(v:number)=>void}
const detailTabs=['','/code']
export function Roadmap({tasks,selected,edit,choose,go,seed,setSeed}:Props){
 const current=tasks.find(r=>r.id===selected)||tasks[0]
 const [showCode,selectTab]=useRouteTab(current&&!worldStage(current.id)?'#roadmap/'+current.id:'',detailTabs)
 if(!current)return <p>Добавь этап и выбери раздел алгоритма для разбора.</p>
 const built=(r:RecordItem)=>/^step-(?:[0-9]|1[01])$/.test(r.id)
 const stage=built(current)?Number(current.id.slice(5)):([5,6,7,8,9].indexOf(+current.tag)+1||({10:12,11:7,12:8,13:11} as Record<number,number>)[+current.tag]||0)
 const example=built(current)||stage>0
 const world=worldStage(current.id)
 const group=tasks.filter(r=>!!worldStage(r.id)===!!world)
 const other=tasks.find(r=>!!worldStage(r.id)!==!!world)
 const done=group.filter(r=>r.status===2).length
 const scaling=current.id==='world-10'||current.id==='world-11'
 const commit=scaling?scalingSha:world?worldSha:sha
 return <><section className="stageNav" aria-label="Этапы проекта">
 {other&&<div className="split stageGroups"><div className="tabs">
   <button className={!world?'on':''} aria-pressed={!world} onClick={()=>world&&choose(other.id)}>Основы и рендер</button>
   <button className={world?'on':''} aria-pressed={!!world} onClick={()=>!world&&choose(other.id)}>Генерация мира · 6.5</button>
 </div><small>{world?'Далее · 6.5.12 Измерение загрузки GPU':'Этапы 0–6 · одна видеокарта'}</small></div>}
 <div className={'stageList'+(world?' worldList':'')}>{group.map((r,i)=>{
   const w=worldStage(r.id)
   return <button key={r.id} className={r.id===current.id?'selectedStage':''} aria-current={r===current?'step':undefined} title={r.title} onClick={()=>choose(r.id)}>
     <span><i className={'circle c'+r.status}>{r.status===2?<Check size={12}/>:r.status===1?<i/>:null}</i>{w?.number??'Этап '+(i+1)}</span>
     <strong>{r.rev===0?(w?.label??(built(r)?labels[+r.id.slice(5)]:r.title)):r.title}</strong>
   </button>
 })}</div>
 </section>
 <section className="card lesson"><div className="lessonHeader"><div><h2>{world&&world.number+' · '}{current.title}</h2><span className={'badge task'+current.status}>{statuses.task[current.status]}</span></div><button className="icon" title="Изменить этап" aria-label="Изменить этап" onClick={()=>edit(current)}><Pencil/></button></div>
 {world?<WorldLesson key={current.id} stage={world} seed={seed} setSeed={setSeed}/>:<>
 {(stage===1||stage===2)&&<div className="tabs roadModes"><button className={!showCode?'on':''} aria-pressed={!showCode} onClick={()=>selectTab(0)}>3D-модель</button><button className={showCode?'on':''} aria-pressed={!!showCode} onClick={()=>selectTab(1)}>Срез и код C++</button></div>}
 {example?(stage===1||stage===2)&&!showCode?<VolumeView key={current.id} world={stage===2} seed={seed}/>:stage===1?<EditableSlice small/>:stage>=6?<div className="roadMore"><Tour key={current.id} compact={stage!==12} start={[6,5,2,3,4,7,0][stage-6]} go={go}/></div>:<Walk key={current.id} id={stage} seed={seed} setSeed={setSeed}/>:<p className="customText">Чтобы подключить интерактивный разбор, выбери алгоритм в настройках этапа.</p>}</>}</section>
 <div className="dashboard">{(world||example&&stage<12)&&<Quiz key={current.id} id={stage} world={world}/>}<section className="card panel quiz"><div className="split"><h2><BookOpen/>Проверка этапа</h2><small>Готово {done} из {world?worldTotal:group.length}</small></div><p>{current.body||'В описании этапа можно записать, что нужно проверить.'}</p>{+current.tag>=5&&<button className="textlink" onClick={()=>go(+current.tag)}>Открыть раздел «{titles[+current.tag]}»</button>}</section></div>
 <LessonTest section={world?'generation':hashes[+current.tag]}/>
 <p className="caption">Исходный код из коммита <a className="textlink" href={repo+'/commit/'+commit} rel="noreferrer" target="_blank">{commit.slice(0,7)}</a>. {world?'Генератор рельефа работает на C++ в WebAssembly. Браузер моделирует отрисовку, погоду и сохранения.':'Шаги воспроизводят логику кода на модели в браузере.'} {(current.id==='world-3'||current.id==='world-8'||current.id==='world-9')&&<>Дополнительные фрагменты кода взяты из <a className="textlink" href={repo+'/commit/'+scalingSha} rel="noreferrer" target="_blank">{scalingSha.slice(0,7)}</a>.</>}</p></>
}
