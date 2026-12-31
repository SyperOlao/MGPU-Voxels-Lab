import {stepMs,frameSteps,type cameraStep,type travel,type simulateFrames,type initialUpload,
  type frameStatus,type setupStatus,type resizeStatus,type ExitStage} from './engineModel'

type Reading={label:string,value:string,title:string,text:string,code:string}
export type Analysis={
  title:string
  rows:Reading[]
  focus?:number
  language?:'C++'|'HLSL'
  project:string
  link:[label:string,href:string]
  experiment:[question:string,action:string,result:string]
}

const n=(x:number,digits=3)=>x.toLocaleString('ru-RU',{maximumFractionDigits:digits})

export function loopAnalysis(fps:number,{frames,perFrame,perSecond}:ReturnType<typeof travel>):Analysis{
  const dt=1000/fps,cm=300/fps,diff=(perFrame-perSecond)*100
  return {
    title:'Как получился путь машин',
    rows:[
      {label:'Время кадра',value:n(dt)+' мс',title:'Сколько времени учёл таймер',
        text:'Делим 1000 мс на '+fps+'. В модели все кадры равны. Завершённых кадров — '+frames+'. Они заняли '+n(frames*dt)+' мс. Доля следующего кадра пока не влияет на положение машины.',
        code:'double dt = 1.0 / '+fps+';  // секунды\ndouble elapsed = frames * dt;'},
      {label:'Шаг по времени',value:n(cm)+' см',title:'Что означает 3 м/с',
        text:'За один кадр зелёная машина проходит 300 / '+fps+' ≈ '+n(cm)+' см. За все завершённые кадры получается '+n(perSecond*100)+' см. Оранжевая каждый раз прибавляет 5 см и уже прошла '+n(perFrame*100)+' см.',
        code:'double step = 3.0 / '+fps+';\ndouble meters = step * frames;'},
      {label:'Разница в пути',value:n(Math.abs(diff))+' см',title:'Где проявляется ошибка',
        text:(frames===0?'Обе машины стоят на старте.':fps===60?'При 60 FPS оба способа дают 5 см за кадр.':'Оранжевая машина '+(diff>0?'опережает зелёную':'отстаёт от зелёной')+' на '+n(Math.abs(diff))+' см.')+' За полную секунду оранжевая проедет '+n(fps*.05)+' м, зелёная — 3 м. Проверь крайние частоты.',
        code:'double orange = 0.05 * frames;\ndouble green = 3.0 * frames / '+fps+'.0;'}
    ],
    project:'В D3DApp::Run таймер обновляется перед Update и Draw. Контроллер камеры читает DeltaTime в секундах. Счётчик FPS в заголовке окна нужен для наблюдения за производительностью.',
    link:['Посмотреть расчёт шага камеры','#engine/input'],
    experiment:['Почему при 144 FPS за 10 мс машина проедет меньше 3 см?',
      'Выбери 144 FPS, установи 10 мс и сдвинь ползунок до 14 мс. Смотри на число завершённых кадров.',
      'Первый кадр заканчивается примерно через 6,94 мс, второй — через 13,89 мс. В первой точке виден один шаг длиной около 2,08 см, во второй — два. В конце секунды все 144 шага дадут ровно 3 м.']
  }
}

