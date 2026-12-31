import type {WalkMoment} from './mapWalk'
import {keepWorld,openWorld,unchanged,type Changes,type OpenWorld,type WalkSaves} from './worldWalkModel'

export const snapshotLinks={
  world:[['Настройки мира','roadmap/world-1'],['Как хранится мир','roadmap/world-9']],
  scene:[['Кадр DX12 · границы объектов','architecture/frame/2'],['Как устроено сохранение','roadmap/world-9']],
  ready:[['Когда меняется поверхность','architecture/frame/1']],
  view:[['Видимость и тени','architecture/frame/3']],
  frame:[['Погода и ветер','roadmap/world-8/weather'],['Вода и листва','roadmap/world-8'],['Проходы рендеринга','architecture/frame/4']]
} as const

export type SnapshotState={
  world:OpenWorld,draft:Changes,shot:Changes,number:number,previous?:number,
  phase:0|1|2,shadows:boolean,rain:boolean,base:boolean,visit:'live'|'away'|'back'
}
export type SnapshotReturn={state:SnapshotState,index:number,library:WalkSaves['library']}
export function startSnapshot(world:OpenWorld):SnapshotState{
  const pose=world.save??unchanged
  return {world,draft:pose,shot:pose,number:1,phase:0,shadows:true,rain:false,base:false,visit:'live'}
}
export function changed({draft,shot}:SnapshotState){
  return draft.turned!==shot.turned||draft.blocks!==shot.blocks
}

// shot describes the example we preview. The engine copies the camera and
// object descriptors here, and resolves their actual meshes later in PrepareFrame.
export function takeSnapshot(state:SnapshotState):SnapshotState{
  if(!changed(state))return state
  return {...state,shot:state.draft,number:state.number+1,previous:state.shot.blocks,phase:0,visit:'live'}
}
export function leaveSnapshot(library:WalkSaves['library'],state:SnapshotState){
  const saved=keepWorld(library,state.world,state.draft)
  const away:SnapshotState={...startSnapshot(openWorld(saved,'last')),visit:'away'}
  return {saved,away}
}
export function reopenSnapshot(library:WalkSaves['library'],state:SnapshotState):SnapshotState{
  const {seed,slot}=state.world
  return {...startSnapshot(openWorld(library,{seed,slot})),visit:'back',phase:2}
}

