export const engineTopics = [
  {
    id:'win32', name:'Окно Win32', terms:'Windows винда окна в Windows HWND WndProc WM_CREATE WM_LBUTTONDOWN WM_SIZE WM_CLOSE WM_DESTROY WM_QUIT CreateWindow журнал сообщений мышь wParam lParam DefWindowProc',
    title:'Как Windows общается с игрой?',
    task:'Щёлкни по острову и разверни окно. Сравни в журнале координаты и размеры. Затем сверни, восстанови и закрой окно.',
    question:'Игрок нажал крестик. В какой момент можно предложить сохранить мир?',
    answers:['При WM_CLOSE','После WM_QUIT','При WM_SIZE'], correct:0,
    why:'WM_CLOSE даёт возможность спросить игрока и отменить закрытие. После уничтожения последнего окна приложение обычно завершает цикл сообщений.',
    source:'Common/Window.cpp#L265-L280', docs:'learnwin32/window-messages', more:['Схема запуска','#project-map/dx12']
  },
  {
    id:'loop', name:'Игровой цикл', terms:'game loop PeekMessage Update Draw время кадра FPS delta time dt таймер',
    title:'Почему на быстром компьютере игра ускоряется?',
    task:'Обе машины должны проехать 3 м за секунду. Выбери частоту кадров и сравни их путь.',
    question:'Прошло 20 мс. Сколько проедет машина при скорости 3 м/с?',
    answers:['3 м','6 см','60 см'], correct:1,
    why:'20 мс — это 0,02 с. Умножаем на 3 м/с и получаем 0,06 м. За один кадр машина проедет 6 см.',
    source:'Common/d3dApp.cpp#L206-L251', docs:'api/winuser/nf-winuser-peekmessagew', more:['Роль CPU в рендере','#cpu-render']
  },
  {
    id:'simulation', name:'Шаг симуляции', terms:'физика фиксированный шаг времени fixed timestep Update Draw накопитель аккумулятор остаток dt просадка FPS',
    title:'Сколько раз обновить мир за один кадр?',
    task:'Машина едет со скоростью 3 м/с. Симуляция обновляет её положение каждые 20 мс. Сравни пять кадров разной длины и проверь, куда уходит остаток времени.',
    question:'Накопилось 12 мс. Следующий кадр добавил ещё 9 мс. Что произойдёт при шаге симуляции 20 мс?',
    answers:['Два шага без остатка','Один шаг и 1 мс в запасе','Ни одного шага'], correct:1,
    why:'12 + 9 = 21 мс. На один полный шаг уйдёт 20 мс, ещё 1 мс перейдёт в следующий кадр.',
    source:'Common/d3dApp.cpp#L206-L251', docs:'api/winuser/nf-winuser-peekmessagew', more:['Сравнить время CPU и GPU','#cpu-render/time']
  },
  {
    id:'input', name:'Ввод и камера', terms:'WASD клавиатура мышь поворот направление Shift WM_KEYDOWN WM_KEYUP автоповтор VoxelCameraController',
    title:'Куда сдвинется камера при нажатии W?',
    task:'Выбери клавиши и поверни камеру на плане. Сравни смещение за один кадр с ускорением и без него.',
    question:'Игрок держит W. Как двигать камеру между сообщениями клавиатуры?',
    answers:['Ждать автоповтора','Проверять состояние W в Update','Сдвигать камеру в Present'], correct:1,
    why:'Нажатие и отпускание меняют состояние клавиши. Каждый вызов Update читает его и вычисляет шаг по времени кадра.',
    source:'MGPU-Voxels/src/Controllers/Camera/VoxelCameraController.cpp#L38-L78', docs:'inputdev/wm-keydown', more:['Обработка ввода','#project-map/events']
  },
  {
    id:'setup', name:'Запуск DX12', terms:'инициализация Direct3D 12 DXGI адаптер D3D12CreateDevice DIRECT очередь CreateSwapChainForHwnd swap chain RTV GetBuffer',
    title:'Что нужно создать до первого кадра?',
    task:'Собери цепочку от устройства до целей рендера. Попробуй получить буфер до создания цепочки показа.',
    question:'Что вместе с HWND передают в CreateSwapChainForHwnd для Direct3D 12?',
    answers:['Очередь DIRECT и описание цепочки','Аллокатор и список команд','Камеру и матрицу проекции'], correct:0,
    why:'DXGI связывает окно с графической очередью. Описание задаёт формат, число буферов и способ показа.',
    source:'Common/Window.cpp#L377-L396', docs:'api/dxgi1_2/nf-dxgi1_2-idxgifactory2-createswapchainforhwnd', more:['Окно и буферы в проекте','#project-map/dx12']
  },
  {
    id:'dx12', name:'Кадр DX12', terms:'DirectX 12 DirectX12 Direct3D 12 D3D12 DXGI swap chain очередь список команд PSO fence Present барьер синхронизация',
    title:'Как отправить кадр на видеокарту?',
    task:'Пройди один кадр от записи команд до сигнала GPU. Проверь, когда можно снова использовать память команд.',
    question:'Сразу после Present можно сбросить аллокатор этого кадра?',
    answers:['Да, кадр уже готов','Да, если есть три буфера','После подтверждения GPU'], correct:2,
    why:'Present ставит кадр на показ. Дождись, пока значение fence достигнет отметки последней работы с этим аллокатором.',
    source:'MGPU-Voxels/SampleApp.cpp#L252-L278', docs:'direct3d12/creating-a-basic-direct3d-12-component', more:['Буферы кадра','#buffers']
  },
  {
    id:'upload', name:'Загрузка меша', terms:'ресурсы геометрия загрузка чанка версии ревизия fence VoxelAssets RecordUploads MarkSubmitted PublishCompletedUploads',
    title:'Когда новый меш заменит старый?',
    task:'Отправь обновлённый меш на GPU. Измени блок ещё раз до завершения загрузки и проверь, что попадёт в кадр.',
    question:'GPU закончил загрузку версии 2. Для того же чанка уже запрошена версия 3. Что опубликовать?',
    answers:['Версию 2','Обе версии','Оставить прежний меш до готовности версии 3'], correct:2,
    why:'Fence подтверждает завершение работы. Совпадение ревизий показывает, подходит ли результат текущей заявке.',
    source:'MGPU-Voxels/src/Assets/VoxelAssets.cpp#L297-L346', docs:'direct3d12/fence-based-resource-management', more:['Загрузка в проекте','#project-map/upload']
  },
  {
    id:'shaders', name:'Шейдеры', terms:'ресурсы HLSL SRV GPU текстура материал дескриптор descriptor heap root signature пиксельный шейдер sampler',
    title:'Откуда шейдер берёт цвет?',
    task:'Выбери текстуру блока и точку на ней. Измени яркость и проследи, какие числа получит пиксельный шейдер.',
    question:'Как заменить камень на дерево, сохранив тот же шейдер и меш?',
    answers:['Изменить размер окна','Привязать к t0 другую текстуру','Поменять индексы вершин'], correct:1,
    why:'В этом примере шейдер всегда читает t0. Достаточно указать другой дескриптор текстуры при записи команд.',
    source:'MGPU-Voxels/Shaders/Default.hlsl#L125-L153', docs:'direct3d12/root-signatures', more:['Треугольники и свет','#single-gpu']
  },
  {
    id:'resize', name:'Смена размера', terms:'Windows DXGI ResizeBuffers WM_SIZE WM_EXITSIZEMOVE viewport aspect проекция камера растяжение размеры окна отладка',
    title:'Почему маяк сплющился?',
    task:'Окно стало у́же. Выбери действия движка в правильном порядке, чтобы вернуть сцене исходные пропорции.',
    question:'Новые буферы созданы, но форма объектов всё ещё искажена. Что проверить?',
    answers:['Размер viewport и проекцию','Количество текстур','Скорость симуляции'], correct:0,
    why:'Viewport задаёт область вывода в пикселях. Для перспективы с фиксированным вертикальным углом обзора пересчитай отношение ширины к высоте в матрице проекции.',
    source:'Common/Window.cpp#L328-L365', docs:'api/dxgi/nf-dxgi-idxgiswapchain-resizebuffers', more:['Проходы рендерера','#render']
  },
  {
    id:'debug', name:'Отладка кадра', terms:'пустой экран чёрный черный кадр отладочный слой диагностика HRESULT CanRender main_chunks RecordOutput Present',
    title:'Почему в окне нет острова?',
    task:'Сравни изображение сцены с буфером окна. Проверь счётчики кадра и выбери, как вернуть остров.',
    question:'В главном проходе остров виден. В буфере окна остался только цвет очистки. Где искать ошибку?',
    answers:['В генераторе мира','В переносе цвета в буфер окна','В обработчике клавиатуры'], correct:1,
    why:'Сцена уже нарисована в промежуточную текстуру. Проверь, что RecordOutput читает эту текстуру и пишет в текущий буфер окна.',
    source:'MGPU-Voxels/src/Rendering/VoxelRenderer.cpp#L336-L366', docs:'direct3d12/understanding-the-d3d12-debug-layer', more:['Профилирование','#profiling']
  },
  {
    id:'exit', name:'Сохранение и выход', terms:'закрытие окна сохранение мира выход ошибка файла диск повтор отмена FlushSave world.vxl WM_CLOSE WM_DESTROY WM_QUIT',
    title:'Что останется в мире после выхода из игры?',
    task:'Игрок добавил оранжевый блок. Попробуй закрыть учебное окно при ошибке записи и проверь, что загрузится в следующий раз. Опыт не меняет файлы на диске.',
    question:'Запись не удалась. Как оставить окно открытым и сохранить правки в памяти?',
    answers:['Отменить закрытие','Выйти без сохранения','Завершить цикл сообщений'], correct:0,
    why:'При отмене обработчик WM_CLOSE возвращает управление игре. Правки остаются в памяти, поэтому их можно сохранить позже.',
    source:'MGPU-Voxels/SampleApp.cpp#L118-L129', docs:'learnwin32/window-messages', more:['Проверить файл world.vxl','#roadmap/world-9']
  },
  {
    id:'first-frame', name:'Практика C++', terms:'FirstFrame.cpp разбор по строкам по строчкам заливка окна wWinMain ClearRenderTargetView',
    title:'От заливки окна до бесконечного воксельного мира',
    task:'Разбери примеры на C++ по строкам. Настрой куб, текстуру, свет и камеру. Собери чанк, подгружай мир на ходу, объединяй грани и отсекай чанки вне поля зрения.',
    question:'Где в Draw разместить команду рисования фигуры, чтобы её было видно?',
    answers:['Перед очисткой цвета','После очистки до перехода в PRESENT','После Close'], correct:1,
    why:'Очистка закрашивает прежний результат. Рисуй, пока цель в состоянии RENDER_TARGET и список открыт для записи.',
    source:'MGPU-Voxels/SampleApp.cpp#L252-L278', docs:'direct3d12/creating-a-basic-direct3d-12-component', more:['Устройство кадра','#engine/dx12']
  }
] as const

