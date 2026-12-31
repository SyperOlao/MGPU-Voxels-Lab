import type {WalkMoment} from './mapWalk'
import type {OpenWorld,WalkView} from './worldWalkModel'

// One patch, with the other chunks assumed ready. A step completes one transfer,
// regardless of how many real frames the transfer and the build would take.
export type Surface={
  blocks:number,revision:number,upload?:number,visible?:number,discarded?:number
}
export const initialSurface=(blocks:number):Surface=>({blocks,revision:1,upload:1})

export function editSurface(surface:Surface,delta:1|-1):Surface{
  const blocks=surface.blocks+delta
  if(surface.visible===undefined||blocks<0||blocks>5)return surface
  const revision=surface.revision+1
  return {blocks,revision,upload:surface.upload??revision,visible:surface.visible}
}

export function completeUpload(surface:Surface):Surface{
  const {revision,upload,blocks}=surface
  if(upload===undefined)return surface
  if(upload!==revision)return {...surface,discarded:upload,upload:revision}
  return {blocks,revision,visible:blocks}
}

// Top-down diagram, one cell per chunk. A single move represents a whole trip
// across one chunk, not a single frame of movement.
export function cameraMap({x,z,follow}:WalkView){
  return {x,z,left:(follow?x:3)-1,top:(follow?z:3)-1}
}

export function walk(view:WalkView,turned:boolean,direction:1|-1):WalkView{
  const x=view.x+(turned?direction:0),z=view.z-(turned?0:direction)
  if(x<1||x>5||z<1||z>5)return view
  return {...view,x,z}
}

export const layers=['Задание','Рельеф','Правки']
export type UpdateState={
  world:OpenWorld,minimized:boolean,turned:boolean,view:WalkView,
  layer:number,surface:Surface,reopened:boolean
}

export function startUpdate(world:OpenWorld,reopened=false):UpdateState{
  return {world,minimized:false,turned:!!world.save?.turned,view:world.save?.view??{x:3,z:3,follow:false},
    layer:0,surface:initialSurface(world.save?.blocks??0),reopened}
}

