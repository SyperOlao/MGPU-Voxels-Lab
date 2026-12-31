import {useState} from 'react'
import {ArrowRight,Boxes,Keyboard,RotateCcw,Search} from 'lucide-react'
import {architectureChapters,editStages,editTrace,shortcuts,type ArchitectureChapter} from './architectureModel'
import {attemptsKey,quizzes,terms} from './architecturePractice'
import {ArchitectureInsight} from './architectureInsight'
import {controlReadings,editReadings} from './architectureReadings'
import {CourseDictionary} from './courseDictionary'
import {GpuCourse} from './gpuCourse'
import {Tour,tourTarget} from './guide'
import {Choices} from './lessonView'
import './architecture.css'

type Props={chapter:ArchitectureChapter,path:string,onPath:(path:string)=>void,go:(page:number)=>void}
export function ArchitectureLesson({chapter,path,onPath,go}:Props){
  const {id}=chapter
  return <>
    <GpuCourse chapter={chapter} chapters={architectureChapters} quizzes={quizzes} attemptsKey={attemptsKey}
      previous={{path:'project-map',title:'Схема проекта'}}>
      {'module' in chapter&&<Tour key={id} path={tourTarget(path)?path:id} onPath={onPath} go={go}/>}
      {id==='edit'&&<EditLab/>}
      {id==='controls'&&<Controls/>}
      {id==='terms'&&<div className="sg-lesson">
        <CourseDictionary title="Словарь проекта" placeholder="Например, меш или fence" entries={terms} chapters={architectureChapters}/>
      </div>}
    </GpuCourse>
    {id==='test'&&<div className="sg-lesson"><a className="textlink sg-more" href="#engine">Дальше · Основы движка<ArrowRight size={16}/></a></div>}
  </>
}

const blocks=['','Камень','Воздух','Новый блок']
function Slice({title,version,x}:{title:string,version:number,x:number}){
  return <figure className="arch-slice">
    <figcaption>{title}<b>Версия {version}</b></figcaption>
    <svg viewBox="0 0 276 166" role="img" aria-label={title+'. X = '+x+'. '+blocks[version]+'. Граница чанков между 15 и 16.'}>
      <text x="75" y="16">Чанк A</text><text x="201" y="16">Чанк B</text>
      {Array.from({length:18},(_,i)=>{
        const col=i%6,row=Math.floor(i/6),target=col===x-13&&row===1
        const air=target&&version===2,added=target&&version===3
        return <g key={i} transform={'translate('+(15+42*col)+' '+(26+38*row)+')'}>
          <rect width="36" height="33" rx="4" fill={air?'none':added?'#f39436':col<3?'#6195de':'#50ad9d'}/>
          {!air&&<path d="M1 25H35V29Q35 33 31 33H5Q1 33 1 29Z" fill="#172f5b" opacity=".19"/>}
          {target&&<rect x="-1" y="-1" width="38" height="35" rx="5" stroke="var(--text)" strokeWidth="2.5" strokeDasharray={air?'4 3':undefined} fill="none"/>}
          {row===1&&col===x-12&&version===2&&<path d="M1 2V31" stroke="#ffbf35" strokeWidth="5"/>}
          {row===2&&<text x="18" y="52">{col+13}</text>}
        </g>
      })}
      <path d="M138 4V162" stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="4 4"/>
    </svg>
    <span>X = {x} · {blocks[version]}</span>
  </figure>
}

