import {useState} from 'react'
import {ArrowRight,Boxes,Cpu,ExternalLink,FileCode2,Gpu,Timer} from 'lucide-react'
import {repo} from './content'
import {worldSha} from './worldStages'
import {FramePlayer} from './framePlayer'
import {GraphicsCard,Processor} from './singleGpuArt'
import {CpuRenderMap} from './cpuRenderMap'
import {cameraView,frameSchedule,views} from './cpuRenderModel'
import {GpuCourse} from './gpuCourse'
import {cpuPractice} from './renderPractice'
import {CourseDictionary} from './courseDictionary'
import {cpuChapters,type CpuChapter} from './cpuCourseModel'
import {isCpuGroup} from './cpuPaths'
import {CpuWorkshop} from './cpuWorkshop'
import {CommandsLab,CullingLab,MeshVersion,ResourcesLab,SortLab} from './cpuRenderLabs'
import {cpuTerms} from './cpuTerms'
import {quizzes,attemptsKey} from './cpuQuestions'

const source=repo+'/blob/'+worldSha+'/MGPU-Voxels/'
function frameStages(visible:number[]){
  return [
    {
      name:'Ввод',cpu:'Поворачивает камеру',gpu:'Может рисовать прошлый кадр',
      work:'Ты сдвинул мышь. Центральный процессор (CPU) обновляет направление взгляда и собирает данные о камере, свете и объектах для нового кадра.',
      parallel:'Если видеокарта (GPU) занята предыдущим кадром, она закончит его со старым положением камеры. Новый ракурс появится в следующем кадре.',
      caption:<><b>Поверни камеру к лесу или скалам.</b> Каждая клетка на карте — участок мира, или чанк. Пунктир показывает границы поля зрения. Синим отмечены чанки, которые CPU выберет для основной сцены.</>,
      call:'SampleApp::Update',path:'SampleApp.cpp#L226-L239'
    },
    {
      name:'Отбор',cpu:'Проверяет границы чанков',gpu:'Получит отобранные объекты',
      work:'CPU выбирает участки мира в поле зрения камеры. Он записывает параметры камеры и объектов в буферы кадра, а прозрачные грани воды сортирует по глубине.',
      parallel:'Для каждого прохода нужен свой набор объектов. Например, чанк за краем картинки может отбрасывать тень на берег. GPU учтёт его при построении карты теней.',
      caption:<><b>CPU оставил чанки {visible.join(', ')}.</b> Достаточно, чтобы в поле зрения попал хотя бы угол чанка. Какие его треугольники действительно видны, выяснится при рисовании.</>,
      call:'VoxelRenderer::PrepareObjects',path:'src/Rendering/VoxelRenderer.cpp#L50-L68'
    },
    {
      name:'Запись',cpu:'Записывает команды DirectX 12',gpu:'Пока не получил новый список',
      work:'CPU забирает готовые сетки треугольников (меши), записывает команды загрузки, затем команды рисования. Он указывает, какие данные читать и куда писать результат.',
      parallel:'Чтобы нарисовать воду, GPU понадобятся параметры камеры и отсортированные грани. Пока CPU записывает список, GPU может выполнять другие команды.',
      caption:<><b>Поворот камеры меняет список команд.</b> Все 15 чанков уже загружены. Из них CPU отправит на отрисовку основной сцены только {visible.length}. Заново строить поверхность не нужно.</>,
      call:'SampleApp::Draw',path:'SampleApp.cpp#L257-L270'
    },
    {
      name:'Очередь',cpu:'Отправляет список',gpu:'Выполняет команды по порядку',
      work:'ExecuteCommandList передаёт команды в графическую очередь. CPU запоминает номер отметки завершения (fence) и вызывает Present, чтобы поставить кадр в очередь на показ.',
      parallel:'Когда до списка доходит очередь, GPU строит карту теней, рассчитывает освещение и рисует сцену. Вызов Present может произойти ещё до конца рисования.',
      caption:<><b>Отправка и выполнение происходят в разное время.</b> CPU уже может готовить следующий список, пока GPU рисует эту сцену. Сравни оба кадра на шкале в подразделе «Время кадра».</>,
      call:'SampleApp::Draw',path:'SampleApp.cpp#L270-L277'
    },
    {
      name:'Кадр',cpu:'Готовит следующий кадр',gpu:'Завершает текущий кадр',
      work:'CPU снова обрабатывает ввод. Прежде чем записать новые данные поверх старых, он проверяет fence. Если GPU ещё читает этот набор данных, CPU ждёт.',
      parallel:'GPU проверяет глубину и вычисляет цвет пикселей. В конце он переносит цвет в буфер окна. Когда кадр готов, система может показать его на экране.',
      caption:<><b>Готовность важна при повторном использовании памяти.</b> Если для нового кадра есть свободный набор данных, CPU может заполнить его, пока GPU читает предыдущий.</>,
      call:'FrameRing::Acquire',path:'src/Rendering/FrameRing.cpp#L13-L17'
    }
  ]
}

