import {useState} from 'react'
import {Choices,Diagram,LessonSteps,Slider,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {excerpt} from './traceSteps'
import {fullWater,oneOutlet} from './flow'
import files from './flowSource.json'

export function flowExcerpt(title:string,from:number,to:number,active:number[],hint:string,
  file:keyof typeof files='WaterSimulation.cpp',...values:string[]){
  const saved=files[file]
  return {...excerpt(title,0,from,to,active,hint,...values),
    local:{preview:true,path:'Voxels/'+file,lines:saved.lines.slice(from-saved.from,to-saved.from+1)}}
}

// Vertical sections show the stored volume. Only the surface example below
// interpolates the shared edge, as WaterDrop does when drawing the mesh.
function Section({label,rows}:{label:string,rows:number[][]}){
  const size=Math.min(82,Math.floor(196/rows[0].length),Math.floor(144/rows.length))
  return <Diagram label={label}>
    {rows.map((row,y)=>row.map((level,x)=>{
      const h=size*Math.max(0,level)/fullWater
      return <g key={y+'-'+x} transform={`translate(${105+(x-row.length/2)*size} ${77+(y-rows.length/2)*size})`}>
        <rect width={size} height={size} fill={level<0?'#7186a4':'var(--diagram-cell)'} stroke="#a3bfdf"/>
        {level>0&&<rect x="1" y={size-h} height={h} width={size-2} fill="#56b5ed"/>}
        {level>=0&&<text x={size/2} y={size/2+5} className="tileLabel sampleLabel">{level}</text>}
      </g>
    }))}
  </Diagram>
}

function Cross({count}:{count:number}){
  const share=Math.floor(fullWater/(1+count))
  return <Diagram label="После такта">
    {[[0,0],[1,0],[-1,0],[0,-1],[0,1]].map(([x,z],i)=>
      <g key={i} transform={`translate(${105+x*48} ${77+z*48})`}>
        <rect x="-23" y="-23" width="46" height="46" rx="4" fill={i>count?'#7186a4':i?'var(--diagram-highlight)':'#1564be'}/>
        {i<=count&&<text y="6" className={i?'tileLabel':'lightLabel'}>{i?share:fullWater-count*share}</text>}
      </g>)}
  </Diagram>
}

function Surface({left,right}:{left:number,right:number}){
  const edge=(left+right)/2
  const y=(n:number)=>118-n*2.7
  return <Diagram label="Общее ребро">
    <path d={`M13 118V${y(left)}L105 ${y(edge)} 197 ${y(right)}V118Z`} fill="#85cdf7"/>
    <path d={`M13 ${y(left)}L105 ${y(edge)} 197 ${y(right)}`} fill="none" stroke="#1465bd" strokeWidth="3" data-draw=""/>
    <path d="M105 30V118" stroke="#16468a" strokeDasharray="4 3"/>
    <circle cx="105" cy={y(edge)} r="5" fill="#ed6918"/>
    <text x="105" y="144" className="gpuBlue">{edge.toLocaleString('ru-RU')} / 32</text>
  </Diagram>
}

export function FlowWalk(){
  const [step,seek]=useState(0),[level,setLevel]=useState(16),[time,setTime]=useState(50)
  const [bottom,setBottom]=useState(0),[exits,setExits]=useState(3)
  const [amount,fill]=useState(32),[ledge,toggle]=useState(1)
  const [blocked,block]=useState(0),[loaded,load]=useState(0),[slope,tilt]=useState(8)
  const source=flowExcerpt
  const partial=level>0&&level<fullWater
  const count=exits+1,share=Math.floor(fullWater/(1+count))
  const spill=oneOutlet(amount,!!ledge)
  const tube=[32,32,blocked?-1:32,32,32]
  const halves=oneOutlet(32)
  const ticks=Math.min(2,Math.floor(time/50))
  const steps:LessonFrame[]=[
    {
      title:'Сколько воды помещается в блоке?',
      body:'У ячейки есть материал и целый уровень воды. Ноль означает, что вода ушла и осталось место для воздуха. Уровень 32 заполняет блок целиком. Только для неполных блоков движок хранит отдельное число в таблице levels_.',
      figures:<><Section label="Заполнение" rows={[[level]]}/>
        <Stack label="В памяти" rows={[level?'Water':'Air',partial?'levels_ · '+level:'Без записи']}/></>,
      controls:<Slider label="Уровень" max={32} value={level} set={setLevel}/>,
      result:partial?'Ячейка занята на '+level+'/32. При вытекании последней единицы запись об уровне исчезнет.':
        level?'У блока Water без отдельной записи WaterLevel возвращает 32.':'SetFlow записывает Air. Уровень воды равен нулю.',
      code:[
        source('Чтение',175,182,[176,178,179,181],'Сначала проверяем материал, затем ищем неполный уровень по чанку и индексу ячейки.','VoxelWorld.cpp','level = '+level),
        source('Запись',230,239,[231,232,233,236,237],'Храним только уровни от 1 до 31. Если в чанке больше нет неполных блоков, убираем и саму таблицу чанка.','VoxelWorld.cpp'),
        source('Единицы',49,56,[49,50,52],'FullWater задаёт вместимость. Для одного неполного уровня достаточно байта.','VoxelWorld.h')
      ]
    },{
      title:'Когда вода приходит в движение?',
      body:'После правки WakeWater проверяет сам блок и шесть соседей по граням. В очередь попадают только блоки воды, каждый по одному разу. За такт движок берёт из очереди до 512 ячеек. Если уровни не меняются, очередь постепенно пустеет.',
      figures:<><Stack label="После правки" rows={['WakeWater','Очередь','UpdateWater']}/>
        <Stack label="Если есть работа" rows={[time+' мс','Тактов · '+ticks,'Остаток · '+(Math.min(100,time)-50*ticks)+' мс']}/></>,
      controls:<Slider label="Прошло, мс" max={150} value={time} set={setTime}/>,
      result:'Такт длится 50 мс. '+(time<50?'Времени на перенос пока не хватило.':time<100?'Можно вызвать TickWater один раз.':'За один вызов UpdateWater движок обрабатывает максимум два такта, даже после длинного кадра.'),
      code:[
        source('Очередь',49,58,[51,52,54,55,56,57],'Множество queuedWater_ отсеивает дубликаты. В activeWater_ хранится порядок обработки.'),
        source('Время',60,71,[63,64,66,67,68,70],'В примере счётчик времени начинает с нуля, очередь остаётся непустой. Если работа закончилась, накопленное время сбрасывается.'),
        source('Частота',59,61,[59],'WaterStep равен 1/20 секунды. За секунду симуляции проходит 20 тактов.','TerrainStream.h'),
        source('Лимит',8,14,[8,9,13],'Ограничение относится к активным блокам. Для расчёта движок также читает их соседей.')
      ]
    },{
      title:'Почему столб падает без разрывов?',
      body:'Сначала движок обрабатывает нижние ячейки. Освободившееся место сразу доступно воде сверху. Новая порция входит в итоговый уровень next, но не попадает в запас available, который можно потратить в этом такте.',
      figures:<><Section label="До падения" rows={[[32],[32],[bottom]]}/>
        <Section label="Через 50 мс" rows={[[bottom],[32],[32]]}/></>,
      controls:<Slider label="Занято внизу" max={32} value={bottom} set={setBottom}/>,
      result:'В закрытой шахте средний блок отдаёт вниз '+(32-bottom)+' ед. и получает столько же сверху. Общий объём остаётся равным '+(64+bottom)+' ед.',
      code:[
        source('Снизу вверх',106,121,[108,109,115,117,118,119,120],'Берём минимум из исходного объёма и свободного места внизу. Сначала резервируем этот перенос, затем ищем боковые выходы.'),
        source('Три уровня',74,83,[77,78,79,82],'initial — объём до такта, available — неизрасходованный остаток, next — уровень после уже запланированных переносов.')
      ]
    },{
      title:'Как вода делится между соседями?',
      body:'На ровном дне движок ищет более низкие уровни по четырём сторонам. Нужна разница хотя бы в две единицы. Для каждой пары делим разницу на единицу плюс большее из двух чисел — выходов у источника и входов у получателя.',
      figures:<><Stack label="Из центра" rows={['Объём · 32','Выходов · '+count,'Каждому · '+share]}/><Cross count={count}/></>,
      controls:<Choices label="Число выходов" options={['1 выход','2 выхода','3 выхода','4 выхода']} value={exits} set={setExits}/>,
      result:'У каждого пустого соседа один вход. Целая часть от 32 / '+(count+1)+' равна '+share+'. В центре остаётся 32 − '+count+' × '+share+' = '+(32-count*share)+'.',
      code:[
        source('Соседи',131,150,[138,140,141,144,145,146,148,150],'Порядок обхода сторон сдвигается каждый такт. Сначала считаем все возможные входы и выходы, затем распределяем воду.'),
        source('Доля и предел',186,197,[189,192,193,194,195,196],'Начальная доля составляет хотя бы единицу. Перенос ограничен запасом, свободным местом и половиной текущего перепада. Так несколько потоков не переполнят один блок.')
      ]
    },{
      title:'Как последняя единица стекает с уступа?',
      body:'Если рядом пусто и ниже есть свободное место, движок разрешает перелив даже при разнице в одну единицу. Для расчёта он прибавляет к перепаду напор head, максимум 8 единиц. Объём самой воды при этом не увеличивается.',
      figures:<><Section label="До такта" rows={[[amount,0],[-1,ledge?0:-1]]}/>
        <Section label="После такта" rows={[[spill.left,spill.right],[-1,ledge?0:-1]]}/></>,
      controls:<><Choices label="Дно под соседом" options={['Ровное дно','Уступ']} value={ledge} set={toggle}/>
        <Slider label="Слева" min={1} max={32} value={amount} set={fill}/></>,
      result:spill.amount?'Вправо перешло '+spill.amount+' ед. '+(ledge?'Эта вода опустится на следующем такте.':'Поставь объём 1 и переключись на «Уступ», чтобы увидеть разницу.'):
        'На ровном дне одна единица остаётся слева. Переключись на «Уступ», чтобы открыть сток.',
      code:[
        source('Перелив',139,149,[142,143,145,147,148],'Для перелива сосед должен быть пуст, а под ним нужна ячейка, способная принять воду.','WaterSimulation.cpp','head = '+spill.head),
        source('Перенос',186,197,[189,192,193,195,196],'Вычитаем из одного блока ровно столько, сколько прибавляем к другому. Напор участвует только в расчёте переноса.','WaterSimulation.cpp','amount = '+spill.amount)
      ]
    },{
      title:'Почему вода поднимается в соседней шахте?',
      body:'Когда бокового выхода нет, а снизу вода, движок проверяет напор в узком канале. По цепочке полных блоков он ищет более низкую свободную поверхность. Вода в левом колене вытесняет такой же объём в правое.',
      figures:<><Section label="Две шахты" rows={[[32,-1,-1,-1,0],tube]}/>
        <Section label="После расчёта" rows={[[blocked?32:halves.left,-1,-1,-1,blocked?0:halves.right],tube]}/></>,
      controls:<Choices label="Нижний канал" options={['Канал открыт','Перегородка']} value={blocked} set={block}/>,
      result:blocked?'Камень разрывает цепочку. Слева остаётся 32, справа 0.':'Пять нижних блоков остаются полными. Сверху по 16 единиц в каждой шахте. Всего 5 × 32 + 16 + 16 = 192.',
      code:[
        source('Поиск пути',152,166,[155,156,157,162,164,166],'Поиск запускается для поверхности у стенки без обычного оттока. В очередь поиска помещается до 48 полных ячеек.'),
        source('Перепад высот',167,182,[171,172,173,174,176,180,181,182],'Один блок высоты даёт 32 единицы перепада. Если выход найден, он участвует в общем расчёте переносов.')
      ]
    },{
      title:'Что происходит на границе чанков?',
      body:'У ячеек X = 15 и X = 16 разные чанки. Пока соседний чанк загружается, движок не разрешает перенос через границу. После загрузки RestoreWater восстанавливает неполные уровни и снова ставит воду у стыка в очередь.',
      figures:<><Stack label="Чанк справа" rows={['Загружается','Готов']} active={loaded}/>
        <Section label="X = 15 и X = 16" rows={[[loaded?16:32,loaded?16:-1]]}/></>,
      controls:<Choices label="Состояние чанка" options={['Загружается','Готов']} value={loaded} set={load}/>,
      result:loaded?'При открытом проходе и ровном дне 16 единиц переходят в соседний чанк.':'Серая ячейка недоступна. Все 32 единицы сохраняются в загруженном чанке.',
      code:[
        source('Проверка',87,101,[93,94,95,96,97,98],'Только воздух и вода получают допустимый уровень. Для стены или ещё не загруженной ячейки остаётся −1.'),
        source('Восстановление',24,35,[29,31,32,33],'Сохранённые неполные уровни возвращаются при загрузке чанка.'),
        source('Общий край',36,46,[39,41,42,45],'У соседних чанков проверяем правки на общей грани, чтобы возобновить течение у открывшегося прохода.'),
        source('Запись',198,212,[203,204,205,206,207,211],'ApplyEdit получает только изменившиеся уровни. При нуле вода уступает место воздуху.'),
        source('Правки чанка',112,128,[114,115,121,126],'Сохраняем неполный уровень вместе с правкой и вызываем WakeWater вокруг изменённого блока.','TerrainStream.cpp')
      ]
    },{
      title:'Как из уровней получается наклонная поверхность?',
      body:'Для общего угла WaterDrop учитывает до четырёх блоков воды рядом. Воздух пропускает. Если над водой есть ещё один слой, угол остаётся на полной высоте. Оба чанка вычисляют одну и ту же высоту на стыке.',
      figures:<><Section label="Объёмы" rows={[[slope,24]]}/><Surface left={slope} right={24}/></>,
      controls:<Slider label="Слева" min={2} max={32} value={slope} set={tilt}/>,
      result:'В этом разрезе у ребра два блока воды. Высота на стыке равна ('+slope+' + 24) / 2 = '+((slope+24)/2).toLocaleString('ru-RU')+' из 32. Сглаживание не меняет объём в ячейках.',
      code:[
        source('Угол',184,195,[186,188,189,190,191,194],'В коде хранится расстояние от верха блока до поверхности с шагом 1/128 блока.','VoxelWorld.cpp'),
        source('Два треугольника',197,203,[200,201,202,203],'WaterHeight находит высоту внутри одного из двух треугольников. Проверка столкновений использует ту же диагональ, что и меш.','VoxelWorld.cpp')
      ]
    }
  ]
  return <LessonSteps names={['Объём','Такт','Падение','Растекание','Уступ','Напор','Чанки','Поверхность']}
    index={step} select={seek} step={steps[step]}/>
}
