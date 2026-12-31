import {useMemo,useState} from 'react'
import {ArrowDown,ArrowRight,ArrowRightLeft,Clock3,ExternalLink,GitFork,HardDrive,Layers,Monitor as Display,Plus,Timer} from 'lucide-react'
import {GraphicsCard,Landscape,Monitor,Processor} from './singleGpuArt'
import {Picture} from './bufferPicture'
import {exchange,type Layout} from './dualBufferModel'
import {linkBudget,syncState,syncSteps} from './dualCourseModel'
import {FramePlayer} from './framePlayer'

const docs='https://learn.microsoft.com/en-us/windows/win32/'
const concepts=docs+'direct3d12/'
const sample='https://learn.microsoft.com/en-us/samples/microsoft/directx-graphics-samples/d3d12-heterogeneous-multiadapter-sample-win32/'
const number=(n:number)=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})

function Source({href,label}:{href:string,label:string}){
  return <a className="textlink" href={href} target="_blank" rel="noreferrer">{label}<ExternalLink size={14}/></a>
}

function Devices(){
  const [dual,setDual]=useState(true),[node,select]=useState(0)
  const captions=[
    <><b>CPU — центральный процессор.</b> Программа фиксирует положение камеры и объектов для одного кадра. {dual?'Она записывает два списка команд и отправляет их в разные очереди. Обе карты могут начать работу независимо.':'Она отправляет команды только на GPU 2. Сравни со схемой «Две карты».'}</>,
    <><b>GPU 1 помогает рисовать.</b> Она превращает треугольники в цветные точки слева. Затем копирует эту часть в общую память и сообщает, что её можно забрать. Собственное окно ей не нужно.</>,
    <><b>GPU 2 обслуживает окно.</b> {dual?'Она рисует правую часть, дожидается левой и собирает кадр.':'Она рисует весь кадр самостоятельно. Передача с другой карты не нужна.'} Готовая картинка попадает в один из буферов окна.</>,
    <><b>На экране один кадр.</b> Когда команды поставлены в очередь, программа вызывает <code>Present</code> и запрашивает показ. Момент появления картинки зависит и от очереди показа, и от обновления монитора.</>
  ]
  return <section className="card">
    <div className="sg-bar">
      <h2><GitFork/>Как получается один кадр?</h2>
      <div className="sg-choices dc-count" role="group" aria-label="Сколько карт рисует">
        <button aria-pressed={!dual} onClick={()=>{setDual(false);if(node===1)select(2)}}>Одна карта</button>
        <button aria-pressed={dual} onClick={()=>setDual(true)}>Две карты</button>
      </div>
    </div>
    <div className="dc-machine" data-dual={dual} role="group" aria-label="Выбери устройство на схеме">
      <button className="dc-cpu" aria-pressed={node===0} onClick={()=>select(0)}>
        <Processor/><strong>CPU</strong><span>{dual?'Две очереди':'Одна очередь'}</span>
      </button>
      <svg className="dc-branch" viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">
        {dual&&<path d="M0 100H40V45H96M81 36L96 45L81 54" stroke="var(--blue)"/>}
        <path d="M0 100H40V155H96M81 146L96 155L81 164" stroke="var(--success)"/>
      </svg>
      {[1,2].map(n=><button key={n} className={'dc-card '+(n===1?'dg-one':'dg-two')} disabled={n===1&&!dual}
        aria-pressed={node===n} onClick={()=>select(n)}>
        <GraphicsCard/>
        <div className="dg-picture">{(dual||n===2)&&<div style={{clipPath:dual?(n===1?'inset(0 50% 0 0)':'inset(0 0 0 50%)'):'none'}}><Landscape frame={2}/></div>}</div>
        <strong>GPU {n}</strong>
        <span>{dual?(n===1?'Левая часть':'Правая часть'):(n===1?'Простаивает':'Весь кадр')}</span>
      </button>)}
      <div className="dc-copy">{dual?<><ArrowDown size={18}/>Передача цвета</>:'Без передачи'}</div>
      <svg className="dc-join" viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 155H50V100H96M81 91L96 100L81 109" stroke="var(--success)"/>
      </svg>
      <button className="dc-display" aria-pressed={node===3} onClick={()=>select(3)}>
        <Monitor frame={2}/><strong>Монитор</strong><span>Вывод с GPU 2</span>
      </button>
    </div>
    <div className="dg-intro">
      <p aria-live="polite">{captions[node]}</p>
      <small>Нажми на устройство на схеме. Переключи число карт и проследи, куда уходит левая часть картинки.</small>
    </div>
  </section>
}

