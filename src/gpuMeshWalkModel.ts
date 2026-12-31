import {faces,rectangles,triangles,withUnit} from './assembly'
import {directions,type GpuSample} from './gpuMeshModel'
import {keepWorld,openWorld,unchanged,type Changes,type OpenWorld,type WalkSaves} from './worldWalkModel'
import type {WalkMoment} from './mapWalk'

export const gpuMeshLinks={
  world:[['Откуда берётся рельеф','roadmap/world-6'],['Что лежит в world.vxl','roadmap/world-9']],
  neighbors:[['Входные данные GPU','architecture/gpu/1'],['Как хранится материал блока','roadmap/world-2']],
  build:[['Как запускаются потоки','architecture/gpu/2'],['Как шейдер проверяет соседа','architecture/gpu/3']],
  merge:[['Как растёт прямоугольник','architecture/gpu/4'],['GPU Merge по шагам','roadmap/step-9']],
  finish:[['Как собирается список граней','architecture/gpu/5'],['Как GPU строит треугольники','architecture/gpu/6'],
    ['Сравнить сборку на CPU и GPU','cpu-render/mesh']]
} as const

export type GpuMeshState={
  world:OpenWorld,draft:Changes,original:boolean,cover:boolean,direction:number,
  merge:boolean|null,part:0|1|2|3,visit:'live'|'away'|'back'
}
export type GpuMeshReturn={state:GpuMeshState,index:number,library:WalkSaves['library']}
export function startGpuMesh(world:OpenWorld):GpuMeshState{
  return {world,draft:world.save??unchanged,original:false,cover:false,direction:3,merge:null,part:0,visit:'live'}
}
export function saveGpuMesh(library:WalkSaves['library'],s:GpuMeshState){
  const saved=keepWorld(library,s.world,s.draft)
  const away:GpuMeshState={...s,world:openWorld(saved,'last'),draft:unchanged,visit:'away'}
  return {saved,away}
}
export function reopenGpuMesh(library:WalkSaves['library'],s:GpuMeshState):GpuMeshState{
  const {seed,slot}=s.world
  // Only edits and camera come from the save. The outer neighbour and
  // meshing mode remain controls of the experiment, outside the file.
  return {...startGpuMesh(openWorld(library,{seed,slot})),cover:s.cover,merge:s.merge,part:3,visit:'back'}
}

