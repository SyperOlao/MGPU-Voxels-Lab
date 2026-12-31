import type {WalkMoment} from './mapWalk'
import type {Changes,OpenWorld,WalkSaves} from './worldWalkModel'
import {keepWorld,openWorld,unchanged} from './worldWalkModel'

export const chunkSide=16
export const chunkLayers=['Рельеф','Правки','Проверка']
export const chunkLinks={
  size:[['Чанки · 3D-модель','chunks'],['Чанки · Срез 2D','chunks/slice']],
  world:[['Seed','seed'],['Настройки мира','roadmap/world-1'],['Сохранение мира','roadmap/world-9']],
  window:[['Стриминг','streaming'],['Подгрузка по X, Y и Z','roadmap/world-3']],
  build:[['Фоновая генерация чанков','roadmap/world-4'],['Рельеф и пещеры','roadmap/world-6'],['Растительность','roadmap/world-7']],
  return:[['Сохранение мира','roadmap/world-9'],['Чанки · 3D-модель','chunks']]
} as const

export type ChunkState={
  world:OpenWorld,layers:number,moved:boolean,phase:number,late:boolean,
  draft:Changes,visit:'live'|'away'|'back'
}
export type ChunkReturn={state:ChunkState,index:number,library:WalkSaves['library']}
export function startChunks(world:OpenWorld):ChunkState{
  return {world,layers:16,moved:false,phase:0,late:false,draft:world.save??unchanged,visit:'live'}
}

export function saveChunk(library:WalkSaves['library'],state:ChunkState){
  const saved=keepWorld(library,state.world,state.draft)
  // The next preview must come from the saved copy, not the in-memory tower.
  const away:ChunkState={...state,world:openWorld(saved,'last'),visit:'away',draft:unchanged}
  return {saved,away}
}

export function loadChunk(library:WalkSaves['library'],state:ChunkState):ChunkState{
  const {seed,slot}=state.world
  const world=openWorld(library,{seed,slot})
  return {...startChunks(world),visit:'back',phase:2}
}

export function windowTiles(moved:boolean){
  return Array.from({length:12},(_,i)=>{
    const x=i%4,z=Math.floor(i/4)
    const kind=moved?(x===0?'left':x===3?'new':'kept'):x===3?'outside':'inside'
    return {x,z,kind}
  })
}

