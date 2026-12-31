// slug, short title, search aliases, initial slider position, choice
export const cpuLabs={
  workers:[
    ['pump','Приём чанков','TerrainStream Pump 1000 мкс дедлайн применение результатов',110,0],
    ['start','Запуск задач','GenerationQueue Submit StartsPerFrame prefetch срочная правка очередь генерации',5,0],
    ['collect','Приём мешей','MeshScheduler Collect UploadBudget устаревшие ревизии FIFO',2048,0],
    ['meter','Загрузка потоков','hardware_concurrency WorkerMeter worker busy нагрузка время',6,0],
    ['p99','Долгие кадры','History Summarize p99 перцентиль статистика профилирование nth_element',2,0]
  ],
  scene:[
    ['motion','Разгон камеры','VoxelCameraController скорость полёт Shift нормализация',16,0],
    ['origin','Начало координат','UpdateOrigin CameraChunk плавающее начало смещение точность',128,0],
    ['fade','Смена чанков','RetireChunks SyncObjects visibility появление затухание выгрузка чанка дизеринг',6,0],
    ['ray','Луч на границе','VoxelRaycast TraceGrid DDA угол грань сосед выбор блока',4,0],
    ['seam','Шов текстуры','BlockTiles Join Extract атлас динамическое программирование путь',7,0],
    ['subdivide','Деление граней','MGPU-Animations GeometryGenerator Subdivide CreateBox треугольники',2,0],
    ['pose','Поза скелета','MGPU-Animations SkinnedData ключевые кадры кости кватернион SLERP',50,0]
  ],
  water:[
    ['routes','Водопады','Weather TraceFall UpdateWaterfalls маршрут кэш слияние потоков',0,1],
    ['border','Границы','VoxelModule SyncObjects обновление соседних чанков вода',15,2],
    ['sparse','Обход ячеек','BuildWater WaterRectangles разреженная вода водопад',8,0],
    ['shape','Форма воды','ShapeWater WaterDrop наклон воды разделение строк',16,1],
    ['particles','Осадки','PrepareObjects отсечение частиц сфера плоскости дождь снег',9,0],
    ['batch','Пакеты','SortWater WaterDraw WaterQuad глубина сортировка прозрачность передача порциями',513,1]
  ],
  prepare:[
    ['partition','Материалы','SurfaceRanges Partition индексы вода листва непрозрачные',2,0],
    ['memory','Память меша','VoxelAssets MeshCost RAM VRAM страницы выравнивание резерв',373,0],
    ['shadow','Камера света','PrepareShadow ортографическая проекция карта теней',88,0],
    ['kernel','Веса SSAO','CalcGaussWeights PrepareSsao гауссов фильтр ядро размытие',25,0],
    ['devices','Адаптеры','GDeviceFactory UMA MGPU-DOF AdapterRank выбор видеокарт',512,1],
    ['heap','Дескрипторы','GDescriptorHeap Allocate поиск блока best fit фрагментация кучи',5,0],
    ['barriers','Барьеры','GResourceStateTracker ResourceBarrier переходы состояния DX12',0,0]
  ]
} as const
export type CpuGroup=keyof typeof cpuLabs
export function cpuLabIndex(group:CpuGroup,selected?:string){
  return Math.max(0,cpuLabs[group].findIndex(([id])=>id===selected))
}
export const isCpuGroup=(id:string):id is CpuGroup=>Object.hasOwn(cpuLabs,id)
export const cpuExperiments=Object.entries(cpuLabs).flatMap(([group,items])=>
  items.map(([id,title,terms])=>({title,terms,path:'cpu-render/'+group+'/'+id})))