export function simulationAnalysis(frames:ReturnType<typeof simulateFrames>,index:number,carry:boolean):Analysis{
  const {before,dt,steps,remainder,total,cm}=frames[index]
  const available=before+dt,rest=carry?remainder:0
  const elapsed=frames.slice(0,index+1).reduce((sum,f)=>sum+f.dt,0)
  const lost=elapsed-total*stepMs-rest
  return {
    title:'Баланс времени к кадру '+(index+1),
    rows:[
      {label:'Накоплено',value:available+' мс',title:'Сколько шагов помещается',
        text:'К '+before+' мс с прошлого кадра добавляем '+dt+' мс. Целая часть от деления '+available+' на '+stepMs+' даёт число обновлений. Остаток равен '+remainder+' мс.',
        code:'int lag = '+before+' + '+dt+';\nint steps = lag / '+stepMs+';  // '+steps+'\nint rest = lag % '+stepMs+';   // '+remainder},
      {label:'Время симуляции',value:total*stepMs+' мс',title:'Сколько раз сдвинулась машина',
        text:'На один шаг приходится 3 м/с × 0,020 с = 6 см. За этот кадр машина прошла '+steps*6+' см. Всего обновлений — '+total+', путь — '+cm+' см. Вызовов Draw с начала опыта — '+(index+1)+'.',
        code:'for (int i = 0; i < '+steps+'; ++i)\n    UpdateWorld(0.020f);\nDraw();'},
      {label:'Потеряно',value:lost+' мс',title:'Куда ушло прошедшее время',
        text:'К концу выбранного кадра прошло '+elapsed+' мс. Из них симуляция обработала '+total*stepMs+' мс, в запасе '+rest+' мс. '+(carry?'Сумма этих величин равна прошедшему времени. Запас пригодится следующему кадру.':'Сброс остатка уже отнял '+lost+' мс. Их не получится вернуть на следующем шаге.'),
        code:'int carried = '+rest+';\nint lost = '+elapsed+' - '+total+' * '+stepMs+' - carried;'}
    ],
    project:'В MGPU-Voxels при открытии настроек по F1 таймер останавливают, а при возврате запускают снова. Так время в диалоге не превращается в большой скачок камеры.',
    link:['Сравнить с ограничением dt в FirstCamera.cpp','#engine/first-frame/camera'],
    experiment:['Почему одного if мало для долгого кадра?',
      'Включи перенос остатка, выбери «Долгий кадр» и открой третий столбец. Попробуй заменить цикл while одной проверкой на бумаге.',
      'За первые два интервала набрался один шаг. Следующие 60 мс дают ещё три. С while путь к концу третьего кадра равен 24 см. Один if дал бы всего 12 см и оставил бы ещё 40 мс необработанного времени.']
  }
}

export function inputAnalysis(yaw:number,{forward:f,right:r,speed,x,z,distance}:ReturnType<typeof cameraStep>):Analysis{
  const a=yaw*Math.PI/180,s=Math.sin(a),c=Math.cos(a),step=speed/60
  const pair=(x:number,z:number)=>'(X = '+n(Math.abs(x)<1e-10?0:x)+', Z = '+n(Math.abs(z)<1e-10?0:z)+')'
  return {
    title:'Как клавиши меняют координаты',
    rows:[
      {label:'Вперёд и вправо',value:'f = '+f+' · r = '+r,title:'Сначала вычитаем противоположности',
        text:'Для каждой зажатой клавиши берём 1, для отпущенной — 0. Разность W и S задаёт движение вдоль взгляда. Разность D и A отвечает за боковой шаг. '+(!f&&!r?'Сейчас обе разности равны нулю.':'Отрицательный знак разворачивает соответствующий шаг.'),
        code:"int f = keys['W'] - keys['S'];  // "+f+"\nint r = keys['D'] - keys['A'];  // "+r},
      {label:'Поворот',value:yaw+'°',title:'Из направлений камеры в оси мира',
        text:'На плане пара чисел задаёт X и Z. При повороте на '+yaw+'° вектор вперёд равен '+pair(s,c)+', вправо — '+pair(c,-s)+'. Умножь их на f и r, сложи и умножь на шаг '+n(step)+'. Получится смещение '+pair(x,z)+'.',
        code:'float y = XMConvertToRadians('+yaw+'.0f);\nfloat step = '+speed+'.0f / 60;\nfloat dx = (f * std::sin(y) + r * std::cos(y)) * step;\nfloat dz = (f * std::cos(y) - r * std::sin(y)) * step;'},
      {label:'Длина шага',value:n(distance)+' ед.',title:'Что изменит нормализация',
        text:'Длина смещения равна √(ΔX² + ΔZ²). '+(f&&r?'По диагонали два шага дают '+n(step)+' × √2 ≈ '+n(distance)+' ед.':'Попробуй оставить только W и D, чтобы получить диагональ.')+' Если перед умножением на скорость привести ненулевое направление к единичной длине, шаг составит '+n(distance?step:0)+' ед.',
        code:'auto move = XMVectorAdd(XMVectorScale(forward, f),\n                        XMVectorScale(right, r));\nif (f || r) {\n    auto dir = XMVector3Normalize(move);\n    position = XMVectorAdd(position, XMVectorScale(dir, step));\n}'}
    ],
    project:'VoxelCameraController применяет каждую клавишу отдельно. В FirstCamera.cpp сумма направлений нормализуется. Для честного сравнения здесь в обоих расчётах взята одна и та же скорость.',
    link:['Сравнить WASD в FirstCamera.cpp','#engine/first-frame/camera'],
    experiment:['Как двигаться точно вдоль X при повороте на 45°?',
      'Оставь W и D, отпусти Shift и выставь 45°. Затем добавь S.',
      'В первом случае обе составляющие X положительны, а составляющие Z взаимно уничтожаются. Получится примерно 0,354 ед. вдоль X. При добавлении S остаётся только шаг вправо длиной 0,25 ед.']
  }
}