export function engineTopic(path:string) {
  return engineChapterFor('engine/'+path)?.topic??engineTopics[0]
}

export type EngineTopicId=typeof engineTopics[number]['id']
export const engineChapters=[
  ...engineTopics.map(topic=>({
    id:topic.id,path:'engine/'+topic.id,title:topic.name,description:topic.task,
    terms:topic.title+' '+topic.terms,topic
  })),
  {id:'terms',path:'engine/terms',title:'Словарь',description:'Найди термин Win32 или DirectX 12 и открой опыт, в котором он встречается.',
    terms:'словарь движка перевод определения сокращения',topic:undefined},
  {id:'test',path:'engine/test',title:'Итоговый тест',description:'Реши двенадцать задач о работе движка и повтори темы, в которых были ошибки.',
    terms:'проверка знаний вопросы основы движка',topic:undefined}
] as const

export function engineChapterFor(path:string){
  const [section,id]=path.split('/')
  if(section!=='engine')return
  return engineChapters.find(c=>c.id===id)??engineChapters[0]
}

export type WindowMode = 'normal'|'maximized'|'minimized'|'closed'
export type WindowEvent = 'create'|'click'|'maximize'|'minimize'|'restore'|'close'
export const initialWindow = {mode:'normal' as WindowMode, maximized:false, event:'create' as WindowEvent, x:0, y:0, ctrl:false, shift:false}
export function windowEvent(state:typeof initialWindow, event:WindowEvent, u=0, v=0, keys?:{ctrlKey:boolean,shiftKey:boolean}):typeof initialWindow {
  if(event==='create')return initialWindow
  if(state.mode==='closed')return state
  if(event==='close')return {...state,mode:'closed',event}
  if(event==='minimize')return {...state,mode:'minimized',event}
  if(event==='restore' || event==='maximize'){
    const maximized=event==='maximize'||(state.mode==='minimized'&&state.maximized)
    return {...state,mode:maximized?'maximized':'normal',maximized,event}
  }
  if(state.mode==='minimized')return state
  const [width,height]=clientSize(state.maximized)
  const pixel=(uv:number,size:number)=>Math.min(size-1,Math.max(0,Math.floor(size*uv)))
  return {...state,event,x:pixel(u,width),y:pixel(v,height),ctrl:!!keys?.ctrlKey,shift:!!keys?.shiftKey}
}
export const clientSize=(maximized:boolean)=>maximized?[1280,800]:[960,600]

