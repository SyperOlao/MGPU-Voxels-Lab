import {buildVolume,pack} from './volume'

function chapter<T extends string>(id:T,title:string,description:string,terms:string){
  return {id,title,description,terms,path:'overview/'+id}
}

export const overviewChapters=[
  chapter('scene','3D-сцена','Поверни мир, включи сетку и сравни участки с одним начальным числом.','знакомство MGPU-Voxels Lab ландшафт камера берег горы лес seed чанки воксели треугольники'),
  chapter('blocks','Блоки и грани','Собери ряд кубиков и проверь, сколько треугольников нужно для его поверхности.','куб воксель меш сосед стык материал объединение граней Greedy Meshing'),
  chapter('routes','Маршруты обучения','Выбери цель и пройди три связанных опыта в лаборатории.','с чего начать первые шаги уроки мир кадр CPU GPU C++ производительность профайлер'),
  chapter('roadmap','Этапы проекта','Посмотри, какие этапы генерации мира доступны и что можно проверить.','план разработки Roadmap 6.5 генерация мира статус задач проверка'),
  chapter('build','Ошибки сборки','Определи по сообщению, где остановилась сборка, и открой журнал.','CMake компиляция линковка запуск журнал C3688 LNK2019'),
  chapter('files','Изменённые файлы','Найди код нужной функции и сравни изменения ветки и коммита.','исходники GitHub diff ветка коммит WorldSave Weather TerrainFeatures VoxelTerrain VoxelMesher VoxelRenderer'),
  chapter('notes','Заметки к опытам','Зафиксируй условия опыта, результат и способ проверки.','запись наблюдение шаблон seed резервная копия JSON'),
  chapter('terms','Словарь','Найди русское или английское название и открой пример.','понятия определения термины'),
  chapter('test','Итоговый тест','Реши семь задач и вернись к темам, которые стоит повторить.','проверка знаний вопросы задания')
] as const
export type OverviewChapter=typeof overviewChapters[number]
export type OverviewTopic=Exclude<OverviewChapter['id'],'terms'|'test'>
export function overviewChapterFor(path:string){
  const [section,id]=path.split('/')
  if(section!=='overview')return
  return overviewChapters.find(c=>c.id===id)??overviewChapters[0]
}

export const routes=[
  {id:'start',title:'Первые шаги',question:'Как клик по блоку меняет картинку?',steps:[
    ['project-map/events','Ввод','Поставь блок и посмотри, когда движок обработает нажатие.'],
    ['architecture/click','Клик по блоку','Проследи путь луча до первой занятой ячейки.'],
    ['project-map/upload','Загрузка','Измени чанк до публикации и проверь, какой меш попадёт в кадр.']
  ]},
  {id:'world',title:'Свой мир',question:'Как воспроизвести участок мира с постройкой?',steps:[
    ['roadmap/world-1','Настройки мира','Сохрани начальное число и поменяй версию генератора.'],
    ['chunks','Чанки','Измени блок на стыке и найди участки, которые нужно перестроить.'],
    ['roadmap/world-9','Сохранения','Проверь, как в файле записаны правки игрока.']
  ]},
  {id:'frame',title:'Кадр на GPU',question:'Кто определяет цвет пикселя?',steps:[
    ['cpu-render','Роль CPU','Узнай, что готовит процессор перед отправкой команд.'],
    ['single-gpu/face','Геометрия','Собери квадрат из двух треугольников.'],
    ['buffers','Буферы на 1 GPU','Сравни цвет и глубину в одной точке экрана.']
  ]},
  {id:'dual',title:'Две видеокарты',question:'Как собрать один кадр из двух результатов?',steps:[
    ['dual-gpu/split','Разделение экрана','Сдвинь границу между областями двух видеокарт.'],
    ['dual-buffers','Буферы на 2 GPU','Определи, какая поверхность ближе к камере.'],
    ['voxel-gpu','Чанки на 2 GPU','Проверь перекрытие объектов при разделении мира по чанкам.']
  ]},
  {id:'cpp',title:'Практика C++',question:'Как перейти от пустого окна к объёмному объекту?',steps:[
    ['engine/first-frame','Заливка окна','Найди строку, которая задаёт цвет фона.'],
    ['engine/first-frame/triangle','Треугольник','Проследи, как три вершины попадают на экран.'],
    ['engine/first-frame/cube','Куб','Проверь, как глубина скрывает задние грани.']
  ]},
  {id:'speed',title:'Скорость',question:'Что ограничивает частоту кадров?',steps:[
    ['single-gpu/time','Время кадра','Измени время работы CPU и GPU по очереди.'],
    ['compute','Сборка меша','Сравни, какие данные передаются при двух способах сборки.'],
    ['profiling','Профилирование','Сравни интервалы одного сценария при одинаковой камере.']
  ]}
] as const

// Use the same exposed faces and rectangles as the full Greedy Meshing lab.
export function blockRow(count:number,spaced:boolean,alternate:boolean){
  const cells=new Uint8Array(32*16*32)
  for(let i=0;i<count;i++)cells[pack(i*(spaced?2:1),0,0)]=alternate&&i%2?2:1
  return buildVolume(cells,false)
}

export const buildCases=[
  ['CMake Error','Проверь путь к исходникам и имя цели в CMakeLists.txt. CMake подготавливает правила сборки.'],
  ['C3688','Компилятор разбирает исходный файл. Проверь литерал в указанной строке, например запись 15.0f.'],
  ['LNK2019','Линковщик не нашёл определение функции. Сверь сигнатуры и проверь, входит ли нужный .cpp или библиотека в цель.'],
  ['Окно без кадра','Приложение уже запустилось. Проверь камеру, готовность мешей и вывод в буфер окна.']
] as const

export const featuredFiles=[
  ['VoxelTerrain.cpp','Рельеф','Как по координатам получить высоту поверхности?','roadmap/world-5'],
  ['TerrainFeatures.cpp','Объекты мира','Где генератор размещает деревья и руду?','roadmap/world-7'],
  ['Weather.cpp','Погода','От чего зависит доля снега в осадках?','roadmap/world-8/weather'],
  ['WorldSave.cpp','Сохранения','Как вернуть постройки после перезапуска?','roadmap/world-9'],
  ['VoxelMesher.cpp','Меш','Как убрать внутренние грани и объединить внешние?','greedy'],
  ['VoxelRenderer.cpp','Рендер','В какой последовательности записываются проходы кадра?','project-map/render']
] as const
