import React,{useEffect,useState,useMemo} from 'react'
import {Check,Play,Pause,StepBack,StepForward,RotateCcw,Copy,ExternalLink,Pencil,Lightbulb,BookOpen} from 'lucide-react'
import {RecordItem,repo,sha,statuses,titles} from './content'
import {Code} from './codeblock'
import {Step,initial,frames,Example} from './traceSteps'
import {Tour,Profile,Stream} from './guide'
import {VolumeView} from './volumeView'
import {EditableSlice} from './lab'
import {Visual} from './stageViews'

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
 ['Зачем шейдеру блоки 18³ для чанка 16³?',['Для теней','Для соседей','Для камеры'],1,'По каждой оси добавляется граничный слой с двух сторон.'],
 ['Может ли чанк за камерой участвовать в теневом проходе?',['Да','Нет'],0,'Условие !shadow && !item.inView пропускает невидимые чанки только вне теневого прохода.'],
 ['Что включает F10 при активном профайлере?',['Бенчмарк','Стриминг','Запись CSV'],2,'F11 показывает панель, F9 включает стриминг, F10 управляет записью.']]
function Quiz({id}:{id:number}){
 const [answer,set]=useState(-1),[question,options,right,why]=checks[id]
 return <section className="card panel quiz"><h2><Lightbulb/>Проверь себя</h2><p>{question}</p><div className="tabs">{options.map((o,i)=><button key={i} className={answer===i?i===right?'good':'oops':''} onClick={()=>set(i)}>{o}</button>)}</div>{answer>=0&&<p role="status"><b>{answer===right?'Верно. ':'Пока мимо. '}</b>{why}</p>}</section>
}
function Walk({id,seed,setSeed}:{id:number,seed:number,setSeed:(n:number)=>void}){
 const [e,set]=useState<Example>(()=>({...initial(seed),...id===3?{x:-3,z:6}:{}}))
 const [index,seek]=useState(0),[run,play]=useState(false)
 const sequence=useMemo(()=>frames(id,e),[id,e]),end=sequence.length-1,idx=Math.min(index,end),s=sequence[idx]
 const jump=(n:number)=>{play(false);seek(Math.min(end,Math.max(0,n)))}
 useEffect(()=>{
  if(!run)return
  if(idx===end){play(false);return}
  const tick=setTimeout(()=>seek(idx+1),3900)
  return ()=>clearTimeout(tick)
 },[run,idx,end])
 function change(p:Partial<Example>,reset=false){
  if(p.seed!==undefined)setSeed(p.seed)
  play(false);set(old=>({...old,...p}))
  if(reset)seek(0)
 }
 return <div className="walk">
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
export function Roadmap({tasks,selected,edit,choose,go,seed,setSeed}:Props){
 const [detail,details]=useState(()=>typeof window!=='undefined'&&location.hash.endsWith('/code')?selected:'')
 const current=tasks.find(r=>r.id===selected)||tasks[0]
 if(!current)return <p>Добавь этап и выбери раздел алгоритма для разбора.</p>
 const built=(r:RecordItem)=>/^step-(?:[0-9]|1[01])$/.test(r.id)
 const stage=built(current)?Number(current.id.slice(5)):([5,6,7,8,9].indexOf(+current.tag)+1||({10:12,11:7,12:8,13:11} as Record<number,number>)[+current.tag]||0)
 const example=built(current)||stage>0
 const done=tasks.filter(r=>r.status===2).length
 return <><section className="stageNav" aria-label="Этапы проекта">
 <div className="stageList">{tasks.map((r,i)=><button key={r.id} className={r.id===current.id?'selectedStage':''} aria-current={r===current?'step':undefined} title={r.title} onClick={()=>choose(r.id)}><span><i className={'circle c'+r.status}>{r.status===2?<Check size={12}/>:r.status===1?<i/>:null}</i>Этап {i+1}</span><strong>{built(r)&&r.rev===0?labels[+r.id.slice(5)]:r.title}</strong></button>)}</div>
 </section>
 <section className="card lesson"><div className="lessonHeader"><div><h2>{current.title}</h2><span className={'badge task'+current.status}>{statuses.task[current.status]}</span></div><button className="icon" title="Изменить этап" aria-label="Изменить этап" onClick={()=>edit(current)}><Pencil/></button></div>
 {(stage===1||stage===2)&&<div className="tabs roadModes"><button className={detail!==current.id?'on':''} onClick={()=>details('')}>3D-модель</button><button className={detail===current.id?'on':''} onClick={()=>details(current.id)}>Срез и код C++</button></div>}
 {example?(stage===1||stage===2)&&detail!==current.id?<VolumeView key={current.id} world={stage===2} seed={seed}/>:stage===1?<EditableSlice small/>:stage>=6?<div className="roadMore">{stage===7&&<Stream/>}{stage===11&&<Profile/>}<Tour key={current.id} compact={stage!==12} start={[6,5,2,3,4,7,0][stage-6]} go={go}/></div>:<Walk key={current.id} id={stage} seed={seed} setSeed={setSeed}/>:<p className="customText">Чтобы подключить интерактивный разбор, выбери алгоритм в настройках этапа.</p>}</section>
 <div className="dashboard">{example&&stage<12&&<Quiz key={current.id} id={stage}/>}<section className="card panel quiz"><div className="split"><h2><BookOpen/>Проверка этапа</h2><small>Готово {done} из {tasks.length}</small></div><p>{current.body||'В описании этапа можно записать, что нужно проверить.'}</p>{+current.tag>=5&&<button className="textlink" onClick={()=>go(+current.tag)}>Открыть раздел «{titles[+current.tag]}»</button>}</section></div>
 <p className="caption">Фрагменты C++ и HLSL взяты из коммита <a className="textlink" href={repo+'/commit/'+sha} rel="noreferrer" target="_blank">fc4edda</a>. Шаги воспроизводят логику кода на модели в браузере.</p></>
}