// Keep only the messages illustrated in the lesson. One action can produce several.
export type WindowMessage = {
  name:string, label:string, wParam:string, lParam:string, explanation:string
}
export const windowLogLimit=6
function windowMessages(state:typeof initialWindow):WindowMessage[]{
  const {event,maximized,x,y,ctrl,shift}=state
  const unused='Не используется'
  if(event==='close')return [
    {name:'WM_CLOSE',label:'Запрос на выход',wParam:unused,lParam:unused,
      explanation:'Пока окно существует, игра может спросить, сохранять ли мир. Чтобы отменить выход, обработчик возвращает 0 без вызова DestroyWindow или DefWindowProc.'},
    {name:'WM_DESTROY',label:'Уничтожение окна',wParam:unused,lParam:unused,
      explanation:'Окно уже уничтожается. Движок удаляет его из списка открытых окон. Если список пуст, PostQuitMessage(0) просит поток завершить цикл.'},
    {name:'WM_QUIT',label:'Выход из цикла',wParam:'0 · код выхода',lParam:unused,
      explanation:'Это сообщение адресовано потоку. Его читает PeekMessage в главном цикле. Вызова WndProc для WM_QUIT не будет, поэтому ветка case WM_QUIT там не сработает.'}
  ]
  if(event==='click')return [{
    name:'WM_LBUTTONDOWN',label:'X '+x+' · Y '+y,
    wParam:['MK_LBUTTON',ctrl&&'MK_CONTROL',shift&&'MK_SHIFT'].filter(Boolean).join(' | '),
    lParam:'X = '+x+' · Y = '+y,
    explanation:'В lParam младшие 16 бит хранят X, следующие 16 бит — Y. Макросы GET_X_LPARAM и GET_Y_LPARAM сохраняют знак координат. В wParam флаг MK_LBUTTON означает нажатие левой кнопки. Зажатые Ctrl и Shift добавляют свои флаги.'
  }]
  const messages:WindowMessage[]=[]
  if(event==='create')messages.push({
    name:'WM_CREATE',label:'Создание окна',wParam:unused,lParam:'Указатель на CREATESTRUCT',
    explanation:'Windows вызывает WndProc ещё до возврата из CreateWindowW. В структуре CREATESTRUCT есть заголовок, стиль и размеры окна. Рендерер в этот момент может быть ещё не готов.'
  })
  const minimized=event==='minimize'
  const [width,height]=clientSize(maximized)
  messages.push({
    name:'WM_SIZE',label:minimized?'Свёрнуто':width+' × '+height,
    wParam:minimized?'SIZE_MINIMIZED':maximized?'SIZE_MAXIMIZED':'SIZE_RESTORED',
    lParam:minimized?'Размер не используем':'Ширина = '+width+' · высота = '+height,
    explanation:minimized?'Сначала проверь wParam. При сворачивании пропусти изменение буферов и расчёт пропорций камеры. Продолжай обрабатывать сообщения, чтобы заметить восстановление окна.':
      (maximized?'SIZE_MAXIMIZED означает, что окно развёрнуто. Если его свернуть и открыть снова, оно вернётся в этот режим. ':'SIZE_RESTORED означает обычный размер окна. Это значение можно увидеть даже при первом открытии. ')+
      'Младшие 16 бит lParam задают ширину клиентской области, следующие 16 бит — высоту.'
  })
  return messages
}

