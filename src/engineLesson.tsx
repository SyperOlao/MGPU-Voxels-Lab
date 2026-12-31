import {useEffect,useLayoutEffect,useRef,useState,type MouseEvent} from 'react'
import {ArrowRight,Check,ChevronLeft,ChevronRight,Code2,ExternalLink,Gpu,Pause,Play,RotateCcw} from 'lucide-react'
import {FrameWorkshop,DownloadExample,BuildExample} from './frameWorkshop'
import {examples,exampleIndex,framePath} from './frameLessonModel'
import {CppLab,showPractice} from './cppLab'
import {exercises,type PracticeTask} from './cppPractice'
import {repo} from './content'
import {worldSha} from './worldStages'
import {engineChapters,travel,frameSteps,frameStatus,resizeSteps,resizeStatus,intervals,simulateFrames,stepMs,type EngineTopicId} from './engineModel'
import {Win32} from './win32Lesson'
import {GpuCourse} from './gpuCourse'
import {quizzes,attemptsKey} from './engineQuestions'
import {CameraInput,Setup,MeshUpload,DebugFrame,ExitLab} from './engineExperiments'
import {engineTerms} from './engineTerms'
import {CourseDictionary} from './courseDictionary'
import {Breakdown,Explanation,Island,number} from './engineView'
import {loopAnalysis,simulationAnalysis,frameAnalysis,shaderAnalysis,resizeAnalysis} from './engineAnalysis'
import {motionDelta} from './motionSpeed'
import {SpeedSelect} from './stepMotion'
import {atlas,tileSize} from './stageRunner'
import {textureLayers} from './world'
import './engineLesson.css'

const labs={
  win32:Win32,loop:Loop,simulation:Simulation,input:CameraInput,setup:Setup,dx12:Frame,
  upload:MeshUpload,shaders:Shader,resize:Resize,debug:DebugFrame,exit:ExitLab,'first-frame':FrameWorkshop
}

const engineTasks=engineChapters.flatMap<PracticeTask>(chapter=>
  chapter.id==='first-frame'?examples.map((e,i)=>({id:e.id,href:framePath(i),label:e.title,exercise:exercises[e.id]})):
    [{id:chapter.id,href:'#'+chapter.path,label:chapter.title,exercise:exercises[chapter.id]}])

export function EngineLesson({chapter,path}:{chapter:typeof engineChapters[number],path:string}){
  const {topic}=chapter
  const Lab=topic&&labs[topic.id]
  const practiceId=chapter.id==='first-frame'?examples[exampleIndex(path)].id:chapter.id
  const jumpButton=<button className="textlink" onClick={showPractice}><Code2 size={16}/>К практике C++</button>
  return <><GpuCourse chapter={chapter} chapters={engineChapters} quizzes={quizzes} attemptsKey={attemptsKey}
    previous={{path:'architecture',title:'Движок по шагам'}}>
    {chapter.id==='terms'&&<div className="sg-lesson">
      <CourseDictionary title="Словарь движка" placeholder="Например, окно или RTV"
        entries={engineTerms} chapters={engineChapters} action={jumpButton}/>
    </div>}
    {topic&&Lab&&<div className="eng" key={'demo-'+topic.id}>
      <section className="card eng-lab" aria-labelledby="eng-title">
        <div className="eng-heading">
          <h2 id="eng-title">{topic.title}</h2>
          {jumpButton}
        </div>
        {topic.id!=='first-frame'&&<p>{topic.task}</p>}
        <Lab path={path}/>
        <div className="eng-links">
          <a href={repo+'/blob/'+worldSha+'/'+topic.source} target="_blank" rel="noreferrer"><Code2 size={16}/>{topic.source.split('#')[0].split('/').pop()}<ExternalLink size={13}/></a>
          <a href={'https://learn.microsoft.com/ru-ru/windows/win32/'+topic.docs} target="_blank" rel="noreferrer">Microsoft Learn<ExternalLink size={13}/></a>
          <a href={topic.more[1]}>{topic.more[0]}<ChevronRight size={15}/></a>
        </div>
      </section>
    </div>}
    <CppLab id={practiceId} tasks={engineTasks}>
      {topic&&topic.id!=='first-frame'&&<WindowsExample topic={topic.id}/>}
    </CppLab>
  </GpuCourse>
  {chapter.id==='test'&&<div className="sg-lesson">
    <a className="textlink sg-more" href="#cpu-render">Как CPU готовит кадр для видеокарты<ArrowRight size={16}/></a>
  </div>}
  </>
}