export function setupAnalysis(step:number,count:number,{buffers,views}:ReturnType<typeof setupStatus>):Analysis{
  const bytes=960*600*4
  return {
    title:'Что уже можно использовать',focus:step>=4?2:step>=3?1:0,
    rows:[
      {label:'Очередь DIRECT',value:step>=2?'Создана':'Ожидает',title:'Кто создаёт ресурсы и кто принимает команды',
        text:(step===0?'Адаптер выбран. Создай устройство, чтобы получить доступ к его ресурсам.':step===1?'Устройство уже есть. Теперь через него можно создать очередь.':step===2?'Графическая очередь готова. Её можно передать в CreateSwapChainForHwnd.':'Цепочка показа уже связана с графической очередью.')+' Для показа через DXGI нужна очередь DIRECT. После создания проверь её тип через GetDesc. Очередь COPY подходит для копирования данных, но не для показа.',
        code:'// После создания очереди\nauto desc = queue->GetDesc();\nassert(desc.Type == D3D12_COMMAND_LIST_TYPE_DIRECT);'},
      {label:'Буферы цвета',value:buffers+' из '+count,title:'Сколько памяти занимает цвет',
        text:'Возьмём окно 960 × 600 и формат RGBA8. На каждый из четырёх каналов приходится один байт. Один буфер содержит '+n(bytes)+' байт цвета. Для выбранного количества нужно '+n(bytes*count)+' байт без учёта выравнивания, глубины и других целей.',
        code:'size_t one = 960 * 600 * 4;\nsize_t colorBytes = one * '+count+';'},
      {label:'Дескрипторы RTV',value:views+' из '+count,title:'Как выбрать правильную цель',
        text:'В куче RTV нужно '+count+' мест с индексами от 0 до '+(count-1)+'. Каждое описание указывает на свой буфер. Шаг между дескрипторами сообщает устройство. Для очистки бери дескриптор по текущему индексу DXGI.',
        code:'auto handle = heap->GetCPUDescriptorHandleForHeapStart();\nauto i = swap->GetCurrentBackBufferIndex();\nhandle.ptr += SIZE_T(i) * stride;'}
    ],
    project:'Window::CreateSwapChain задаёт формат R8G8B8A8_UNORM и три буфера. В FirstFrame.cpp их два. Обрати внимание, как одно значение count связывает создание цепочки и выделение мест под RTV.',
    link:['Открыть конструктор в FirstFrame.cpp','#engine/first-frame'],
    experiment:['Что сломается, если добавить буфер и забыть про RTV?',
      'Собери цепочку с двумя буферами. Затем выбери три, дойди до «Цепочка показа» и сравни число буферов и готовых RTV.',
      'До последнего шага у цепочки уже есть три буфера, а у приложения ещё нет целей для очистки. Если оставить в куче лишь два места, для индекса 2 не будет допустимого дескриптора. Увеличь и размер кучи, и число создаваемых представлений.']
  }
}

