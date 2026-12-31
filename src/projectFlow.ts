import {AppWindow,Boxes,Camera,Cpu,Gpu,HardDrive,Layers,Monitor,MousePointer2,Mountain,Power,RefreshCw,SquareTerminal,Upload,type LucideIcon} from 'lucide-react'

export type MapTopic='start'|'world'|'dx12'|'scene'|'events'|'update'|'chunks'|'prepare'|'mesh'|'upload'|'render'|'present'|'exit'
type MapStep = {
  id:MapTopic
  icon:LucideIcon
  name:string
  call:string
  heading:string
  body:string
  result:string
  source:string
  links:[label:string, path:string][]
}

export const phases = ['Запуск приложения', 'События и обновление', 'Отрисовка']
export const frameStart = 4
export const mapHash = (id:string,gpu:boolean) => '#project-map/'+id+(gpu?'/gpu':'')

// Keep the chart, search, dictionary and chapter pager on the same route.
function makeChapters(gpu:boolean){
  const path=(id:string)=>mapHash(id,gpu).slice(1)
  return [
    ...projectSteps(gpu).map((step,index)=>({
      id:step.id, path:path(step.id), title:step.name, description:step.heading,
      terms:[step.call,step.source.split('#')[0].split('/').pop(),step.body,step.result].join(' '),
      index,gpu,step
    })),
    {id:'terms',path:path('terms'),title:'Словарь',description:'Найди термин, имя функции или класс и открой нужный этап схемы.',
      terms:'словарь проекта определения названия функций',gpu},
    {id:'test',path:path('test'),title:'Итоговый тест',description:'Проверь все 13 этапов от запуска приложения до закрытия окна.',
      terms:'проверка знаний итоговая контрольная вопросы',gpu}
  ] as const
}

export const mapChapters=makeChapters(false)
export const gpuMapChapters=makeChapters(true)
export type MapChapter=typeof mapChapters[number]
export function mapChapterFor(path:string){
  const [section,id,mode]=path.split('/')
  if(section!=='project-map')return
  const chapters=mode==='gpu'?gpuMapChapters:mapChapters
  return chapters.find(c=>c.id===id)??chapters[0]
}

