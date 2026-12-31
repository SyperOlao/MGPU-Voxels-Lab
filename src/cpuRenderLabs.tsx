import {useReducer,useState} from 'react'
import {ArrowRight,Cpu,Eye,FileCode2,Gpu,Layers,RotateCcw,Waves} from 'lucide-react'
import {CpuRenderMap} from './cpuRenderMap'
import {advanceRing,cameraView,frameRing,transparentOrder,views,type Culling} from './cpuRenderModel'
import {FramePlayer} from './framePlayer'
import {repo} from './content'
import {worldSha} from './worldStages'

const source=repo+'/blob/'+worldSha+'/MGPU-Voxels/'
const modes=[['bounds','По границам'],['center','По центру'],['all','Без отбора']] as const

export function CullingLab(){
  const [view,choose]=useState(1),[mode,select]=useState<Culling>('bounds')
  const scene=cameraView(views[view].angle,mode)
  const {visible,missed,extra,chunks}=scene
  return <section className="card sg-part">
    <h2><Eye/>Какие чанки попадут в список рисования?</h2>
    <p>Пунктир ограничивает поле зрения камеры на виде сверху. Сначала выбери «По центру». Сравни крайние чанки с теми, которые CPU оставит при проверке по границам.</p>
    <div className="sg-choices" role="group" aria-label="Способ отбора чанков">
      {modes.map(([id,label])=><button key={id} onClick={()=>select(id)} aria-pressed={mode===id}>{label}</button>)}
    </div>
    <div className="cr-scene cr-selection">
      <CpuRenderMap scene={scene} view={view} choose={choose}/>
      <div className="cr-report" aria-live="polite">
        <h3>Список CPU для основной сцены</h3>
        <div className="cr-ids">{chunks.map(c=><span key={c.id} data-selected={c.inView} data-error={c.extra||c.missed}>{c.id}</span>)}</div>
        <p>Выбрано <b>{visible.length}</b> · Отсечено <b>{chunks.length-visible.length}</b></p>
        {mode==='bounds'?<p>CPU оставляет весь чанк, даже если в поле зрения попадает только его край. Видеокарта проверит глубину отдельных фрагментов при рисовании.</p>:
          mode==='center'?<p><b>Пропущены чанки {missed.join(', ')}.</b> Чёрные точки в них за границей обзора. Оранжевая рамка показывает, где исчезнет часть видимого мира.</p>:
          <p><b>Лишние чанки выделены оранжевым.</b> Их {extra.length}. GPU получит дополнительную геометрию, хотя эти участки целиком за краем картинки.</p>}
      </div>
    </div>
    <details>
      <summary>Почему у теней может быть другой список?</summary>
      <p>На карте показан горизонтальный срез. В 3D CPU проверяет объём чанка относительно пирамиды видимости камеры. Дерево за спиной может отбрасывать тень на видимый берег. Движок сохраняет такие объекты для прохода теней, даже если основная камера их не видит.</p>
      <a className="textlink" href={source+'src/Rendering/VoxelRenderer.cpp#L50-L68'} target="_blank" rel="noreferrer"><FileCode2 size={16}/>PrepareObjects</a>
    </details>
  </section>
}

export function MeshVersion(){
  const [edited,change]=useState(false)
  return <div className="cr-version">
    <h3>Что, если блок изменился во время сборки?</h3>
    <p>Рабочий поток взял копию чанка версии 7. Пока он строит меш, попробуй убрать ещё один блок в том же чанке.</p>
    <div className="cr-compare">
      {[false,edited].map((removed,i)=><div key={i}>
        <b>{i?'Мир сейчас':'Данные для сборки'} · v{removed?8:7}</b>
        <div className="cr-blocks" role="img" aria-label={removed?'В верхнем ряду удалён ещё один блок':'Исходная форма чанка'}>
          {['air','grass',removed?'air':'grass','air','air','grass','soil',removed?'grass':'soil','grass','grass'].map((type,n)=>
            <i key={n} data-cell={type}/>)}
        </div>
      </div>)}
    </div>
    <div className="sg-hint">
      <p aria-live="polite">{edited?<><b>Меш устарел.</b> Версии 7 и 8 различаются. CPU отклонит старый результат и запросит сборку по свежим данным.</>:
        <><b>Версии совпадают.</b> Когда загрузка завершится, этот меш можно использовать, если чанк останется тем же.</>}</p>
      <button className="secondary" onClick={()=>change(!edited)}>{edited?'Начать заново':'Убрать блок'}</button>
    </div>
  </div>
}