function LocalMemory(){
  const [common,setCommon]=useState(3)
  return <section className="card sg-part">
    <h2><HardDrive/>Куда уходят гигабайты?</h2>
    <p>У двух дискретных карт в этом примере по 8 ГБ собственной видеопамяти (VRAM). Чтобы рисовать один мир, обе загружают одинаковые модели и текстуры. Меняй размер этих данных и смотри, сколько места останется для других задач.</p>
    <label className="dc-slider">Одна копия
      <input type="range" min={1} max={8} value={common} onChange={e=>setCommon(+e.target.value)} aria-valuetext={common+' ГБ'}/>
      <b>{common} ГБ</b>
    </label>
    <div className="dc-memory">
      {[1,2].map(n=><div key={n} className={n===1?'dg-one':'dg-two'}>
        <strong>GPU {n}</strong>
        <div aria-hidden="true">{Array.from({length:8},(_,i)=><i key={i} data-used={i<common}/>)}</div>
        <span>Свободно {8-common} ГБ</span>
      </div>)}
    </div>
    <div className="sg-hint"><p aria-live="polite">Две копии занимают <b>{common*2} ГБ</b>. На каждой карте осталось <b>{8-common} ГБ</b>. {common===8?'Для буферов кадра места уже нет. Уменьши размер текстур.':'Память на второй карте сама по себе не увеличивает объём первой.'}</p></div>
    <details>
      <summary>Как DirectX 12 видит две карты?</summary>
      <p>Адаптер — так система представляет графическое оборудование программе. Для двух независимых адаптеров приложение создаёт два устройства Direct3D 12. У каждого свои ресурсы и очереди команд. Если драйвер объединяет адаптеры в группу, одно устройство может содержать несколько узлов. Это другой вариант работы.</p>
      <p>В наших опытах программа явно делит работу. Она проверяет поддержку обмена, открывает совместимый общий ресурс на обоих устройствах и согласует доступ к нему. Если подходящей пары нет, можно оставить рендер на одной карте.</p>
      <div className="dc-sources"><Source href={concepts+'multi-engine'} label="Microsoft Learn · Несколько адаптеров"/><Source href={concepts+'shared-heaps'} label="Общая память"/></div>
    </details>
  </section>
}

export function Basics(){
  return <div className="sg-lesson dg-lesson">
    <Devices/>
    <section className="card sg-part">
      <h2><Display/>Что именно рисует карта?</h2>
      <p>Кадр — одна картинка из множества пикселей. Для неё программа передаёт видеокарте (GPU) форму объектов, материалы и положение камеры. Карта определяет, какие треугольники попали в каждый пиксель, проверяет, что ближе, и вычисляет цвет. Результат хранится в памяти до показа.</p>
      <p>На схеме выше программа делит экран между двумя картами. Это один из способов. Второй карте также можно поручить целый следующий кадр или отдельный эффект. Выигрыш зависит от того, сколько работы можно выполнять одновременно и сколько придётся передать.</p>
      <div className="sg-hint"><p><b>В лаборатории</b> можно пройти все опыты в браузере с одной картой. В примере MGPU-SFR действительно работают две видеокарты. В снимке MGPU-Voxels рендер работает на одной. Подраздел про чанки показывает, как его можно расширить.</p></div>
    </section>
    <LocalMemory/>
  </div>
}

const methods=[
  {
    label:'Экран · SFR',left:'Левая область',right:'Правая область',output:'Склейка',
    title:'Один кадр по частям',
    body:'При Split Frame Rendering (SFR) каждая карта отвечает за свою область изображения. Для простой склейки достаточно передать цвет левой части. Проверка видимости уже прошла внутри каждой области.',
    limit:'Половина экрана с лесом может потребовать больше вычислений, чем половина с небом. Если фильтр читает соседние пиксели, на границе ему понадобятся и данные другой карты.'
  },
  {
    label:'Объекты',left:'Только куб',right:'Только пейзаж',output:'Сравнение глубин',
    title:'Один взгляд на разные объекты',
    body:'Обе карты работают со всем экраном, но получают разные объекты. Куб находится за ёлкой. В точках пересечения GPU 2 выбирает цвет ближайшей поверхности по глубине обеих карт.',
    limit:'Даже маленький куб может потребовать передачи большой картинки с пустыми местами. Для прозрачных объектов одной ближайшей глубины недостаточно.'
  },
  {
    label:'Кадры · AFR',left:'',right:'',output:'',
    title:'Каждая карта рисует целый кадр',
    body:'При Alternate Frame Rendering (AFR) GPU 1 берёт нечётные кадры, GPU 2 — чётные. На экране они должны сменять друг друга по порядку. Если окно на GPU 2, с GPU 1 передаём целые кадры.',
    limit:'Кадр 2 может быть готов раньше кадра 1 и ожидать показа. Если для сглаживания нужны данные предыдущего кадра, они могут остаться на другой карте.'
  },
  {
    label:'Этапы',left:'Исходная сцена',right:'Размытие',output:'Показ результата',
    title:'Одна карта рисует, другая обрабатывает',
    body:'GPU 1 рисует всю сцену и передаёт изображение GPU 2. Вторая карта размывает картинку и выводит её. Пока она обрабатывает этот кадр, первая может готовить следующий в другом буфере.',
    limit:'Размытие зависит от готового изображения. Для одного кадра время рисования, передачи и фильтра складывается. Выигрыш возможен за счёт одновременной работы над разными кадрами.'
  }
]