export function windowLog(state:typeof initialWindow,previous:WindowMessage[]=[]){
  const messages=windowMessages(state)
  return state.event==='create'?messages:[...previous,...messages].slice(-windowLogLimit)
}

// One update per frame. Use whole presented frames for both cars.
export function travel(fps:number,elapsedMs:number){
  const frames=Math.floor(elapsedMs*fps/1000)
  return {frames,perFrame:frames*.05,perSecond:frames*3/fps}
}

// Equal elapsed time in each scenario, with different intervals between draws.
export const intervals=[
  {label:'Ровный темп',ms:[20,20,20,20,20]},
  {label:'Разный темп',ms:[8,24,15,37,16]},
  {label:'Долгий кадр',ms:[10,10,60,10,10]}
]
export const stepMs=20
export function simulateFrames(deltas:readonly number[],carry:boolean){
  let rest=0,total=0
  return deltas.map(dt=>{
    const before=rest,available=before+dt
    const steps=Math.floor(available/stepMs)
    const remainder=available%stepMs
    rest=carry?remainder:0
    total+=steps
    return {before,dt,steps,remainder,total,cm:total*stepMs*300/1000}
  })
}

// WM_CLOSE can be cancelled while the edited world is still in memory.
export type ExitStage='playing'|'error'|'cancelled'|'saved'|'discarded'
export type ExitAction='close'|'retry'|'cancel'|'discard'|'reset'
export function exitStep(stage:ExitStage,action:ExitAction,writable:boolean):ExitStage{
  if(action==='reset')return 'playing'
  if(stage==='error'){
    if(action==='cancel')return 'cancelled'
    if(action==='discard')return 'discarded'
    if(action==='retry')return writable?'saved':'error'
  }
  if((stage==='playing'||stage==='cancelled')&&action==='close')return writable?'saved':'error'
  return stage
}

