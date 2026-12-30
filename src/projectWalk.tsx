import {useState} from 'react'
import {Choices,Diagram,LessonView,Slider,worldExcerpt as source,type LessonFrame} from './lessonView'
import {ChunkMap,Stack} from './lessonFigures'
import {passes,PassPreview} from './frameLesson'
import {range} from './model'
import {precipitation,biomes,blocks,blockColors,chunkWindow,column,defaults} from './world'

export function BuildStep({index}:{index:number}){
  const [option,pick]=useState(0)
  const cmake='CMakeLists.txt',ok=option===0
  const files=['GpuMesher','MeshScheduler','GenerationQueue','TerrainStream']
  const unit=files[option]
  const controls=<Choices label="Условие" options={[
    ['MSVC x64','MSVC x86'],files,['Приложение','Библиотека'],['Успех','Ошибка Initialize']
  ][index]} value={option} set={pick}/>
  const steps:LessonFrame[]=[
    {
      title:'Подходит ли выбранный компилятор?',
      body:'CMake проверяет Windows, MSVC и размер указателя. Поменяй целевую архитектуру, чтобы увидеть место остановки.',
      figures:<><Stack label="Настройки" rows={['Windows','MSVC',ok?'8 байт':'4 байта']} active={2}/>
        <Stack label="Конфигурация" rows={ok?['Проверка пройдена','Создание целей']:['Проверка указателя','FATAL_ERROR']} active={1}/></>,controls,
      result:ok?'Размер указателя равен 8 байтам. Эта проверка пройдена.':'Размер указателя равен 4 байтам. Выбери MSVC x64 и Windows SDK.',
      code:[source('Проверка среды',cmake,1,7,ok?[3,5]:[5,6],'Сборка требует 64-разрядного набора инструментов MSVC.', 'CMAKE_SIZEOF_VOID_P = '+(ok?8:4))]
    },{
      title:'Из какого файла получается .obj?',
      body:'У каждого файла .cpp есть своя единица трансляции. Компилятор обрабатывает подключённые заголовки и создаёт объектный файл.',
      figures:<><Stack label="VoxelGeometry" rows={files} active={option}/><Stack label="Компиляция" rows={[unit+'.cpp','cl.exe',unit+'.obj']} active={1}/></>,controls,
      result:'При ошибке Cxxxx проверь первую диагностику компилятора в '+unit+'.cpp и его заголовках.',
      code:[source('Исходные файлы',cmake,64,79,[64,[71,73,76,78][option]],'Выбранный .cpp входит в список исходников статической библиотеки VoxelGeometry. Имя .obj на схеме условное.')]
    },{
      title:'Как библиотека попадает в приложение?',
      body:'Компоновщик связывает объектные файлы приложения с реализациями из библиотек. Выбери одну из сторон связи и проверь её объявление.',
      figures:<><Stack label="Входы" rows={['Source.obj','SampleApp.obj','VoxelGeometry.lib']} active={ok?0:2}/>
        <Stack label="Линковка" rows={['link.exe','MGPU-Voxels.exe']} active={1}/></>,controls,
      result:'Для LNK2019 проверь, что реализация есть в цели, сигнатура совпадает с объявлением и библиотека подключена.',
      code:[ok?source('Зависимость',cmake,118,125,[119,120,121,125],'target_link_libraries подключает VoxelGeometry к цели приложения.'):
        source('Библиотека',cmake,64,79,[64,71,73,76,78],'STATIC создаёт библиотеку из скомпилированных файлов. Показано начало списка.')]
    },{
      title:'Дойдёт ли приложение до цикла кадров?',
      body:'После разбора параметров WinMain создаёт SampleApp. Сравни два возможных результата инициализации.',
      figures:<><Stack label="Точка входа" rows={['WinMain','SampleApp','Initialize']} active={2}/>
        {ok?<PassPreview pass={4}/>:<Stack label="Выход" rows={['return 0','Кадров нет']} active={0}/>}</>,controls,
      result:ok?'Запускается Run. При пустом кадре проверь камеру, число видимых чанков и публикацию мешей.':'Приложение завершается до вызова Run. Сначала проверь причину отказа Initialize.',
      code:[source('Запуск','Source.cpp',15,23,[17,18,19,ok?22:20],'Проверка результата Initialize предшествует вызову Run.', 'Initialize = '+ok)]
    }
  ]
  return <LessonView step={steps[index]}/>
}

function CellPatch({label,rows,merged=false}:{label:string,rows:number,merged?:boolean}){
  const w=116
  const n=Math.min(4,rows),h=w/4
  return <Diagram label={label}>
    {range(merged?1:n*4).map(i=><rect key={i} x={105-w/2+(i%4)*h} y={65-n*h/2+(i>>2)*h}
      width={merged?w:h} height={merged?n*h:h} fill="#87b9f1" stroke="#fff" strokeWidth="2"/>)}
    <text x="105" y="150" className="gpuBlue">{merged?'1 прямоугольник':'Граней · '+n*4}</text>
  </Diagram>
}