export function Methods(){
  const [mode,choose]=useState(0)
  const method=methods[mode]
  const pair=useMemo(()=>exchange(mode===1?{mode:'objects',sendDepth:true}:{mode:'screen',share:50},true),[mode])
  return <div className="sg-lesson dg-lesson">
    <section className="card sg-part">
      <h2><Layers/>Какую работу отдать второй карте?</h2>
      <div className="sg-choices dc-modes" role="group" aria-label="Способ разделения">
        {methods.map(({label},i)=><button key={label} aria-pressed={mode===i} onClick={()=>choose(i)}>{label}</button>)}
      </div>
      {mode===2?<div className="dg-film">
        {[1,2,3,4].map(n=><div className={n%2?'dg-one':'dg-two'} key={n}>
          <strong>GPU {n%2?1:2}</strong><Landscape frame={n}/><span>Кадр {n}</span>
        </div>)}
      </div>:<div className="dc-compare">
        <div className="dg-one"><strong>GPU 1</strong><div className="dg-picture"><Picture frame={mode===3?pair.result:pair.first}/></div>{method.left}</div>
        {mode===3?<ArrowRight/>:<Plus/>}
        <div className="dg-two"><strong>GPU 2</strong><div className={'dg-picture'+(mode===3?' dc-blur':'')}><Picture frame={mode===3?pair.result:pair.second}/></div>{method.right}</div>
        <ArrowRight/>
        <div><strong>Кадр</strong><div className={'dg-picture'+(mode===3?' dc-blur':'')}><Picture frame={pair.result}/></div>{method.output}</div>
      </div>}
      <div className="dc-explain" aria-live="polite"><h3>{method.title}</h3><p>{method.body}</p></div>
      <div className="sg-hint"><p><b>Что может помешать?</b> {method.limit}</p></div>
      {mode===3&&<div className="dc-sources"><Source href={sample} label="Пример Microsoft с размытием на второй GPU"/></div>}
    </section>
    <section className="card sg-part">
      <h2><Clock3/>Почему одинаковый FPS ощущается по-разному?</h2>
      <p>FPS показывает, сколько кадров сменяется за секунду. Посмотри на моменты показа пяти кадров за четыре промежутка. В обоих рядах от первого до пятого прошло 64 мс.</p>
      <div className="dc-pacing">
        {[[0,16,32,48,64],[0,6,32,38,64]].map((times,row)=><div key={row}>
          <strong>{row?'Рывки':'Ровно'}</strong>
          <div>{times.map(t=><span key={t} style={{left:t/64*100+'%'}}>{t}</span>)}</div>
          <span>мс</span>
        </div>)}
      </div>
      <p>В первом ряду между кадрами всегда 16 мс. Во втором чередуются 6 и 26 мс. Средняя частота одна и та же, но длинные паузы заметны в движении. При чередовании кадров важно следить и за этими интервалами.</p>
    </section>
  </div>
}

const syncMessages=[
  'Обе карты рисуют кадр 42. В общей области ещё лежит левая часть кадра 41. Прошлое чтение завершено, поэтому GPU 1 может записать новые данные.',
  'GPU 1 скопировала левую часть кадра 42 в общую область. Пиксели уже на месте, но подтверждения для GPU 2 пока нет.',
  'GPU 1 выполнила Signal(ready, 42). Счётчик готовности достиг 42. Ожидание Wait(ready, 42) на GPU 2 больше не задерживает чтение.',
  'GPU 2 копирует левую часть в свой буфер. Правая уже готова. До подтверждения конца чтения общую область нужно сохранить.',
  'GPU 2 закончила копирование и выполнила Signal(free, 42). В её локальном буфере собран кадр 42. Область обмена снова свободна.',
  'GPU 1 дождалась Wait(free, 42) и записала часть кадра 43. GPU 2 сохранила свою копию кадра 42. Сравни положение куба в двух буферах.'
]

