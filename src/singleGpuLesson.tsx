import {useState,type KeyboardEvent} from 'react'
import {ArrowRight,ArrowRightLeft,ChevronRight,RotateCcw,Scan,Layers,Box,MonitorPlay,Columns2} from 'lucide-react'
import {FramePlayer} from './framePlayer'
import {Processor,GraphicsCard,BufferLayers,Monitor,Landscape} from './singleGpuArt'
import {displayState,drawPixels,facePixels,height,overlap,width} from './singleGpuModel'
import {IslandLab,FilterLab,BlendLab,TimingLab,WaveLab} from './singleGpuLabs'
import {Terms} from './singleGpuTerms'
import {CameraLab,VertexLab,SampleLab} from './singleFundamentalLabs'
import {EffectLesson} from './effectLesson'
import {ShadingLesson} from './shadingLesson'
import {GpuCourse} from './gpuCourse'
import {singlePractice} from './renderPractice'
import {BufferLesson} from './bufferLesson'
import {singleChapters,type SingleChapter} from './singleCourseModel'
import {quizzes,attemptsKey} from './singleQuestions'

const stages=[
  {image:Processor,name:'Процессор',verb:'Даёт команды',text:<>
    Ты повернул камеру к реке. <b>Центральный процессор (CPU)</b> обновляет положение камеры, выбирает объекты и записывает команды. Например, взять модель дерева, использовать текстуру коры и нарисовать ствол. Затем CPU отправляет список в очередь видеокарты.
  </>},
  {image:GraphicsCard,name:'Видеокарта',verb:'Рисует сцену',text:<>
    Одна видеокарта получает всю сцену. Внутри её <b>графического процессора (GPU)</b> много вычислительных блоков. Они могут одновременно выполнять одну программу для разных вершин, а затем для разных участков картинки. Например, вычислять цвет воды сразу во многих точках.
  </>},
  {image:BufferLayers,name:'Буферы',verb:'Хранят результат',text:<>
    <b>Буфер</b> — это участок памяти для данных. Представь два листа в клетку в памяти видеокарты. В одну и ту же клетку на первом листе GPU записывает <b>цвет</b>, а на втором — <b>глубину</b>. По ней видно, что ближе к камере.
  </>},
  {image:Monitor,name:'Экран',verb:'Показывает кадр',text:<>
    Команда <b>Present</b> ставит кадр в очередь на показ. На экране ты видишь цвета пикселей. Глубина помогла выбрать эти цвета и осталась в памяти. При 60 кадрах в секунду новая картинка появляется примерно каждые 16,7 миллисекунды.
  </>}
]

function FramePath(){
  return <FramePlayer title="Путь одного кадра" count={stages.length}>{(step,jump)=><>
    <div className="sg-path">
      {stages.map(({image:Image,name,verb},i)=><button key={name} aria-pressed={i===step} onClick={()=>jump(i)}>
        <Image/>
        <strong><span>{i+1}</span>{name}</strong>
        <span>{verb}</span>
        {i!==stages.length-1&&<svg className="sg-arrow" viewBox="0 0 60 18" aria-hidden="true">
          <path d="M1 9H55" stroke="currentColor" strokeDasharray="5 5" strokeLinecap="round"/>
          <path d="M47 2L55 9L47 16" stroke="currentColor" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
        </svg>}
      </button>)}
    </div>
    <div className="sg-caption" aria-live="polite">
      <p>{stages[step].text}</p>
      {step===0&&<a className="textlink sg-more" href="#cpu-render">Что ещё делает CPU при рендере<ArrowRight size={16}/></a>}
      {step===2&&<a className="textlink sg-more" href="#buffers">Изучить буферы на 1 GPU<ArrowRight size={16}/></a>}
      <details>
        <summary>Как команды и данные проходят через видеокарту?</summary>
        <p><b>Графический API</b> — набор команд, доступных программе. Например, через Direct3D 12 или Vulkan движок указывает, где взять вершины, какой шейдер запустить и в какое изображение писать результат. Драйвер помогает выполнить это на конкретном устройстве.</p>
        <p><b>Видеопамять (VRAM)</b> хранит модели, текстуры и промежуточные изображения. На отдельной видеокарте это обычно собственная память. Встроенный GPU может использовать общую оперативную память с CPU. Если дерево не изменилось, его модель можно оставить в памяти и передать только новое положение камеры.</p>
        <p><b>Вызов отрисовки</b> (draw call) запускает обработку набора вершин. Например, у десяти одинаковых деревьев одна модель и десять положений. Их можно нарисовать одним вызовом с десятью экземплярами. Этот приём называется инстансингом.</p>
        <p><b>Графический конвейер</b> — последовательность операций над данными. Для обычной отрисовки треугольников GPU вычисляет позиции вершин, определяет покрытие клеток, получает цвета и учитывает глубину. Разные части GPU могут работать с разными треугольниками одновременно.</p>
        <p>Один кадр часто требует нескольких <b>проходов</b>. Проход — группа команд с общей задачей и результатом. Например, сначала рисуем глубину с точки зрения солнца, затем используем её для теней при рисовании из камеры, а в конце корректируем яркость готовой картинки.</p>
      </details>
      <WaveLab/>
      <details>
        <summary>Чем трассировка лучей отличается от растеризации?</summary>
        <p>В сцене с островом мы начинаем с треугольника и выясняем, какие клетки экрана он накрыл. При <b>трассировке лучей</b> (ray tracing) можно начать с точки на экране. Проведи луч из камеры через эту точку в мир и найди ближайшую непрозрачную поверхность на его пути.</p>
        <p>Допустим, луч попал в воду. Если пустить оттуда луч в направлении отражения и встретить стену маяка, цвет стены поможет нарисовать отражение. Луч к солнцу покажет, не перекрыл ли кто-то свет. Движок может совместить оба подхода на одной карте, например получить видимые поверхности растеризацией, а отражения — лучами.</p>
      </details>
    </div>
  </>}</FramePlayer>
}

