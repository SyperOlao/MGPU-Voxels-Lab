import {useState} from 'react'
import {ArrowRight,Check,RotateCcw} from 'lucide-react'
import {cameraStep,setupSteps,setupStatus,initialUpload,uploadStep,type UploadAction,exitStep,type ExitStage,type ExitAction} from './engineModel'
import {Breakdown,Explanation,Island,number} from './engineView'
import {inputAnalysis,setupAnalysis,exitAnalysis,uploadAnalysis,debugAnalysis} from './engineAnalysis'

export function CameraInput(){
  const [keys,hold]=useState(['W']),[yaw,turn]=useState(45)
  const movement=cameraStep(keys,yaw)
  const {speed,x,z,forward,right,distance}=movement
  const toggle=(key:string)=>hold(keys.includes(key)?keys.filter(k=>k!==key):[...keys,key])
  const cell=speed===15?0.25:1,scale=32/cell
  return <>
    <div className="eng-grid">
      <div className="eng-frame">
        <div className="eng-plan">
          <svg viewBox="-192 -136 384 272" aria-hidden="true">
            <defs>
              <pattern id="eng-grid" width="32" height="32" patternUnits="userSpaceOnUse">
                <path d="M32 0H0V32" fill="none" stroke="var(--edge)"/>
              </pattern>
            </defs>
            <rect x="-192" y="-136" width="384" height="272" fill="url(#eng-grid)"/>
            <path d="M-192 0H192M0-136V136" stroke="#90a9cc"/>
            <g fill="var(--secondary)" fontSize="14"><text x="8" y="-115">+Z</text><text x="162" y="-9">+X</text></g>
            <g transform={'rotate('+yaw+')'}>
              <path d="M0 0L-56 -80Q0 -116 56 -80Z" fill="#4182fa29"/>
              <path d="M0 0V-97" stroke="#4582db" strokeDasharray="4 4"/>
              <path d="M0 -12L-9 10L0 6L9 10Z" fill="#195dcf" stroke="#fff" strokeWidth="2"/>
            </g>
            {distance>0&&<g stroke="#03826e" strokeWidth="3">
              <line x2={x*scale} y2={-z*scale}/>
              <circle cx={x*scale} cy={-z*scale} r="6" fill="white"/>
            </g>}
          </svg>
          <div className="eng-status"><b>Вид сверху</b><span>Клетка · {number(cell)} ед.</span></div>
        </div>
        <div className="eng-options" role="group" aria-label="Удерживаемые клавиши">
          {['W','A','S','D','Shift'].map(k=><button key={k} aria-pressed={keys.includes(k)} onClick={()=>toggle(k)}>{k}</button>)}
        </div>
        <label className="eng-slider">Поворот камеры<strong>{yaw}°</strong>
          <input type="range" min="-180" max="180" step="15" value={yaw} onChange={e=>turn(+e.target.value)}/>
        </label>
        <div className="eng-status"><b>ΔX {number(x)} · ΔZ {number(z)}</b><span>Шаг · {number(distance)} ед.</span></div>
      </div>
      <Explanation title={keys.join(' + ')||'Клавиши отпущены'}
        code={'float speed = shift ? 150.f : 15.f;\nfloat step = speed * dt;  // dt = 1/60 с\nint f = int(w) - int(s);  // '+forward+'\nint r = int(d) - int(a);  // '+right+'\nposition += (forward * f + right * r) * step;'}>
        Синий сектор показывает направление взгляда. W ведёт вперёд, S назад, A влево, D вправо. За 1/60 секунды при скорости {speed} ед/с одна клавиша сдвигает камеру на {number(speed/60)} ед. {distance===0?'Камера остаётся на месте. Противоположные направления компенсируют друг друга.':forward&&right?'Зелёная точка отмечает конец диагонального шага. В этом контроллере два перпендикулярных сдвига складываются, поэтому путь в √2 раза длиннее.':'Зелёная точка отмечает новую позицию. Добавь второе направление и сравни длину шага.'}
      </Explanation>
    </div>
    <Breakdown data={inputAnalysis(yaw,movement)}/>
    <details><summary>Чем удержание W отличается от нажатия F3</summary>
      <p>WM_KEYDOWN отмечает клавишу как нажатую, WM_KEYUP снимает отметку. Контроллер читает это состояние при каждом обновлении. Для однократного переключения сетки по F3 движок проверяет бит 30 в lParam у WM_KEYDOWN. Если он установлен, клавиша уже была нажата.</p>
      <p>В MGPU-Voxels мышь с зажатой правой кнопкой поворачивает камеру. Колесо меняет базовую скорость, Shift увеличивает её в десять раз. Здесь взяты начальная скорость и движение по плоскости XZ без наклона. Нажми кнопку клавиши повторно, чтобы отпустить её.</p>
    </details>
  </>
}