// Horizontal slice of VoxelCameraController::Update at 60 FPS, without pitch.
// The controller applies each key independently, including diagonal movement.
export function cameraStep(keys:readonly string[],yaw:number){
  const held=(key:string)=>Number(keys.includes(key))
  const speed=keys.includes('Shift')?150:15
  const forward=held('W')-held('S'),right=held('D')-held('A')
  const angle=yaw*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  const axis=(v:number)=>Math.abs(v)<1e-10?0:v*speed/60
  const x=axis(forward*s+right*c),z=axis(forward*c-right*s)
  return {speed,forward,right,x,z,distance:Math.hypot(x,z)}
}

// The sample window and DXGI factory already exist. Each remaining operation
// consumes the result of the previous one.
export const setupSteps=[
  {name:'Устройство',call:'D3D12CreateDevice',
    why:'Устройство даёт приложению доступ к выбранному адаптеру. Через него мы создадим очередь и дескрипторы.',
    code:'Check(D3D12CreateDevice(adapter,\n    D3D_FEATURE_LEVEL_11_0,\n    IID_PPV_ARGS(&device)));'},
  {name:'Очередь DIRECT',call:'CreateCommandQueue',
    why:'Графическая очередь принимает команды рисования. Именно её DXGI свяжет с окном.',
    code:'D3D12_COMMAND_QUEUE_DESC q{};\nq.Type = D3D12_COMMAND_LIST_TYPE_DIRECT;\nCheck(device->CreateCommandQueue(\n    &q, IID_PPV_ARGS(&queue)));'},
  {name:'Цепочка показа',call:'CreateSwapChainForHwnd',
    why:'Цепочка показа хранит несколько буферов цвета. В каждый момент DXGI указывает, в какой из них записывать следующий кадр.',
    code:'Check(factory->CreateSwapChainForHwnd(\n    queue.Get(), hwnd, &desc,\n    nullptr, nullptr, &swap));'},
  {name:'Буферы и RTV',call:'GetBuffer',
    why:'Получи каждый буфер и создай для него RTV. Это описание того, как записывать цвет в ресурс. Для очистки выбери RTV по текущему индексу буфера.',
    code:'for (UINT i = 0; i < desc.BufferCount; ++i) {\n    Check(swap->GetBuffer(i,\n        IID_PPV_ARGS(&buffers[i])));\n    device->CreateRenderTargetView(\n        buffers[i].Get(), nullptr, rtv[i]);\n}'}
] as const

export function setupStatus(step:number,count:number){
  return {buffers:step>=3?count:0,views:step>=4?count:0,ready:step===setupSteps.length}
}

// One live mesh slot. A second edit can supersede an in-flight upload.
export const initialUpload={requested:2,visible:1,sent:0,completed:7,target:8}
export type UploadAction='send'|'edit'|'finish'|'publish'
export function uploadStep(state:typeof initialUpload,action:UploadAction){
  const {requested,visible,sent,completed,target}=state
  if(action==='send'&&!sent&&requested!==visible)return {...state,sent:requested}
  if(action==='edit'&&sent===2&&requested===2&&completed<target)return {...state,requested:3}
  if(action==='finish'&&sent)return {...state,completed:target}
  if(action==='publish'&&sent&&completed>=target)
    return {...state,visible:sent===requested?sent:visible,sent:0,target:target+1}
  return state
}