function SyncFrame({left,right=false}:{left:number|null,right?:boolean}){
  // Pose 4 puts the entire cube beyond the cut. Pose 3 straddles it by one pixel.
  return <div className="dg-picture">
    {right&&<div style={{clipPath:left===null?'inset(0 0 0 50%)':'none'}}><Landscape frame={2}/></div>}
    {left!==null&&<div style={{clipPath:'inset(0 50% 0 0)'}}><Landscape frame={left===43?4:left-40}/></div>}
  </div>
}

export function SyncLab(){
  const [mode,choose]=useState(0)
  return <div className="sg-lesson dg-lesson">
    <section className="card sg-part">
      <h2><ArrowRightLeft/>Когда можно читать, а когда писать?</h2>
      <p>Очередь задаёт порядок команд на одной карте. Две очереди могут продвигаться с разной скоростью. Для обмена используем два счётчика выполнения (fence). Первый подтверждает запись, второй — окончание чтения. Числа в опыте совпадают с номерами кадров.</p>
      <div className="sg-choices dc-modes" role="group" aria-label="Как согласовать доступ">
        {['Оба ожидания','Без ожидания записи','Без ожидания чтения'].map((name,i)=>
          <button key={i} aria-pressed={mode===i} onClick={()=>choose(i)}>{name}</button>)}
      </div>
      <p>{['Пройди шесть шагов, затем отключи одно из ожиданий. Следи за оранжевым кубом.',
        'GPU 2 читает общую область слишком рано. В этом примере ей достанется старое положение куба.',
        'GPU 1 перезаписывает область до того, как GPU 2 забрала её содержимое. Перейди к шагу «Чтение».'][mode]}</p>
    </section>
    <FramePlayer key={mode} title="Обмен кадром 42" count={syncSteps.length}>
      {(step,jump)=>{
        const {ready,free,shared,received}=syncState(step,mode!==1,mode!==2)
        const wrong=received!==null&&received!==42
        return <>
          <div className="dg-steps" role="group" aria-label="Шаги обмена">
            {syncSteps.map((label,i)=><button key={label} aria-pressed={step===i} onClick={()=>jump(i)}><span>{i+1}</span>{label}</button>)}
          </div>
          <div className="dc-sync">
            <div><h3>Общая область</h3><SyncFrame left={shared}/><span>Слева кадр {shared}</span></div>
            <div className="dc-fences">
              <div data-ready={ready>=42}><strong>ready = {ready}</strong><span>GPU 1 → GPU 2</span>{mode===1?'Читаем без Wait':ready>=42?'Можно читать':'Ждём запись'}</div>
              <div data-ready={free>=42}><strong>free = {free}</strong><span>GPU 2 → GPU 1</span>{mode===2?'Пишем без Wait':free>=42?'Можно писать 43':'Ждём чтение 42'}</div>
            </div>
            <div><h3>Буфер GPU 2</h3><SyncFrame left={received} right/>
              <span>{received===null?'Справа кадр 42':wrong?'Слева '+received+', справа 42':'Целый кадр 42'}</span>
            </div>
          </div>
          <div className={'sg-caption'+(wrong?' dc-error':'')} aria-live="polite">
            {wrong?<p><b>Кадры смешались.</b> {received===41?
              'GPU 2 забрала старую левую часть до сигнала ready. Куб отстаёт на один кадр. Поздний сигнал уже не обновит сделанную копию.':
              'GPU 1 успела записать левую часть кадра 43 до чтения кадра 42. В новом кадре куб уже справа, а справа в старом его ещё нет. Он пропал.'}
              {' '}Это один из возможных исходов гонки. Верни оба ожидания и сравни результат.</p>:<p>{syncMessages[step]}</p>}
          </div>
        </>
      }}
    </FramePlayer>
    <section className="card sg-part">
      <h2><Layers/>Чем отличается барьер от ожидания?</h2>
      <p><b>Переход состояния ресурса</b> подготавливает текстуру к следующей операции. Например, после рисования из неё нужно скопировать пиксели. В классической схеме Direct3D 12 приложение переводит текстуру из <code>RENDER_TARGET</code> в <code>COPY_SOURCE</code> с помощью барьера.</p>
      <p><b>Signal и Wait</b> задают порядок работы разных очередей. Команда ожидания на GPU задерживает следующие операции в своей очереди, а CPU может продолжить работу. Копирование, переходы состояния и подтверждения выполняют разные задачи.</p>
      <div className="sg-hint"><p>Здесь одна общая область и два сигнала. В MGPU-SFR программа отдельно проверяет завершение работы с ресурсом кадра перед повторным использованием. Пара ready и free показана в предлагаемой схеме для чанков.</p></div>
      <div className="dc-sources"><Source href={docs+'api/d3d12/nf-d3d12-id3d12commandqueue-wait'} label="Microsoft Learn · Wait"/>
        <Source href={concepts+'user-mode-heap-synchronization'} label="Очереди и fence"/>
        <Source href={concepts+'using-resource-barriers-to-synchronize-resource-states-in-direct3d-12'} label="Барьеры"/></div>
    </section>
  </div>
}