export function gpuMeshMoments(s:GpuMeshState,m:GpuSample){
  const {world:{seed,slot,save},draft,original,cover,direction,merge,part,visit}=s
  const {solid,hidden,squares,quads,counts,top,draw}=m
  const shader='Shaders/VoxelMeshing.hlsl',quad='Shaders/VoxelQuad.hlsli'
  const away=visit==='away',back=visit==='back'
  const words=rectangles(quads.length),total=triangles(m.triangles)
  const row=cover?'1 0 1 1':'1 1 1 1'
  return [
    {
      id:'world',label:'Мир',title:save?'Как вернуть постройку после загрузки?':'Что получает видеокарта?',
      text:'Мир состоит из блоков. Чтобы показать их на экране, видеокарта (GPU) строит поверхность из треугольников — меш. Проследим за участком в рамке. В нём два ряда по четыре блока и место для башни.',
      result:save?(original?'Так выглядит исходный рельеф. Нажми «С правками», чтобы увидеть результат загрузки.':
        'Игра повторяет рельеф по начальному числу (seed) и настройкам, затем применяет правки из файла. '+(save.blocks?'Оранжевым выделена башня. Блоков в ней — '+save.blocks+'.':'В этом слоте правок нет.')+' GPU построит меш заново.'):
        'Для нового мира выбери начальное число (seed). При 17 здесь растёт трава, при 42 лежит песок. Слот — свободное место для сохранения. Пока все восемь блоков в рамке созданы генератором.',
      call:'GenerationQueue::Work',file:'GenerationQueue.cpp',from:75,to:88,lines:save&&!original?[78,81,82,83,88]:[77,78,83],
      value:'Seed '+seed+' · слот '+slot,
      codeHint:'В этом режиме generate_ строит участок мира, а цикл по job.edits возвращает изменения игрока. Ключ --gpu поручает видеокарте следующий этап — сборку поверхности.',
      question:'Что нужно для восстановления башни?',answers:['Правки блоков','Список треугольников'],correct:0,
      why:'Игра восстанавливает блоки. Из них можно снова получить поверхность даже при другом режиме сборки.'
    },
    {
      id:'neighbors',label:'Соседи',title:'Зачем смотреть за край участка?',
      text:'Игра делит мир на участки — чанки по 16 × 16 × 16 ячеек. На шаге 09 процессор ставит в очередь материалы чанка и по слою соседей с каждой стороны. Так GPU узнает, какие грани на границе закрыты.',
      result:cover?'Синий камень закрыл вторую грань. В переднем ряду осталось три. Сам камень относится к соседнему чанку, поэтому в расчёты нашей площадки его грани не входят.':
        'В учебном примере поставим площадку у края чанка и окружим воздухом. Все четыре передние грани открыты. Поставь камень за границей и посмотри, что изменится.',
      call:'GpuMeshInput',file:'src/Rendering/GpuMesher.cpp',from:12,to:24,lines:[12,16,17,20,21,22],
      value:'16 + 2 = 18 · 18³ = 5 832',
      codeHint:'QueueGpuMesh получает чанк и его соседей. По каждой оси к 16 ячейкам добавляется одна с каждой стороны. В массиве 5 832 места, но углы и рёбра внешнего слоя не нужны.',
      question:'Зачем брать данные соседнего чанка?',answers:['Чтобы нарисовать его дважды','Чтобы проверить стык'],correct:1,
      why:'На стыке двух непрозрачных блоков грани скрыты. Каждый чанк отвечает только за свои блоки.'
    },
    {
      id:'build',label:'Потоки',title:'Как GPU проверяет много граней сразу?',
      text:'Когда игра отправит команды с шага 10, GPU запустит шейдер — программу Build. Шесть направлений по 16 слоёв дают 96 групп. В каждой группе 256 потоков параллельно проверяют слой 16 × 16. Один поток сравнивает одну ячейку с соседом.',
      result:(direction===5?'Во втором столбце поток видит перед блоком '+(cover?'камень и ставит 0. Грань скрыта. ':'воздух и ставит 1. Грань открыта. '):
        'Выбери направление. Бирюзовым отмечены открытые грани. '+directions[direction]+' их '+counts[direction]+'. ')+
        'Всего у '+solid+' блоков '+solid*6+' сторон, из них скрыто '+hidden+'. Дно тоже считаем, под ним воздух.',
      call:'Build',file:shader,from:74,to:89,lines:[74,77,78,82,83,84,88],
      value:'16 × 6 = 96 групп · 256 потоков в группе',
      codeHint:'Dispatch(16, 6, 1) запускает 96 групп. В каждой группе tid выбирает ячейку, face задаёт направление. В нашем примере блоки непрозрачные. Если за гранью воздух, поток ставит единицу в строке своего материала.',
      question:'Что получится на стыке двух непрозрачных блоков?',answers:['Две видимые грани','Обе грани скрыты'],correct:1,
      why:'Каждый из двух потоков обнаружит напротив своей грани сплошной блок.'
    },
    {
      id:'merge',label:'Склейка',title:'Как превратить квадраты в прямоугольники?',
      text:'Единица означает открытую грань, ноль — пропуск. Это маска. В режиме Merge шейдер ищет полосу единиц и пробует расширить её на следующий ряд. Склеиваются только грани одного материала в одной плоскости, повёрнутые в одну сторону.',
      result:merge?('На всей модели теперь '+words+'. '+(draft.blocks?'Башня закрыла один квадрат сверху. Вокруг него '+rectangles(top.length)+'.':'Верхние восемь квадратов стали одним прямоугольником 4 × 2.')+
        (cover?' Камень скрыл одну грань, но разбил передний ряд на две части. Поэтому прямоугольников стало на один больше.':' Поставь камень и проследи за передним рядом.')):
        'Каждая открытая грань пока отдельный квадрат. В переднем ряду '+row+'. Нажми «Склеить» и посмотри, какие линии исчезнут. Потяни модель, чтобы повернуть её.',
      call:merge?'MergeRows':'Build · Culling',file:shader,from:merge?56:91,to:merge?71:110,
      lines:merge?[56,57,59,64,65,69]:[91,96,99,104,110],value:faces(squares.length)+' → '+words,
      codeHint:merge?'width задаёт длину полосы. Пока следующий ряд содержит все её единицы, растёт height. PackQuad записывает положение, размеры, направление и текстуру в четыре байта.':
        'Без склейки PackQuad получает ширину и высоту 1. В режиме Merge в строке 110 один поток для каждого материала обходит готовые строки.',
      question:'Можно ли склеить ряд через ноль в середине?',answers:['Нет, это разрыв','Да, если цвет один'],correct:0,
      why:'Один большой прямоугольник закрыл бы и место, где грани быть не должно.'
    },
    {
      id:'finish',label:'Рисование',title:away?'Что останется в файле?':back?'Откуда снова взялись треугольники?':part?'Как из четырёх углов получить два треугольника?':'Что GPU передаст на отрисовку?',
      text:away?'Учебное сохранение хранит настройки мира, камеру и изменения блоков. Синий сосед и режим склейки — условия опыта. Они остаются на схеме отдельно от файла.':
        back?'Игра снова создала рельеф и вернула правки. GPU заново проверил грани, собрал прямоугольники и подготовил команду рисования.':
        part?'При отрисовке ExecuteIndirect читает команду. Вершинный шейдер берёт описание прямоугольника и вычисляет вершины для двух треугольников. Два угла на общей диагонали используются дважды.':
        'Программа Finish собирает прямоугольники всех направлений в один список. У каждого есть короткое описание длиной четыре байта. В команде рисования GPU указывает, сколько прямоугольников взять и сколько вершин вычислить для каждого.',
      result:away?'В файле нет готового меша. Открой мир снова и сравни форму башни и число треугольников.':
        back?'В башне '+withUnit(draft.blocks,'блок','блока','блоков')+'. С теми же условиями снова получилось '+total+'.':
        !part?'В списке '+words+'. Для каждого понадобятся шесть вершин. Нажми «Первый треугольник», чтобы увидеть, как шейдер использует углы выделенной грани.':
        part===1?'Синим выделен первый треугольник. Его углы — 0, 1, 2. Включи второй и найди общую сторону.':
        part===2?'Зелёный треугольник соединяет углы 0, 2, 3. Диагональ 0–2 общая для обеих половин.':
        'Каждый прямоугольник даёт два треугольника. Всего получилось '+total+'. Сохрани мир и открой его заново, чтобы проверить, что произойдёт с мешем.',
      call:away?'WorldSave::Update':part?'ExpandQuad':'Finish',file:away?'WorldSave.cpp':part?quad:shader,
      from:away?350:part?24:143,to:away?359:part?39:161,
      lines:away?[354,355,358]:part?[26,28,31,32,38]:[143,145,148,149,159],
      value:away?'world.vxl':part?total:'Draw = {'+draw.join(', ')+'}',
      codeHint:away?'В Snapshot попадают параметры генератора, камера и terrain.Edits(). При загрузке из них снова можно получить блоки.':
        part?'ExpandQuad читает размеры из одного числа. Таблица corners задаёт порядок углов. Номера 0 и 2 встречаются дважды. Для каждого нового прямоугольника отсчёт снова начинается с нуля.':
        'После Build барьер обеспечивает готовность данных для Finish. В строке 148 записываются команды для воды, листвы и непрозрачных блоков. Здесь заполнена только последняя. Шесть вершин дают два треугольника.',
      question:'Сколько треугольников даёт один прямоугольник?',answers:['Четыре','Два'],correct:1,
      why:'Диагональ делит прямоугольник на две части независимо от его размера.'
    }
  ] as const satisfies readonly WalkMoment[]
}