function EditLab(){
  const [step,seek]=useState(0),[seam,edge]=useState(true),[repeat,again]=useState(false)
  const trace=editTrace(step,seam,repeat)
  const {x,world,stale,published,displayed,chunks}=trace
  const stages=[
    ['Изменился мир',seam?'Удалили крайний блок A. У блока в B открылась грань, отмеченная жёлтым. Пересобрать нужно оба меша.':'Удалили блок внутри A. Открытая грань справа тоже принадлежит A. Чанк B остался без изменений.','click/5'],
    ['Рабочий поток взял снимок',stale?'На снимке версии 2 видна пустая ячейка. Пока CPU строит меш, игрок поставил на её место оранжевый блок. В мире уже версия 3.':'CPU строит поверхность по снимку версии 2. Старый меш ещё можно рисовать. Включи вторую правку и сравни версии.','cpu/2'],
    ['Проверка результата',stale?'Снимок версии 2 устарел. Движок отбрасывает результат и запрашивает новую сборку. На следующем шаге уже будет готов меш версии 3.':'Снимок и мир имеют одну версию. Можно передать готовую геометрию в очередь загрузки.','cpu/5'],
    ['Копирование в память GPU','Меш версии '+world+' передан на загрузку. Пока GPU копирует данные, для рисования доступен прежний меш.','cpu/6'],
    ['Новый меш готов к рисованию','GPU прошёл отметку fence. Версия по-прежнему совпадает, поэтому движок заменил меш. Кадр на экране ещё старый.','frame/1'],
    ['Показ нового кадра',stale?'Кадр построен по версии 3. Игрок увидел оранжевый блок сразу после камня. Промежуточный меш с отверстием не попал на экран.':'Теперь видно отверстие и открытую грань справа. С момента клика до показа успели пройти сборка меша, копирование и рисование.','frame/5']
  ][step]
  return <div className="sg-lesson"><section className="card sg-part arch-lab">
    <h2><Boxes/>Почему удалённый блок ещё виден?</h2>
    <p>Игрок удалил камень. Выбери место правки и пройди шесть шагов. Сравни данные мира слева с последним показанным кадром справа.</p>
    <Choices label="Место правки" options={['Внутри чанка','На стыке']} value={+seam} set={n=>edge(!!n)}/>
    <label className="sg-check"><input type="checkbox" checked={repeat} onChange={e=>{
      again(e.target.checked)
      if(step===0&&e.target.checked)seek(1)
    }}/>Поставить новый блок, пока CPU строит меш</label>
    <div className="arch-pair">
      <Slice title="Мир" version={world} x={x}/><Slice title="На экране" version={displayed} x={x}/>
    </div>
    <div className="arch-state"><span>Чанков для пересборки <b>{chunks}</b></span><span>Активный меш A <b>версия {published}</b></span></div>
    <div className="nodeStrip" role="group" aria-label="Этапы правки">{editStages.map((title,i)=>
      <button key={title} aria-pressed={i===step} onClick={()=>seek(i)}>{i+1}. {title}</button>)}</div>
    <div className="arch-note" aria-live="polite">
      <h3>{stages[0]}</h3><p>{stages[1]}</p>
      <a className="textlink" href={'#architecture/'+stages[2]}>Разобрать этот шаг в коде<ArrowRight size={15}/></a>
    </div>
    <div className="arch-actions">
      <button className="secondary" disabled={!step} onClick={()=>seek(step-1)}>Назад</button>
      {step===editStages.length-1?<button className="primary" onClick={()=>seek(0)}><RotateCcw size={16}/>К началу</button>:
        <button className="primary" onClick={()=>seek(step+1)}>Далее · {editStages[step+1]}<ArrowRight size={16}/></button>}
    </div>
    <small>Номера версий относятся к чанку A. Для наглядности показаны шесть столбцов, один рабочий поток и одна загрузка. Шаги не привязаны к длительности кадра.</small>
    <ArchitectureInsight data={editReadings(trace)[step]}/>
  </section></div>
}

function Controls(){
  const [query,search]=useState('')
  const [gpu,switchGpu]=useState(false),[merge,switchMerge]=useState(true)
  const [record,write]=useState(false),[show,panel]=useState(true)
  const [selected,select]=useState(0)
  const keys=[
    ['G','Сборка',gpu,()=>switchGpu(!gpu)],['F4','Объединение граней',merge,()=>switchMerge(!merge)],
    ['F10','Запись CSV',record,()=>{if(!record)panel(true);write(!record)}],['F11','Панель',show,()=>panel(!show)]
  ] as const
  const filter=(s:string)=>s.toLowerCase().replaceAll('ё','е').replaceAll(' ','')
  const rows=shortcuts.filter(r=>filter(r.join(' ')).includes(filter(query)))
  return <div className="sg-lesson">
    <section className="card sg-part arch-lab">
      <h2><Keyboard/>Что переключают клавиши?</h2>
      <p>Нажми экранные кнопки. Попробуй сменить устройство, сохранив алгоритм, а затем скрой панель во время записи. Эта модель не меняет игру и не создаёт файлы.</p>
      <div className="arch-switches">{keys.map(([key,label,pressed,toggle],i)=>
        <button key={key} aria-pressed={pressed} onClick={()=>{select(i);toggle()}}><kbd>{key}</kbd>{label}</button>)}</div>
      <div className="arch-note" aria-live="polite">
        <h3>Меш на {gpu?'GPU':'CPU'} · {merge?gpu?'Merge':'Greedy':'Culling'}</h3>
        <p>{merge?'Соседние совместимые грани можно объединить.':'Каждая открытая грань даёт свой квадрат.'} В обоих режимах кадр рисует видеокарта.</p>
        <p>Панель {show?'видна':'скрыта'}. {record?'Замеры записываются в CSV.':'Запись выключена.'}</p>
      </div>
      <ArchitectureInsight data={controlReadings(gpu,merge,record,show)[selected]}/>
    </section>
    <section className="card sg-part arch-lab">
      <div className="sg-row"><h2>Клавиши MGPU-Voxels</h2>
        <label className="sg-search"><Search size={17}/><input type="search" aria-label="Найти клавишу или действие" placeholder="Например, F12 или сетка" value={query} onChange={e=>search(e.target.value)}/></label>
      </div>
      <p>Справка для обычного режима с генератором 5. В режиме этапа 6 нет диалога мира и команды сброса сохранённых правок.</p>
      {['Блоки','Мир','Рендер'].map(group=>{
        const items=rows.filter(([g])=>g===group)
        return items.length>0&&<div key={group}><h3>{group}</h3>
          <div className="keys">{items.map(([,key,task])=><div key={key}><kbd>{key}</kbd>{task}</div>)}</div></div>
      })}
      {!rows.length&&<p role="status">Такой клавиши или действия нет. Попробуй часть названия.</p>}
    </section>
  </div>
}