export function projectSteps(gpu:boolean):MapStep[] {
  return [
    {
      id:'start',icon:SquareTerminal,name:'Старт',call:'WinMain',
      heading:'С чего начинается запуск?',
      body:'Ты открываешь MGPU-Voxels.exe. Windows запускает программу, и за дело берётся функция WinMain. Она читает настройки и просит приложение подготовить мир, окно и сцену для первого кадра.',
      result:gpu?'Параметр --gpu поручает видеокарте и сборку поверхности блоков, и отрисовку кадра.':'По умолчанию процессор соберёт поверхность блоков (меш), а видеокарта нарисует кадр.',
      source:'MGPU-Voxels/Source.cpp#L7-L22',
      links:[['Запуск и сцена на этапе 6','architecture/launch'],['Как выбрать CPU или GPU','compute'],['Сборка и ошибки запуска','issues']]
    },
    {
      id:'world',icon:HardDrive,name:'Мир',call:'WorldSave',
      heading:'Какой мир открыть?',
      body:'При первом запуске игра берёт начальное число 17 и слот 1. Когда ты вернёшься, она найдёт последнее сохранение по отметке last и прочитает файл world.vxl.',
      result:'В файле есть настройки, положение камеры и изменения блоков. Рельеф игра воссоздаст по тем же правилам, а затем применит твои правки.',
      source:'MGPU-Voxels/src/Voxels/WorldSave.cpp#L297-L318',
      links:[['Seed и настройки мира','roadmap/world-1'],['Слоты и файл world.vxl','roadmap/world-9'],['От seed к высоте','seed'],['Карты биомов','roadmap/world-5']]
    },
    {
      id:'dx12',icon:AppWindow,name:'Окно DX12',call:'D3DApp',
      heading:'Приложение готовит окно и видеокарту',
      body:'У игры уже есть настройки мира. Теперь Windows открывает окно, а DirectX 12 помогает программе работать с видеокартой. Для будущих кадров нужны место в памяти и очередь команд.',
      result:'Окно уже может быть видно. Пока оно пустое, игра готовит текстуры и модели. Первый кадр появится позже.',
      source:'MGPU-Voxels/SampleApp.cpp#L69-L80',
      links:[['Окно Win32 и DirectX 12','engine/win32'],['Рендер на одной видеокарте','single-gpu'],['Что хранят буферы','buffers'],['Загрузка ресурсов','architecture/launch/3']]
    },
    {
      id:'scene',icon:Boxes,name:'Сцена',call:'BuildDemoScene',
      heading:'Как мир превращается в сцену?',
      body:'Игра ставит камеру, настраивает свет, добавляет небо и запрашивает участки мира. При первом запуске камера стоит на стартовой позиции. При продолжении игры она возвращается туда, где ты остановился.',
      result:'Рельеф строится по тем же правилам при каждом запуске. Когда участок готов, игра учитывает изменения из сохранения. Так на прежнем месте снова появляется твоя постройка.',
      source:'MGPU-Voxels/SampleApp.cpp#L81-L103',
      links:[['Модули сцены','architecture/launch/2'],['Блоки, палитры и текстуры','roadmap/world-2'],['Файлы по модулям','files']]
    },
    {
      id:'events',icon:MousePointer2,name:'Ввод',call:'D3DApp::Run',
      heading:'Как игра узнаёт, что ты нажал?',
      body:'Windows сообщает игре о нажатиях клавиш и кнопок мыши. По F1 можно сменить мир, а щелчком по блоку — изменить его. Игра проверяет очередь сообщений перед каждым кадром.',
      result:'Пока есть сообщения, игра разбирает их по одному. Когда очередь пуста, она обновляет сцену и рисует следующий кадр.',
      source:'Common/d3dApp.cpp#L206-L251',
      links:[['Клик по блоку','architecture/click'],['Как луч находит блок','raycast'],['Правка на стыке чанков','chunks']]
    },
    {
      id:'update',icon:RefreshCw,name:'Обновление',call:'Update',
      heading:'Как мир меняется от кадра к кадру?',
      body:'Мир уже выбран. Перед каждым кадром игра проверяет, можно ли рисовать, и какие данные получила видеокарта. Затем она двигает камеру и выясняет, какие участки мира понадобятся рядом.',
      result:'Рельеф строится по начальному числу. Если ты загружаешь мир, игра возвращает и твои правки. На экране участок появится, когда его поверхность будет готова.',
      source:'MGPU-Voxels/SampleApp.cpp#L217-L236',
      links:[['Публикация меша','architecture/frame'],['Проверка версии чанка','architecture/cpu/5'],['Когда кадр пропускается','architecture/launch/4'],['Окно камеры в этапе 6','streaming']]
    },
    {
      id:'chunks',icon:Mountain,name:'Чанки',call:'TerrainStream',
      heading:'Как игра собирает мир по частям?',
      body:'Чанк — куб из 16 × 16 × 16 ячеек. Игра выбирает нужные чанки и строит рельеф каждого по начальному числу и координатам. Для сохранённого мира она ещё и возвращает изменения игрока.',
      result:'Игра проверяет, нужен ли ещё готовый чанк. Если да, она принимает блоки и ставит в очередь сборку поверхности.',
      source:'MGPU-Voxels/src/Modules/Voxels/VoxelModule.cpp#L250-L296',
      links:[['Подгрузка по X, Y и Z','roadmap/world-3'],['Фоновая генерация','roadmap/world-4'],['Рельеф и пещеры','roadmap/world-6'],['Деревья и руда','roadmap/world-7'],['LOD и память','roadmap/world-10'],['Генерация блоков на GPU','roadmap/world-11']]
    },
    {
      id:'prepare',icon:Camera,name:'Снимок',call:'PrepareFrame',
      heading:'Что попадёт в следующий кадр?',
      body:'Снимок — это описание сцены на один кадр. Игра собирает положение камеры, свет и список объектов. Затем она проверяет готовность поверхностей, выбирает видимые участки и учитывает тени.',
      result:'Для нового и загруженного мира шаг одинаковый. Если ты открыл сохранение, камера и постройки уже восстановлены. Саму картинку игра нарисует позже.',
      source:'MGPU-Voxels/SampleApp.cpp#L237-L249',
      links:[['Видимость и тени','architecture/frame/3'],['Погода и ветер','roadmap/world-8/weather'],['Вода и листва','roadmap/world-8'],['Течение воды в новой версии','roadmap/world-8/flow']]
    },
    {
      id:'mesh',icon:gpu?Gpu:Cpu,name:gpu?'Меш на GPU':'Меш на CPU',call:gpu?'QueueGpuMesh':'CollectMeshes',
      heading:gpu?'Как видеокарта строит поверхность блоков?':'Как блоки превращаются в треугольники?',
      body:gpu?'Игра создаёт рельеф, а при загрузке возвращает и правки игрока. Процессор ставит в очередь блоки участка и его соседей. По ним видеокарта (GPU) определит, какие стороны видны снаружи.':'Меш — сетка треугольников, из которых видеокарта рисует поверхность. Процессор убирает скрытые грани блоков, объединяет соседние квадраты в прямоугольники и делит каждый на два треугольника.',
      result:gpu?'Меш строится заново при каждом запуске. GPU объединит открытые грани в прямоугольники, а при рисовании разделит каждый на два треугольника.':'И для нового мира, и после загрузки меш строится из блоков. В начале отрисовки CollectMeshes проверяет, не изменился ли участок за время сборки.',
      source:'MGPU-Voxels/src/Modules/Voxels/VoxelModule.cpp#L387-L416',
      links:gpu?[['Сборка меша на GPU','architecture/gpu'],['GPU Merge по шагам','roadmap/step-9'],['Сравнение CPU и GPU','compute']]:
        [['Рабочие потоки CPU','architecture/cpu'],['Маски Binary Greedy','greedy/binary'],['Сборка меша в 3D','greedy/assembly'],['Сравнение CPU и GPU','compute']]
    },
    {
      id:'upload',icon:Upload,name:'Загрузка',call:'RecordUploads',
      heading:'Как меш попадает на видеокарту?',
      body:gpu?'Игра передаёт видеокарте материалы блоков и данные их соседей. По ним видеокарта сама собирает поверхность и готовит команду рисования.':'Процессор уже собрал поверхность блоков. Игра передаёт видеокарте вершины и индексы. Вершины задают углы, а индексы указывают, какие углы соединить в треугольники.',
      result:'И в новом мире, и после загрузки сохранения меш нужно подготовить заново. Игра проверит, что GPU закончил работу и блоки за это время не изменились.',
      source:'MGPU-Voxels/src/Assets/VoxelAssets.cpp#L259-L297',
      links:[['Как устроены буферы','buffers'],[gpu?'Вычислительный шейдер':'Загрузка меша CPU',gpu?'architecture/gpu':'architecture/cpu/6'],['Проверка готовности','roadmap/step-10']]
    },
    {
      id:'render',icon:Layers,name:'Рендер',call:'RecordFrame',
      heading:'Как из сцены получается картинка?',
      body:'Сначала VoxelRenderer записывает команды для карты теней и нормалей, которые показывают направление граней. Затем SSAO затемняет углубления. В основном проходе видеокарта рисует небо, блоки, листву, воду и осадки.',
      result:'RecordOutput переносит цвет в текущий буфер окна. RecordFrame переводит этот буфер в состояние PRESENT.',
      source:'MGPU-Voxels/src/Rendering/VoxelRenderer.cpp#L351-L367',
      links:[['Роль CPU в рендере','cpu-render'],['Проходы рендеринга','render'],['Команды кадра DX12','architecture/frame/4'],['Цвет и глубина пикселя','buffers']]
    },
    {
      id:'present',icon:Monitor,name:'Экран',call:'Present',
      heading:'Готовый кадр отправляется на экран',
      body:'ExecuteCommandList передаёт список команд графической очереди. Приложение запоминает номер fence для ресурсов кадра и загрузок. Present ставит буфер окна в очередь на показ.',
      result:'Управление возвращается в Run. Следующий кадр снова начинается с проверки событий. Мир, окно и устройство остаются в памяти.',
      source:'MGPU-Voxels/SampleApp.cpp#L270-L282',
      links:[['Показ кадра и fence','architecture/frame/5'],['Время кадра в профайлере','profiling'],['Смена буферов окна','single-gpu/screen']]
    },
    {
      id:'exit',icon:Power,name:'Закрытие окна',call:'WM_CLOSE',
      heading:'Что останется после выхода?',
      body:'При закрытии окна SampleApp вызывает FlushSave и ждёт окончания записи. Если запись не удалась, можно повторить её, отменить закрытие или выйти без сохранения. Сообщение WM_QUIT завершает цикл Run.',
      result:'Приложение дожидается GPU и отключает модули. При следующем запуске оно сможет восстановить камеру и правки из world.vxl.',
      source:'MGPU-Voxels/SampleApp.cpp#L304-L310',
      links:[['Сохранение и выход','engine/exit'],['Открыть и проверить world.vxl','roadmap/world-9'],['Настройки следующего мира','roadmap/world-1']]
    }
  ]
}
