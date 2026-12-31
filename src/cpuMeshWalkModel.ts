import {runBinary,runCulling} from './greedyTrace'
import {pack} from './volume'
import {faces,rectangles,triangles,withUnit} from './assembly'
import {meshPatch,onTop} from './meshPatch'
import {keepWorld,openWorld,unchanged,type Changes,type OpenWorld,type WalkSaves} from './worldWalkModel'
import type {WalkMoment} from './mapWalk'

export const cpuMeshLinks={
  world:[['Как создаётся рельеф','roadmap/world-6'],['Что сохраняется в файле','roadmap/world-9']],
  faces:[['Как проверяются соседи','greedy/culling'],['Рабочий поток CPU','architecture/cpu/2']],
  merge:[['Маски Binary Greedy','greedy/binary'],['Как растёт прямоугольник','architecture/cpu/4']],
  triangles:[['Сборка меша в 3D','greedy/assembly'],['Разбор по срезам','greedy/steps']],
  check:[['Проверка версии чанка','architecture/cpu/5'],['Загрузка меша на видеокарту','architecture/cpu/6'],
    ['Сборка меша на CPU и GPU','cpu-render/mesh']]
} as const

export function cpuSample(seed:number,blocks:number){
  const {ground,cells:patch}=meshPatch(seed,blocks)
  const cells=new Uint8Array(32*16*32)
  // The Wasm trace uses local material IDs for this opaque sample.
  for(const {point,id} of patch)cells[pack(...point)]=id===ground?1:id===6?2:3
  const result=runCulling(cells)
  const squares=result.quads,quads=runBinary(cells,0).quads
  const top=quads.filter(onTop)
  const stages=[squares,[...squares.filter(q=>!onTop(q)),...top],quads]
  const solid=result.blocks.length,all=solid*6
  const vertices=quads.reduce((n,q)=>n+q.vertices.length/8,0)
  const indices=quads.reduce((n,q)=>n+q.indices.length,0)
  return {ground,solid,all,hidden:all-squares.length,blocks:result.blocks,stages,squares,quads,top,vertices,indices}
}
export type CpuSample=ReturnType<typeof cpuSample>
export type CpuMeshState={
  world:OpenWorld,draft:Changes,original:boolean,split:boolean,merge:0|1|2,triangle:0|1|2,
  revision:number,ticket:{revision:number,blocks:number},status:'pending'|'stale'|'queued',
  visit:'live'|'away'|'back'
}
export type CpuMeshReturn={state:CpuMeshState,index:number,library:WalkSaves['library']}
export function startCpuMesh(world:OpenWorld):CpuMeshState{
  const draft=world.save??unchanged
  return {world,draft,original:false,split:true,merge:0,triangle:0,
    revision:1,ticket:{revision:1,blocks:draft.blocks},status:'pending',visit:'live'}
}
export function buildCurrent(s:CpuMeshState):CpuMeshState{
  return {...s,ticket:{revision:s.revision,blocks:s.draft.blocks},status:'pending'}
}
export function editCpuMesh(s:CpuMeshState,draft:Changes,whileRunning=false):CpuMeshState{
  if(draft.blocks===s.draft.blocks)return {...s,draft}
  const next:CpuMeshState={...s,draft,revision:s.revision+1,visit:'live'}
  return whileRunning?next:buildCurrent(next)
}
export function checkCpuMesh(s:CpuMeshState):CpuMeshState{
  return {...s,status:s.ticket.revision===s.revision?'queued':'stale'}
}
export function saveCpuMesh(library:WalkSaves['library'],s:CpuMeshState){
  const saved=keepWorld(library,s.world,s.draft)
  const away:CpuMeshState={...startCpuMesh(openWorld(saved,'last')),visit:'away'}
  return {saved,away}
}
export function reopenCpuMesh(library:WalkSaves['library'],s:CpuMeshState):CpuMeshState{
  const {seed,slot}=s.world
  return {...startCpuMesh(openWorld(library,{seed,slot})),visit:'back',split:false,merge:2,triangle:2}
}