export function Setup(){
  const [step,advance]=useState(0),[count,buffers]=useState(2),[mistake,report]=useState<number>()
  const status=setupStatus(step,count)
  const {ready,views,buffers:created}=status
  const operation=setupSteps[Math.max(0,step-1)]
  const reset=(n:number)=>{buffers(n);advance(0);report(undefined)}
  const code=step===0?'// Уже есть окно и фабрика DXGI\nHWND hwnd = CreateGameWindow();\nCheck(CreateDXGIFactory2(0,\n    IID_PPV_ARGS(&factory)));':
    (step===3?'desc.BufferCount = '+count+';\n':'')+operation.code
  return <>
    <div className="eng-grid">
      <div className="eng-frame">
        <div className="eng-options" role="group" aria-label="Число буферов показа">
          {[2,3].map(n=><button key={n} aria-pressed={count===n} onClick={()=>{if(n!==count)reset(n)}}>{n} буфера</button>)}
        </div>
        <div className="eng-setup">
          <div className="eng-chain">
            {setupSteps.slice(0,3).map((s,i)=><span key={s.call} data-ready={i<step}>
              {i>0&&<ArrowRight size={15}/>}<b>{i<step&&<Check size={14}/>}{['Device','DIRECT','DXGI'][i]}</b>
            </span>)}
          </div>
          <div className="eng-targets">
            {Array.from({length:count},(_,i)=><div key={i} data-ready={i<created}>
              <b>Буфер {i}</b><span>{i<views?'RTV '+i:i<created?'Ждёт RTV':'В плане'}</span>
            </div>)}
          </div>
        </div>
        <div className="eng-status"><b>{ready?'Цели готовы':'Что создать дальше?'} · {step} / {setupSteps.length}</b>
          <button className="textlink" onClick={()=>reset(count)}><RotateCcw size={14}/>Сначала</button>
        </div>
        <div className="eng-options eng-build">
          {[2,1,3,0].map(i=><button key={i} disabled={i<step} onClick={()=>{
            if(i!==step){report(i);return}
            report(undefined);advance(i+1)
          }}>{i<step&&<Check size={15}/>}{setupSteps[i].name}</button>)}
        </div>
        {mistake!==undefined&&<p className="eng-feedback" role="status" data-error="true">
          {['','Для вызова CreateCommandQueue нужно устройство.','Для цепочки показа нужны окно и очередь DIRECT.','GetBuffer вызывают у созданной цепочки показа.'][mistake]}
        </p>}
      </div>
      <Explanation title={step?operation.call:'Окно уже открыто'} code={code}>
        {step?operation.why:'Окно обозначено идентификатором HWND. Фабрика DXGI умеет перечислять адаптеры и создавать цепочки показа. Адаптер уже выбран. Сначала получи доступ к нему через Direct3D 12.'}
        {ready&&' Теперь есть '+views+' RTV. Для записи команд ещё понадобятся аллокатор и список, для проверки завершения работы — fence.'}
      </Explanation>
    </div>
    <Breakdown data={setupAnalysis(step,count,status)}/>
    <details><summary>Что создаётся один раз, а что меняется каждый кадр</summary>
      <p>При обычном показе устройство, очередь и цепочка сохраняются. В начале кадра GetCurrentBackBufferIndex указывает текущий буфер. У него свой RTV в куче дескрипторов. После изменения размера окна буферы и их представления нужно получить заново.</p>
      <p>В FirstFrame.cpp два буфера. В MGPU-Voxels их три. В примере выше опущены поля описания цепочки и выделение мест под RTV. Проверь их в конструкторе Renderer и в CreateViews из <a className="textlink" href="#engine/first-frame">FirstFrame.cpp</a>. Функция Check проверяет код возврата вызова.</p>
    </details>
  </>
}

