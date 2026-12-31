import {useMemo,useState} from 'react'
import {Choices,Diagram,LessonView,Slider,type LessonFrame,type LessonProps} from './lessonView'
import {cpuWall,schedule} from './lessonModels'
import {range} from './model'
import {excerpt} from './traceSteps'
import {faces,rectangles} from './assembly'
import {cpuReadings} from './architectureMesh'

export const cpuTitles=(merge:boolean)=>['Очередь','Поток',merge?'Маска':'Сосед',merge?'Прямоугольник':'Квадраты','Ревизия','Загрузка']

function Blocks({covered,mask=false}:{covered:boolean,mask?:boolean}){
  return <Diagram label={mask?'Открытые грани':'Снимок стенки'}>
    {range(6).map(i=>{
      const blocked=i===1&&covered
      return <g key={i} transform={'translate('+(31+50*(i%3))+' '+(66-50*Math.floor(i/3))+')'}>
        <rect width="47" height="47" rx="3" fill={blocked?'var(--warning-bg)':'var(--diagram-highlight)'} stroke={blocked?'#c06217':'#437cca'}/>
        {mask?<text x="24" y="30" className="gpuBit">{blocked?0:1}</text>:blocked&&
          <path d="M0 0L9 -8H56L47 0ZM47 0L56 -8V39L47 47Z" fill="#ffdfb8" stroke="#c06217"/>}
      </g>
    })}
    <text x="105" y="143">{mask?'1 — оставить':covered?'Перед центром блок':'Спереди воздух'}</text>
  </Diagram>
}

function Mesh({wall,merge}:{wall:ReturnType<typeof cpuWall>,merge:boolean}){
  return <Diagram label={merge?'После Greedy':'После Culling'}>
    {wall.front.map(({u,v,w,h},i)=><g key={i} transform={'translate('+(31+u*50)+' '+(16+(2-v-h)*50)+')'}>
      <rect width={w*50-3} height={h*50-3} className="gpuQuad" rx="2"/>
      <path d={'M0 '+(h*50-3)+'L'+(w*50-3)+' 0'} stroke="#3973bd" strokeDasharray="4 4"/>
    </g>)}
    <text x="105" y="143">{rectangles(wall.front.length)}</text>
  </Diagram>
}

function Revision({label,rev,detail,changed=false}:{label:string,rev:number,detail:string,changed?:boolean}){
  return <Diagram label={label}>
    <rect x="28" y="18" width="154" height="82" rx="9" fill="var(--surface)" stroke={changed?'#d97125':'#84aedf'}/>
    <rect x="42" y="32" width="33" height="33" rx="5" fill={changed?'#ffbf7c':'#a4ccff'}/>
    <text x="126" y="56" className={changed?'warnLabel':'gpuBlue'}>rev {rev}</text>
    <path d="M44 76H166M44 87H132" stroke="#c6dafa" strokeWidth="5"/>
    <text x="105" y="134" className={changed?'warnLabel':''}>{detail}</text>
  </Diagram>
}

export function useCpuScenario(initialCount=7,initialTiming=0){
  const [dirty,setDirty]=useState(initialCount),[busy,setBusy]=useState(0),[timing,edit]=useState(initialTiming)
  return {dirty,setDirty,busy,setBusy,timing,edit}
}

function QueueGrid({dirty,count}:{dirty:number,count:number}){
  const cols=dirty<=12?4:7
  const rows=cols===4?3:7
  const w=168/cols,h=108/rows
  return <Diagram label="Очередь dirty">
    {range(cols*rows).map(i=><rect key={i} x={21+i%cols*w} y={7+Math.floor(i/cols)*h}
      width={w-3} height={h-3} rx="3" fill={i<count?'#377be4':i<dirty?'#ffbf82':'var(--diagram-cell)'}/>)}
    <text x="105" y="142">Ждут · {dirty-count}</text>
  </Diagram>
}