export function frameAnalysis(step:number,{submitted,present,completed}:ReturnType<typeof frameStatus>):Analysis{
  const done=completed>=8,recording=step<3
  return {
    title:'Кто сейчас работает с кадром',focus:step<3?0:step<5?1:2,
    rows:[
      {label:'Буфер окна',value:frameSteps[step].state,title:'Состояние, записанное в списке',
        text:(step===0?'Буфер пришёл из цепочки показа. Сначала разреши запись цвета.':recording?'В списке уже есть переход к цели рендера. Здесь допустимы очистка и рисование.':'В конце списка записан возврат в PRESENT для показа.')+' До выполнения списка на GPU плашка отражает результат записанных команд. Предварительный рисунок помогает их проверить.',
        code:'Transition(buffer, PRESENT, RENDER_TARGET);\nClearAndDraw();\nTransition(buffer, RENDER_TARGET, PRESENT);'},
      {label:'Список команд',value:recording?'Открыт':submitted?'Отправлен':'Закрыт',title:'Граница между записью и исполнением',
        text:(recording?'CPU ещё может добавлять команды.':!submitted?'Список закрыт, но очередь пока ничего не получила.':done?'GPU уже прошёл весь список.':'Очередь получила список. CPU может продолжить работу, пока GPU его исполняет.')+' Close завершает запись. Только ExecuteCommandLists передаёт готовый список очереди.',
        code:'Check(list->Close());\nID3D12CommandList* batch[] = { list };\nqueue->ExecuteCommandLists(1, batch);'},
      {label:'Аллокатор',value:done?'Свободен':submitted?'Ждёт GPU':recording?'Идёт запись':'Список закрыт',title:'Когда память можно использовать снова',
        text:(done?'Отметка 8 достигнута. Память команд можно вернуть в работу.':!submitted?'Отметка 7 относится к предыдущей работе. Сохрани команды текущего кадра до их исполнения.':present?'Запрос показа уже сделан, сигнал 8 поставлен в очередь. Пока видим 7, память ещё нужна.':'Список в очереди. В этой модели сигнал 8 будет поставлен после запроса показа.')+' Для следующего кадра можно взять другой свободный аллокатор.',
        code:'// После отправки и постановки сигнала 8\nauto completed = fence->GetCompletedValue();\nif (completed >= 8) Check(allocator->Reset());'}
    ],
    project:'В SampleApp::Draw отправка возвращает отметку очереди. Её получают и ресурсы кадра, и загрузки мешей. Затем вызывается Present. В учебной последовательности сигнал ставится после Present, как в FirstFrame.cpp.',
    link:['Как эта отметка защищает новый меш','#engine/upload'],
    experiment:['Можно ли закончить запись и увидеть старый кадр?',
      'Остановись на «Закрытие». Посмотри, получила ли очередь список. Перейди к «Показ» и нажми «Проверить Reset». Повтори проверку на шаге «Готово».',
      'На первом этапе остров есть только в прогнозе. На втором показ запрошен, но fence равен 7. Только на последнем шаге отметка 8 подтверждает завершение команд. Появление картинки на мониторе отдельно определяет система вывода.']
  }
}

export function uploadAnalysis({sent,requested,visible,completed,target}:typeof initialUpload):Analysis{
  const pending=sent!==0,stale=pending&&sent!==requested,finished=pending&&completed>=target,done=visible===requested
  return {
    title:'Можно ли заменить поверхность',focus:done||finished?2:pending&&!stale?1:0,
    rows:[
      {label:'Заявка на меш',value:'Версия '+requested,title:'Какая поверхность нужна миру',
        text:(stale?'На GPU отправили версию '+sent+', а после правки нужна версия '+requested+'.':finished?'GPU закончил копирование последней версии. Осталось опубликовать её в Update.':pending?'Загружается последняя запрошенная версия.':done?'Актуальная поверхность уже опубликована.':'Мир изменился. Для новой поверхности готова заявка на загрузку.')+' Номер ревизии сравнивают только внутри одной записи таблицы мешей.',
        code:'auto requested = slot.revision;  // '+requested+'\n'+(pending?'bool current = upload.revision == requested;  // '+!stale:'// В очереди нет загрузки этого меша.')},
      {label:'Загрузка',value:pending?completed+' из '+target:'Очередь пуста',title:'Что подтверждает fence',
        text:(finished?'Очередь дошла до отметки '+target+'. Теперь CPU может проверить результат.':pending?'Сейчас '+completed+' < '+target+'. Дождись, пока GPU закончит копирование.':done?'Завершённая заявка уже снята с проверки.':'При следующей отправке модель присвоит загрузке отметку '+target+'.')+' Отметка относится ко всей партии команд. Одна партия может содержать меши нескольких чанков.',
        code:'// Проверяем первую отправленную партию\nif (inFlight.empty()) return;\nif (!queue.IsFinish(inFlight.front().fence)) return;'},
      {label:'Меш для кадра',value:'Версия '+visible,title:'Что увидит следующий Update',
        text:(done?'При подготовке кадра ResolveMesh уже получит версию '+visible+'.':stale?'После сигнала проверка ревизии отклонит версию '+sent+'. Для кадра останется версия '+visible+'.':finished?'Загрузка завершена и номер совпадает. После проверки станет доступна версия '+sent+'.':'Пока новый меш не прошёл обе проверки, для кадра используется версия '+visible+'.')+' Это позволяет показывать прежнюю поверхность без дыры на месте чанка.',
        code:'// После сигнала GPU для живого чанка\nif (slot.revision == upload.revision)\n    slot.current = std::move(upload.version);'}
    ],
    project:'В PublishCompletedUploads движок также проверяет, остался ли чанк в мире. При быстром движении камеры чанк может покинуть область подгрузки ещё до окончания копирования.',
    link:['Разобрать отправку загрузок в проекте','#project-map/upload'],
    experiment:['Почему в кадре возможен переход сразу с версии 1 на 3?',
      'Отправь меш, добавь блок до завершения на GPU и дважды пройди до проверки в Update. Сравни обе отметки очереди.',
      'На отметке 8 завершается версия 2. Заявка уже изменилась, поэтому версия 1 остаётся видимой. На отметке 9 готова версия 3. После проверки кадр использует её, а промежуточную поверхность игрок так и не увидит.']
  }
}