type PathProps={name:string,body:string}
export function FileStep({name,body}:PathProps){
  const [n,set]=useState(0)
  const choice=(...options:string[])=><Choices label="Пример" options={options} value={n} set={set}/>
  const pair=(a:string[],b:string[],left:number,right:number)=><><Stack label="На входе" rows={a} active={left}/>
    <Stack label="Результат" rows={b} active={right}/></>
  const point=[[32,24],[-32,-16],[-16,28]][n%3]
  const p=column(point[0],point[1],17,defaults)
  const weather=precipitation(3,p)
  const window=chunkWindow([0,-64,79][n%3],3,2)
  const module='src/Modules/Voxels/VoxelModule.cpp',assets='src/Assets/VoxelAssets.cpp'
  const details:Record<string,()=>Omit<LessonFrame,'body'>>={
    WorldSettings:()=>({
      title:'Входит ли параметр в ключ мира?',
      figures:pair(['Seed','Версия','Радиус XZ'],n===2?['ViewSettings','Тот же мир']:['WorldSettings','Новый ключ'],n,1),
      controls:choice('Seed','Версия','Радиус'),
      result:n===2?'Изменится область загрузки. Ключ останется прежним.':'При изменении параметра будет выбран другой набор правок.',
      code:[source('Идентификатор','WorldSettings.h',38,53,n===2?[49,52,53]:[38,40,41],'Для версий 3–5 в ключ входят и настройки пещер. Радиусы находятся в отдельной структуре.')]
    }),
    WorldSave:()=>({
      title:'Как найти файл мира?',
      figures:pair(['Слот · '+(n===1?2:1),'Seed · 17','Радиус · '+(n===2?8:3)],['Мир v5',n===1?'Другой каталог':'Тот же каталог','world.vxl'],n===1?0:n===2?2:1,1),
      controls:choice('Исходный','Слот 2','Радиус 8'),
      result:n===1?'У слота 2 свои правки.':'Радиус обзора не входит в имя каталога.',
      code:[source('Каталог','WorldSave.cpp',279,288,[281,283,285,286],'Id объединяет номер слота и параметры генерации.')]
    }),
    VoxelTerrain:()=>({
      title:'Что вернёт генератор для одного столбца?',
      figures:<><Stack label="Доли биомов" rows={p.weights.map((v,i)=>[...biomes.slice(0,3),'Горы'][i]+' · '+v)} active={p.biome}/>
        <Stack label="Поверхность" rows={['Y = '+p.y,blocks[p.top],p.depth?blocks[p.subsoil]:'Камень']} colors={['#bedafb',blockColors[p.top],blockColors[p.depth?p.subsoil:3]]}/></>,
      controls:choice('32, 24','−32, −16','−16, 28'),
      result:'При seed 17 точка ('+point.join(', ')+') относится к биому «'+biomes[p.biome]+'».',
      code:[source('Смешивание','VoxelTerrain.cpp',226,241,[229,230,237,238,239,241],'Высоты смешиваются с исходными весами. Для схемы веса переведены в байты.','y = '+p.y)]
    }),
    TerrainStream:()=>({
      title:'Как высота камеры меняет окно?',
      figures:pair(['Нижний слой · −4','Центр · '+window.center,'Верхний слой · 4'],['От '+window.active.bottom+' до '+window.active.top,'Чанков · '+window.active.count],1,1),
      controls:choice('Середина','Дно','Верх'),
      result:'В каждом слое по 49 чанков. После обрезки осталось слоёв — '+(window.active.top-window.active.bottom+1)+'.',
      code:[source('Окно','TerrainStream.cpp',6,12,[8,9,10,11],'Центр и границы ограничены высотой мира. Здесь padding равен нулю.')]
    }),
    GenerationQueue:()=>({
      title:'Когда применяются правки?',
      figures:pair(['Создать ячейки','Применить правки','Упаковать'],['Камень',n?'Воздух':'Камень','Готовый чанк'],n?1:0,1),
      controls:choice('Без правок','Удалили блок'),
      result:n?'В снимке есть удаление. Перед упаковкой камень заменяется воздухом.':'Список правок пуст. Материал задаёт генератор.',
      code:[source('Фоновый поток','GenerationQueue.cpp',71,83,n?[78,81,83]:[78,83],'Цикл по job.edits идёт после generate_ и до Pack.')]
    }),
    VoxelWorld:()=>({
      title:'Изменится ли грань соседнего чанка?',
      figures:<><ChunkMap label="Правка на стыке" x={15} z={7} marked={n?[0]:[0,1]}/><Stack label="Пересборка" rows={n?['Свой чанк']:['Свой чанк','Сосед по X']} active={0}/></>,
      controls:choice('Камень → воздух','Камень → земля'),
      result:n?'Класс поверхности остаётся прежним. Проверка соседей пропускается.':'Исчез непрозрачный блок с локальным X = 15. Чанк справа тоже отмечен.',
      code:[source('Запись','src/Voxels/VoxelWorld.cpp',137,153,n?[142,144,145]:[142,149],'В этой версии важна смена класса поверхности. В примере Y и Z внутри чанка.')]
    }),
    VoxelModule:()=>({
      title:'Какие данные получит очередь ресурсов?',
      figures:pair(['CPU','GPU'],n?['Блоки и соседи','QueueGpuMesh']:['Готовый меш','QueueMesh'],n,1),
      controls:choice('CPU','GPU'),
      result:n?'Подготовку геометрии выполнит GPU.':'Планировщик возвращает собранные вершины и индексы.',
      code:[n?source('GPU',module,399,412,[399,404,407,408,409,412],'Для нового задания запоминается билет чанка.'):
        source('CPU',module,387,397,[389,391,392],'Collect передаёт готовый результат и функцию проверки версии.')]
    }),
    MeshScheduler:()=>({
      title:'Успел ли мир измениться?',
      figures:pair(['Задание · 7','Мир · '+(7+n)],n?['stale +1','Пропустить']:['Билет совпал','publish'],1,1),
      controls:choice('Без правок','Новая правка'),
      result:n?'Ревизия изменилась. Устаревший результат пропускается.':'При отсутствии ошибок результат передаётся на публикацию.',
      code:[source('Сверка','src/Voxels/MeshScheduler.cpp',104,111,n?[104,105,106]:[104,108,110],'Сравнивается весь билет чанка. В примере меняется только его ревизия.')]
    }),
    VoxelMesher:()=>({
      title:'Что объединяет MergeRows?',
      figures:<><CellPatch rows={n+1} label="Маска"/><CellPatch rows={n+1} merged label="После слияния"/></>,
      controls:<Slider label="Строк" value={n+1} min={1} max={4} set={v=>set(v-1)}/>,
      result:'На фрагменте открыты '+(n+1)+' × 4 клетки одного материала с одной нормалью. Их можно записать одним прямоугольником.',
      code:[source('Граница','src/Voxels/VoxelMesher.cpp',293,309,[293,305,307,308],'Рассматриваем сплошной чанк с неоднородным соседом. BorderRows находит перекрытие, а MergeRows получает открытые биты.')]
    }),
    GpuMesher:()=>({
      title:'Что разделяет два запуска шейдера?',
      figures:pair(['Build','Барьер UAV','Finish'],[['16 × 6 групп','Геометрия'],['Дождаться записи','Чтение разрешено'],['1 × 1 группа','Аргументы Draw']][n%3],n,1),
      controls:choice('Build','Барьер','Finish'),
      result:['Группы обрабатывают срезы по шести направлениям.','Перед следующим проходом нужно упорядочить обращения к буферу.','Одна группа завершает подготовку к рисованию.'][n],
      code:[source('Команды GPU','src/Rendering/GpuMesher.cpp',135,146,[[138,139],[141,142],[143,144]][n],'Барьер UAV упорядочивает доступ к mergeScratch_ между Build и Finish.')]
    }),
    VoxelAssets:()=>({
      title:'Можно ли заменить меш?',
      figures:pair(['Копирование','Проверка версии','Замена'],[['GPU занят','Старый меш'],['Устарел','Старый меш'],['Версия совпала','Новый меш']][n%3],n,1),
      controls:choice('GPU занят','Устарел','Готов'),
      result:['Загрузка остаётся в очереди.','Устаревшую версию пропускаем.','Готовая актуальная версия заменяет предыдущую.'][n],
      code:[n===2?source('Публикация',assets,333,346,[346],'После обеих проверок движок переносит готовый меш в current.'):
        source('Проверки',assets,320,332,n?[324,328,329,330,331]:[324],'Сначала проверяется fence, затем ревизия и актуальность загрузки.')]
    }),
    Weather:()=>({
      title:'Какие осадки выпадут в режиме «Авто»?',
      figures:pair(['Тепло · '+p.temperature,'Влажность · '+p.humidity],['Снег · '+Math.round(weather.snow*100)+' %','Плотность · '+Math.round(weather.density*100)+' %'],0,0),
      controls:choice('Горы','Пустыня','Лес'),
      result:'Климат в точке ('+point.join(', ')+') при seed 17. Показаны целевые значения до сглаживания.',
      code:[source('Климат','Weather.cpp',183,196,[189,190,191,192],'Температура определяет долю снега, а влажность — вероятность осадков.')]
    }),
    VoxelRenderer:()=>({
      title:'Какой ресурс готовит проход?',
      figures:<><Stack label="RecordFrame" rows={passes} active={n}/><PassPreview pass={n}/></>,
      controls:choice(...passes),
      result:['Карта теней.','Карты нормалей и глубины.','Затенение соседними поверхностями.','Итоговый цвет сцены.','Буфер окна готов к Present.'][n],
      code:[source('Порядок','src/Rendering/VoxelRenderer.cpp',351,367,n===4?[363,365,366]:[355+2*n],'Пять проходов записываются по порядку. После вывода буфер переводится в PRESENT.')]
    })
  }
  return <LessonView step={{...details[name](),body}}/>
}
