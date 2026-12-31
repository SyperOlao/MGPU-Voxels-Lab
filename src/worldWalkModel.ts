import {previewId} from './worldSave'
import type {WalkMoment} from './mapWalk'

// Two sample launches and an explicit --seed / --slot lookup. All files here
// live only in this walkthrough. The engine's complete directory key is reused.
type Target={seed:number,slot:number}
export type WalkView={x:number,z:number,follow:boolean}
export type Changes={blocks:number,turned:boolean,view?:WalkView}
type Example=Target&Changes
type Library={last:Target,files:Record<string,Example>}
export type WalkSaves={library:Library,update:(value:Library)=>void}
export type Selection='first'|'last'|Target

const first={seed:17,slot:1}
export const unchanged:Changes={blocks:0,turned:false}
export function keepWorld(library:Library,target:Target,changes:Changes):Library{
  const {seed,slot}=target
  const key=previewId(seed,slot)
  const {blocks,turned,view}=changes
  const snapshot={seed,slot,blocks,turned,...(view&&{view:{...view}})}
  return {last:{seed,slot},files:{...library.files,[key]:snapshot}}
}
export function exampleLibrary(){
  return keepWorld({last:first,files:{}},{seed:17,slot:2},{blocks:3,turned:true})
}
export function openWorld(library:Library,selection:Selection){
  const target=selection==='first'?first:selection==='last'?library.last:selection
  const {seed,slot}=target
  const id=previewId(seed,slot)
  // The first-launch example starts with an empty folder, even after a replay.
  const save=selection==='first'?undefined:library.files[id]
  return {seed,slot,id,save,selection}
}
export type OpenWorld=ReturnType<typeof openWorld>

export function freeWorld(library:Library,seed:number,current?:OpenWorld){
  let slot=1
  while(openWorld(library,{seed,slot}).save||(current?.seed===seed&&current.slot===slot))slot++
  return openWorld(library,{seed,slot})
}