function MeshVersion({version,label}:{version:number,label:string}){
  return <div>
    <b>{label}</b>
    <svg viewBox="0 0 124 102" aria-hidden="true">
      <path d="M8 80L40 64L116 79L84 96Z" fill="#cbdbed"/>
      {[0,1,2].map(col=>Array.from({length:col===1?version:1},(_,row)=>
        <g key={col+'-'+row} transform={'translate('+(12+col*28)+','+(52+col*5-row*20)+')'} stroke="#132e501f">
          <path d="M0 0L28 5V25L0 20Z" fill={row?'#dd862e':'#4182d7'}/>
          <path d="M28 5L44 -3V17L28 25Z" fill={row?'#a95f27':'#2e5e9d'}/>
          <path d="M0 0L16 -8L44 -3L28 5Z" fill={row?'#ffbf68':'#89c4ff'}/>
        </g>))}
    </svg>
    <span>Версия {version}</span>
  </div>
}

export function ExitLab(){
  const [stage,setStage]=useState<ExitStage>('playing')
  const [writable,allow]=useState(false),[attempts,count]=useState(0)
  const error=stage==='error',saved=stage==='saved',closed=saved||stage==='discarded'
  const disk=saved?2:1
  function act(action:ExitAction){
    if(action==='reset'){allow(false);count(0)}
    if(action==='close'||action==='retry')count(n=>n+1)
    setStage(exitStep(stage,action,writable))
  }
  const title={
    playing:'Окно открыто',error:'Не удалось записать файл',cancelled:'Закрытие отменено',
    saved:'Правки сохранены',discarded:'Выход без сохранения'
  }[stage]
  return <>
    <div className="eng-grid">
      <div className="eng-frame">
        <div className="eng-pair">
          <MeshVersion version={closed?disk:2} label={closed?'При новом запуске':'В памяти'}/>
          <MeshVersion version={disk} label="В файле world.vxl"/>
        </div>
        <div className="eng-status" aria-live="polite">
          <b>{closed?'Окно закрыто':error?'Ожидаем решения':'Игра работает'}</b>
          <span>Попыток записи · {attempts}</span>
        </div>
        {!closed&&<label className="sg-check"><input type="checkbox" checked={writable} onChange={e=>allow(e.target.checked)}/>Запись на диск доступна</label>}
        <div className="eng-controls">
          {!closed&&(error?<><button className="primary" onClick={()=>act('retry')}>Повторить запись</button>
            <button className="secondary" onClick={()=>act('cancel')}>Отменить выход</button>
            <button className="secondary" onClick={()=>act('discard')}>Выйти без сохранения</button></>:
            <button className="primary" onClick={()=>act('close')}>Закрыть учебное окно<ArrowRight size={15}/></button>)}
          <button className="textlink" onClick={()=>act('reset')}><RotateCcw size={14}/>Сначала</button>
        </div>
      </div>
      <Explanation title={title} code={'case WM_CLOSE:\n    if (!FlushSave(hwnd, true))\n        return 0;  // продолжить игру\n    break;\n\ncase WM_DESTROY:\n    Flush();  // дождаться GPU\n    RemoveWindow(hwnd);\n    if (gs_Windows.empty())\n        PostQuitMessage(0);\n    return 0;'}>
        {stage==='playing'&&'В памяти есть новый блок, а в файле пока только синие блоки. При получении WM_CLOSE движок пытается закончить запись до уничтожения окна.'}
        {error&&(writable?'Запись снова доступна. Нажми «Повторить запись», чтобы сохранить блок и закрыть окно.':
          'Для успешного повтора включи доступ к записи. Можно также вернуться в игру с правками в памяти или выйти, потеряв оранжевый блок.')}
        {stage==='cancelled'&&'Обработчик WM_CLOSE вернул 0. Окно осталось открытым, а новый блок всё ещё в памяти. Разреши запись и попробуй закрыть окно снова.'}
        {saved&&'Запись завершилась до уничтожения окна. В файле теперь версия 2. При следующем запуске оранжевый блок будет на месте.'}
        {stage==='discarded'&&'В файле осталась версия 1. Изменение было только в памяти, поэтому при следующем запуске оранжевого блока не будет.'}
      </Explanation>
    </div>
    <Breakdown data={exitAnalysis(stage,writable,attempts)}/>
    <details><summary>Чем отличаются FlushSave, Flush и WM_QUIT?</summary>
      <p>В MGPU-Voxels обработчик WM_CLOSE вызывает FlushSave, чтобы дождаться записи мира. При ошибке игрок решает, как продолжить. Если закрытие отменено, окно остаётся доступным.</p>
      <p>При WM_DESTROY базовый класс движка вызывает Flush, чтобы завершить работу очередей GPU. Когда закрыто последнее окно, PostQuitMessage помещает WM_QUIT в очередь потока. Главный цикл читает это сообщение и завершается.</p>
    </details>
  </>
}

