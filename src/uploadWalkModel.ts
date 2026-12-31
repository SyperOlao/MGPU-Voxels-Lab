import {cpuSample} from './cpuMeshWalkModel'
import {gpuSample} from './gpuMeshModel'
import {meshCost} from './cpuPrepare'
import {rectangles,triangles,withUnit} from './assembly'
import {keepWorld,openWorld,unchanged,type Changes,type OpenWorld,type WalkSaves} from './worldWalkModel'
import type {WalkMoment} from './mapWalk'

export function uploadLinks(gpu:boolean){
  return {
    world:[['Как создаётся рельеф','roadmap/world-6'],['Что хранится в world.vxl','roadmap/world-9']],
    payload:[gpu?['Слой соседей вокруг чанка','architecture/gpu/1']:['Память меша на CPU','cpu-render/prepare/memory'],
      ['Буферы видеокарты','buffers'],['Сравнение CPU и GPU','cpu-render/mesh']],
    record:[gpu?['Как GPU запускает Build','architecture/gpu/2']:['Загрузка вершин и индексов','architecture/cpu/6'],
      gpu?['Как Finish собирает список','compute/voxels/finish']:['Как записывают команды DX12','engine/dx12']],
    queue:[['Очередь и отметки GPU','cpu-render/resources'],['Отправка и показ кадра','architecture/frame/5']],
    check:[['Когда новый меш заменит старый','engine/upload'],['Публикация в начале кадра','architecture/frame/1'],
      ['От правки блока до кадра','architecture/edit']]
  } as const satisfies Record<string,readonly (readonly [string,string])[]>
}

// Count RecordUploads input bytes only. Both samples are the same isolated
// 4 × 2 patch of opaque blocks, with merging enabled and air around it.
export function uploadExample(seed:number,blocks:number){
  const cpu=cpuSample(seed,blocks),gpu=gpuSample(seed,blocks,false,true)
  const {vb,ib}=meshCost(cpu.quads.length)
  const cells=18**3,header=64
  return {cpu,gpu,vb,ib,cells,header,cpuBytes:vb+ib,gpuBytes:cells+header}
}
export type UploadExample=ReturnType<typeof uploadExample>
export const bytes=(n:number)=>withUnit(n,'байт','байта','байт')
type Version={revision:number,blocks:number}
export type UploadState={
  world:OpenWorld,draft:Changes,original:boolean,reopened:boolean,
  revision:number,batch:Version,active:Version|null,target:number,part:0|1|2,
  phase:'record'|'sent'|'done'|'discarded'|'published'|'away'
}
export type UploadReturn={state:UploadState,index:number,library:WalkSaves['library']}
export function startUpload(world:OpenWorld):UploadState{
  const draft=world.save??unchanged
  return {world,draft,original:false,reopened:false,revision:1,batch:{revision:1,blocks:draft.blocks},
    active:null,target:42,part:0,phase:'record'}
}

export function prepareUpload(s:UploadState,draft=s.draft):UploadState{
  const revision=s.revision+Number(draft.blocks!==s.draft.blocks)
  return {...s,draft,revision,batch:{revision,blocks:draft.blocks},phase:'record',part:0,
    target:s.target+Number(s.phase!=='record'),reopened:s.reopened&&s.phase==='record',
    active:s.active?.revision===revision?null:s.active}
}

export function editDuringUpload(s:UploadState):UploadState{
  if(s.phase!=='sent'||s.batch.revision!==s.revision)return s
  const blocks=s.draft.blocks
  return {...s,revision:s.revision+1,draft:{...s.draft,blocks:blocks===5?4:blocks+1}}
}