const grass=[
  '11201121','02112010','14302412','34435323',
  '53544543','43354435','34533544','45344353'
]
const shades=['#a0dc4b','#77c536','#549b31','#a5653d','#885035','#c2814f']
function Texture({part,grid=false}:{part:number,grid?:boolean}){
  return <g shapeRendering="crispEdges">
    {grass.map((row,y)=>row.split('').map((code,x)=>{
      const show=!part||facePixels[y*8+x]===part
      return <rect key={y*8+x} x={x*12} y={y*12} width="12" height="12"
        fill={show?shades[+code]:'#e1eaf6'} stroke={grid?'#ffffff66':'none'} style={{strokeWidth:.7}}/>
    }))}
  </g>
}

const colors=['#2563eb','#008573']
function Vertices({active}:{active:number}){
  return <>{[[0,0],[96,0],[96,96],[0,96]].map(([x,y],i)=>{
    const on=active===0||i!==(active===1?3:1)
    return <g key={i} transform={`translate(${x} ${y})`}>
      <circle r="10" fill={on?'#16366b':'#9aafca'} stroke="white"/>
      <text y="4.3" textAnchor="middle" fill="white" fontWeight="bold" fontSize="12">{i}</text>
    </g>
  })}</>
}

function FaceLesson(){
  const [part,choose]=useState(0)
  const count=facePixels.filter(id=>!part||id===part).length
  return <section className="card sg-part">
    <h2><Box/>Как из четырёх точек получается грань блока?</h2>
    <p>Проведи диагональ по квадрату. Получились два треугольника, которые GPU может нарисовать по отдельности. Для этого он читает два списка в памяти — <b>буфер вершин</b> и <b>буфер индексов</b>.</p>
    <div className="sg-choices" role="group" aria-label="Какие треугольники нарисовать">
      {['Вся грань','Треугольник 1','Треугольник 2'].map((label,i)=><button key={i} aria-pressed={part===i} onClick={()=>choose(i)}>{label}</button>)}
    </div>
    <div className="sg-face">
      <div>
        <svg viewBox="0 0 240 160" role="img" aria-label="Четыре пронумерованных угла передней грани травяного блока">
          <g transform="translate(52 46)">
            <g transform="matrix(1 0 .42 -.29 0 0)"><Texture part={0}/><rect width="96" height="96" fill="#99df35" opacity=".8"/></g>
            <g transform="matrix(.42 -.29 0 1 96 0)"><Texture part={0}/><rect width="96" height="96" fill="#312325" opacity=".4"/></g>
            <Texture part={0}/>
            <rect width="96" height="96" fill="none" stroke="white" style={{strokeWidth:3}}/>
            <Vertices active={part}/>
          </g>
        </svg>
        <h3>Буфер вершин</h3>
        <p>Хранит координаты углов. У нашей грани их четыре. Дадим им номера от 0 до 3.</p>
      </div>
      <ArrowRight aria-hidden="true"/>
      <div>
        <svg viewBox="0 0 240 160" role="img" aria-label="Грань разделена по диагонали от нулевой вершины ко второй">
          <g transform="translate(72 32)">
            {['M0 0H96V96Z','M0 0L96 96H0Z'].map((d,i)=><g key={d} opacity={!part||part===i+1?1:.13}>
              <path d={d} fill={i?'#86e4c9':'#93bcff'} stroke={colors[i]}/>
              <text x={i?27:69} y={i?76:36} fill={i?'#075f57':'#123f9a'} fontWeight="bold" fontSize="15" textAnchor="middle">{i?'0  2  3':'0  1  2'}</text>
            </g>)}
            <Vertices active={part}/>
          </g>
        </svg>
        <h3>Буфер индексов</h3>
        <p>Хранит номера углов. Каждая тройка задаёт треугольник. У обоих общая сторона от 0 до 2.</p>
      </div>
      <ArrowRight aria-hidden="true"/>
      <div>
        <svg viewBox="0 0 240 160" role="img" aria-label="Пиксели, попавшие внутрь выбранных треугольников">
          <g transform="translate(64 24) scale(1.1667)"><Texture part={part} grid/></g>
        </svg>
        <h3>{count} {part?'пикселей':'пикселя'}</h3>
        <p>GPU находит клетки внутри треугольников. Цвет берёт из текстуры — картинки с травой и землёй.</p>
      </div>
    </div>
    <details>
      <summary>Как это называется в графике?</summary>
      <p>Координаты лежат в буфере вершин (vertex buffer), номера — в буфере индексов (index buffer). Положение камеры можно передать в буфере констант (constant buffer).</p>
      <p>Шейдер — небольшая программа для GPU. Вершинный шейдер помогает перенести точки из 3D на экран. Поиск клеток внутри треугольника называют растеризацией. Пиксельный шейдер вычисляет цвет, например по текстуре и освещению.</p>
      <p>Здесь сетка 8 × 8. Центры восьми клеток лежат ровно на диагонали. Мы отдали их первому треугольнику, чтобы каждая клетка была закрашена один раз.</p>
    </details>
  </section>
}
type Pixels=ReturnType<typeof drawPixels>
const depthLabel=(value:number)=>String(value).replace('.',',')