export function SortLab(){
  const [reverse,turn]=useState(false),[sort,enable]=useState(true)
  const {surfaces,order,correct}=transparentOrder(reverse,sort)
  return <section className="card sg-part">
    <h2><Waves/>Почему CPU меняет порядок рисования воды?</h2>
    <p>Представь две прозрачные поверхности на одном луче взгляда. Вода синяя, брызги белые. Каждая даёт половину нового цвета пикселя. Перейди на другой берег и сравни результат с сортировкой и без неё.</p>
    <div className="sg-row">
      <div className="sg-choices" role="group" aria-label="Положение камеры">
        <button aria-pressed={!reverse} onClick={()=>turn(false)}>Левый берег</button>
        <button aria-pressed={reverse} onClick={()=>turn(true)}>Правый берег</button>
      </div>
      <label className="sg-check"><input type="checkbox" checked={sort} onChange={e=>enable(e.target.checked)}/>Сортировать по глубине</label>
    </div>
    <div className="cr-water">
      <div className="cr-ray" data-reverse={reverse}>
        <div><Eye/><b>Камера</b></div>
        {surfaces.map(s=><div key={s.name}><i style={{background:s.color}}/><b>{s.name}</b><span>{s.depth} м</span></div>)}
        <ArrowRight aria-hidden="true"/>
      </div>
      <div className="cr-pixel" aria-live="polite">
        <div><b>Порядок от CPU</b><p>{order[0].name} → {order[1].name}</p></div>
        <div className="cr-sample" role="img" aria-label={'Цвет поверх песка. Верхний слой — '+order[1].name}>
          {order.map(s=><i key={s.name} style={{background:s.color}}/>)}
        </div>
        <div><b>Цвет на GPU</b><p>{order[1].name} 50% · {order[0].name.toLowerCase()} 25% · песок 25%</p></div>
      </div>
    </div>
    <div className="sg-hint" aria-live="polite"><p>{correct?
      <><b>{sort?'Сначала дальний слой.':'Порядок случайно подошёл.'}</b> Поверхность в 6 м рисуется первой. Ближний слой в 2 м смешивается с готовым цветом последним.</>:
      <><b>Дальний слой перекрыл ближний.</b> Без сортировки брызги всегда рисуются последними, даже когда они за водой. Включи сортировку и проследи, как изменится оттенок.</>}</p></div>
    <details>
      <summary>Какие значения сортирует движок?</summary>
      <p>CPU переводит центры прозрачных граней в координаты камеры и упорядочивает их по глубине от дальних к ближним. Для одинаковой глубины есть дополнительное правило, чтобы порядок оставался стабильным. У пересекающихся граней сортировка по центрам может дать ошибку. В опыте мы упростили форму, цвет и прозрачность слоёв.</p>
      <a className="textlink" href={source+'src/Rendering/VoxelRenderer.cpp#L118-L138'} target="_blank" rel="noreferrer"><FileCode2 size={16}/>Сортировка в PrepareObjects</a>
    </details>
    <a className="textlink sg-more" href="#single-gpu/blend">Изменить прозрачность слоёв на GPU<ArrowRight size={16}/></a>
  </section>
}

const operations=['Загрузить меш','Нарисовать сцену','Подготовить вывод']
const steps=[
  {call:'RecordUploads',cpu:'Запись загрузки',gpu:'Рисует прошлый кадр',written:1,done:0,
    text:'CPU записывает, откуда и куда нужно скопировать готовый меш. Новая геометрия пока не попала в рабочие буферы GPU.'},
  {call:'RecordFrame',cpu:'Запись рисования',gpu:'Рисует прошлый кадр',written:3,done:0,
    text:'CPU указывает буферы и команды рисования. В списке уже есть вся работа для кадра. GPU ещё не получил этот список.'},
  {call:'ExecuteCommandList',cpu:'Отправка списка',gpu:'Завершает прошлый кадр',written:3,done:0,
    text:'CPU отправил список в графическую очередь. Как только предыдущая работа позволит, видеокарта приступит к выполнению команд.'},
  {call:'Present',cpu:'Запрос показа',gpu:'Загрузил меш',written:3,done:1,
    text:'CPU сохранил значение fence для этого набора ресурсов и запросил показ. В нашем примере GPU успел выполнить только загрузку. Система сможет показать кадр после рисования.'},
  {call:'Update',cpu:'Ввод для следующего кадра',gpu:'Нарисовал сцену',written:3,done:2,
    text:'GPU нарисовал сцену из загруженных вершин и индексов. Ему ещё нужно подготовить цвет для буфера окна. CPU уже обрабатывает следующее движение мыши.'},
  {call:'Acquire',cpu:'Проверка ресурсов',gpu:'Закончил список',written:3,done:3,
    text:'Цвет записан в буфер окна. Очередь прошла отметку fence этого списка. CPU может снова использовать связанные с ним данные, даже если монитор ещё не обновился.'}
]