export function shaderAnalysis(x:number,y:number,size:number,gain:number,rgb:number[],output:number[]):Analysis{
  const u=(x+.5)/size,v=(y+.5)/size
  return {
    title:'Путь от UV до пикселя',language:'HLSL',
    rows:[
      {label:'Координаты UV',value:n(u)+' · '+n(v),title:'Почему прибавляется половина',
        text:'В текстуре '+size+' × '+size+' номер текселя начинается с нуля. Чтобы попасть в его центр, прибавляем к номеру столбца и строки по 0,5 и делим на размер. В точке ('+x+', '+y+') получаем U ≈ '+n(u,5)+' и V ≈ '+n(v,5)+'.',
        code:'float2 cell = float2('+x+', '+y+');\nfloat2 uv = (cell + 0.5) / '+size+'.0;'},
      {label:'Выборка t0',value:rgb.join(' · '),title:'Зачем нужен сэмплер s0',
        text:'В учебной модели выбираем один ближайший тексель. Для формата UNORM канал со значением 255 даёт 1, а 0 даёт 0. В шейдере получаем RGB ≈ ('+rgb.map(c=>n(c/255)).join(' · ')+'). При линейной фильтрации между центрами смешались бы соседние цвета.',
        code:'Texture2D tile : register(t0);\nSamplerState nearest : register(s0);\n// Внутри пиксельного шейдера\nfloat3 rgb = tile.Sample(nearest, uv).rgb;'},
      {label:'Результат',value:output.join(' · '),title:'Как яркость меняет три канала',
        text:'Коэффициент gain равен '+gain+' / 100 = '+n(gain/100)+'. В пересчёте на байты после округления получаем '+rgb.map((c,i)=>'RGB'[i]+' ≈ '+c+' × '+n(gain/100)+' → '+output[i]).join(', ')+'. Альфа остаётся равной 1.',
        code:'float gain = '+gain+'.0 / 100.0;\nreturn float4(rgb * gain, 1.0);'}
    ],
    project:'В Default.hlsl у блока есть номер слоя pin.Layer. Он выбирает рисунок из массива текстур. Цвет рисунка умножается на цвет материала, затем шейдер учитывает освещение.',
    link:['Посмотреть влияние света на куб','#engine/first-frame/light'],
    experiment:['Как отличить чёрную текстуру от нулевой яркости?',
      'Выбери цветную точку и поставь 0 %. Смени материал и передвинь метку стрелками. Сравни «Выборка t0» и «Результат», затем верни 100 %.',
      'При нулевой яркости справа всегда чёрный цвет, хотя значения выборки меняются. При 100 % в этой модели все три выходных канала совпадают с исходными. Так можно проверить чтение текстуры отдельно от умножения.']
  }
}