function PixelGrid({pixels,depth,selected,pick}:{pixels:Pixels,depth:boolean,selected:number,pick:(i:number)=>void}){
  const name=depth?'Буфер глубины':'Буфер цвета'
  function move(e:KeyboardEvent<HTMLButtonElement>,i:number){
    const {x,y}=pixels[i]
    const dest={ArrowLeft:x>0?i-1:i,ArrowRight:x<width-1?i+1:i,ArrowUp:y>0?i-width:i,ArrowDown:y<height-1?i+width:i}
    if(!Object.hasOwn(dest,e.key))return
    e.preventDefault()
    const next=dest[e.key as keyof typeof dest]
    pick(next)
    const target=e.currentTarget.parentElement!.children[next] as HTMLButtonElement
    target.focus()
  }
  return <div className="sg-sheet">
    <h3>{name}</h3>
    <div className="sg-grid" role="group" aria-label={name} style={{gridTemplateColumns:`repeat(${width},1fr)`}}>
      {pixels.map((p,i)=>{
        const value=p.depth===null?'—':depthLabel(p.depth)
        const shade=p.depth===null?'#f0f3f8':p.depth===1?'#e5eefa':p.depth===.7?'#a1bbdf':'#365688'
        return <button key={i} style={{background:depth?shade:p.visible.color,color:p.depth===.2?'white':'#283f62'}}
          tabIndex={i===selected?0:-1} aria-pressed={i===selected}
          aria-label={`Пиксель (${p.x}, ${p.y}), ${depth?value:p.visible.name}`}
          onClick={()=>pick(i)} onKeyDown={e=>move(e,i)}>{depth&&value}</button>
      })}
    </div>
    <span>{!depth?'Цвет, который увидишь на экране':pixels[0].depth===null?'Проверка и запись глубины отключены':'Чем меньше число, тем ближе'}</span>
  </div>
}