const practice={
  simulation:['camera','Найди вызов camera.Update в FirstCamera.cpp. Что произойдёт при паузе в 80 мс? В примере интервал ограничен 50 мс. Сравни такой подход с четырьмя шагами по 20 мс в опыте.'],
  exit:['clear','Найди WM_DESTROY в WndProc и WM_QUIT в основном цикле. В этом примере нет правок мира. В какой обработчик ты добавишь возможность отменить закрытие до уничтожения окна?'],
  win32:['clear','Найди в WndProc обработчик нажатия мыши. Нажми на окно примера и проследи, как новое значение warm меняет цвет следующей заливки.'],
  loop:['light','В Draw найди вычисление угла поворота куба. Здесь считают секунды с момента запуска. При скорости 36°/с на сколько градусов повернётся куб за две секунды?'],
  input:['camera','Сравни W и W + D. В этом примере XMVector3Normalize приводит направление движения к единичной длине. Скорость по диагонали остаётся равной 3 ед/с. Контроллер MGPU-Voxels складывает шаги по двум осям.'],
  setup:['clear','Пройди конструктор Renderer от D3D12CreateDevice до CreateViews. Найди, где count определяет число буферов и число мест для RTV. Что изменится при count = 3?'],
  dx12:['clear','Проследи путь от очистки до Present и ожидания fence. В примере CPU ждёт GPU после каждого кадра, чтобы переиспользовать один аллокатор. Подумай, где хранить отметки, если выделить отдельный аллокатор для каждого буфера.'],
  upload:['cube','Найди оба вызова Upload в CreateGeometry и их данные. Кубу достаточно один раз заполнить буферы вершин и индексов. У чанка форма может измениться, пока старая геометрия ещё нужна для кадра.'],
  shaders:['texture','Открой строку с albedo.Sample и переключи число повторов рисунка. Сравни регистры с уроком. Здесь b0 передаёт матрицу и число повторов, а t0 по-прежнему указывает на текстуру.'],
  resize:['cube','Найди Resize и перейди к CreateViews. Проверь, откуда взяты размеры буфера глубины. Сравни их с размерами, которые Draw использует для проекции.'],
  debug:['triangle','Нажми «Скрыть фигуру». Если фон меняется по щелчку, очистка и показ работают. Верни треугольник и найди команду DrawInstanced в коде.'],
} satisfies Record<Exclude<EngineTopicId,'first-frame'>,[typeof examples[number]['id'],string]>

function WindowsExample({topic}:{topic:keyof typeof practice}){
  const [id,task]=practice[topic]
  const stage=examples.findIndex(e=>e.id===id)
  const {file}=examples[stage]
  return <details className="eng-example">
    <summary>Полный пример для Windows · {file}</summary>
    <p>{task}</p>
    <div className="eng-controls">
      <a className="textlink" href={framePath(stage)}>Разобрать {file} по строкам<ChevronRight size={16}/></a>
      <DownloadExample stage={stage}/>
    </div>
    <BuildExample stage={stage}/>
  </details>
}

function Car({color}:{color:string}){
  return <svg viewBox="0 0 64 34" aria-hidden="true">
    <path d="M4 23V12H15L22 3H40L49 13L60 15V25H4Z" fill={color}/>
    <path d="M19 13L24 6H29V13ZM32 13V6H39L45 13Z" fill="#e1f6ff"/>
    <path d="M4 21H61V26H4Z" fill="#253850"/><path d="M55 16H61V20H55Z" fill="#ffec94"/>
    {[16,49].map(x=><g key={x}><circle cx={x} cy="25" r="7" fill="#1b2b44"/><circle cx={x} cy="25" r="3" fill="#b9c9e2"/></g>)}
  </svg>
}