export function updateMoments(state:UpdateState){
  const {world,minimized,turned,view,layer,surface,reopened}=state
  const {x,z,follow}=view
  const {save,seed,slot}=world
  const blocks=save?.blocks??0
  const {revision,upload,discarded}=surface
  const app='SampleApp.cpp',voxel='src/Modules/Voxels/VoxelModule.cpp'
  const pending=upload!==undefined
  const id='Seed '+seed+' · слот '+slot
  const target=turned?'вправо':'вверх'
  return [
    {
      id:'world',label:'Мир',title:reopened?'Что вернулось после загрузки?':'С чего начинается обновление?',
      text:'К первому вызову Update игра уже знает, какой мир открыть. Дальше перед каждым кадром она учитывает движение игрока и забирает готовые участки. Сравни два варианта старта. На рисунке показан будущий участок.',
      result:reopened?'Учебное сохранение открыто. Блоков в башне — '+blocks+', поворот — '+(save?.turned?90:0)+'°. На карте камера вернулась в прежнюю клетку. Пример доступен, пока открыта схема проекта.':
        save?'Из world.vxl игра взяла настройки, камеру и правки. По числу '+seed+' она повторит рельеф. '+
        (blocks?'Оранжевым выделены блоки игрока. Их количество — '+blocks+'.':'Игрок пока не менял блоки.'):
        'Игра выбрала свободный слот — место для отдельного сохранения. Начальное число (seed) задаёт форму местности. Попробуй 17 и 42, чтобы увидеть лес и песчаный берег. Построек игрока пока нет.',
      call:'WorldSave',file:'WorldSave.cpp',from:297,to:317,lines:save?[303,310,312,313,314,315,316]:[303,304,305,308],
      value:id,codeHint:'WorldSave выполняется до первого Update. Если папки нового мира ещё нет, достаточно настроек. При загрузке Decode восстанавливает данные из файла. Повторно читать его каждый кадр не нужно.',
      question:'Что нужно для повторения исходного рельефа?',answers:['То же число и настройки','Только положение камеры'],correct:0,
      why:'Рельеф можно построить заново. Сохранённые правки игра применит поверх него.'
    },
    {
      id:'window',label:'Окно',title:'Нужен ли сейчас кадр?',
      text:'Сначала игра проверяет окно. Если оно свёрнуто или меняет размер, подготовка кадра прерывается. Попробуй свернуть и развернуть окно в примере.',
      result:minimized?'Окно свёрнуто. Игра пропустила кадр. Местность, камера и постройки остаются в памяти. Разверни окно, чтобы продолжить.':
        'Окно открыто. Игра проверит, что видеокарта уже успела получить, затем обновит камеру. К результатам загрузки мы вернёмся в конце.',
      call:minimized?'SampleApp::CanRender':'SampleApp::Update',file:app,
      from:minimized?180:217,to:minimized?183:232,lines:minimized?[181,182]:[218,219,227,230,231],
      value:'CanRender() = '+!minimized,
      codeHint:'В начале Update старый указатель prepared_ сбрасывается. Если CanRender вернул false, срабатывает return. Иначе PublishCompletedUploads проверяет передачи предыдущих кадров.',
      question:'Что произойдёт при сворачивании окна?',answers:['Мир удалится','Игра пропустит кадр'],correct:1,
      why:'Проверка окна определяет, можно ли готовить новый кадр. Она не очищает данные мира.'
    },
    {
      id:'camera',label:'Камера',title:'Как игра выбирает участки рядом?',
      text:'Каждая клетка на карте — участок мира, или чанк. Сначала игра перемещает камеру. Затем она выбирает, какие участки держать в памяти. Их обводит синяя рамка. Один шаг в примере заменяет путь через целый чанк.',
      result:(follow?'Подгрузка включена. Синяя рамка следует за камерой. Ближайшие участки понадобятся в первую очередь.':
        'Подгрузка выключена. Камера движется, а область остаётся на месте.')+
        (x===3&&z===3?' Стрелка смотрит '+target+'. Нажми «W · Вперёд».':' Попробуй переключить F9 на ходу.'),
      call:'VoxelModule::UpdateWindow',file:voxel,from:214,to:230,lines:follow?[217,220,221,222,228]:[217],
      value:follow?'F9 · область следует за камерой':'F9 · фиксированная область',
      codeHint:'В SampleApp::Update вызов scene_.UpdateObjects идёт до modules_.UpdateAll. При включённой подгрузке CameraChunk находит чанк камеры, а Follow обновляет область. На схеме для примера взяты 3 × 3 чанка.',
      question:'Почему камера перемещается раньше выбора области?',answers:['Чтобы учитывать новое положение','Чтобы сменить seed'],correct:0,
      why:'Иначе игра выбирала бы участки вокруг прежнего положения камеры.'
    },
    {
      id:'terrain',label:'Блоки',title:'Откуда берутся блоки?',
      text:'Рассмотрим один участок внутри рамки. Пока игра готовит кадры, процессор в фоновом режиме создаёт блоки этого участка. Пройди от пустой сетки до готовой местности.',
      result:[
        'В задании есть координаты участка и настройки генератора. '+(blocks?'Игра добавляет правки именно этого участка.':'Для этого участка список правок пуст.'),
        'Генератор по числу '+seed+' и координатам создал '+(seed===17?'землю и деревья':'песчаный берег')+'. Сейчас видна исходная местность до действий игрока.',
        (blocks?'Поверх рельефа игра вернула оранжевые блоки игрока.':'Правок нет, поэтому рельеф остался прежним.')+' В одном из следующих обновлений игра заберёт результат. Из видимых граней блоков нужно собрать поверхность, которую нарисует видеокарта.'
      ][layer],
      call:layer?'GenerationQueue::Work':'TerrainStream::Snapshot',file:layer?'GenerationQueue.cpp':'TerrainStream.cpp',
      from:layer?75:246,to:layer?89:259,lines:[[247,249,251,254,255],[77,78],[81,83,88]][layer],
      value:layers[layer]+' · '+id,
      codeHint:'Snapshot собирает настройки и изменения чанка. В Work сначала выполняется generate_, затем цикл по job.edits заменяет нужные блоки. Игра забирает готовые результаты через terrain_.Pump в Update.',
      question:'Что будет с башней при повторной загрузке?',answers:['Её создаст seed','Её вернут правки'],correct:1,
      why:'Число определяет исходный рельеф, а список правок описывает изменения игрока.'
    },
    {
      id:'display',label:'В сцене',title:discarded?'Почему старая версия не попала в сцену?':'Когда мы увидим изменения?',
      text:'Слева показаны блоки в памяти, справа — то, что уже можно нарисовать. Каждая правка увеличивает номер версии участка. Игра проверяет, завершилась ли загрузка на видеокарту и совпадает ли номер с последней версией.',
      result:discarded?'Пока загружалась версия '+discarded+', ты изменил участок. Игра отбросила устаревший результат. Заверши загрузку версии '+revision+'.':
        pending?(upload!==revision?'Участок изменился ещё раз. Заверши загрузку и посмотри, примет ли игра старую версию.':
          'Видеокарта ещё получает поверхность. Нажми «Завершить загрузку», чтобы перейти к обновлению, в котором игра получит ответ. В игре ожидание может занять несколько кадров.'):
          'Версия совпала. Теперь участок можно рисовать. Измени башню дважды до завершения загрузки или сохрани мир и открой его заново. Файлы игры останутся без изменений.',
      ...(pending?{
        call:'VoxelAssets::PublishCompletedUploads',file:'src/Assets/VoxelAssets.cpp',from:320,to:346,
        lines:discarded||upload!==revision?[324,328,329,331]:[324,328,329,346],
        codeHint:'В начале следующего Update проверяется отметка завершения работы видеокарты (fence). После этого проверяются revision и stillCurrent. Устаревший результат пропускается через continue.'
      }:{
        call:'VoxelModule::Update',file:voxel,from:250,to:256,lines:[251,252,253],
        codeHint:'SyncObjects подключает поверхности к сцене, когда нужные чанки обработаны, очередь изменений пуста и сборка с загрузкой завершены. В примере соседи уже готовы. Сам кадр нарисует Draw.'
      }),
      value:pending?'Загружается v'+upload+' · нужна v'+revision:'В сцене v'+revision,
      question:'Игра примет загруженную поверхность, если участок уже изменился?',answers:['Да, раз она готова','Нет, нужна новая версия'],correct:1,
      why:'Готовность передачи и совпадение версии проверяются отдельно. Так старые данные не заменят новую постройку.'
    }
  ] as const satisfies readonly WalkMoment[]
}