// A horizontal slice through the camera's field of view. In this example
// each of the four chunks can cast a shadow, and all have a ready mesh.
export const viewAreas=[
  {label:'А',x:47,y:130},{label:'Б',x:112,y:56},
  {label:'В',x:248,y:56},{label:'Г',x:313,y:130}
]
export function viewGroups(turned:boolean,shadows:boolean){
  return viewAreas.map(area=>{
    const side=area.x-180,forward=190-area.y
    // The camera points 45° to either side of the centre line.
    const horizontal=turned?side:-side
    const visible=Math.abs(horizontal-forward)<(horizontal+forward)*Math.tan(36*Math.PI/180)
    return {...area,kind:visible?'visible':shadows?'shadow':'skip'}
  })
}
export function snapshotMoments(state:SnapshotState){
  const {world,shot,number,visit,phase,shadows,rain,previous,base}=state
  const {seed,slot,save}=world
  const blocks=save?.blocks??0
  const angle=shot.turned?90:0
  const waiting=phase===0,ready=phase===2
  const away=visit==='away',back=visit==='back'
  const names=(kind:string)=>viewGroups(shot.turned,shadows).filter(area=>area.kind===kind).map(area=>area.label).join(' и ')
  const renderer='src/Rendering/VoxelRenderer.cpp'
  return [
    {
      id:'world',label:'Мир',title:save?'Как игра возвращает знакомый вид?':'Откуда берётся первый вид мира?',
      text:'До шага «Снимок» игра уже выбрала мир. Генератор строит каждый участок по его координатам, настройкам и начальному числу (seed). Слот — отдельное место для сохранения. Сравни два запуска.',
      result:save?(base?'Так выглядит исходный рельеф. Верни правки и посмотри, что добавил игрок. Положение камеры при сравнении одинаковое.':
        'Из файла world.vxl игра взяла настройки, камеру и правки. '+(blocks?'На исходном рельефе снова появилась оранжевая башня. Блоков в ней — '+blocks+'.':'В этом слоте пока нет построек.')) :
        'Слот '+slot+' свободен. Правок нет, камера в начальном положении. Попробуй другое число или открой сохранение с тем же числом, чтобы сравнить рельеф.',
      call:'WorldSave',file:'WorldSave.cpp',from:297,to:317,lines:save?[303,310,312,314,315,316]:[301,303,304,308],
      value:'Seed '+seed+' · слот '+slot,
      codeHint:'Если папки ещё нет, игра начинает с выбранных настроек. При загрузке Decode читает файл. Генератор повторяет рельеф, а сохранённые изменения заменяют нужные блоки.',
      question:'Что вернёт башню на тот же берег?',answers:['Только seed','Правки из нужного слота'],correct:1,
      why:'При тех же настройках и seed получится тот же берег. Постройки игрока хранятся отдельно в списке правок.'
    },
    {
      id:'scene',label:'Снимок',title:'Что игра запоминает на один кадр?',
      text:'Камера задаёт, откуда мы смотрим. Источники света освещают грани. Список объектов указывает, что можно нарисовать и где оно стоит. Вместе эти данные и есть снимок сцены. Картинку по ним видеокарта нарисует позже.',
      result:changed(state)?'Слева мир уже изменился. Справа остался вид по прежнему снимку. Нажми «Обновить снимок», чтобы увидеть изменения и справа. Запись мира на диск для этого не нужна.':
        (number>1?'Снимок обновлён. ':'')+'Измени высоту башни или поверни камеру. Здесь мы остановили время между кадрами, чтобы ты увидел разницу. В игре снимок обновляется автоматически.',
      call:'BuildRenderScene',file:'src/Scene/Scene.cpp',from:72,to:93,lines:[75,76,77,78,84,85,87,90,92],
      value:'Снимок №'+number+' · камера '+angle+'°',
      codeHint:'В camera попадают положение и направление взгляда, в directionalLights — свет, в items — объекты и ссылки на их поверхности. Игра не копирует в снимок все блоки мира.',
      question:'Если игра подготовила снимок, что уже есть у неё в памяти?',answers:['Описание сцены','Готовая картинка'],correct:0,
      why:'По описанию сцены ещё предстоит выбрать видимые объекты и нарисовать кадр.'
    },
    {
      id:'ready',label:'Память',title:'Почему участок может появиться с задержкой?',
      text:'Для кадра нужна свободная память. Если видеокарта ещё читает из неё прошлый кадр, игра ждёт. Затем она проверяет, успела ли загрузиться поверхность участка — набор граней, которые можно нарисовать.',
      result:waiting?'Разыграем случай, когда память занята. Заверши прошлый кадр. Освобождение памяти и загрузка поверхности — две разные задачи.':
        !ready?(previous===undefined?'Память свободна, но первая поверхность участка ещё в пути. Вместо него показана сетка. В игре такой участок пока пропустят.':
        'Память свободна. Пока новая поверхность в пути, игра использует прежнюю. Блоков в прежней башне — '+previous+'.'):
        'Поверхность готова. Теперь можно рисовать участок. Блоков в башне — '+shot.blocks+'. Поворот камеры — '+angle+'°.',
      call:waiting?'FrameRing::Acquire':'PublishCompletedUploads',file:waiting?'src/Rendering/FrameRing.cpp':'SampleApp.cpp',
      from:waiting?13:237,to:waiting?17:249,lines:waiting?[14,15,16,17]:[237,238,239,242,245,247,249],
      value:['Память занята','Загрузка идёт','Поверхность готова'][phase],
      codeHint:waiting?'Acquire берёт следующий набор буферов по кругу. Если видеокарта ещё с ним работает, WaitForFenceValue ждёт сигнала о завершении.':
        'Save проверяет, пора ли записать мир. PrepareWeather добавляет погоду. После ожидания в Acquire игра ещё раз проверяет загрузки. PrepareFrame получает только доступные версии поверхностей.',
      question:'У чанка ещё нет ни одной готовой поверхности. Что произойдёт?',answers:['Весь мир исчезнет','Этот чанк пока пропустят'],correct:1,
      why:'Остальные участки можно рисовать. Пропущенный появится в одном из следующих кадров, когда его поверхность будет готова.'
    },
    {
      id:'view',label:'Обзор',title:'Зачем нужен участок за краем кадра?',
      text:'На схеме сверху показаны четыре участка мира — чанка. Синий сектор показывает, куда смотрит камера. Если дерево за краем кадра бросает тень на видимую землю, его всё равно нужно учесть при расчёте теней.',
      result:'Камера видит участки '+names('visible')+'. '+(shadows?'Участки '+names('shadow')+' могут отбрасывать тени. Отключи тени и посмотри, как изменится список.':
        'Участки '+names('skip')+' можно пропустить. Поверни камеру на 90° и проверь, какие участки теперь перед тобой.'),
      call:'PrepareObjects',file:renderer,from:50,to:78,lines:[53,57,59,62,63,66,67,68,70],
      value:'В поле зрения · '+names('visible'),
      codeHint:'ChunkVisible проверяет границы чанка. Если он вне обзора, строка 67 оставляет его только при наличии света для теней и разрешения castsShadow.',
      question:'Может ли дерево за пределами кадра повлиять на вид земли?',answers:['Да, своей тенью','Нет, оно за краем'],correct:0,
      why:'Для изображения проверяют обзор камеры, а для тени важен ещё и путь света к земле.'
    },
    {
      id:'frame',label:'Итог',title:away?'Что осталось после выхода?':back?'Откуда вернулся вид после загрузки?':'Чем снимок отличается от сохранения?',
      text:away?'Снимок нужен лишь на один кадр. Для следующего запуска игра записывает в world.vxl настройки мира, положение камеры и изменения блоков. В этом примере сохранение живёт только в лаборатории.':
        back?'Игра снова построила участок по тем же настройкам, применила правки и вернула камеру. Теперь она может собрать новый снимок с тем же видом.':
        'Снимок описывает, что рисовать прямо сейчас. Сохранение нужно, чтобы вернуться в тот же мир позже. Включи дождь и посмотри, какие детали кадра изменятся, хотя блоки останутся на месте.',
      result:away?'Открой слот '+slot+' снова. Сравни башню и ракурс с тем, что было перед выходом.':
        back?'В слоте '+slot+' восстановлено блоков — '+blocks+'. Поворот камеры — '+angle+'°. Игра заново рассчитывает погоду для кадра.':
        (rain?'Игра сортирует видимые капли и грани воды от дальних к ближним. Так сквозь капли видно фон. ':'Камера, свет и список видимых объектов готовы. ')+'Сохрани мир и открой его снова, чтобы проверить, что вернётся.',
      call:away?'WorldSave::Update':back?'GenerationQueue::Work':rain?'PrepareObjects':'PrepareFrame',
      file:away?'WorldSave.cpp':back?'GenerationQueue.cpp':renderer,
      from:away?345:back?75:rain?122:192,to:away?359:back?83:rain?135:211,
      lines:away?[345,346,349,354,355,358]:back?[77,78,81,83]:rain?[122,127,129,130,131,134]:[194,197,198,199,208,209],
      value:away?'world.vxl':back?'Слот '+slot:'Камера '+angle+'° · '+(rain?'Дождь':'Ясно'),
      codeHint:away?'Update проверяет, есть ли изменения и пришло ли время записи. В строке 354 создаётся отдельная копия данных для сохранения.':
        back?'Генератор создаёт блоки участка. Цикл по job.edits возвращает изменения игрока в нужные ячейки.':
        rain?'Видимые частицы добавляются к граням воды. std::sort упорядочивает их по глубине относительно камеры.':
        'PrepareObjects готовит списки объектов, PrepareShadow — данные для теней. Затем в память кадра попадают параметры камеры и света.',
      question:'Что понадобится после выхода, чтобы вернуть постройку?',answers:['Снимок одного кадра','Сохранение мира'],correct:1,
      why:'Снимок нужен для рисования сейчас. Сохранение позволяет восстановить мир при следующем запуске.'
    }
  ] as const satisfies readonly WalkMoment[]
}