export function cpuMeshMoments(s:CpuMeshState,m:CpuSample){
  const {world,original,split,merge,triangle,ticket,revision,status,visit}=s
  const {save,seed,slot}=world
  const stored=save?.blocks??0
  const {solid,hidden,all,squares,quads,vertices,indices,top}=m
  const waiting=ticket.revision!==revision,stale=status==='stale',queued=status==='queued'
  const away=visit==='away',back=visit==='back'
  const file='src/Voxels/VoxelMesher.cpp',scheduler='src/Voxels/MeshScheduler.cpp'
  const two=top[0].indices
  const count=triangles(indices/3)
  const total=rectangles(quads.length)
  return [
    {
      id:'world',label:'Мир',title:save?'Откуда берутся блоки сохранённого мира?':'Как из блоков получается поверхность?',
      text:'Мир состоит из кубиков. Чтобы нарисовать их, процессор (CPU) строит сетку из треугольников — меш. Разберём участок в рамке. В нём два ряда по четыре блока и место для башни.',
      result:save?(original?'Это исходный участок. Верни правки, чтобы увидеть, какие блоки добавил игрок.':
        'Игра повторяет рельеф по настройкам и начальному числу (seed), затем возвращает изменения из файла. '+(stored?'Оранжевым выделена башня. Блоков в ней — '+stored+'.':'В этом слоте правок нет.')+' Меш строится заново.'):
        'Для нового мира выбран свободный слот — место для сохранения. Начальное число (seed) определяет рельеф. Сравни лес и берег. Пока правок нет, в рамке ровно восемь блоков.',
      call:'GenerationQueue::Work',file:'GenerationQueue.cpp',from:75,to:88,lines:save&&!original?[78,81,82,83,88]:[77,78,83],
      value:'Seed '+seed+' · слот '+slot,
      codeHint:'generate_ строит участок по координатам и настройкам мира. Цикл по job.edits заменяет блоки из сохранения. У нового мира список пуст. В обоих случаях дальше нужны грани.',
      question:'Что игра берёт из сохранения для восстановления башни?',answers:['Готовые треугольники','Правки блоков'],correct:1,
      why:'Игра восстанавливает блоки. Из их расположения процессор снова вычисляет поверхность.'
    },
    {
      id:'faces',label:'Грани',title:'Какие стороны кубиков можно убрать?',
      text:'У кубика шесть сторон — граней. У двух соседних непрозрачных блоков на стыке прячутся сразу две грани. Для примера мы вырезали участок из мира и окружили его воздухом, поэтому считаем и дно.',
      result:split?'Кубики раздвинуты, чтобы были видны красные стыки. Всего '+solid+' × 6 = '+all+'. Потяни модель, чтобы повернуть её. Затем убери внутренние грани.':
        'Убрали '+faces(hidden)+' на стыках. Снаружи осталось '+faces(squares.length)+'. '+(s.draft.blocks===5?
          'Сними верхний блок. Пять его граней исчезнут, зато откроется верхняя грань блока под ним.':
          'Добавь блок. Он закроет одну грань под собой и добавит пять открытых.'),
      call:'BuildBinaryGreedy',file,from:332,to:353,lines:[334,336,338,339,344,348,351],
      value:all+' − '+hidden+' = '+squares.length,
      codeHint:'Рабочий поток получает чанк и данные шести соседей. Для каждого направления он отмечает закрытые места в blocked. В строке 348 остаются открытые грани одного материала.',
      question:'Сколько наружных граней у двух кубиков, соединённых одной стороной?',answers:['10','12'],correct:0,
      why:'Два кубика дают 12 граней. Две грани соприкасаются и скрыты друг за другом.'
    },
    {
      id:'merge',label:'Склейка',title:'Как сократить число граней без изменения формы?',
      text:'Процессор ищет соседние квадраты одного материала на одной плоскости. Они должны смотреть в одну сторону. Сначала он собирает ряд, потом добавляет подходящие ряды под ним. Так работает Binary Greedy.',
      result:merge===0?'Цветом выделен верх площадки. Здесь '+faces(squares.filter(onTop).length)+'. Нажми «Объединить верх» и проследи за линиями между квадратами.':
        merge===1?(top.length===1?'Восемь квадратов сверху образуют один прямоугольник 4 × 2. Попробуй поставить блок и посмотри, как изменятся линии.':
          'Сверху получилось три прямоугольника. Под башней есть пропуск. Один большой прямоугольник закрыл бы его, поэтому нужны отдельные части.'):
        'Вместо '+squares.length+' отдельных квадратов получилось '+total+'. '+(s.draft.blocks?
          'Каждая стенка башни теперь один прямоугольник. Меняя высоту башни, ты меняешь длину стенок.':
          'Все восемь блоков остались на месте. Для рисования достаточно шести сторон площадки.'),
      call:'MergeRows',file,from:99,to:114,lines:merge?[103,104,105,108,110,111]:[100,101,103,104],
      value:rectangles(m.stages[merge].length),
      codeHint:'Одна строка в rows отмечает до 16 открытых граней. width задаёт ширину, end − v даёт высоту. Уже взятые места очищаются, чтобы не использовать одну грань дважды.',
      question:'Можно ли объединить верх площадки и её боковую стенку?',answers:['Да, если цвет один','Нет, они смотрят в разные стороны'],correct:1,
      why:'Прямоугольник плоский. Угол между верхом и стенкой нужно сохранить.'
    },
    {
      id:'triangles',label:'Треугольники',title:'Зачем прямоугольнику диагональ?',
      text:'Видеокарта рисует треугольники. Для прямоугольника CPU записывает четыре угла — вершины. Затем указывает их номера, или индексы. Каждая тройка номеров задаёт один треугольник.',
      result:triangle<2?'Справа увеличен один прямоугольник с верхней стороны. Выделенный треугольник соединяет вершины '+Array.from(two.slice(3*triangle,3*triangle+3)).join(', ')+'. '+(triangle?'Две вершины уже использованы в первом треугольнике.':'Включи второй треугольник и найди общую сторону.'):
        'Оба треугольника используют диагональ '+two[0]+'–'+two[2]+'. На всём участке '+total+', '+withUnit(vertices,'вершина','вершины','вершин')+' и '+withUnit(indices,'индекс','индекса','индексов')+'. Получается '+count+'.',
      call:'AppendQuad',file,from:49,to:65,lines:triangle===0?[49,52,60,63]:triangle===1?[52,62,64]:[49,54,60,62,63,64],
      value:quads.length+' × 2 = '+indices/3,
      codeHint:'base — номер первой вершины очередного прямоугольника. В строках 63 и 64 индексы base и base + 2 повторяются. Эти две вершины образуют общую диагональ.',
      question:'Сколько треугольников нужно для одного прямоугольника 4 × 2?',answers:['Два','Шестнадцать'],correct:0,
      why:'После объединения размер прямоугольника не влияет на число треугольников.'
    },
    {
      id:'check',label:'Проверка',title:away?'Что останется в сохранении?':stale?'Почему игра отбросила готовый меш?':back?'Откуда взялся меш после загрузки?':'Можно ли передать меш видеокарте?',
      text:away?'Для следующего запуска игра сохраняет настройки, камеру и изменения блоков. В учебной копии они доступны, пока открыта схема проекта.':
        back?'Игра снова создала ту же площадку и применила твои правки. Процессор повторно нашёл грани, объединил их и построил треугольники.':
        'Процессор собирает меш в фоне. Пока он работает, игрок может изменить блоки. Поэтому игра сравнивает версию участка при начале сборки с той, что нужна сейчас.',
      result:away?'Открой мир снова. Файл world.vxl не содержит готового меша.':
        queued?'Версии совпали. В очередь на загрузку отправились данные для '+indices/3+' треугольников. Сохрани мир и открой его снова, чтобы увидеть повторную сборку.':
        stale?'Меш версии '+ticket.revision+' уже устарел. Иначе на экране появилась бы старая башня. Собери меш для версии '+revision+'.':
        waiting?(ticket.blocks&&s.draft.blocks?'Треугольников столько же, но верхушки башен на разной высоте. У вершин изменились координаты. ':'Башня изменилась. ')+'Нажми «Проверить версию».':
        back?'После загрузки снова получилось '+count+'. Проверь версию перед передачей на видеокарту.':
        'Попробуй изменить башню до проверки. Слева останется результат начатой сборки, справа появится новое состояние мира.',
      call:away?'WorldSave::Update':queued?'CollectMeshes':'MeshScheduler::Collect',
      file:away?'WorldSave.cpp':queued?'src/Modules/Voxels/VoxelModule.cpp':scheduler,
      from:away?350:queued?387:91,to:away?359:queued?397:111,
      lines:away?[354,355,358]:queued?[388,389,391,392]:[97,98,104,105,106,110],
      value:away?'world.vxl':'Меш '+ticket.revision+' · Мир '+revision,
      codeHint:away?'В Snapshot попадают параметры генератора, камера и terrain.Edits(). При загрузке из них снова можно получить блоки.':
        queued?'В начале Draw функция CollectMeshes забирает подходящие результаты. QueueMesh ставит их в очередь на загрузку. Отрисовка новой поверхности произойдёт позже.':
        'ticket хранит версию чанка для задачи. Если она отличается от world.Version, continue пропускает старый результат. Иначе publish передаёт меш дальше.',
      question:'Мир изменился до окончания сборки. Как поступить со старым мешем?',answers:['Загрузить его сразу','Отбросить и пересобрать'],correct:1,
      why:'Проверка версии защищает от подмены свежего состояния старой геометрией.'
    }
  ] as const satisfies readonly WalkMoment[]
}
