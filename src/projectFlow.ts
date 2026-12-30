import {AppWindow,Boxes,Camera,Cpu,Gpu,HardDrive,Layers,Monitor,MousePointer2,Mountain,Power,RefreshCw,SquareTerminal,Upload,type LucideIcon} from 'lucide-react'

type MapStep = {
  id:string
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
      body:'SampleApp ищет текстуры и открывает сохранение. По умолчанию WorldSave проверяет указатель last на последний мир. Ключи --seed и --slot позволяют выбрать мир явно.',
      result:'При первом запуске генератор v5 получает seed 17 и слот 1. Для сохранённого мира world.vxl возвращает настройки, камеру и правки блоков.',
      source:'MGPU-Voxels/src/Voxels/WorldSave.cpp#L297-L318',
      links:[['Seed и настройки мира','roadmap/world-1'],['Слоты и файл world.vxl','roadmap/world-9'],['От seed к высоте','seed'],['Карты биомов','roadmap/world-5']]
    },
    {
      id:'dx12',icon:AppWindow,name:'Окно DX12',call:'D3DApp',
      heading:'Приложение готовит окно и видеокарту',
      body:'D3DApp создаёт окно и настраивает DirectX 12. SampleApp получает графическую очередь, через которую будет отправлять команды. VoxelAssets загружает текстуры и готовит модели.',
      result:'VoxelRenderer получает устройство, окно и ресурсы. Теперь можно собрать сцену.',
      source:'MGPU-Voxels/SampleApp.cpp#L69-L80',
      links:[['Рендер на одной видеокарте','single-gpu'],['Что хранят буферы','buffers'],['Загрузка ресурсов','architecture/launch/3']]
    },
    {
      id:'scene',icon:Boxes,name:'Сцена',call:'BuildDemoScene',
      heading:'Камера, свет, небо и блоки',
      body:'BuildDemoScene добавляет четыре модуля. AttachAll подключает их к сцене. VoxelModule запрашивает рельеф, а Restore возвращает правки и положение камеры из сохранения.',
      result:'Приложение ждёт завершения стартовых загрузок на GPU и выделяет ресурсы кадров. Чанки продолжат загружаться в основном цикле.',
      source:'MGPU-Voxels/SampleApp.cpp#L81-L103',
      links:[['Модули сцены','architecture/launch/2'],['Блоки, палитры и текстуры','roadmap/world-2'],['Файлы по модулям','files']]
    },
    {
      id:'events',icon:MousePointer2,name:'Ввод',call:'D3DApp::Run',
      heading:'Обработать событие или начать кадр?',
      body:'Run проверяет очередь сообщений Windows. Например, при нажатии левой кнопки мыши MsgProc передаёт координаты клика. Луч из камеры находит блок. Если убрать блок на границе чанка, у соседнего блока может открыться грань.',
      result:'Когда очередь пуста, таймер делает шаг и Run вызывает Update, затем Draw. При закрытии окна программа переходит к сохранению.',
      source:'Common/d3dApp.cpp#L206-L251',
      links:[['Клик по блоку','architecture/click'],['Как луч находит блок','raycast'],['Правка на стыке чанков','chunks']]
    },
    {
      id:'update',icon:RefreshCw,name:'Обновление',call:'Update',
      heading:'Что уже готово к этому кадру?',
      body:'Если окно свёрнуто, SampleApp пропускает кадр. Иначе VoxelAssets проверяет отметку завершения GPU (fence) и версию чанка. Если ты успел изменить чанк ещё раз, старый меш будет отброшен.',
      result:'Сцена обновляет камеру, затем модули. Когда все нужные меши готовы, SyncObjects подключает их к сцене.',
      source:'MGPU-Voxels/SampleApp.cpp#L217-L236',
      links:[['Публикация меша','architecture/frame'],['Проверка версии чанка','architecture/cpu/5'],['Когда кадр пропускается','architecture/launch/4'],['Окно камеры в этапе 6','streaming']]
    },
    {
      id:'chunks',icon:Mountain,name:'Чанки',call:'TerrainStream',
      heading:'Откуда берутся блоки?',
      body:'Мир разбит на чанки по 16 × 16 × 16 блоков. При включённом стриминге (F9) окно подгрузки следует за камерой. Рабочие потоки GenerationQueue строят рельеф по seed и применяют сохранённые правки.',
      result:'TerrainStream передаёт готовые блоки в VoxelWorld. Движок ставит новые и изменённые чанки в очередь на перестроение поверхности.',
      source:'MGPU-Voxels/src/Modules/Voxels/VoxelModule.cpp#L250-L296',
      links:[['Подгрузка по X, Y и Z','roadmap/world-3'],['Фоновая генерация','roadmap/world-4'],['Рельеф и пещеры','roadmap/world-6'],['Деревья и руда','roadmap/world-7']]
    },
    {
      id:'prepare',icon:Camera,name:'Снимок',call:'PrepareFrame',
      heading:'Что увидит камера?',
      body:'BuildRenderScene собирает камеру, свет и объекты. Приложение проверяет, пора ли сохранить мир, добавляет погоду и получает свободные ресурсы кадра. PrepareFrame отбирает видимые объекты и сортирует прозрачные поверхности.',
      result:'Список объектов для этого кадра уже готов. Если новый меш ещё ждёт загрузки, на экране пока останется прежняя поверхность.',
      source:'MGPU-Voxels/SampleApp.cpp#L237-L249',
      links:[['Видимость и тени','architecture/frame/3'],['Погода и ветер','roadmap/world-8/weather'],['Вода и листва','roadmap/world-8'],['Течение воды в новой версии','roadmap/world-8/flow']]
    },
    {
      id:'mesh',icon:gpu?Gpu:Cpu,name:gpu?'Меш на GPU':'Меш на CPU',call:gpu?'QueueGpuMesh':'CollectMeshes',
      heading:gpu?'Какие данные нужны шейдеру?':'Как блоки превращаются в треугольники?',
      body:gpu?'В Draw модуль выбирает чанки, которым нужен новый меш. Для каждого он собирает материалы 16³ блоков и по одному слою соседей со всех сторон. По соседям шейдер определит скрытые грани.':'В Update планировщик MeshScheduler выдаёт рабочим потокам снимки чанков. Binary Greedy объединяет соседние грани одного материала. В начале Draw метод CollectMeshes забирает готовые меши и проверяет их версии.',
      result:gpu?'В очереди лежат данные 18 × 18 × 18 ячеек на чанк. Сборку поверхности выполнит GPU.':'В очереди лежат вершины и индексы. Если новых мешей нет, кадр всё равно можно нарисовать.',
      source:'MGPU-Voxels/src/Modules/Voxels/VoxelModule.cpp#L387-L416',
      links:gpu?[['Сборка меша на GPU','architecture/gpu'],['GPU Merge по шагам','roadmap/step-9'],['Сравнение CPU и GPU','compute']]:
        [['Рабочие потоки CPU','architecture/cpu'],['Маски Binary Greedy','greedy/binary'],['Сборка меша в 3D','greedy/assembly'],['Сравнение CPU и GPU','compute']]
    },
    {
      id:'upload',icon:Upload,name:'Загрузка',call:'RecordUploads',
      heading:'Как меш попадает на видеокарту?',
      body:gpu?'RecordUploads записывает вычислительные команды в список. Build находит открытые грани и объединяет их в прямоугольники. Finish готовит аргументы для рисования через ExecuteIndirect.':'RecordUploads готовит перенос данных в память видеокарты. Вершины задают углы поверхности, индексы объединяют их в треугольники. Команды копирования попадают в тот же список, что и команды рисования.',
      result:'Запись команд ещё не означает, что GPU закончил работу. После отправки списка за готовностью данных будет следить VoxelAssets.',
      source:'MGPU-Voxels/src/Assets/VoxelAssets.cpp#L259-L297',
      links:[['Как устроены буферы','buffers'],[gpu?'Вычислительный шейдер':'Загрузка меша CPU',gpu?'architecture/gpu':'architecture/cpu/6'],['Проверка готовности','roadmap/step-10']]
    },
    {
      id:'render',icon:Layers,name:'Рендер',call:'RecordFrame',
      heading:'Как из сцены получается картинка?',
      body:'Сначала VoxelRenderer записывает команды для карты теней и нормалей, которые показывают направление граней. Затем SSAO затемняет углубления. В основном проходе видеокарта рисует небо, блоки, листву, воду и осадки.',
      result:'RecordOutput переносит цвет в текущий буфер окна. RecordFrame переводит этот буфер в состояние PRESENT.',
      source:'MGPU-Voxels/src/Rendering/VoxelRenderer.cpp#L351-L367',
      links:[['Проходы рендеринга','render'],['Команды кадра DX12','architecture/frame/4'],['Цвет и глубина пикселя','buffers']]
    },
    {
      id:'present',icon:Monitor,name:'Экран',call:'Present',
      heading:'Готовый кадр отправляется на экран',
      body:'ExecuteCommandList передаёт список команд графической очереди. Приложение запоминает номер fence для ресурсов кадра и загрузок. Present ставит буфер окна в очередь на показ.',
      result:'Управление возвращается в Run. Следующий кадр снова начинается с проверки событий. Мир, окно и устройство остаются в памяти.',
      source:'MGPU-Voxels/SampleApp.cpp#L270-L282',
      links:[['Показ кадра и fence','architecture/frame/5'],['Время кадра в профайлере','profiling'],['Смена буферов окна','single-gpu']]
    },
    {
      id:'exit',icon:Power,name:'Закрытие окна',call:'WM_CLOSE',
      heading:'Что останется после выхода?',
      body:'При закрытии окна SampleApp вызывает FlushSave и ждёт окончания записи. Если запись не удалась, можно повторить её, отменить закрытие или выйти без сохранения. Сообщение WM_QUIT завершает цикл Run.',
      result:'Приложение дожидается GPU и отключает модули. При следующем запуске оно сможет восстановить камеру и правки из world.vxl.',
      source:'MGPU-Voxels/SampleApp.cpp#L304-L310',
      links:[['Открыть и проверить world.vxl','roadmap/world-9'],['Настройки следующего мира','roadmap/world-1']]
    }
  ]
}