function Loop(){
  const [fps,change]=useState(120),[ms,seek]=useState(1000),[running,play]=useState(false)
  const trip=travel(fps,ms)
  const {frames,perFrame,perSecond}=trip
  useEffect(()=>{
    if(!running)return
    let frame=0,last=performance.now(),elapsed=ms
    function tick(now:number){
      elapsed=Math.min(1000,elapsed+motionDelta(now,last))
      last=now
      seek(elapsed)
      if(elapsed<1000)frame=requestAnimationFrame(tick)
      else play(false)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[running])
  return <>
    <div className="eng-grid">
      <div className="eng-travel">
        <div className="eng-options" role="group" aria-label="Частота кадров">
          {[30,60,120,144].map(f=><button key={f} aria-pressed={fps===f} onClick={()=>change(f)}>{f} FPS</button>)}
        </div>
        {[perFrame,perSecond].map((distance,i)=><div key={i}>
          <div className="eng-status"><b>{i?'3 м за секунду':'5 см за кадр'}</b><strong>{number(distance)} м</strong></div>
          <div className="eng-track"><div><i style={{left:distance/7.2*100+'%'}}><Car color={i?'#40d2ab':'#ff964a'}/></i></div></div>
        </div>)}
        <label className="eng-slider">
          <span>{Math.floor(ms)} мс</span><span>Кадров · {frames}</span>
          <input type="range" min="0" max="1000" value={Math.floor(ms)} aria-label="Время движения в миллисекундах" onChange={e=>{play(false);seek(+e.target.value)}}/>
        </label>
        <div className="eng-controls">
          <button className="primary" onClick={()=>{if(ms===1000)seek(0);play(!running)}}>
            {running?<><Pause size={15}/>Пауза</>:<><Play size={15}/>{ms===1000?'Повторить':'Пуск'}</>}
          </button>
          <label>Скорость показа <SpeedSelect/></label>
        </div>
      </div>
      <Explanation title={fps===60?'На 60 FPS ошибка незаметна':'Время между кадрами · '+number(1000/fps)+' мс'}
        code={'while (running) {\n    if (PeekMessage(&msg, 0, 0, 0, PM_REMOVE)) {\n        if (msg.message == WM_QUIT) break;\n        TranslateMessage(&msg);\n        DispatchMessage(&msg);\n    } else {\n        float dt = timer.TickSeconds();\n        Update(dt);  // x += 3.0f * dt\n        Draw();\n    }\n}'}>
        При {fps} FPS первая машина за секунду проедет {number(fps*.05)} м. Вторая умножает скорость на время кадра в секундах (dt). В этом опыте интервалы равны, в игре их измеряет таймер.
      </Explanation>
    </div>
    <Breakdown data={loopAnalysis(fps,trip)} running={running}/>
    <details><summary>Когда обновлять мир и читать ввод</summary>
      <p>PeekMessage позволяет проверить очередь потока без ожидания. DispatchMessage передаёт извлечённое оконное сообщение обработчику. Некоторые сообщения Windows доставляет напрямую. В обработчике сохрани состояние клавиш, а когда очередь опустеет, обнови мир и запиши команды кадра.</p>
      <p>Для физики можно копить прошедшее время и выполнять <a href="#engine/simulation">шаги фиксированной длины</a>, например 1/60 с. За 1/30 с получится два шага. После долгой паузы сбрось накопленное время или ограничь число шагов за кадр.</p>
    </details>
  </>
}

function Simulation(){
  const [mode,choose]=useState(1),[index,select]=useState(2),[carry,keep]=useState(true)
  const frames=simulateFrames(intervals[mode].ms,carry)
  const {before,dt,steps,remainder,total,cm}=frames[index]
  const last=frames[frames.length-1]
  return <>
    <div className="eng-grid">
      <div className="eng-travel">
        <div className="eng-options" role="group" aria-label="Длительность кадров">
          {intervals.map(({label},i)=><button key={label} aria-pressed={i===mode} onClick={()=>choose(i)}>{label}</button>)}
        </div>
        <div className="eng-ticks" role="group" aria-label="Выбери кадр для разбора">
          {frames.map((frame,i)=><button key={i} aria-pressed={i===index} onClick={()=>select(i)}>
            <span>Кадр {i+1}</span>
            <i aria-hidden="true" style={{height:frame.dt+'px'}}/>
            <b>{frame.dt} мс</b>
          </button>)}
        </div>
        <label className="sg-check"><input type="checkbox" checked={carry} onChange={e=>keep(e.target.checked)}/>Переносить остаток времени</label>
        <div>
          <div className="eng-status"><span>После кадра {index+1}</span><b>Шагов {total} · Путь {cm} см</b></div>
          <div className="eng-track eng-sim-track"><div><i style={{left:cm/30*100+'%'}}><Car color="#40d2ab"/></i></div></div>
        </div>
        <p className="eng-feedback" data-error={last.cm<30} aria-live="polite">
          За все 100 мс машина проедет <b>{last.cm} см</b>. {last.cm<30?
            `Потеряно ${100-last.total*stepMs} мс. Включи перенос остатка, чтобы вернуть пропущенные шаги.`:
            'Это пять обновлений по 6 см. Попробуй «Разный темп» без переноса остатка.'}
        </p>
      </div>
      <Explanation title={`Кадр ${index+1} · ${before} + ${dt} = ${before+dt} мс`}
        code={`// lag хранится между кадрами\nlag += elapsedMs;\nwhile (lag >= 20) {\n    UpdateWorld(0.020f);\n    lag -= 20;\n}\n${carry?'':'lag = 0;  // теряем остаток\n'}Draw();`}>
        От прошлого кадра осталось {before} мс. Новый интервал добавил {dt} мс.{' '}
        {steps===1?'За один полный шаг машина проедет 6 см.':steps?`За ${steps} шага машина проедет ${steps*6} см.`:'На полный шаг пока не хватает времени. Машина останется на месте.'}{' '}
        {remainder?`Оставшиеся ${remainder} мс ${carry?'перейдут в следующий кадр':'пропадут при сбросе'}.`:'Остатка нет.'} Кадр рисуем один раз.
      </Explanation>
    </div>
    <Breakdown data={simulationAnalysis(frames,index,carry)}/>
    <details><summary>Чем этот опыт отличается от цикла MGPU-Voxels?</summary>
      <p>В основном цикле проекта таймер измеряет время, затем движок вызывает Update и Draw по одному разу. Здесь мы отдельно моделируем физику с постоянным шагом. В коротком кадре она может не обновиться ни разу, в длинном успеет сделать несколько шагов.</p>
      <p>В опыте нет длинных остановок. После паузы на несколько секунд попытка сразу выполнить все накопленные шаги может задержать следующий кадр. При выходе из паузы можно заново запустить отсчёт времени.</p>
    </details>
  </>
}

function Frame(){
  const [step,select]=useState(0),[attempt,check]=useState(false)
  const {name,call,state,code,text}=frameSteps[step]
  const status=frameStatus(step)
  const {preview,queue,submitted,present,completed}=status
  const done=step===frameSteps.length-1
  function go(i:number){select(i);check(false)}
  return <>
    <div className="eng-steps" role="group" aria-label="Команды кадра">
      {frameSteps.map((s,i)=><button key={s.call} onClick={()=>go(i)} aria-current={step===i?'step':undefined}>
        <span>{i<step?<Check size={14}/>:i+1}</span>{s.name}
      </button>)}
    </div>
    <div className="eng-grid">
      <div className="eng-frame">
        <div className="eng-preview">
          {preview==='empty'?<Gpu size={52}/>:preview==='sky'?<div className="eng-sky"/>:<Island/>}
          <b>{preview==='empty'?'Буфер выбран':done?'GPU завершил кадр':'Прогноз результата'}</b>
          <code>{state}</code>
        </div>
        <div className="eng-counters">
          <span>Очередь<b>{queue}</b></span>
          <span>Показ<b>{present?'Запрошен':'Не запрошен'}</b></span>
          <span>Fence<b>{completed} из 8</b></span>
        </div>
        <div className="eng-controls">
          <button className="secondary" disabled={!step} aria-label="Предыдущий шаг" onClick={()=>go(step-1)}><ChevronLeft size={17}/></button>
          <button className="primary" onClick={()=>go(done?0:step+1)}>{done?<><RotateCcw size={15}/>Сначала</>:<>Шаг<ArrowRight size={15}/></>}</button>
          {submitted&&<button className="secondary" onClick={()=>check(true)}>Проверить Reset</button>}
        </div>
        {attempt&&<p className="eng-feedback" role="status" data-error={!done}>
          {done?'8 ≥ 8. GPU закончил работу. Аллокатор можно сбросить.':'7 < 8. Сброс опасен. Подожди сигнала 8 или возьми другой свободный аллокатор.'}
        </p>}
      </div>
      <Explanation title={name+' · '+call} code={code}>{text}</Explanation>
    </div>
    <Breakdown data={frameAnalysis(step,status)}/>
    <details><summary>Что создать до первого кадра</summary>
      <p>Direct3D 12 — графическая часть DirectX 12. Выбери адаптер через DXGI и создай для него устройство (ID3D12Device). Через устройство создают буферы, текстуры и очередь команд типа DIRECT. Передай очередь и HWND в CreateSwapChainForHwnd. Так DXGI связывает цепочку буферов показа с окном.</p>
      <p>Получи каждый буфер через GetBuffer. Создай RTV — представление буфера как цели для записи цвета. Подготовь аллокаторы, список команд и fence для синхронизации. Перед повторным использованием памяти сверяй её последнюю отметку с GetCompletedValue.</p>
      <p>Объект состояния конвейера (PSO) объединяет шейдеры, форматы целей, правила растеризации, смешивания и проверки глубины. Здесь Transition сокращает запись барьера ResourceBarrier, а BindScene объединяет настройку области вывода, привязку вершин, индексов и ресурсов шейдера. Плашка в углу показывает состояние буфера, заданное командами.</p>
    </details>
  </>
}

function Tile({block,gain=100}:{block:number,gain?:number}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const bytes=tileSize*tileSize*4,start=textureLayers(block)[0]*bytes
    const data=atlas.slice(start,start+bytes)
    for(let i=0;i<bytes;i++)if(i%4!==3)data[i]=Math.round(data[i]*gain/100)
    canvas.current!.getContext('2d')!.putImageData(new ImageData(data,tileSize,tileSize),0,0)
  },[block,gain])
  return <canvas aria-hidden="true" ref={canvas} width={tileSize} height={tileSize}/>
}