// A batch owns the data sent to the queue. Finishing the work is separate
// from publishing it in Update. A first upload has no previous mesh to show.
export function sendUpload(s:UploadState):UploadState{
  return s.phase==='record'?{...s,phase:'sent'}:s
}
export function finishUpload(s:UploadState):UploadState{
  return s.phase==='sent'?{...s,phase:'done'}:s
}
export function publishUpload(s:UploadState):UploadState{
  if(s.phase!=='done')return s
  return s.revision===s.batch.revision?{...s,phase:'published',active:s.batch}:{...s,phase:'discarded'}
}
export function leaveUpload(library:WalkSaves['library'],s:UploadState){
  const saved=keepWorld(library,s.world,s.draft)
  const away:UploadState={...startUpload(openWorld(saved,'last')),phase:'away'}
  return {saved,away}
}
export function reopenUpload(library:WalkSaves['library'],s:UploadState):UploadState{
  const {seed,slot}=s.world
  return {...startUpload(openWorld(library,{seed,slot})),reopened:true}
}
export const uploadCommands=(gpu:boolean)=>gpu?['Копирование','Build','Finish']:['Материалы','Размер','Копирование']

export function uploadMoments(s:UploadState,gpu:boolean,m:UploadExample){
  const {world:{seed,slot,save},original,reopened,part,target,batch,revision,active,phase}=s
  const {cpu,cpuBytes,gpuBytes}=m
  const away=phase==='away',published=phase==='published',discarded=phase==='discarded'
  const sent=phase==='sent',record=phase==='record',waiting=sent||record
  const changed=revision!==batch.revision
  const current=active?'Для рисования пока остаётся версия '+active.revision+'.':'У этого участка пока нет меша для рисования.'
  const mode=gpu?'GPU':'CPU'
  const size=bytes(gpu?gpuBytes:cpuBytes)
  const assets='src/Assets/VoxelAssets.cpp',mesher='src/Rendering/GpuMesher.cpp'
  const quads=rectangles(cpu.quads.length),count=triangles(gpu?m.gpu.triangles:cpu.indices/3)
  const plan=gpu?[
    'Скопировать в видеопамять материалы блоков, соседей и пустой заголовок. Весь пакет занимает '+size+'.',
    'Запустить Build. Потоки видеокарты найдут открытые грани и объединят соседние квадраты одного материала в прямоугольники.',
    'Сначала Build должен записать все прямоугольники. Затем Finish соберёт их в общий список и укажет в команде рисования, сколько их получилось. Здесь их '+m.gpu.quads.length+'.'
  ]:[
    'Процессор группирует грани по типу поверхности. В нашем примере они все непрозрачные. Для воды и листвы у игры есть отдельные группы.',
    'Процессор считает объём данных. На вершины приходится '+bytes(m.vb)+', на индексы — '+bytes(m.ib)+'. Видимая форма уже рассчитана.',
    'Процессор записывает команды копирования двух массивов в видеопамять. Вершины задают углы, а каждые три индекса указывают на углы одного треугольника.'
  ]
  return [
    {
      id:'world',label:'Мир',title:save?'Что нужно загрузить после открытия мира?':'Что игра загрузит на видеокарту?',
      text:'Мир состоит из блоков. Чтобы их нарисовать, видеокарте нужна сетка треугольников на поверхности блоков — меш. На примере площадки в рамке сравним, что передаёт процессор, когда собирает меш сам или поручает сборку видеокарте.',
      result:save?(original?'Так выглядит местность, которую создал генератор. Нажми «С правками», чтобы вернуть изменения из файла.':
        'Игра воссоздаёт рельеф по настройкам и начальному числу, затем возвращает правки. '+(save.blocks?'В оранжевой башне '+withUnit(save.blocks,'блок','блока','блоков')+'. ':'В этом слоте правок нет. ')+'Меш нужно собрать и загрузить заново.'):
        'Выбери начальное число (seed) для леса или берега. Генератор создаст рельеф. В рамке восемь блоков. В режиме '+mode+' '+(gpu?'поверхность построит сама видеокарта.':'поверхность сначала построит процессор.'),
      call:'GenerationQueue::Work',file:'GenerationQueue.cpp',from:75,to:88,lines:save&&!original?[78,81,82,83,88]:[77,78,83],
      value:'Seed '+seed+' · слот '+slot,
      codeHint:'generate_ создаёт рельеф, а цикл по job.edits возвращает изменения. Список пуст у нового мира. В обоих случаях следующим этапам нужны актуальные блоки.',
      question:'Что игра берёт из сохранения, чтобы вернуть постройку?',answers:['Изменения блоков','Готовый буфер видеокарты'],correct:0,
      why:'Игра восстанавливает блоки. Память видеокарты после нового запуска заполняется заново.'
    },
    {
      id:'payload',label:'Данные',title:gpu?'Почему передаются блоки и их соседи?':'Как передать форму из треугольников?',
      text:gpu?'В режиме GPU процессор передаёт номера материалов. В чанке 16 ячеек по каждой оси. Чтобы узнать, закрыты ли крайние грани соседними блоками, с каждой стороны добавляют по слою ячеек. Получаем 18 × 18 × 18 ячеек.':
        'В режиме CPU процессор уже собрал меш. Он передаёт два списка. Вершины задают положение углов, а индексы указывают, какие три угла соединить в треугольник. В этом примере мы оставили в чанке только площадку и постройку на ней.',
      result:(reopened?'Мир открыт заново. ':'')+(gpu?
        'На каждую ячейку, даже пустую, нужен один байт. Ещё 64 байта занимает заголовок для команд и счётчиков. Меняй высоту башни — размер пакета останется тем же. В режиме CPU для этой формы нужно '+bytes(cpuBytes)+'.':
        'Получилось '+quads+'. '+(batch.blocks?'Если изменить высоту башни, её стенки станут длиннее или короче. Их число изменится, только если убрать башню целиком.':'Поставь первый блок башни. Появятся новые грани, и объём передачи вырастет.')+' В режиме GPU для этого же участка нужно '+bytes(gpuBytes)+'.'),
      call:gpu?'GpuMeshInput':'RecordUploads',file:gpu?'src/Rendering/GpuMesher.h':assets,
      from:gpu?14:277,to:gpu?27:288,lines:gpu?[18,23,24,25]:[277,281,282,283,288],
      value:size,
      codeHint:gpu?'Side равен 18. В blocks хранятся 5 832 однобайтовых номера материала. В начале пакета лежит обнулённый MeshHeader. Размер считается для полного чанка, включая воздух.':
        'У прямоугольника четыре вершины по 44 байта и шесть индексов по 4 байта. Считаем только передаваемые данные. Выделенная под них память может быть больше.',
      question:'В каком режиме видеокарта получает материалы ячеек для сборки меша?',answers:['CPU','GPU'],correct:1,
      why:'В режиме CPU в очередь попадает уже готовая геометрия. В режиме GPU поверхность вычисляется после передачи блоков.'
    },
    {
      id:'record',label:'Команды',title:'Что делает RecordUploads?',
      text:'Процессор записывает в список команды для видеокарты. Сначала он указывает, что скопировать в её память. '+(gpu?'Затем добавляет две команды для сборки меша.':'Данные о форме уже готовы.')+' Видеокарта начнёт выполнять команды после отправки списка.',
      result:plan[part],
      call:gpu?['CopyBufferRegion','Dispatch · Build','Dispatch · Finish'][part]:['Partition','RecordUploads','VoxelModelBuilder::Upload'][part],
      file:gpu?mesher:assets,from:gpu?[117,132,138][part]:277,to:gpu?[131,139,146][part]:294,
      lines:gpu?[[120,121,128,131],[135,138,139],[141,142,143,144]][part]:[[277,278,279,280],[281,282,283],[288,291,293,294]][part],
      value:uploadCommands(gpu)[part]+' · '+size,
      codeHint:gpu?'CopyBufferRegion задаёт перенос данных. Первый Dispatch запускает Build, второй — Finish. Барьер между ними гарантирует, что Finish увидит записи Build.':
        'Partition делит данные по типу поверхности. Upload подготавливает модель и копирование. batch хранит сведения о каждой загрузке для последующей проверки.',
      question:'Команды записаны. Можно считать передачу завершённой?',answers:['Да','Пока рано'],correct:1,
      why:'Сначала нужно отправить список в очередь и получить подтверждение от видеокарты.'
    },
    {
      id:'queue',label:'Очередь',title:record?'Как узнать, что работа закончена?':sent?'Что произойдёт при правке во время загрузки?':'До какой отметки дошла видеокарта?',
      text:'При отправке списка игра запоминает номер в очереди. Счётчик завершения (fence) показывает, до какого номера дошла видеокарта. Для примера возьмём отметку '+target+'. Это номер задания, а не процент загрузки.',
      result:record?'Пакет версии '+batch.revision+' готов к отправке. '+current:
        sent?(changed?'В очереди осталась версия '+batch.revision+', а миру уже нужна версия '+revision+'. Сравни башни. Дай видеокарте закончить работу.':
          'Пока счётчик равен '+(target-1)+', пакет ещё в работе. Измени башню или дай видеокарте закончить без правок.'):
        'Счётчик достиг '+target+'. '+(gpu?'Видеокарта закончила сборку поверхности.':'Видеокарта получила вершины и индексы.')+' Теперь игре нужно проверить версию.',
      call:record?'ExecuteCommandList':'MarkSubmitted',file:record?'SampleApp.cpp':assets,
      from:record?259:297,to:record?275:305,lines:record?[259,264,270,271,274]:[297,298,299,300],
      value:record?'Версия '+batch.revision:'Fence '+(sent?target-1:target)+' / '+target,
      codeHint:'ExecuteCommandList передаёт список графической очереди. MarkSubmitted сохраняет пакет и отметку fence вместе. Процессор может продолжить работу, пока GPU занят.',
      question:'Счётчик дошёл до нужной отметки. Что мы уже знаем?',answers:['GPU закончил работу','Мир точно не изменился'],correct:0,
      why:'Счётчик сообщает о завершении работы. Версию участка игра проверяет отдельно.'
    },
    {
      id:'check',label:'Проверка',title:away?'Что останется после выхода?':discarded?'Почему меш отброшен?':published?'Какой меш увидит следующий кадр?':'Можно ли использовать этот меш?',
      text:away?'В учебном слоте остаются настройки, камера и правки блоков. При повторном входе игра восстановит участок и снова подготовит данные для видеокарты.':
        'В начале обновления игра ищет завершённые загрузки. Если участок всё ещё нужен и версия совпадает, игра делает меш активным. Теперь его можно взять для рисования следующего кадра.',
      result:away?'Готовый меш в world.vxl не записывается. Открой мир снова и сравни объём передачи с другим режимом сборки.':
        waiting?'Счётчик ещё не достиг '+target+'. '+current:
        discarded?'Пакет версии '+batch.revision+' устарел. Миру нужна версия '+revision+'. '+current+' Подготовь новую загрузку.':
        published?'Версия '+revision+' принята. Для рисования доступно '+count+'. Измени башню ещё раз или сохрани мир и открой его заново.':
        'Работа закончена. В пакете версия '+batch.revision+', в мире — '+revision+'. Проверь, подходит ли результат.',
      error:discarded,call:away?'WorldSave::Update':'PublishCompletedUploads',file:away?'WorldSave.cpp':assets,
      from:away?350:published?328:320,to:away?359:published?346:332,
      lines:away?[354,355,358]:published?(gpu?[335,336,340,342,346]:[328,329,346]):waiting?[324]:[324,328,329,331],
      value:away?'world.vxl':active?'Активная версия '+active.revision:'Нет активного меша',
      codeHint:away?'В Snapshot попадают параметры генератора, камера и terrain.Edits(). Для опыта используем сохранение в памяти схемы.':
        'IsFinish проверяет отметку очереди. revision и stillCurrent защищают от устаревших данных. '+(gpu?'Для GPU игра также читает заголовок и проверяет переполнение. ':'')+'Присваивание current делает принятую версию доступной для рисования.',
      question:'Если участок изменился, пока GPU работал, что делать с устаревшим мешем?',answers:['Отбросить и подготовить новый','Показать сразу'],correct:0,
      why:'Игра оставляет предыдущий активный меш до готовности нового. При первой загрузке прежнего меша ещё нет.'
    }
  ] as const satisfies readonly WalkMoment[]
}