export function CommandsLab(){
  return <FramePlayer title="Когда команды начинают выполняться?" count={steps.length}>{step=>{
    const {call,cpu,gpu,written,done,text}=steps[step]
    return <div className="cr-commands">
      <div className="cr-lanes">
        <div><Cpu/><b>CPU</b><span>{cpu}</span><code>{call}()</code></div>
        <div><Gpu/><b>GPU</b><span>{gpu}</span><strong>Выполнено {done} из {operations.length}</strong></div>
      </div>
      <ol className="cr-list">
        {operations.map((label,i)=>{
          const phase=i<done?'done':step>=2?'queued':i<written?'written':'empty'
          return <li key={label} data-phase={phase}>
            <b>{i+1}. {label}</b>
            <span>{{empty:'Ещё не записано',written:'В списке CPU',queued:'В очереди',done:'Выполнено'}[phase]}</span>
          </li>
        })}
      </ol>
      <p className="cr-caption" aria-live="polite">{text}</p>
      <div className="cr-foot">
        <p className="cr-note">Один из возможных вариантов работы. Для наглядности проходы сцены объединены в одну операцию.</p>
        <a className="textlink" href={source+'SampleApp.cpp#L252-L277'} target="_blank" rel="noreferrer"><FileCode2 size={16}/>SampleApp::Draw</a>
      </div>
    </div>
  }}</FramePlayer>
}

export function ResourcesLab(){
  const [ring,advance]=useReducer(advanceRing,frameRing())
  const {submitted,completed,next,slots,blocked}=ring
  const slot=slots[next]
  return <section className="card sg-part">
    <h2><Layers/>Когда можно перезаписать данные кадра?</h2>
    <p>В каждом наборе хранятся свои параметры камеры и объектов. CPU запоминает для него номер отметки завершения (fence). Когда очередь GPU достигнет этой отметки, набор можно перезаписать.</p>
    <p>Отправь три кадра подряд, затем заверши на GPU первый. Следи за набором A.</p>
    <div className="cr-ring">
      <div className="cr-counters">
        <span><Cpu/>CPU отправил <b>{submitted}</b></span>
        <span><Gpu/>GPU завершил <b>{completed}</b></span>
      </div>
      <div className="cr-slots">
        {slots.map(({name,busy,fence},i)=><div key={name} data-busy={busy} data-next={i===next}>
          <strong>Набор {name}</strong>
          <span>{fence?'Кадр '+fence:'Пусто'}</span>
          <code>{fence?'fence '+fence:'—'}</code>
          <b>{busy?'Занят':'Свободен'}</b>
        </div>)}
      </div>
      <p aria-live="polite">{blocked?
        <><b>Кадр {submitted+1} ждёт набор {slot.name}.</b> Нужна отметка {slot.fence}, а GPU дошёл до {completed}. Заверши кадр {completed+1}, чтобы CPU мог записать новые данные.</>:
        <><b>Кадр {submitted+1} использует набор {slot.name}.</b> {slot.fence?`GPU уже прошёл отметку ${slot.fence}. Теперь можно заменить данные кадра ${slot.fence}.`:'В этом наборе ещё не было данных.'}</>}</p>
    </div>
    <div className="sg-controls cr-controls">
      <button className="primary" disabled={blocked} onClick={()=>advance('submit')}>CPU · Отправить кадр {submitted+1}</button>
      <button className="secondary" disabled={completed===submitted} onClick={()=>advance('finish')}>GPU · Завершить кадр {completed+1}</button>
      <button className="icon" aria-label="Сбросить очередь" onClick={()=>advance('reset')}><RotateCcw size={18}/></button>
    </div>
    <details>
      <summary>Чем эти наборы отличаются от буферов окна?</summary>
      <p>Здесь CPU заполняет входные данные для команд GPU. В буферах окна хранится готовый цвет для показа. В MGPU-Voxels тех и других по три. Для повторной записи входных данных важна отметка завершения работы очереди (fence). В этой модели её значение совпадает с номером кадра, а в движке очередь может получать и другие задания.</p>
      <a className="textlink" href="#buffers">Сравнить с буферами окна<ArrowRight size={16}/></a>
    </details>
  </section>
}