export function MeshUpload(){
  const [state,update]=useState(initialUpload)
  const {sent,requested,visible,completed,target}=state
  const done=visible===requested,finished=completed>=target,stale=!!sent&&sent!==requested
  const action:UploadAction=!sent?'send':finished?'publish':'finish'
  const advance=(action:UploadAction)=>update(uploadStep(state,action))
  const [title,text,code]=done?
    ['Новая поверхность доступна','Перед подготовкой кадра Update опубликовал версию '+visible+'. Теперь её получит рендерер при запросе меша.',
      'slot.current = std::move(upload.version);\n// Подготовка кадра\nauto mesh = assets.ResolveMesh(id);']:
    !sent?[requested===3?'Версия 2 отброшена':'Игрок добавил блок',
      requested===3?'Ревизия сменилась во время загрузки. Движок сохранил старую поверхность. Отправь свежий меш и проверь его после завершения работы GPU.':
        'Слева показаны блоки в мире. Для них уже собран новый меш — набор вершин и индексов. Справа видна прежняя поверхность. Отправь готовые данные в очередь.',
      'auto batch = assets.RecordUploads(cmd);\nauto fence = queue.ExecuteCommandList(cmd);\nassets.MarkSubmitted(std::move(batch), fence);']:
    !finished?['Загрузка версии '+sent,stale?
      'В мире появился ещё один блок. В очереди осталась предыдущая версия. Сигнал GPU разрешит проверить результат, даже если он уже устарел.':
      'CPU запомнил отметку '+target+'. Пока GPU занят, для отрисовки берётся прежний меш. Можно дождаться сигнала или внести ещё одну правку.',
      'if (!queue.IsFinish(upload.fence))\n    return;  // '+completed+' < '+target]:
    ['Сигнал '+completed+' получен','Загрузка окончена. Сравни версию в очереди ('+sent+') с последним запросом ('+requested+'). При совпадении движок сменит поверхность в начале Update.',
      'if (slot.revision != upload.revision)\n    continue;  // пропустить старую версию\nslot.current = std::move(upload.version);']
  return <>
    <div className="eng-grid">
      <div className="eng-frame">
        <div className="eng-pair">
          <MeshVersion version={requested} label="Блоки мира"/>
          <MeshVersion version={visible} label="Меш для кадра"/>
        </div>
        <div className="eng-status">
          <span>{sent?'В очереди · версия '+sent:'Очередь пуста'}</span><b>Fence · {completed}{!!sent&&' из '+target}</b>
        </div>
        <div className="eng-controls">
          {!done&&<button className="primary" onClick={()=>advance(action)}>
            {action==='send'?'Отправить меш':action==='finish'?'Завершить на GPU':'Проверить в Update'}<ArrowRight size={15}/>
          </button>}
          {sent===2&&!stale&&!finished&&<button className="secondary" onClick={()=>advance('edit')}>Добавить блок</button>}
          <button className="textlink" onClick={()=>update(initialUpload)}><RotateCcw size={14}/>Сначала</button>
        </div>
      </div>
      <Explanation title={title} code={code}>{text}</Explanation>
    </div>
    <Breakdown data={uploadAnalysis(state)}/>
    <details><summary>Чем отличаются номер версии и значение fence</summary>
      <p>Ревизия относится к заявке на конкретный меш. Fence отмечает продвижение всей очереди. Одна отправка может содержать несколько мешей разных ревизий, у которых общая отметка завершения.</p>
      <p>В опыте у чанка есть постоянное место в таблице мешей. В VoxelAssets::PublishCompletedUploads движок также проверяет, существует ли ещё это место и нужна ли работа. Чанк мог выйти за границу подгрузки. Если актуальный меш пуст, он заменяет старый и поверхность исчезает.</p>
    </details>
  </>
}