function Shader(){
  const [block,choose]=useState(1),[gain,change]=useState(80),[point,move]=useState([10,14])
  const [x,y]=point
  const offset=(textureLayers(block)[0]*tileSize*tileSize+y*tileSize+x)*4
  const rgb=Array.from(atlas.slice(offset,offset+3))
  const output=rgb.map(n=>Math.round(n*gain/100))
  const limit=(v:number)=>Math.max(0,Math.min(tileSize-1,v))
  function pick(e:MouseEvent){
    const rect=e.currentTarget.getBoundingClientRect()
    move(e.detail?[e.clientX-rect.left,e.clientY-rect.top].map(v=>limit(Math.floor(v/rect.width*tileSize))):[tileSize/2,tileSize/2])
  }
  return <>
    <div className="eng-grid">
      <div className="eng-shader">
        <div className="eng-options" role="group" aria-label="Текстура в t0">
          {[1,3,6].map((id,i)=><button key={id} aria-pressed={id===block} onClick={()=>choose(id)}>
            <Tile block={id}/>{['Трава','Камень','Дерево'][i]}
          </button>)}
        </div>
        <div className="eng-pixels">
          {[rgb,output].map((color,i)=><div key={i}>
            <b>{i?'Цвет пикселя':'Текстура · t0'}</b>
            <button aria-label={(i?'Результат':'Текстура')+'. Выбери точку мышью или стрелками'} onClick={pick}
              onKeyDown={e=>{
                const delta:Record<string,number[]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
                const d=delta[e.key]
                if(d){e.preventDefault();move([limit(x+d[0]),limit(y+d[1])])}
              }}>
              <Tile block={block} gain={i?gain:100}/>
              <i className="eng-marker" style={{left:(x+.5)/tileSize*100+'%',top:(y+.5)/tileSize*100+'%'}}/>
            </button>
            <code><i style={{background:'rgb('+color.join(',')+')'}}/>{color.join(' · ')}</code>
          </div>)}
          <ArrowRight size={21}/>
        </div>
        <label className="eng-slider">Яркость · b0 <strong>{gain}%</strong>
          <input type="range" min="0" max="100" value={gain} onChange={e=>change(+e.target.value)}/>
        </label>
      </div>
      <Explanation title="Пиксельный шейдер" hlsl code={'Texture2D tile : register(t0);\nSamplerState pointSampler : register(s0);\ncbuffer Params : register(b0) { float gain; };\n\nfloat4 PS(float2 uv : TEXCOORD) : SV_Target {\n    float3 c = tile.Sample(pointSampler, uv).rgb;\n    return float4(c * gain, 1);\n}'}>
        Текстура состоит из цветных точек — текселей. Сэмплер s0 здесь выбирает ближайший тексель по координатам UV. Для точки ({x}, {y}) берём красный канал {rgb[0]}, умножаем на {number(gain/100)} и округляем до {output[0]}. Так же считаем зелёный и синий.
      </Explanation>
    </div>
    <Breakdown data={shaderAnalysis(x,y,tileSize,gain,rgb,output)}/>
    <details><summary>Как связать C++ с регистрами t0, b0 и s0</summary>
      <p>HLSL — язык шейдеров. В примере t0 означает место для текстуры, b0 — для констант, s0 — для правил чтения текстуры. Корневая сигнатура (root signature) описывает, как приложение передаёт эти данные шейдерам.</p>
      <p>Для чтения текстуры создай представление SRV. Его дескриптор в куче (descriptor heap) описывает ресурс и формат. Привяжи к списку команд корневую сигнатуру и видимую GPU кучу. Через SetGraphicsRootDescriptorTable укажи начало таблицы для t0. Яркость можно передать корневой константой, а сэмплер задать прямо в сигнатуре.</p>
      <p>Здесь UV в центре текселя равны ({number((x+.5)/tileSize,3)}, {number((y+.5)/tileSize,3)}). Для наглядности считаем в формате UNORM без преобразования sRGB. В Default.hlsl движок выбирает слой массива текстур и учитывает освещение.</p>
    </details>
  </>
}