export function resizeAnalysis(width:number,{ready,bufferWidth,aspect}:ReturnType<typeof resizeStatus>):Analysis{
  const ratio=width/600
  return {
    title:'Что меняется вместе с окном',focus:ready?2:bufferWidth===960?0:1,
    rows:[
      {label:'Окно',value:width+' × 600',title:'Почему маяк стал у́же',
        text:'Высота осталась прежней. Если вписать старый кадр шириной 960 в '+width+' пикселей, горизонтальный размер каждого объекта составит '+n(width/960*100,2)+' % от исходного. '+(ready?'Сейчас сцена уже построена заново.':'Пока новый кадр не нарисован, виден этот сжатый снимок.'),
        code:'float scaleX = '+width+'.0f / 960.0f;\nfloat scaleY = 600.0f / 600.0f;'},
      {label:'Буфер цвета',value:bufferWidth?bufferWidth+' × 600':'Нет ссылки',title:'Как меняется цель рендера',
        text:(bufferWidth===null?'Старые ссылки уже освобождены. Следующий вызов ResizeBuffers заменит буферы.':bufferWidth===960?'Сейчас приложение ещё держит старый буфер. Прежде чем отпускать ссылки, дождись работы GPU.':'Цепочка уже получила новый размер.')+' Для следующего кадра нужны '+n(width*600)+' пикселей цвета и подходящая цель глубины. Переустанови также область вывода и прямоугольник отсечения.',
        code:'Check(swap->ResizeBuffers(0, '+width+', 600,\n    DXGI_FORMAT_UNKNOWN, flags));\nCreateViewsAndDepth('+width+', 600);'},
      {label:'Пропорции камеры',value:n(aspect),title:'Что пересчитать в матрице',
        text:'Нужное отношение ширины к высоте равно '+width+' / 600 = '+n(ratio)+'. '+(ready?'Камера уже учитывает его. При постоянном вертикальном угле обзора стало видно меньше по бокам.':'Сейчас камера использует '+n(aspect)+'. Одного изменения числа пикселей недостаточно. Дойди до обновления вида камеры.'),
        code:'float aspect = float('+width+') / 600;\nauto projection = XMMatrixPerspectiveFovLH(\n    fovY, aspect, nearZ, farZ);'}
    ],
    project:'Window::OnResize заменяет буферы. Затем SampleApp обновляет ресурсы рендерера и вызывает SetAspectRatio у камеры. Снимок прежней камеры для выбора блока сбрасывается ещё до смены размера.',
    link:['Найти матрицу проекции в FirstCamera.cpp','#engine/first-frame/camera'],
    experiment:['Почему при ширине 540 камера может получить ноль?',
      'Выставь ширину 540. Сравни выражения 540 / 600 и float(540) / 600 в C++. Затем проверь показание камеры после последнего шага.',
      'У двух целых чисел дробная часть частного отбрасывается. Получится 0, даже если результат затем присвоить float. Преобразование до деления даёт 0,9. При нулевой высоте расчёт нужно отложить.']
  }
}

export function debugAnalysis(scene:'island'|'sky'|'none',output:'island'|'sky'|'none'|'clear'):Analysis{
  const prepared=scene!=='none',empty=scene==='sky',missing=output==='clear'
  return {
    title:'Где пропадает изображение',focus:!prepared?0:empty?1:2,
    rows:[
      {label:'Подготовка',value:prepared?'Кадр готов':'Нет камеры',title:'Получил ли Draw данные кадра',
        text:(prepared?'Камера назначена. В этой ситуации подготовка завершилась, и Draw получает данные.':'В опыте окно готово, но ActiveCamera вернула пустой указатель. До подготовки кадра дело не дошло.')+' В начале Update движок сбрасывает prepared_. Если произошёл ранний выход, старый набор команд повторно не используется.',
        code:'prepared_ = nullptr;\nif (!CanRender()) return;\nauto camera = scene.ActiveCamera();\nif (!camera) return;'},
      {label:'Видимые чанки',value:!prepared?'Нет данных':empty?'0':'4',title:'Чем ноль отличается от пропуска',
        text:!prepared?'Кадр не подготовлен. Прочерк означает, что измерения нет. Сначала верни камеру, затем проверяй видимость.':empty?'Кадр подготовлен, но в нём нет видимых чанков. В этой ситуации меши готовы, а остров вне поля зрения. Сравни с ракурсом, в котором он виден.':'В опыте четыре чанка прошли проверку. После главного прохода остров виден в текстуре сцены. Теперь сравни эту текстуру с буфером окна.',
        code:'if (prepared_) {\n    Log(prepared_->mainChunks);\n    Log(prepared_->mainQuads);\n}'},
      {label:'Вывод в окно',value:!prepared?'Пропущен':missing?'Только фон':empty?'Небо':'Остров',title:'Что именно получит Present',
        text:!prepared?'До Present дело не дошло. Изменение цвета фона в RecordOutput ничего не покажет, пока не выполнится Draw.':missing?'В буфере окна сохранился цвет очистки. В исходной текстуре остров есть. Проверь привязку этой текстуры и вызов рисования экранного прямоугольника.':empty?'В обоих изображениях видно небо. Вывод работает. Ищи причину раньше, при выборе объектов для главного прохода.':'Остров виден в обеих точках проверки. Проход вывода записал сцену в правильную цель. Теперь её можно перевести в PRESENT.',
        code:'// Ожидаемый путь вывода\nClearBackBuffer();\nBindSceneTexture();\nquad->Draw(cmd);\nTransitionToPresent();'}
    ],
    project:'В VoxelRenderer::RecordFrame сначала выполняется RecordMain, затем RecordOutput. Между ними удобно проверить промежуточную текстуру. Один вызов Present ещё ничего не говорит о её содержимом.',
    link:['Сравнить проходы в профайлере','#profiling'],
    experiment:['Как отделить ошибку вывода от ошибки видимости?',
      'Сравни «Только небо» и «Однотонный фон». В обоих случаях посмотри на Present, затем на main_chunks и текстуру сцены.',
      'Present вызван в обоих случаях. При нуле видимых чанков поворот камеры вернёт остров в сцену. Если все четыре чанка уже видны в текстуре, проверяй следующий проход. Поворот камеры пропущенную команду вывода не вернёт.']
  }
}