export const frameSteps=[
  {
    name:'Запись',call:'Reset',state:'PRESENT',
    text:'CPU выбирает буфер окна. Счётчик завершения GPU (fence) уже достиг 7. Можно снова использовать аллокатор — память для записи команд. Для нового списка запланируем отметку 8.',
    code:'i = swap->GetCurrentBackBufferIndex();\nallocator->Reset();\nlist->Reset(allocator, pso);'
  },
  {
    name:'Барьер',call:'ResourceBarrier',state:'RENDER_TARGET',
    text:'Чтобы рисовать в буфер, запиши переход из состояния показа в состояние цели рендера. RTV указывает, в какой ресурс писать цвет. Очистка задаёт фон. Пока CPU только записывает эти команды.',
    code:'Transition(buffer[i], PRESENT, RENDER_TARGET);\nlist->OMSetRenderTargets(1, &rtv, FALSE, nullptr);\nlist->ClearRenderTargetView(rtv, sky, 0, nullptr);'
  },
  {
    name:'Сцена',call:'DrawIndexedInstanced',state:'RENDER_TARGET',
    text:'После привязки ресурсов и геометрии CPU записывает команду рисования. Индексы выбирают вершины треугольников. На GPU вершинный шейдер преобразует координаты, а пиксельный вычислит цвет.',
    code:'BindScene(list);\nlist->DrawIndexedInstanced(\n    indexCount, 1, 0, 0, 0);'
  },
  {
    name:'Закрытие',call:'Close',state:'PRESENT',
    text:'Запиши обратный переход в PRESENT. Close завершает запись. Закрытый список всё ещё у процессора, поэтому результат пока виден только в прогнозе.',
    code:'Transition(buffer[i], RENDER_TARGET, PRESENT);\nlist->Close();'
  },
  {
    name:'Отправка',call:'ExecuteCommandLists',state:'PRESENT',
    text:'CPU передаёт готовый список графической очереди. Теперь GPU может начать выполнение. До завершения работы нельзя переиспользовать память команд этого кадра.',
    code:'ID3D12CommandList* batch[] = { list };\nqueue->ExecuteCommandLists(1, batch);'
  },
  {
    name:'Показ',call:'Present',state:'PRESENT',
    text:'DXGI получает запрос на показ. Затем CPU ставит в очередь сигнал со значением 8. В нашем примере видеокарта пока дошла только до 7. Попробуй сбросить аллокатор.',
    code:'swap->Present(1, 0);\nqueue->Signal(fence, 8);'
  },
  {
    name:'Готово',call:'GetCompletedValue',state:'PRESENT',
    text:'Видеокарта выполнила команды и сигнал. Аллокатор свободен. Fence подтверждает выполнение работы в очереди. Момент физического обновления монитора зависит ещё и от системы вывода.',
    code:'if (fence->GetCompletedValue() >= 8) {\n    allocator->Reset();\n}'
  }
] as const

export function frameStatus(step:number){
  const done=step===frameSteps.length-1
  return {
    submitted:step>=4, present:step>=5, completed:done?8:7,
    preview:step===0?'empty':step===1?'sky':'island',
    queue:done?'Выполнено':step>=4?'В работе':'Ожидает список'
  }
}

export const resizeSteps=[
  {label:'Дождаться GPU',why:'GPU может ещё писать в старые буферы. Сначала дождись завершения всех очередей, которые их используют.'},
  {label:'Отпустить буферы',why:'Ссылки на старые буферы мешают DXGI заменить их. Освободи их после завершения работы GPU.'},
  {label:'Вызвать ResizeBuffers',why:'Только теперь можно изменить размеры буферов цепочки показа. Сами размеры окна уже известны из WM_SIZE.'},
  {label:'Обновить вид камеры',why:'Получи новые буферы, создай для них RTV и подходящую текстуру глубины. Обнови viewport, область отсечения и пропорции камеры.'}
] as const

export function resizeStatus(width:number,step:number){
  const ready=step===resizeSteps.length
  return {ready,bufferWidth:step<2?960:step===2?null:width,aspect:(ready?width:960)/600}
}