function Resize(){
  const [width,change]=useState(540),[step,advance]=useState(0),[error,report]=useState('')
  const status=resizeStatus(width,step)
  const {ready,bufferWidth,aspect}=status
  const reset=(value:number)=>{change(value);advance(0);report('')}
  const messages=[
    ['WM_SIZE','Во время перетаскивания рамки движок запоминает размер. В модели DXGI растягивает старый кадр на новую область. После WM_EXITSIZEMOVE пора обновить буферы.','pendingWidth = LOWORD(lParam);\npendingHeight = HIWORD(lParam);'],
    ['GPU закончил работу','Все нужные очереди завершили работу со старыми буферами. Приложение всё ещё держит ссылки на них.','WaitForRenderingToFinish();'],
    ['Старые ссылки освобождены','Можно менять размер. Пока нет новых целей, мы оставляем на экране последний кадр.','for (auto& buffer : backBuffers)\n    buffer.Reset();'],
    ['Буферы нового размера','Буферы уже подходят окну, но камера пока рассчитана на старые пропорции. Обнови настройки перед первым кадром в новом размере.','swap->ResizeBuffers(0, '+width+', 600,\n    DXGI_FORMAT_UNKNOWN, flags);'],
    ['Пропорции восстановлены','Высота кадра осталась прежней. Теперь при более узком окне видно меньше по бокам, а форма маяка не меняется. Выбери другую ширину, чтобы повторить опыт.','CreateViewsAndDepth(width, height);\nSetViewportAndScissor(width, height);\ncamera.SetAspect(float(width) / height);']
  ][step]
  return <>
    <div className="eng-grid">
      <div className="eng-resize">
        <div className="eng-resize-view">
          <div style={{width:width/960*100+'%'}}><Island correct={ready}/></div>
        </div>
        <label className="eng-slider">Клиентская область<strong>{width} × 600</strong>
          <input type="range" min="420" max="900" step="60" value={width} onChange={e=>reset(+e.target.value)}/>
        </label>
        <div className="eng-status"><span>Буфер · {bufferWidth?bufferWidth+' × 600':'освобождён'}</span><b>Камера · {number(aspect)}</b></div>
      </div>
      <Explanation title={messages[0]} code={messages[2]}>{messages[1]}</Explanation>
    </div>
    <div className="eng-repair">
      <div className="eng-status"><b>{ready?'Сцена готова':'Что сделать дальше?'} · {step} / 4</b>
        <button className="textlink" onClick={()=>reset(width)}><RotateCcw size={14}/>Сначала</button>
      </div>
      <div className="eng-options">
        {[2,0,3,1].map(i=><button key={i} disabled={i<step} onClick={()=>{
          if(i!==step){report(resizeSteps[step].why);return}
          report('');advance(step+1)
        }}>{i<step&&<Check size={16}/>}{resizeSteps[i].label}</button>)}
      </div>
      <div role="status">{error&&<p className="eng-feedback" data-error="true">{error}</p>}</div>
    </div>
    <Breakdown data={resizeAnalysis(width,status)}/>
    <details><summary>Что проверить при изменении размера</summary>
      <p>При сворачивании пропусти рендер и дождись восстановления ненулевой клиентской области. Не дели ширину на нулевую высоту. Размер для отрисовки получай из клиентской области, без заголовка и рамки.</p>
      <p>После ResizeBuffers снова запроси текущий индекс буфера и ресурсы через GetBuffer. Вместе с ними обнови зависимые от размера цели, включая буфер глубины. Если вызов завершился ошибкой, проверь HRESULT и сообщения отладочного слоя, в том числе оставшиеся ссылки на прежние буферы.</p>
    </details>
  </>
}