function DepthLesson(){
  const [test,enable]=useState(true),[farFirst,reorder]=useState(false),[selected,pick]=useState(overlap)
  const pixels=drawPixels(test,farFirst),pixel=pixels[selected]
  const reset=()=>{enable(true);reorder(false);pick(overlap)}
  const both=pixel.writes.every(w=>w.covered)
  return <section className="card sg-part">
    <h2><Scan/>Почему ближний блок закрывает дальний?</h2>
    <p>Оба блока претендуют на один пиксель. В нашем примере глубина меняется от 0 до 1. Оранжевый блок ближе к камере (0,2), синий дальше (0,7). Сначала везде небо с глубиной 1. GPU заменяет цвет и глубину, только если новый блок ближе.</p>
    <div className="sg-depthControls">
      <label className="sg-check"><input type="checkbox" checked={test} onChange={e=>enable(e.target.checked)}/>Проверка глубины</label>
      <button className="secondary" onClick={()=>reorder(!farFirst)}><ArrowRightLeft size={16}/>Изменить порядок рисования</button>
      <button className="textlink" onClick={reset}><RotateCcw size={15}/>Сбросить</button>
    </div>
    <div className="sg-pixels">
      <PixelGrid pixels={pixels} depth={false} selected={selected} pick={pick}/>
      <PixelGrid pixels={pixels} depth selected={selected} pick={pick}/>
      <div className="sg-inspect" aria-live="polite">
        <h3>Пиксель ({pixel.x}, {pixel.y})</h3>
        <ol>
          {pixel.writes.map(({block,covered,passed,previous},i)=><li key={block.name}>
            <strong><i style={{background:block.color}}/>{i+1}. {block.name}</strong>
            <p>{!covered?'Не попал в эту клетку.':!test?'Пишем цвет без проверки.':
              depthLabel(block.depth)+(passed?' < ':' > ')+depthLabel(previous)+(passed?' → записываем цвет и глубину.':' → оставляем прежний цвет.')}</p>
          </li>)}
        </ol>
        <strong><i style={{background:pixel.visible.color}}/>Итог · {pixel.visible.name.toLowerCase()}{test?' · '+depthLabel(pixel.visible.depth):''}</strong>
      </div>
    </div>
    <div className="sg-hint">
      <p>{!both?'Выбери другую клетку на любой сетке. В выделенную клетку '+(pixel.visible.depth===1?'не попал ни один блок, поэтому видно небо.':'попал только один блок.') :
        !test?farFirst?'Сейчас ближний блок нарисован последним. Измени порядок, и синий закроет его.':'Без проверки побеждает последний. Синий закрыл оранжевый, хотя синий дальше. Включи проверку и сравни.':
        'Нажми на любую клетку, чтобы проследить её историю. Затем отключи проверку глубины и поменяй порядок рисования. Какой блок теперь виден на пересечении?'}</p>
      {!both&&<button className="textlink" onClick={()=>pick(overlap)}>К пересечению<ChevronRight size={16}/></button>}
    </div>
    <details>
      <summary>Что изменится, если перед блоком поставить стекло?</summary>
      <p>Для непрозрачного блока достаточно выбрать ближайшую поверхность. Через стекло видно ещё и фон. В таких случаях применяют <b>смешивание цветов</b> (blending). Число α, или альфа, здесь обозначает непрозрачность. При α = 0,25 берём 25% цвета стекла и 75% уже записанного цвета.</p>
      <p>Часто сначала рисуют непрозрачные объекты, затем прозрачные от дальних к ближним. Для стекла оставляют проверку глубины, чтобы спрятать его за стеной, но отключают запись глубины. Иначе один прозрачный слой может закрыть другой до смешивания.</p>
    </details>
    <details>
      <summary>Сколько памяти займут эти сетки в Full HD?</summary>
      <p>Здесь 10 × 8 = 80 пикселей. В Full HD их 1920 × 1080 = 2 073 600. Если цвет одного пикселя занимает 4 байта, для всей картинки понадобится 8 294 400 байт, или около 8,3 МБ.</p>
      <p>Если для глубины тоже отвести по 4 байта, вместе эти две сетки займут около 16,6 МБ. Для моделей, текстур и других буферов понадобится ещё память.</p>
    </details>
  </section>
}