export function exitAnalysis(stage:ExitStage,writable:boolean,attempts:number):Analysis{
  const saved=stage==='saved',discard=stage==='discarded',closed=saved||discard
  return {
    title:'Что переживёт перезапуск',focus:closed?2:stage==='error'?1:0,
    rows:[
      {label:'Несохранённая правка',value:closed?discard?'Потеряна':'Записана':'В памяти',title:'Где находится оранжевый блок',
        text:saved?'Запись подтвердила версию 2. Мир можно восстановить по файлу даже после освобождения памяти.':discard?'При выходе без сохранения изменилась только память работающей игры. После закрытия из файла вернётся версия 1.':'Файл пока содержит версию 1. В памяти уже версия 2. '+(stage==='cancelled'?'После отмены выхода эта разница сохраняется.':'Новая правка видна на экране до того, как запись завершилась.'),
        code:'// До закрытия сравниваем версии\nbool dirty = revision != savedRevision;\nif (dirty) RequestSave();'},
      {label:'Попытки записи',value:String(attempts),title:'Когда можно продолжить закрытие',
        text:(saved?'Последняя попытка удалась.':discard?'Игрок разрешил продолжить выход после ошибки.':stage==='error'?writable?'Доступ к диску восстановлен. Файл пока прежний, нужно повторить попытку.':'Последняя попытка завершилась ошибкой. Можно повторить запись, отменить выход или отказаться от правок.':writable?'Следующий запрос в модели сможет записать правку.':'Сейчас запись недоступна. При закрытии модель предложит выбор.')+' Счётчик растёт только при попытке записи.',
        code:'// Одна попытка в учебной модели\n++attempts;\nif (WriteWorld(world)) {\n    savedRevision = revision;\n} else {\n    ShowSaveError();\n}'},
      {label:'Файл world.vxl',value:saved?'Версия 2':'Версия 1',title:'Какие данные прочитает игра',
        text:(saved?'Файл обновлён. При следующем запуске появится оранжевый блок.':closed?'После выхода сохранились только синие блоки.':'Если прочитать файл прямо сейчас, там будут только синие блоки. Пока окно открыто, ещё можно сохранить оранжевый.')+' Номера версий в опыте обозначают состояние правок. Они не задают версию формата файла.',
        code:'// При следующем запуске\nauto world = LoadWorld(L"world.vxl");\n// Оранжевый блок '+(saved?'есть':'отсутствует')}
    ],
    project:'WorldSave записывает данные во временный файл, затем заменяет основной. При закрытии FlushSave дожидается результата. Согласие выйти без сохранения тоже разрешает закрыть окно, хотя запись не удалась.',
    link:['Разобрать содержимое world.vxl','#roadmap/world-9'],
    experiment:['Что изменит восстановление доступа к диску без повтора?',
      'Запрети запись и закрой учебное окно. После ошибки разреши запись. Перед нажатием «Повторить запись» сравни счётчик попыток и версию файла.',
      'Само изменение доступа сохраняет версию 1 и одну неудачную попытку. Повтор создаёт вторую попытку и записывает версию 2. Отмена выхода вместо повтора оставила бы правку в памяти открытой игры.']
  }
}