export function worldMoments(world:OpenWorld,draft:Changes,reopened:boolean){
  const {seed,slot,selection,save}=world
  const resume=selection==='last',manual=typeof selection==='object'
  const identity='seed '+seed+' · слот '+slot
  const file='WorldSave.cpp'
  return [
    {
      id:'choose',label:'Выбор',title:resume?'Как игра находит прошлый мир?':manual?'Как открыть конкретный мир?':'С чего начинается новый мир?',
      text:'При обычном запуске игра ищет маленький файл last. Он работает как закладка и указывает на папку последнего мира. Переключись между первым запуском и продолжением игры.',
      result:resume?'Закладка ведёт в папку мира с числом '+seed+' и слотом '+slot+'. '+(save?.blocks?'Оранжевым выделены блоки, которые поставил игрок. ':'Игрок не менял блоки. ')+(save?.turned?'Камера снова повёрнута на 90°.':'Камера в исходном положении.'):
        manual?'Ты выбрал мир вручную. Параметры --seed и --slot позволяют сразу найти его папку, минуя last.':
        'В первый раз папка сохранений пустая. Игра берёт настройки по умолчанию — число 17 и слот 1. На рисунке показан будущий участок мира.',
      call:'WorldSave',file,from:297,to:305,lines:[301,302,303,304],value:'returning = '+resume,
      codeHint:'Если разрешено продолжение и файл last существует, Last читает имя папки. Иначе Id вычисляет его по настройкам запуска.',
      question:'Что хранится в last?',answers:['Имя папки мира','Все блоки мира'],correct:0,
      why:'По этой отметке игра находит папку. Само сохранение лежит внутри неё в файле world.vxl.'
    },
    {
      id:'folder',label:'Seed и слот',title:'Как получить тот же берег без построек?',
      text:'Seed — начальное число, по которому игра строит мир. Сравни 17 и 42. На одном и том же месте ты увидишь лес или песчаный берег. Затем выбери 17 и сравни два слота. Слот — номер отдельного сохранения.',
      result:(save?'В этой папке есть сохранение. ':'Для этих настроек папки пока нет. ')+
        'У каждого слота свои постройки. При одинаковом числе и настройках генератора берег и деревья остаются на своих местах.',
      call:'WorldSave::Id',file,from:279,to:288,lines:[281,283,284,286],value:identity,
      codeHint:'В начале имени папки стоят слот и seed. Дальше идут версия генератора, границы высоты и другие параметры рельефа. В этом примере они постоянны.',
      question:'Как оставить рельеф и начать отдельную игру?',answers:['Сменить seed','Выбрать пустой слот'],correct:1,
      why:'При одинаковом seed и настройках генератор повторит рельеф. У каждого слота свои изменения и камера.'
    },
    {
      id:'file',label:'На диске',title:save?'Что лежит в world.vxl?':'Откуда брать мир, если файла ещё нет?',
      text:save?'Игра читает файл, проверяет его целостность и сверяет настройки с именем папки. Затем она получает положение и поворот камеры, а также список изменений блоков.':
        'Игра проверяет, есть ли папка с выбранным именем. Здесь папки ещё нет. Можно начать с исходных настроек и пустого списка правок. Папка и файл появятся при первой записи.',
      result:save?'Нажми «Камера» и «Правки», чтобы заглянуть в файл. Если файл повреждён, игра остановит загрузку и оставит его без изменений.':
        'Если папка уже есть, но внутри пропал world.vxl, игра сообщит об ошибке. Это защищает старый мир от случайной замены.',
      call:save?'Decode':'WorldSave',file,from:save?310:301,to:save?317:311,lines:save?[311,312,313,314,315,316]:[304,305,308],
      value:save?'world.vxl · '+identity:'Новый мир · '+identity,
      codeHint:save?'Read проверяет контрольную сумму файла. Decode разбирает его содержимое. В строках 314–316 игра запоминает настройки, камеру и правки.':
        'При отсутствии новой папки return заканчивает выбор мира с исходными настройками. Для уже выбранной существующей папки строка 311 требует готовый файл.',
      question:'В папке мира пропал world.vxl. Что сделает игра?',answers:['Начнёт заново','Сообщит об ошибке'],correct:1,
      why:'Начать новый мир можно, когда его папки ещё нет. Пропавший файл в существующей папке требует проверки.'
    },
    {
      id:'terrain',label:'Рельеф',title:'Как из числа получаются блоки?',
      text:'Генератор вычисляет высоту земли в каждой точке, заполняет пространство блоками, добавляет воду и растения. Работа идёт по небольшим участкам — чанкам. Игра строит их по мере надобности, когда мир уже выбран.',
      result:save?'Переключи слои. Игра сначала повторяет исходный рельеф, затем меняет только блоки из сохранения. Камера возвращается на прежнее место при подготовке сцены.':
        'Сравни землю с готовым участком. В новом мире правок ещё нет. На следующем шаге можно построить башню и увидеть, как она вернётся при загрузке.',
      call:save?'GenerationQueue':'GenerateChunk',file:save?'GenerationQueue.cpp':'VoxelTerrain.cpp',
      from:save?75:349,to:save?83:364,lines:save?[78,81,83]:[350,353,357,359,362],
      value:'Генератор v5 · seed '+seed,
      codeHint:save?'generate_ создаёт исходные блоки. Затем цикл по job.edits ставит на их место сохранённые материалы. Pack упаковывает готовый участок.':
        'В конце генерации PlaceOre добавляет руду, вода заполняет низины до уровня моря, а PlacePlants размещает растения.',
      question:'Что строится в первую очередь?',answers:['Исходный рельеф','Постройки игрока'],correct:0,
      why:'Рельеф воспроизводится по настройкам. Уже поверх него игра применяет сохранённые изменения.'
    },
    {
      id:'play',label:'Сохранение',title:reopened?'Мир снова открыт':'Что останется после выхода?',
      text:reopened?'По отметке last игра нашла папку мира. Из world.vxl она взяла настройки и поворот камеры. Генератор заново построил участок по числу '+seed+'. '+(draft.blocks?'Затем игра вернула на место блоки башни.':'Список правок пуст, поэтому рельеф остался прежним.'):
        'Кнопкой «+» построй башню из деревянных блоков и поверни камеру. Нажми «Сохранить и открыть». Игра запомнит настройки, камеру и только те блоки, которые ты изменил.',
      result:reopened?'Восстановлено правок — '+draft.blocks+'. Поворот камеры — '+(draft.turned?'90':'0')+'°. Сравни исходный участок с загруженным или продолжай строить.':
        'Убери все добавленные блоки, и список правок снова станет пустым. Учебное сохранение доступно и в шаге «Сцена», пока открыта схема проекта. Файлы игры не меняются.',
      call:reopened?'Restore':'WorldSave',file:reopened?'src/Modules/Voxels/VoxelModule.cpp':file,
      from:reopened?136:123,to:reopened?146:140,lines:reopened?[137,139,145,146]:[127,135,137,140],
      value:'Изменено блоков · '+draft.blocks,
      codeHint:reopened?'RestoreEdits передаёт правки миру. Если сохранена камера, SetPosition и SetEulerRotate возвращают её положение и направление.':
        'Если материал блока совпал с исходным, запись удаляется. Для оставшихся изменений сохраняются координаты участка, номера блоков и материалы.',
      question:'Что нужно запомнить, если ты добавил один блок?',answers:['Каждый холм','Место и материал блока'],correct:1,
      why:'Обычные блоки генератор построит снова. Достаточно запомнить, где и что ты изменил.'
    }
  ] as const satisfies readonly WalkMoment[]
}