function Presentation(){
  const [step,advance]=useState(0)
  const {current,ready,buffers,screen,next}=displayState(step)
  return <section className="card sg-part">
    <h2><MonitorPlay/>Зачем нужны два буфера для показа?</h2>
    <p>Пока один буфер хранит картинку на экране, в другом видеокарта рисует следующий кадр. Так работает <b>двойная буферизация</b>. Здесь оба буфера хранят цвет. Глубина нужна при рисовании и на экран не выводится.</p>
    <div className="sg-swap">
      {buffers.map(({name,frame,shown,finished})=><div key={name}>
        <h3>Буфер {name}</h3>
        <div className={'sg-window'+(shown?' sg-current':finished?'':' sg-unfinished')}><Landscape frame={frame}/></div>
        <span className={shown?'sg-showing':''}>Кадр {frame} · {shown?'на экране':finished?'готов':'рисуется'}</span>
      </div>)}
      <ArrowRight className={screen.name==='A'?'sg-fromA':'sg-fromB'} aria-hidden="true"/>
      <div>
        <h3>Монитор</h3>
        <Monitor frame={current}/>
        <span className="sg-showing">Кадр {current} из буфера {screen.name}</span>
      </div>
    </div>
    <div className="sg-present">
      <div className="sg-controls">
        <button className="primary" onClick={()=>advance(step+1)}>{ready?'Показать':'Дорисовать'} кадр {current+1}<ArrowRight size={16}/></button>
        <button className="icon" aria-label="Повторить с первого кадра" onClick={()=>advance(0)}><RotateCcw size={18}/></button>
      </div>
      <p aria-live="polite">{ready?
        <>Кадр {current+1} готов в буфере {next.name}. Нажми «Показать», чтобы увидеть результат запроса <b>Present</b>. Когда новый кадр появится на экране, буферы поменяются ролями.</>:
        <>Следи за оранжевым блоком. Видеокарта рисует его на новом месте в буфере {next.name}. Пока на экране остаётся целый кадр {current}.</>}</p>
    </div>
    <details>
      <summary>Почему 60 Гц и 60 FPS обозначают разные вещи?</summary>
      <p><b>Частота обновления</b> в герцах (Гц) показывает, сколько раз за секунду монитор обновляет изображение. FPS показывает, сколько кадров за это время подготовлено. При фиксированных 60 Гц и равномерных 30 FPS один кадр можно показывать два обновления подряд.</p>
      <p>Если сменить источник изображения посреди обновления, сверху останется часть старого кадра, а снизу появится часть нового. Такой разрыв особенно заметен при повороте камеры. <b>Вертикальная синхронизация</b> (VSync) согласует смену кадров с обновлением монитора. Ожидание следующего обновления может добавить задержку.</p>
    </details>
    <details>
      <summary>Как это устроено в DirectX 12?</summary>
      <p>Набор буферов окна называется цепочкой обмена (swap chain). В этой модели буфер с видимой картинкой называют передним (front buffer), а тот, куда рисует GPU, — задним (back buffer). Для простоты здесь два буфера, в MGPU-Voxels их три. В обоих случаях рисовать может одна видеокарта.</p>
      <p>На схеме мы разделили рисование и показ на два нажатия. В программе процессор может вызвать Present сразу после отправки команд, пока GPU ещё рисует. Система покажет кадр, когда он будет готов. Сетка на половине картинки условно обозначает незавершённую работу.</p>
    </details>
  </section>
}

export function SingleGpuLesson({chapter,selected}:{chapter:SingleChapter,selected?:string}){
  const id=chapter.id
  return <>
    <GpuCourse chapter={chapter} chapters={singleChapters} quizzes={quizzes} attemptsKey={attemptsKey}
      practice={singlePractice(chapter,selected)}
      previous={{path:'cpu-render',title:'Роль CPU в рендере'}}>
      {id==='buffers'?<BufferLesson/>:id!=='test'&&<div className="sg-lesson sg-single">
        {id==='scene'&&<IslandLab/>}
        {id==='path'&&<FramePath/>}
        {id==='camera'&&<CameraLab/>}
        {id==='face'&&<FaceLesson/>}
        {id==='vertex'&&<VertexLab/>}
        {id==='texture'&&<FilterLab/>}
        {id==='depth'&&<DepthLesson/>}
        {id==='blend'&&<BlendLab/>}
        {id==='samples'&&<SampleLab/>}
        {id==='screen'&&<Presentation/>}
        {id==='time'&&<TimingLab/>}
        {id==='shading'&&<ShadingLesson/>}
        {id==='effects'&&<EffectLesson dual={false} selected={selected}/>}
        {id==='terms'&&<Terms/>}
      </div>}
    </GpuCourse>
    {id==='test'&&<div className="sg-lesson">
      <a className="textlink sg-more" href="#dual-gpu"><Columns2 size={17}/>Как две видеокарты делят один кадр<ArrowRight size={16}/></a>
      <a className="textlink sg-more" href="#render"><Layers size={17}/>Тени, освещение и вывод кадра в MGPU-Voxels<ArrowRight size={16}/></a>
    </div>}
  </>
}