export function CpuLesson({index,go,extended,merge,scenario}:LessonProps&{merge:boolean,scenario?:ReturnType<typeof useCpuScenario>}){
  const local=useCpuScenario()
  const {dirty,setDirty,busy,setBusy,timing,edit}=scenario??local
  const [covered,cover]=useState(true)
  const jobs=schedule(dirty,busy)
  const {waiting,count,outstanding}=jobs
  const wall=useMemo(()=>cpuWall(covered,merge),[covered,merge])
  const {front,total,vertices,indices,material,blocked,visible,after}=wall
  const bits=(n:number)=>n.toString(2).padStart(3,'0')
  const coverControl=<><button className="secondary" onClick={()=>cover(!covered)}>{covered?'Убрать препятствие':'Вернуть препятствие'}</button>
    <span>Стенка 3 × 2 · +Z</span></>
  const edits=<Choices label="Когда правим блок" options={['Без правки','Во время сборки','При загрузке']} value={timing} set={edit}/>
  const snapshot=<Revision label="Готовый меш" rev={7} detail={rectangles(total)}/>
  const mesh=<Mesh wall={wall} merge={merge}/>
  const before=timing===1
  const steps:LessonFrame[]=[
    {
      title:'Сколько чанков можно взять в работу?',
      body:'После правки чанк ждёт пересборки в очереди dirty. За один вызов Schedule передаёт потокам до четырёх заданий. Вместе с уже запущенными и готовыми результатами разрешено держать не больше восьми.',
      figures:<><QueueGrid dirty={dirty} count={count}/><Diagram label="Места для заданий">
        {range(8).map(i=><rect key={i} x={21+i%4*43} y={21+Math.floor(i/4)*45} width="38" height="39" rx="5"
          fill={i<busy?'#7993b7':i<outstanding?'#377be4':'var(--diagram-cell)'}/>)}
        <text x="105" y="142">Занято · {outstanding} из 8</text>
      </Diagram></>,
      controls:<><Slider label="В очереди" min={1} max={49} value={dirty} set={setDirty}/><Slider label="Уже занято" max={7} value={busy} set={setBusy}/></>,
      result:'Синим показаны новые задания. Можно взять '+count+' из '+dirty+'. В очереди останется '+waiting+'.',link:12,
      code:[
        excerpt('Лимит и снимок',8,116,126,[119,120,123,126],'NextDirty выбирает чанк. В Job копируются его версия, блоки и доступные соседи по шести сторонам.',
          'scheduled = '+count,'outstanding = '+outstanding),
        excerpt('Число заданий',23,17,21,[19],'BuildsPerFrame равен четырём. Условие в Schedule ограничивает общее число незавершённых заданий удвоенным значением.',
          'BuildsPerFrame = 4'),
        excerpt('Передача потоку',8,127,136,[129,131,132,134],'Задание уходит в jobs_. Флаг dirty снимается при постановке, затем notify_one будит рабочий поток.',
          'dirty = '+waiting)
      ]
    },
    {
      title:'Что получает рабочий поток?',
      body:'Проследим за первым заданием. Поток работает с копией блоков и может строить поверхность, пока мир меняется. На рисунке только передняя плоскость стенки. Оранжевый блок стоит на шаг ближе к нам.',
      figures:<><Blocks covered={covered}/>{mesh}</>,controls:coverControl,link:5,
      result:'На передней плоскости осталось '+rectangles(front.length)+'. В меш всего чанка входит '+rectangles(total)+', включая остальные стороны.',
      code:[
        excerpt('Выбор алгоритма',8,72,80,[73,76,77,78],merge?'BuildBinaryGreedy объединяет открытые грани одного материала.':'BuildCulling оставляет по квадрату на каждую открытую грань.',
          'revision = 7','mode = '+(merge?'Greedy':'Culling')),
        excerpt('Очередь результатов',8,82,88,[83,85,87],'Поток отмечает себя свободным и переносит меш в ready_. Главный поток заберёт результат при вызове Collect.',
          'quads = '+total)
      ]
    },
    {
      title:merge?'Как получить маску открытых граней?':'Что закрывает сосед?',
      body:merge?'Смотрим на первые три бита нижнего ряда. В строке материала стоят единицы у каменных блоков. Там, где впереди есть сосед, убираем единицу. Верхний ряд остаётся открытым.':
        'Для каждой стороны кубика Culling проверяет соседнюю клетку. Внутреннюю грань он пропускает. Единицы на рисунке отмечают открытые грани стенки.',
      figures:<><Blocks covered={covered}/><Blocks covered={covered} mask/></>,controls:coverControl,link:5,
      result:merge?bits(material)+' & ~'+bits(blocked)+' = '+bits(visible)+'. В строке 16 бит, остальные 13 равны нулю.':
        'На этой плоскости осталось '+faces(front.length)+'.',
      code:merge?[
        excerpt('Вычитание соседей',1,274,285,[277,282,285],'blocked берётся из соседнего среза или граничного слоя. Операция & ~blocked оставляет грани напротив воздуха. Если есть хотя бы одна, вызывается MergeRows.',
          'blocked = '+bits(blocked),'rows[0] = '+bits(visible)),
        excerpt('Исходные биты',1,261,267,[264,265,266],'Каждый твёрдый блок отмечает свою клетку в общей строке occupied и отдельно в строке своего материала.',
          'material = '+bits(material))
      ]:[excerpt('Проверка',1,129,138,[132,135,136,137],'Вектор нормали указывает на соседнюю клетку. continue пропускает сторону, если сосед твёрдый.','IsSolid = '+covered)]
    },
    {
      title:merge?'Как полоса вырастает в прямоугольник?':'Как записывается один квадрат?',
      body:merge?'Берём первую единицу снизу слева и растягиваем полосу вправо. Если сверху открыты все те же клетки, забираем их тоже. Остальные единицы могут начать новые прямоугольники.':
        'Каждая открытая грань даёт четыре вершины. Шесть индексов разбивают квадрат на пару треугольников. Соседние квадраты остаются отдельными.',
      figures:<><Blocks covered={covered} mask/>{mesh}</>,controls:coverControl,link:5,
      result:merge?'Первый прямоугольник имеет размер '+front[0].w+' × '+front[0].h+'. После него нижний ряд равен '+bits(after)+'.':
        'Передняя плоскость даёт '+front.length*4+' вершин и '+front.length*6+' индексов.',
      code:merge?[
        excerpt('Рост области',1,84,95,[87,88,89,92,94,95],'_BitScanForward находит начало и ширину полосы. Цикл стирает занятые биты и проверяет следующий ряд.',
          'width = '+front[0].w,'end − v = '+front[0].h,'rows[0] = '+bits(after)),
        excerpt('Весь меш',1,293,298,[294,295,297],'После всех срезов AppendQuad добавляет четыре вершины и шесть индексов на каждый прямоугольник.',
          'vertices = '+vertices,'indices = '+indices)
      ]:[excerpt('Два треугольника',1,138,148,[139,143,145,146,147],'base — индекс первой вершины. Углы 0 и 2 используются дважды.','quads = '+total)]
    },
    {
      title:'Изменился ли чанк, пока поток строил меш?',
      body:'Поток взял снимок версии 7. Перед отправкой на видеокарту Collect сравнивает эту версию с текущей. Выбери момент правки и посмотри, на какой проверке остановится старый меш.',
      figures:<>{snapshot}<Revision label="Текущая версия" rev={before?8:7} detail={before?'Отбросить':'Передать дальше'} changed={before}/></>,
      controls:edits,link:12,
      result:before?'Версия 8 уже в мире. Старый результат пропускаем. Чанк снова ждёт сборки.':timing===2?'Пока обе версии равны 7. Правка произойдёт при загрузке на следующем шаге.':'Обе версии равны 7. Меш можно передать в очередь загрузки.',
      code:[
        excerpt('Сверка',8,101,110,before?[105,106,107]:[105,109,110],'Несовпадение увеличивает счётчик stale. Только совпавшая версия доходит до publish.',
          'result.revision = 7','world.Revision = '+(before?8:7)),
        excerpt('Новая версия',3,88,96,[92,93,95],'Каждая правка обновляет версию. Если чанк уже стоит в очереди, второй раз добавлять его не нужно.',
          'revision = '+(before?8:7))
      ]
    },
    {
      title:'Какая версия попадёт на экран?',
      body:'Копирование занимает время. Вместе с мешем QueueMesh получает функцию повторной проверки версии. После сигнала GPU движок ещё раз проверяет, актуален ли результат.',
      figures:<><Revision label="Очередь загрузки" rev={7} detail={before?'Не передан':'Копия меша'} changed={before}/>
        <Revision label="Мир к публикации" rev={timing?8:7} detail={timing?'Нужна пересборка':'Опубликовать'} changed={!!timing}/></>,
      controls:edits,link:9,
      result:before?'Collect уже отбросил меш. До QueueMesh он не дошёл.':timing===2?'Правка во время загрузки изменила версию. Копия готова, но публиковать её нельзя.':'GPU закончил копирование, версия совпала. Новый меш заменяет предыдущий.',
      code:[
        before?excerpt('Остановка в Collect',8,105,110,[105,106,107],'continue пропускает вызов publish. Загрузки этой версии нет.','stale += 1'):
          excerpt('Передача меша',4,192,198,[195,196],'Вместе с геометрией сохраняется функция, сравнивающая версию мира с версией снимка. Она будет вызвана позже.',
            'revision = 7','quads = '+total),
        excerpt('Проверка после копирования',19,317,325,[317,321,322,324],'Когда очередь GPU завершила работу, stillCurrent проверяет версию. Это отдельная проверка от номера слота ресурса.',
          before?'нет загрузки':'stillCurrent() = '+(timing===0))
      ]
    }
  ]
  return <LessonView step={steps[index]} go={go} insight={extended?cpuReadings(jobs,wall,timing,merge)[index]:undefined}/>
}