const resolutions=[[1920,1080],[2560,1440],[3840,2160]]
export function Bandwidth(){
  const [size,resize]=useState(2),[fps,setFps]=useState(60)
  const [gbps,setGbps]=useState(4),[objects,setObjects]=useState(true)
  const [w,h]=resolutions[size]
  const layout:Layout=objects?{mode:'objects',sendDepth:true}:{mode:'screen',share:50}
  const {bytes,ms,required,frameMs,utilization}=linkBudget(layout,w,h,fps,gbps)
  return <section className="card sg-part">
    <h2><Timer/>Успеет ли карта передать данные?</h2>
    <p>Теперь проверим только канал обмена. Пусть в секунду по нему можно передать {gbps} ГБ полезных данных. Выбери размер кадра, частоту и формат. Прикинь, хватит ли времени на одну передачу между картами.</p>
    <div className="dc-settings">
      <label>Разрешение<select value={size} onChange={e=>resize(+e.target.value)}>
        {resolutions.map(([x,y],i)=><option value={i} key={x}>{x} × {y}</option>)}
      </select></label>
      <label>Частота<select value={fps} onChange={e=>setFps(+e.target.value)}>
        {[30,60,120,144].map(n=><option value={n} key={n}>{n} кадров/с</option>)}
      </select></label>
      <label>Передаём<select value={Number(objects)} onChange={e=>setObjects(e.target.value==='1')}>
        <option value="0">Цвет половины кадра</option>
        <option value="1">Весь цвет и глубину</option>
      </select></label>
    </div>
    <label className="dc-slider">Скорость обмена
      <input type="range" min={1} max={16} value={gbps} aria-valuetext={gbps+' ГБ/с'} onChange={e=>setGbps(+e.target.value)}/>
      <b>{gbps} ГБ/с</b>
    </label>
    <div className="dc-budget">
      <div><span>Между кадрами</span><div><i style={{width:100/Math.max(1,utilization)+'%'}}/></div><b>{number(frameMs)} мс</b></div>
      <div><span>Одна передача</span><div><i data-over={utilization>1} style={{width:100*Math.min(1,utilization)+'%'}}/></div><b>{number(ms)} мс</b></div>
    </div>
    <div className="sg-hint"><p aria-live="polite">
      <b>{utilization>1?'Канал не успевает.':'По объёму данных канал справляется.'}</b> {number(bytes/1e6)} МБ × {fps} кадров/с ≈ {number(required)} ГБ/с. Это {number(100*utilization)}% доступной скорости. {utilization>1?'Уменьши разрешение или частоту.':'Рисование и сборка тоже занимают время, поэтому целевой FPS ещё не гарантирован.'}
    </p></div>
    <details>
      <summary>Как проверить расчёт и измерить выигрыш?</summary>
      <p>Передаём {objects?'цвет и глубину по 4 байта на каждую точку':'только цвет по 4 байта на точку для половины экрана'}. Получается {objects?w:w/2} × {h} × {objects?8:4} = {number(bytes)} байт. Делим на скорость в байтах в секунду и умножаем на 1000, чтобы получить миллисекунды.</p>
      <p>Это оценка без накладных расходов. 1 ГБ = 1000 МБ. Указана условная полезная скорость всего пути. Реальное время зависит от подключения карт, в том числе PCIe, формата ресурса, выравнивания строк и числа копий.</p>
      <p>Для сравнения с одной картой зафиксируй камеру, разрешение и качество. Сначала сравни изображения. Затем после прогрева замерь серию кадров, отдельно отметь работу CPU, отрисовку, копии и ожидания на каждой очереди. Сравни медиану и время самых медленных кадров. Если CPU уже задаёт темп, ускорение одного прохода GPU может не изменить FPS.</p>
    </details>
  </section>
}
