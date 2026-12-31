// Step id, button text, search terms and initial experiment parameters.
export const exchangeLabs={
  upload:[
    ['constants','Константы','ConstantUploadBuffer CopyData Map stride выравнивание CBV',272,1],
    ['growth','Рост буфера','EnsureObjectCapacity ObjectConstants FrameResource SetGraphicsRootConstantBufferView',65,1],
    ['pages','Страницы','GDataUploader HasSpace AlignUp UploadData размещение',513,1],
    ['texture','Текстуры','UpdateSubresources RowPitch CopyTextureRegion строки подресурсы',65,0],
    ['chunk','Данные чанка','GpuGenerator GpuMesher GPU Blocks UploadBytes правки VRAM',4,0]
  ],
  queues:[
    ['wait','Кто ждёт','GetCompletedValue Signal Wait IsFinish SetEventOnCompletion WaitForFenceValue опрос событие',7,1],
    ['submit','Отправка','ExecuteCommandLists GResourceStateTracker pending barriers Close состояние',11,1],
    ['barrier','Барьеры','UAVBarrier ResourceBarrier Transition COMMON COPY_SOURCE INDIRECT_ARGUMENT scratch',2,0],
    ['ring','Кадры','FrameRing Acquire MarkSubmitted retiredModels время жизни объектов',7,0],
    ['pool','Пул мешей','TrimPool MeshReserve CanStage ReclaimMeshes use_count освобождение VRAM',64,1],
    ['parallel','Две очереди','GPU-CopyTest Direct Copy независимые передачи текстуры',5,0]
  ],
  readback:[
    ['batch','Пакеты','GpuGenerator Submit Pop GenerationQueue MaxJobs readback fence очередь',6,0],
    ['water','Грани воды','GpuMesher ReadHeader waterLimit overflow CopyBufferRegion обратное чтение',9,0],
    ['counter','Счётчик','CounteredStructBuffer SetCounterValue CopyCounterForRead ReadCounter частицы',8,0],
    ['ticks','Метки времени','ResolveQueryData GetTimestamp GetTimestampFrequency Profiler Collect профилирование',10,0],
    ['publish','Публикация','VoxelAssets PublishCompletedUploads stillCurrent MarkSubmitted ревизия',7,1]
  ],
  shared:[
    ['heap','Общая память','GCrossAdapterResource shared heap CreateSharedHandle OpenSharedHandle ROW_MAJOR GetCopyableFootprints',513,0],
    ['fences','Общий fence','GDevice SharedFence TrySharedFence CrossAdapterFencesCreated MGPU-Grass',0,0],
    ['region','Область кадра','MGPU-SFR CopyTextureRegion CopyResource sharedFence передача части кадра',45,1],
    ['chain','Три очереди','MGPU-SimpleSample DIRECT COPY shared fence графика',6,0],
    ['cube','Грань куба','CopyResourceToCubeMap D3D12CalcSubresource MGPU-CubeMap MGPU-Reflection',3,0]
  ],
  async:[
    ['cloud','Облака','MGPU-Noise CloudComputeFenceValue ComputeClouds Wait Signal',8,0],
    ['grass','Трава','MGPU-Grass MarkSharedOutputReady sharedOutputReady локальная копия',8,1],
    ['animation','Анимация','MGPU-Animations mDispFenceValues mInterGPUFenceSecond кольцо смещений',5,0],
    ['reflect','Отражения','MGPU-SSR RenderSsrOnSecondGpu sharedSceneDepth presentationOnSecondGpu',7,0],
    ['surfaces','Наборы текстур','MGPU-SSAO XeGTAO MGPU-MBlur MGPU-Atmosphere общие текстуры',8,0],
    ['shadow','Тени','MGPU-ShadowMap PrimeCopyFenceValue SecondRenderFenceValue опрос двух очередей',8,1]
  ],
  risks:[
    ['particle','Сигнал CPU','MGPU-Particles ID3D12Fence Signal ID3D12CommandQueue ранний сигнал гонка',7,0],
    ['dof','Одна отметка','MGPU-DOF DOFSharedFenceValue общий счётчик N-1 ответ',9,0],
    ['fluid','Новая запись','MGPU-FluidSimulation UseCrossSync secondaryDispatchAccumulatedDt задержка SPH',3,0],
    ['ui','Чужая очередь','MGPU-IMGUI PrimeRenderFenceValue SecondRenderFenceValue ошибочная отметка',7,0],
    ['release','Перезапись','готовность освобождение слота двусторонняя синхронизация ready free',4,0]
  ]
} as const
export type ExchangeGroup=keyof typeof exchangeLabs
export type ExchangeId<G extends ExchangeGroup>=typeof exchangeLabs[G][number][0]
const labels:Record<ExchangeGroup,[string,string]>={
  upload:['CPU → GPU','Как код размещает данные в памяти и передаёт их видеокарте.'],
  queues:['Очереди и барьеры','Как согласовать работу CPU, графической очереди и копирования.'],
  readback:['GPU → CPU','Когда процессор может читать результаты вычислений.'],
  shared:['GPU ↔ GPU','Как устройства открывают общую память и передают результат.'],
  async:['Асинхронный обмен','Когда ждать вторую карту, пропустить запуск или взять предыдущие данные.'],
  risks:['Проверка синхронизации','Где возможна гонка и какая зависимость нужна для её устранения.']
}
export const exchangeChapters=(Object.keys(labels) as ExchangeGroup[]).map(id=>({
  id,path:'exchange/'+id,title:labels[id][0],description:labels[id][1],terms:'обмен данными синхронизация DX12 '+labels[id][1]
}))
export function exchangeChapterFor(path:string){
  const [root,id]=path.split('/')
  if(root==='exchange')return exchangeChapters.find(c=>c.id===id)??exchangeChapters[0]
}
export const exchangeExperiments=exchangeChapters.flatMap(c=>exchangeLabs[c.id].map(([id,title,terms])=>({
  path:c.path+'/'+id,title,terms:terms+' '+c.title,section:'Обмен · '+c.title
})))