function CameraWalk(){
  const [view,setView]=useState(1)
  const scene=cameraView(views[view].angle)
  const stages=frameStages(scene.visible)
  return <FramePlayer title="От движения мыши до кадра" count={stages.length}>{(step,jump)=>{
    const current=stages[step]
    return <>
      <div className="cr-steps" role="group" aria-label="Этапы кадра">
        {stages.map(({name},i)=><button key={name} aria-pressed={i===step} onClick={()=>jump(i)}><span>{i+1}</span>{name}</button>)}
      </div>
      <div className="cr-scene">
        <CpuRenderMap scene={scene} view={view} choose={i=>{jump(step);setView(i)}}/>
        <div className="cr-roles" aria-live="polite">
          <div><Processor/><div><h3>CPU · {current.cpu}</h3><p>{current.work}</p></div></div>
          <div><GraphicsCard/><div><h3>GPU · {current.gpu}</h3><p>{current.parallel}</p></div></div>
          <a className="textlink" href={source+current.path} target="_blank" rel="noreferrer"><FileCode2 size={16}/>{current.call}<ExternalLink size={14}/></a>
        </div>
      </div>
      <p className="cr-caption">{current.caption}</p>
    </>
  }}</FramePlayer>
}

const cpuLinks=[
  ['Мир и данные',[
    ['Рельеф и климат','roadmap/world-5'],['Пещеры','roadmap/world-6'],['Растительность и руды','roadmap/world-7'],
    ['Палитра блоков','roadmap/world-2'],['Подгрузка','roadmap/world-3'],['LOD и память','roadmap/world-10'],['Сохранения','roadmap/world-9']
  ]],
  ['Сцена и поверхность',[
    ['Камера и сцена','cpu-render/scene'],['Правка блока','architecture/click'],['Открытые грани','greedy/culling'],
    ['Binary Greedy','greedy/binary'],['Течение','roadmap/world-8/flow'],['Водопады','cpu-render/water'],['Снег','roadmap/world-8/snow']
  ]],
  ['Подготовка и передача кадра',[
    ['Фоновые задачи','cpu-render/workers'],['Подготовка DX12','cpu-render/prepare'],['Ресурсы кадра','cpu-render/resources'],
    ['Выбор адаптеров','cpu-render/prepare/devices'],['Распределение работы','dual-gpu/cpu'],['Балансировка','dual-gpu/balance'],
    ['Прогноз нагрузки','dual-gpu/unseen'],['Синхронизация','dual-gpu/sync'],['Замеры','profiling']
  ]]
] as const

function CpuIndex(){
  return <section className="card sg-part">
    <h2><Cpu/>Алгоритмы CPU в проекте</h2>
    {cpuLinks.map(([label,links])=><div key={label}>
      <h3>{label}</h3>
      <div className="renderPicks">{links.map(([name,path])=><a href={'#'+path} key={path}>{name}</a>)}</div>
    </div>)}
  </section>
}