const faults=[
  {name:'Нет кадра',fix:'Назначить камеру',title:'Update прервался',
    reason:'Окно готово, но у сцены нет активной камеры. Update завершился до подготовки данных. В Draw указатель prepared_ остался пустым.',
    code:'camera = scene.ActiveCamera();  // nullptr\nif (!camera) return;\n// До PrepareFrame не дошли',
    hint:'У сцены уже есть активная камера.'},
  {name:'Только небо',fix:'Повернуть камеру',title:'В кадре нет чанков',
    reason:'Все меши острова загружены, но камера смотрит в открытое небо. Ни один чанк не прошёл проверку видимости. Фон дошёл до окна.',
    code:'bool inView = ChunkVisible(frustum, world);\nif (inView) ++frame.mainChunks;\n// main_chunks = 0',
    hint:'Поворот поможет, когда есть активная камера, а остров за пределами её поля зрения.'},
  {name:'Однотонный фон',fix:'Нарисовать экранный прямоугольник',title:'Пропущена команда вывода',
    reason:'Остров виден в текстуре сцены. В RecordOutput мы очистили буфер окна и выбрали текстуру, но пропустили рисование прямоугольника на весь экран. Present показывает цвет очистки.',
    code:'ClearBackBuffer();\nBindSceneTexture();\n// Пропущен вызов quad->Draw(cmd)\nTransitionToPresent();',
    hint:'Перенос цвета поможет, если остров уже виден в текстуре сцены.'}
] as const

function FrameSample({label,image}:{label:string,image:'none'|'sky'|'clear'|'island'}){
  return <div>
    <b>{label}</b>
    <div className="eng-sample" data-image={image}>
      {image==='island'?<Island/>:image==='sky'?<div className="eng-sky"/>:null}
    </div>
    <span>{{none:'Нет данных',island:'Остров',sky:'Небо',clear:'Цвет очистки'}[image]}</span>
  </div>
}

export function DebugFrame(){
  const [index,select]=useState(0),[choice,choose]=useState<number>()
  const fault=faults[index],fixed=choice===index
  const scene=fixed||index===2?'island':index===1?'sky':'none'
  const output=!fixed&&index===2?'clear':scene
  const reset=(i:number)=>{select(i);choose(undefined)}
  return <>
    <div className="eng-grid">
      <div className="eng-frame">
        <div className="eng-options" role="group" aria-label="Симптом">
          {faults.map((f,i)=><button key={f.name} aria-pressed={i===index} onClick={()=>reset(i)}>{f.name}</button>)}
        </div>
        <div className="eng-pair">
          <FrameSample label="Сцена" image={scene}/>
          <FrameSample label="Буфер окна" image={output}/>
        </div>
        <div className="eng-counters">
          <span>Камера<b>{scene==='none'?'Нет':'Есть'}</b></span>
          <span>main_chunks<b>{scene==='none'?'—':scene==='sky'?0:4}</b></span>
          <span>Present<b>{scene==='none'?'Пропущен':'Вызван'}</b></span>
        </div>
      </div>
      <Explanation title={fixed?'Остров появился в окне':fault.title}
        code={fixed?'renderer.PrepareFrame(frame, scene);\nRecordMain(cmd);\nRecordOutput(cmd);  // quad->Draw(cmd)\nSubmit(cmd);\nwindow.Present();':fault.code}>
        {fixed?'Камера видит четыре чанка. Главный проход рисует их в текстуру, а проход вывода переносит цвет в буфер окна. Сравни оба изображения и попробуй другой случай.':fault.reason}
      </Explanation>
    </div>
    <div className="eng-repair">
      <div className="eng-status"><b>{fixed?'Исправление помогло':'Как вернуть остров?'}</b>
        <button className="textlink" onClick={()=>reset(index)}><RotateCcw size={14}/>Сначала</button>
      </div>
      <div className="eng-options">
        {[1,2,0].map(i=><button key={i} disabled={fixed} aria-pressed={choice===i}
          onClick={()=>choose(i)}>{fixed&&i===index&&<Check size={16}/>}{faults[i].fix}</button>)}
      </div>
      {choice!==undefined&&!fixed&&<p className="eng-feedback" role="status" data-error="true">{faults[choice].hint}</p>}
    </div>
    <Breakdown data={debugAnalysis(scene,output)}/>
    <details><summary>Как проверить настоящий кадр MGPU-Voxels</summary>
      <p>Начни с SampleApp::CanRender и prepared_. При сворачивании окна или во время смены размера движок может пропустить кадр. Если кадр записан, сравни main_chunks и main_quads с рабочим ракурсом. Когда оба счётчика равны нулю, проверь также готовность мешей.</p>
      <p>Сравни текстуру после RecordMain с текущим буфером после RecordOutput. Если пропала только вторая картинка, проверь привязки и команду рисования. При ошибках Direct3D 12 проверь коды возврата HRESULT и сообщения отладочного слоя. В этом опыте показаны три смоделированных случая.</p>
    </details>
  </>
}
