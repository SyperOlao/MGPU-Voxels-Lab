// Route, step label, search terms, slider and selector defaults.
export const gpuLabs={
  voxels:[
    ['generate','Генерация','GpuGenerator Generate Veins ApplyEdits руда правки блоки',2,1],
    ['lod','Детализация','VoxelMeshing ReduceLod RenderBlock detailMask LOD упрощение',34,0],
    ['halo','Соседи','PackHalo PaddedBlock граничный слой чанк',-1,1],
    ['faces','Маски граней','Build InterlockedOr countbits MergeRows Binary Greedy',2,1],
    ['finish','Уплотнение','Finish prefix scan префиксные суммы переполнение',18,1]
  ],
  grid:[
    ['hash','Хеш ячейки','UpdateSpatialHash SpatialHash HashCell3D KeyFromHash коллизии',-1,0],
    ['counts','Гистограмма','GPUCountingSort ClearCounts CalculateCounts InterlockedAdd',2,0],
    ['scan','Суммы блоков','PrefixSum BlockScan BlockCombine exclusive scan Blelloch префиксная сумма',2,0],
    ['scatter','Распределение','CountingSort ScatterOutput CopyBack сортировка подсчётом',2,0],
    ['offsets','Начала групп','SpacialOffsets InitializeOffsets CalculateOffsets Reorder ReorderCopyBack перестановка',2,0]
  ],
  fluid:[
    ['predict','Прогноз','ExternalForces PredictedPositions гравитация',16,0],
    ['density','Плотность','CalculateDensities SpikyKernelPow2 SpikyKernelPow3 соседи',80,0],
    ['pressure','Давление','CalculatePressureForce градиент сопротивление',80,0],
    ['viscosity','Вязкость','CalculateViscosity SmoothingKernelPoly6 скорости',5,0],
    ['collide','Столкновение','UpdatePositions ResolveCollisions отражение граница',32,1]
  ],
  wind:[
    ['inject','Перенос','WindFluidInject BacktraceUv адвекция импульс инъекция',4,1],
    ['div','Дивергенция','WindFluidDivergence препятствие стена поток',4,1],
    ['pressure','Давление','WindFluidPressure Jacobi Якоби ping pong',12,1],
    ['project','Проекция','WindFluidProject градиент коррекция скорости',16,1]
  ],
  grass:[
    ['plant','Размещение','ComputeGrass GrassBuffer RandRange генерация растений сетка',12,0],
    ['bend','Ветер и LOD','CS_ExpandGrassToVertices SampleWindGradient BlendFieldWindAtWorld VisibleVertexCounter InterlockedAdd',14,0],
    ['sort','Сортировка','GrassSort CS_Initialize MiniEngine Bitonic64 PreSort OuterSort InnerSort битоническая сеть',6,1]
  ],
  motion:[
    ['emit','Выпуск частиц','MGPU-Particles ComputeParticle INJECTION DeadParticles AliveParticles Consume Append',3,0],
    ['life','Время жизни','MGPU-Particles SIMULATION DecrementCounter силы переработка частиц',200,0],
    ['bones','Смещение вершин','MGPU-Animations VelocityDisplacement CSMain кости анимация',7,1],
    ['noise','Шум облаков','MGPU-Noise CloudsNoiseCS simplex fBm октавы ridged',12,2]
  ]
} as const
export type ComputeGroup=keyof typeof gpuLabs
export type StepId<G extends ComputeGroup>=typeof gpuLabs[G][number][0]
const groups:Record<ComputeGroup,[string,string]>={
  voxels:['Чанк на GPU','MGPU-Voxels'],
  grid:['Пространственный индекс','MGPU-FluidSimulation'],
  fluid:['Жидкость SPH','MGPU-FluidSimulation'],
  wind:['Поле ветра','MGPU-Grass'],
  grass:['Трава и сортировка','MGPU-Grass'],
  motion:['Частицы, кости и шум','MGPU-Particles, MGPU-Animations, MGPU-Noise']
}
export const computeChapters=[{id:'',path:'compute',title:'Сравнение CPU и GPU',description:'MGPU-Voxels',terms:'планировщик'},
  ...(Object.keys(groups) as ComputeGroup[]).map(id=>({
    id,path:'compute/'+id,title:groups[id][0],description:groups[id][1],terms:groups[id][1]+' вычисления на GPU'
  }))]
export const computeExperiments=Object.entries(gpuLabs).flatMap(([group,items])=>
  items.map(([id,title,terms])=>({title,terms:terms+' '+groups[group as ComputeGroup].join(' '),path:'compute/'+group+'/'+id})))
export function computeChapterFor(path:string){
  const [root,group]=path.split('/')
  if(root==='compute')return computeChapters.find(c=>c.id===group)??computeChapters[0]
}