function MeshWork(){
  const [gpu,setGpu]=useState(false)
  return <section className="card sg-part">
    <h2><Boxes/>Что меняется, если убрать блок?</h2>
    <p>При повороте камеры можно снова использовать готовую поверхность чанка. Если убрать блок, откроются новые грани. Для них нужно перестроить <b>меш</b> — сетку треугольников. Выбери, кто её соберёт.</p>
    <div className="sg-choices" role="group" aria-label="Где собрать меш">
      <button aria-pressed={!gpu} onClick={()=>setGpu(false)}><Cpu size={16}/>Меш на CPU</button>
      <button aria-pressed={gpu} onClick={()=>setGpu(true)}><Gpu size={16}/>Меш на GPU</button>
    </div>
    <ol className="cr-mesh" aria-live="polite">
      <li><h3>1. Главный поток CPU</h3>
        <p>По клику находит блок лучом из камеры, меняет мир и отмечает чанки, у которых изменилась поверхность.</p>
      </li>
      <li><h3>{gpu?'2. CPU готовит блоки':'2. Рабочий поток CPU'}</h3>
        <p>{gpu?'Собирает блоки чанка и слой соседей. Записывает команду запуска вычислительного шейдера — программы для GPU.':
          'В фоне находит открытые грани и объединяет их. Главный поток проверяет версию чанка и готовит загрузку вершин и индексов на GPU.'}</p>
      </li>
      <li><h3>{gpu?'3. GPU строит поверхность':'3. GPU загружает меш'}</h3>
        <p>{gpu?'Шейдер проверяет соседей, объединяет видимые грани и записывает прямоугольники и параметры рисования в буферы.':
          'По командам CPU копирует готовые вершины и индексы в буферы. Из каждых трёх индексов при рисовании получится треугольник.'}</p>
      </li>
    </ol>
    <div className="sg-hint">
      <p><b>В обоих режимах</b> CPU проверяет, что GPU закончил работу с новым мешем и чанк с тех пор не изменился. Тогда меш можно использовать в следующих кадрах. Пиксели по-прежнему рисует GPU.</p>
      <a className="textlink" href={gpu?'#architecture/gpu':'#architecture/cpu'}>Разобрать сборку<ArrowRight size={16}/></a>
    </div>
    {!gpu&&<MeshVersion/>}
  </section>
}

const presets=[
  {label:'CPU дольше',update:4,record:8,gpu:6},
  {label:'Поровну',update:3,record:5,gpu:8},
  {label:'GPU дольше',update:1,record:3,gpu:12}
]
const costs=[
  {key:'update',name:'CPU · Обновление мира',min:1,max:8},
  {key:'record',name:'CPU · Отбор и запись',min:3,max:12},
  {key:'gpu',name:'GPU · Рисование',min:4,max:16}
] as const