export function chunkMoments({world,layers,moved,phase,late,draft,visit}:ChunkState){
  const {save,seed,slot}=world
  const blocks=save?.blocks??0
  const identity='Seed '+seed+' · слот '+slot
  const stream='TerrainStream.cpp',disk='WorldSave.cpp'
  const away=visit==='away',back=visit==='back'
  const check=phase===2
  return [
    {
      id:'size',label:'Чанк',title:'Зачем делить мир на кубы?',
      text:'Мир слишком велик, чтобы держать все блоки в памяти сразу. Игра делит его на одинаковые кубы — чанки. В каждом 16 слоёв по 16 × 16 ячеек. Ячейку может занимать камень, вода или даже воздух.',
      result:layers===16?'Внутри рамки 4 096 ячеек. Потяни ползунок влево, чтобы заглянуть под землю. Срез только скрывает верхние слои.':
        'В срезе '+layers+' × 256 = '+(layers*256).toLocaleString('ru-RU')+' ячеек. Скрытых слоёв — '+(16-layers)+'. Верни ползунок вправо, чтобы увидеть чанк целиком.',
      call:'BasicVoxelChunk',file:'src/Voxels/VoxelChunk.h',from:40,to:48,lines:[41,42,43],
      value:'16 × 16 × 16 = 4096',codeHint:'Size задаёт длину одного ребра. Volume умножает три длины. Cells отводит по одному месту для типа каждого блока до упаковки данных.',
      question:'Сколько ячеек в одном горизонтальном слое?',answers:['256','4 096'],correct:0,
      why:'Длина и ширина слоя равны 16. В целом чанке таких слоёв ещё 16.'
    },
    {
      id:'world',label:'Мир',title:save?'Что нужно вернуть из файла?':'Как создать новый мир?',
      text:'Seed — начальное число для генератора. По этому числу, настройкам и координатам он может повторить любой участок. Слот — отдельное место для сохранения. Сравни новый мир и сохранённый с одинаковым seed.',
      result:save?'Игра прочитала world.vxl. В нём есть настройки, камера и изменения игрока. '+(blocks?'На рисунке оранжевым выделена башня. Блоков в ней — '+blocks+'.':'Ты пока не менял этот участок.'):
        'Для нового мира выбран свободный слот. Начинаем без правок. Поменяй число, чтобы на тех же координатах вместо леса увидеть песчаный берег.',
      call:'WorldSave',file:disk,from:297,to:317,lines:save?[303,310,312,313,314,315,316]:[303,304,305,308],
      value:identity,codeHint:'При запуске WorldSave находит папку. Для нового мира достаточно начальных настроек. При загрузке Decode восстанавливает параметры и список изменений. Сам чанк ещё предстоит построить.',
      question:'Как начать с тем же рельефом без старой башни?',answers:['Поменять seed','Выбрать свободный слот'],correct:1,
      why:'При тех же настройках и seed исходная местность совпадёт. У каждого слота свои постройки.'
    },
    {
      id:'window',label:'Рядом',title:'Какие чанки нужны сейчас?',
      text:'Посмотри на мир сверху. Стрелка показывает камеру. Включена подгрузка за камерой (F9). Для примера возьмём один этаж из девяти чанков в синей рамке. Сдвинься вправо на один чанк.',
      result:moved?'Шесть чанков остались в рамке. Три справа вошли в неё, а три слева вышли. Новые участки игра возьмёт из запаса или закажет у генератора.':
        'Каждый квадрат — один чанк. Девять внутри рамки нужны сейчас. Три справа пока за её пределами. Мир продолжается и за краями карты.',
      call:moved?'TerrainStream::Resize':'TerrainStream::Window',file:stream,
      from:moved?144:6,to:moved?157:12,lines:moved?[144,145,150,151,152,154]:[8,9,10,11],
      value:moved?'6 + 3 = 9':'3 × 3 = 9',
      codeHint:'Window задаёт границы вокруг камеры. Resize сохраняет пересечение, проверяет запас cache_ и запрашивает недостающие чанки. В игре есть и другие этажи по высоте.',
      question:'Сколько чанков останется общими при таком сдвиге?',answers:['Шесть','Девять'],correct:0,
      why:'Общими остаются два столбца из трёх. В каждом столбце по три чанка.'
    },
    {
      id:'build',label:'Сборка',title:late?'Можно ли принять запоздавший ответ?':'Как чанк получает свои блоки?',
      text:'Разберём один чанк внутри рамки. Игра передаёт его координаты, настройки и местные правки в очередь. Пока игра рисует кадры, процессор готовит блоки в фоне.',
      result:[
        'Сначала генератор строит исходный рельеф. Здесь ещё нет построек игрока. Нажми «Применить правки».',
        (blocks?'Игра вернула оранжевые блоки на их прежние места.':'Список правок пуст, поэтому участок выглядит так же.')+' Теперь нужно проверить, ждёт ли игра этот результат.',
        late?'Ты ушёл далеко, и запрос отменили. Результат пришёл слишком поздно. Игра отбросит его. После возвращения понадобится новый запрос.':
          'Запрос всё ещё действителен. Игра принимает блоки и ставит участок в очередь на построение видимых граней. Чтобы проверить другой исход, вернись к «Правкам» и нажми «Уйти до ответа».'
      ][phase],
      call:check?'TerrainStream::Pump':'GenerationQueue::Work',file:check?stream:'GenerationQueue.cpp',
      from:check?265:75,to:check?293:89,lines:check?(late?[269,270,271,272,273]:[269,270,271,288,289,290]):phase?[81,82,83,88]:[77,78],
      value:late?'Запрос отменён':chunkLayers[phase],
      codeHint:'В Work функция generate_ создаёт основу, а job.edits заменяет нужные ячейки. Pump сверяет номер запроса и мир. Только подходящий результат попадает в world.Replace.',
      question:'Когда применяются сохранённые правки?',answers:['До генерации','Поверх исходного рельефа'],correct:1,
      why:'Сначала нужно узнать исходное содержимое ячейки, потом заменить его на выбранный игроком блок.'
    },
    {
      id:'return',label:'Возврат',title:away?'Что останется после выхода?':back?'Как вернулась постройка?':'Переживёт ли башня выход из игры?',
      text:'Поставь или убери блок. Затем сохрани мир, выйди и открой тот же слот. В примере можно менять только башню. Учебные сохранения доступны, пока открыта схема проекта.',
      result:away?'Чанк выгружен. У игры остались настройки, положение камеры и список изменений. Нажми «Открыть снова», чтобы восстановить участок.':
        back?'Генератор повторил местность по числу '+seed+'. Поверх неё игра применила правки из слота '+slot+'. Блоков в башне — '+blocks+'.':
          'Высота башни сейчас — '+draft.blocks+' из 5. Игра запомнит, какие ячейки ты изменил. Если вернуть исходные блоки, лишние правки исчезнут из списка.',
      call:away?'WorldSave::Update':back?'TerrainStream::Snapshot':'TerrainStream::Edit',file:away?disk:stream,
      from:away?350:back?246:85,to:away?359:back?259:94,lines:away?[354,355,358]:back?[247,249,251,253,255]:[86,87,88,89,91,92,93],
      value:identity,
      codeHint:'Edit сравнивает блок с исходным. WorldSave записывает настройки, камеру и изменения. При повторном запросе Snapshot выбирает из них только правки нужного чанка.',
      question:'Что хранится в сохранении для восстановления постройки?',answers:['Изменения блоков','Картинка чанка'],correct:0,
      why:'Изменения привязаны к координатам. Поэтому башня возвращается на прежнее место.'
    }
  ] as const satisfies readonly WalkMoment[]
}