function Timing(){
  const [times,setTimes]=useState(presets[0])
  const {update,record,gpu}=times,cpu=update+record
  const {frames,duration}=frameSchedule(update,record,gpu)
  const span=(start:number,end:number)=>({left:start/duration*100+'%',width:(end-start)/duration*100+'%'})
  const [first,,,last]=frames
  return <section className="card sg-part">
    <h2><Timer/>Кто кого ждёт при подготовке кадра?</h2>
    <p>Пока GPU рисует кадр 1, CPU может обновлять мир для кадра 2. Но перед записью данных камеры и объектов процессор проверяет, свободна ли нужная память. У движка три набора данных. Кадр 4 снова использует набор кадра 1.</p>
    <div className="sg-choices" role="group" aria-label="Примеры нагрузки">
      {presets.map(p=><button key={p.label} aria-pressed={costs.every(c=>times[c.key]===p[c.key])}
        onClick={()=>setTimes(p)}>{p.label}</button>)}
    </div>
    <div className="cr-costs">
      {costs.map(({key,name,min,max})=><label key={key}>{name}<b>{times[key]} мс</b>
        <input type="range" min={min} max={max} value={times[key]} aria-label={name} aria-valuetext={times[key]+' мс'}
          onChange={e=>setTimes({...times,[key]:+e.target.value})}/>
      </label>)}
    </div>
    <div className="cr-timeline" role="img" aria-label={frames.map(f=>
      `Кадр ${f.id}. Обновление с ${f.start} до ${f.acquire} мс, запись с ${f.record} до ${f.submit} мс, GPU с ${f.gpuStart} до ${f.finish} мс.`).join(' ')}>
      <b>CPU</b><div>{frames.map(f=><div key={f.id}>
        <span className="cr-update" style={span(f.start,f.acquire)} title={`Кадр ${f.id} · Обновление ${f.start}–${f.acquire} мс`}/>
        {f.cpuWait>0&&<i style={span(f.acquire,f.record)} title={`Ожидание GPU · ${f.cpuWait} мс`}/>}
        <span style={span(f.record,f.submit)} title={`Кадр ${f.id} · Отбор и запись ${f.record}–${f.submit} мс`}>{f.id}</span>
      </div>)}</div>
      <b>GPU</b><div>{frames.map(f=><div key={f.id}>
        {f.gpuWait>0&&<i style={span(f.gpuStart-f.gpuWait,f.gpuStart)} title={`Ожидание CPU · ${f.gpuWait} мс`}/>}
        <span style={span(f.gpuStart,f.finish)} title={`Кадр ${f.id} · Рисование ${f.gpuStart}–${f.finish} мс`}>{f.id}</span>
      </div>)}</div>
      <div className="cr-scale">{[0,1,2,3,4].map(n=><span key={n}>{(duration*n/4).toLocaleString('ru-RU')}</span>)}</div>
    </div>
    <div className="cr-key"><span>Обновление мира</span><span>Отбор и запись</span><span>Рисование</span><span>Ожидание</span></div>
    <p className="cr-note">На шкале — миллисекунды, на полосах — номера кадров. Это учебная модель с заданными вручную временами без задержек показа.</p>
    <div className="cr-stats" aria-live="polite">
      <div>Первый кадр<b>{first.finish} мс</b></div>
      <div>Интервал между кадрами<b>{Math.max(cpu,gpu)} мс</b></div>
      <div>Темп после разгона<b>≈ {Math.round(1000/Math.max(cpu,gpu))} FPS</b></div>
    </div>
    <div className="sg-hint" aria-live="polite">
      <p><b>CPU тратит {update} + {record} = {cpu} мс на работу, GPU — {gpu} мс.</b>{' '}
        {cpu>gpu?`Между кадрами видеокарта ждёт команды по ${cpu-gpu} мс. Сократи время ${record>3?'записи команд':'обновления мира'} и проследи за промежутками на полосе GPU.`:
          gpu>cpu?`Команды для кадра 2 готовы на отметке ${frames[1].submit} мс, а GPU занят кадром 1 до ${first.finish} мс.`:
          'Как только GPU заканчивает кадр, CPU отдаёт ему следующий список команд.'}{' '}
        {last.cpuWait>0?`В кадре 4 CPU обновил мир к отметке ${last.acquire} мс и ждёт ещё ${last.cpuWait} мс, пока GPU освободит данные кадра 1.`:
          `К моменту проверки в кадре 4 (${last.acquire} мс) GPU уже освободил данные кадра 1 (${first.finish} мс). CPU сразу начинает запись.`}
      </p>
    </div>
    <details>
      <summary>Почему первый кадр занимает больше времени?</summary>
      <p>Сначала CPU тратит {cpu} мс на подготовку и только потом GPU начинает рисовать. На первый кадр уходит {cpu} + {gpu} = {first.finish} мс. Дальше этапы разных кадров перекрываются. При постоянной нагрузке темп задаёт более длинный этап. Получается 1000 / {Math.max(cpu,gpu)} ≈ {Math.round(1000/Math.max(cpu,gpu))} кадров в секунду.</p>
    </details>
    <details>
      <summary>Как процессор узнаёт, что память свободна?</summary>
      <p>После отправки команд CPU сохраняет номер отметки завершения (fence) для этого набора данных. Когда графическая очередь доходит до отметки, данные можно перезаписать. Если отметки ещё нет, <a className="textlink" href={source+'src/Rendering/FrameRing.cpp#L13-L17'} target="_blank" rel="noreferrer">FrameRing::Acquire<ExternalLink size={14}/></a> ждёт. Выбери «GPU дольше», чтобы увидеть ожидание на полосе CPU.</p>
    </details>
    <a className="textlink sg-more" href="#profiling">Открыть замеры MGPU-Voxels<ArrowRight size={16}/></a>
  </section>
}

export function CpuRenderLesson({chapter,selected}:{chapter:CpuChapter,selected?:string}){
  const {id}=chapter
  return <>
    <GpuCourse chapter={chapter} chapters={cpuChapters} quizzes={quizzes} attemptsKey={attemptsKey}
      practice={cpuPractice(chapter,selected)}
      previous={{path:'engine',title:'Основы движка'}}>
      {id!=='test'&&<div className="sg-lesson cr-lesson">
        {id==='frame'&&<><CameraWalk/><CpuIndex/></>}
        {id==='culling'&&<CullingLab/>}
        {id==='mesh'&&<MeshWork/>}
        {id==='sort'&&<SortLab/>}
        {id==='commands'&&<CommandsLab/>}
        {id==='resources'&&<ResourcesLab/>}
        {id==='time'&&<Timing/>}
        {isCpuGroup(id)&&<CpuWorkshop group={id} selected={selected}/>}
        {id==='terms'&&<CourseDictionary title="Словарь CPU" placeholder="Например, поток или fence" entries={cpuTerms} chapters={cpuChapters}/>}
      </div>}
    </GpuCourse>
    {id==='test'&&<div className="sg-lesson">
      <a className="textlink sg-more" href="#single-gpu">Как GPU превращает треугольники в пиксели<ArrowRight size={16}/></a>
      <a className="textlink sg-more" href="#dual-gpu/cpu">Как CPU распределяет работу между двумя GPU<ArrowRight size={16}/></a>
    </div>}
  </>
}
