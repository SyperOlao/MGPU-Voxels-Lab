import {useState} from 'react'
import {Choices,Diagram,LessonSteps,Slider,worldExcerpt as source,type LessonFrame} from './lessonView'
import {Capacity,Stack} from './lessonFigures'
import {blocks,blockColors,chunkWindow,interfaceOwner,loadOrder,paletteBits,requests,textureLayers,tickets} from './world'
import {source as currentSource} from './scalingView'
import {range} from './model'

function Tiles({id}:{id:number}){
  const layers=textureLayers(id)
  return <Diagram label="Три стороны">
    <g transform="translate(104 15)" stroke="#345381" strokeWidth="1.5" strokeLinejoin="round">
      <path d="M0 0L65 28 0 56 -65 28Z" fill={id===6?'#e7b373':blockColors[id]}/>
      <path d="M-65 28L0 56V119L-65 91Z" fill={blockColors[id]}/>
      <path d="M65 28L0 56V119L65 91Z" fill={id===1||id===5?blockColors[2]:blockColors[id]}/>
      <path d="M65 28L0 56V119L65 91Z" fill="#1d324d" opacity=".22"/>
      {[[0,28],[33,73]].map(([x,y],i)=><g key={i}>
        <circle cx={x} cy={y} r="14" fill="var(--surface)"/><text x={x} y={y+5} stroke="none">{layers[i]}</text>
      </g>)}
    </g>
    <text x="105" y="151" className="smallLabel">Снизу · {layers[2]}</text>
  </Diagram>
}

type Setter=(n:number)=>void
export function MaterialWalk({a,b,select,neighbor,states,count}:{a:number,b:number,select:Setter,neighbor:Setter,states:number,count:Setter}){
  const [index,show]=useState(0)
  const owner=interfaceOwner(a,b),bits=paletteBits(states)
  const layers=textureLayers(a)
  const file='BlockRegistry.h'
  const controls=<label>Блок <select value={a} onChange={e=>select(+e.target.value)}>{blocks.slice(1).map((s,i)=><option key={s} value={i+1}>{s}</option>)}</select></label>
  const steps:LessonFrame[]=[
    {
      title:'Кто рисует общую грань?',
      body:'Движок сравнивает классы поверхностей в обе стороны. Приоритет убывает от непрозрачного блока к листве, воде и воздуху. При равенстве классов обе стороны скрыты.',
      figures:<><Stack label="Блоки на стыке" rows={[blocks[a],blocks[b]]} colors={[blockColors[a],blockColors[b]]}/>
        <Diagram label="Общая грань">
          {[a,b].map((id,i)=><rect key={i} x={21+i*84} y="25" width="84" height="80" rx="3" fill={blockColors[id]} stroke="#7c95b8"/>)}
          <path d="M105 19V111" stroke={owner?'#075f45':'#bc451e'} strokeWidth="6" strokeDasharray={owner?'':'6 5'}/>
          <text x="105" y="140" className={owner?'okLabel':'warnLabel'}>{owner?blocks[owner]:'Стык скрыт'}</text>
        </Diagram></>,
      controls:<>{controls}<label>Сосед <select value={b} onChange={e=>neighbor(+e.target.value)}>{blocks.map((s,i)=><option key={s} value={i}>{s}</option>)}</select></label></>,
      result:owner?'Грань получает материал «'+blocks[owner]+'». На этом стыке будет один квадрат.':'Ни один приоритет не выше другого. На стыке не будет квадратов.',
      code:[source('Сравнение',file,58,64,[59,63],'VisibleFace проверяет строгое неравенство. Материалы могут различаться, а классы поверхностей совпадать.',
        'A > B = '+(owner===a),'B > A = '+!!(owner&&owner===b)),
        source('Классы',file,29,40,[30+a,30+b],'Поле Surface в каждой записи задаёт класс блока.')]
    },{
      title:'Как выбрать текстуру для стороны куба?',
      body:'Верх, бок и низ могут ссылаться на разные слои массива текстур. Выбери древесину и сравни номер коры с номерами торцов.',
      figures:<><Tiles id={a}/><Stack label="Номера слоёв" rows={layers.map((n,i)=>['Верх','Бок','Низ'][i]+' · '+n)}/></>,controls,
      result:blocks[a]+'. '+(new Set(layers).size===1?'Для всех сторон используется один слой.':'Нормаль грани определяет, какой слой выбрать.'),
      code:[source('Нормаль',file,66,69,[67,68],'Для верхней грани normalY равен +1, для боковых 0, для нижней −1.', 'top = '+layers[0],'side = '+layers[1],'bottom = '+layers[2]),
        source('Материал',file,29,40,[30+a],'Три поля Tile идут в порядке top, side, bottom.')]
    },{
      title:'Сколько бит нужно на один индекс?',
      body:'Ширина индекса растёт ступенями. После четырёх состояний два бита уже не вмещают все номера. Движок выбирает следующую доступную ширину.',
      figures:<><Stack label="Число состояний" rows={['1','2','3–4','5–16','17–256']} active={[0,1,2,4,8].indexOf(bits)}/><Capacity bits={bits} label="Индексы в чанке"/></>,
      controls:<Slider label="Состояний" min={1} max={17} value={states} set={count}/>,
      result:'Под индексы выделяется '+bits*512+' Б.'+(states>10?' Для проверки границы используются тестовые ID.':' Сама палитра хранится отдельно.'),
      code:[source('Выделение памяти','VoxelChunk.cpp',5,9,[7,8],'В этой версии ChunkIndices поддерживает 0, 1, 2, 4 и 8 бит на ячейку.', 'states = '+states,'bits_ = '+bits)]
    }
  ]
  return <LessonSteps names={['Стык','Текстуры','Палитра']} index={index} select={show} step={steps[index]}/>
}

function WindowLayer({side,top,bottom,center,reserve=false}:{side:number,top:number,bottom:number,center:number,reserve?:boolean}){
  const w=Math.min(13,176/side),size=w*side
  return <Diagram label={reserve?'С запасом':'Срез окна'}>
    {range(9).map(i=><g key={i}>
      {range(side).map(j=><rect key={j} x={105-size/2+j*w} y={4+i*13} width={w-Math.min(w*.08,1)} height="12"
        fill={4-i<bottom||4-i>top?'var(--diagram-cell)':reserve?'#53bf99':'#75aff6'}/>)}
    </g>)}
    <circle cx="105" cy={10+(4-center)*13} r="4.3" fill="#174697" stroke="white"/>
    <text x="105" y="145" className="gpuBlue">{side} × {top-bottom+1} × {side}</text>
  </Diagram>
}

export function WindowWalk({height,xz,y,move,across,vertical,follow}:{height:number,xz:number,y:number,move:Setter,across:Setter,vertical:Setter,follow:boolean}){
  const [index,show]=useState(0)
  const [direction,turn]=useState(1),[edited,edit]=useState(0),[visible,look]=useState(1)
  const pending=[4,-3,2,1].map(x=>({x,y:0,z:0,background:x===4,edit:x===-3&&!!edited,visible:x!==-3||!!visible}))
  const queue=loadOrder(pending,[direction?1:-1,0,0])
  const describe=(c:typeof pending[number])=>'X '+(c.x>0?'+':'')+c.x+' · '+(c.background?'запас':c.edit?'правка':c.visible?'в кадре':'вне кадра')
  const {active,outer,reserve,requested,center}=chunkWindow(height,xz,y,follow)
  const activeMap=<WindowLayer {...active} center={center}/>
  const radii=<><Slider label="Радиус X/Z" max={128} value={xz} set={across}/><Slider label="Радиус Y" max={4} value={y} set={vertical}/></>
  const check=source('Размер окна','WorldSettings.h',49,60,[50,51,58,59],
    'Радиусы ограничены независимо. При максимумах 128 и 4 полное окно содержит 594 441 чанк.',
    'side = '+active.side,'volume = '+requested)
  const bounds=source('Границы окна','TerrainStream.cpp',6,12,[7,8,9,10,11],
    'Сначала ограничиваем центр по Y. Затем обрезаем нижнюю и верхнюю границы. По X и Z окно сохраняет полную ширину.',
    'camera.y = '+(follow?center:Math.floor(height/16)),'center = '+center,'bottom = '+active.bottom,'top = '+active.top)
  const streamingCenter=currentSource('Центр F9','src/Rendering/ChunkVisibility.h',24,32,[27,28,29,30],
    'Оставляем место под радиус сверху и снизу. Иначе на границе мира исчезнет часть видимых слоёв.',
    'camera.y = '+Math.floor(height/16),'radius = '+y,'center = '+center)
  const steps:LessonFrame[]=[
    {
      title:'Как радиусы влияют на объём?',
      body:'В одном слое по горизонтали квадрат из чанков. Умножаем площадь на полное число слоёв до обрезки по границам мира.',
      figures:<><Stack label="Запрос" rows={['Ширина · '+active.side,'Слоёв · '+(2*y+1),'Глубина · '+active.side]}/>
        <Stack label="Чанков" rows={['В слое · '+active.side**2,'Всего · '+requested,'После обрезки',String(active.count)]} active={1}/></>,
      controls:radii,result:'Число чанков до обрезки по Y — '+requested.toLocaleString('ru-RU')+'. Радиус по X/Z влияет сразу на две стороны квадрата.',code:[check]
    },{
      title:'Какие слои останутся у края мира?',
      body:'Номер слоя камеры получается при делении высоты на 16 с округлением вниз. Синяя точка показывает центр после ограничения. В мире есть слои от −4 до 4.',
      figures:<><Stack label="Положение" rows={['Камера · '+height,'Слой · '+Math.floor(height/16),'Центр · '+center]} active={2}/>{activeMap}</>,
      controls:<Slider label="Камера Y" min={-80} max={95} value={height} set={move}/>,
      result:'Слои от '+active.bottom+' до '+active.top+' включительно. В активном окне '+active.count+' чанков.',
      code:follow?[streamingCenter,bounds]:[bounds,check]
    },{
      title:'Сколько места отвести под запас?',
      body:'Повторяем расчёт с дополнительным слоем по каждой оси. Зелёное окно включает и активные чанки. Разность объёмов даёт число дополнительных мест.',
      figures:<>{activeMap}<WindowLayer {...outer} center={center} reserve/></>,controls:radii,
      result:outer.count+' − '+active.count+' = '+reserve+' мест в запасе.',
      code:[source('Дополнительный слой','TerrainStream.cpp',6,12,[9,10,11],'Padding прибавляется к обоим радиусам перед обрезкой по высоте.', 'padding = 1','r = '+(xz+1),'v = '+(y+1)),check]
    },{
      title:'Какой чанк загрузится первым?',
      body:'Отдельный пример с радиусом 3 по X. Движок сначала загружает активные чанки, затем запас. В каждой группе приоритет получают правки, затем центр и его шесть соседей. Для остальных важны видимость, направление движения и расстояние.',
      figures:<><Stack label="Заявки" rows={pending.map(describe)}/><Stack label="Загрузка" rows={queue.map(describe)} active={0}/></>,
      controls:<>
        <Choices label="Движение" options={['Едем к −X','Едем к +X']} value={direction} set={turn}/>
        <Choices label="Видимость X −3" options={['−3 вне кадра','−3 в кадре']} value={visible} set={look}/>
        <Choices label="Правка X −3" options={['Без правки','Правка в −3']} value={edited} set={edit}/>
      </>,
      result:'Очередь по X — '+queue.map(c=>c.x).join(' → ')+'. '+(edited?'Заявка с правкой обгоняет соседа.':!visible?'Чанк вне кадра уступает видимым.':direction?'Чанк +2 лежит впереди.':'Чанк −3 впереди и опережает более близкий +2.'),
      code:[currentSource('Очередь загрузки','src/Voxels/TerrainStream.cpp',316,330,[319,320,325,328,329],
        'Сравниваем фоновую загрузку и наличие правок. При равенстве сравниваем пространственные ключи. Берём заявку с конца списка.',
        'first.x = '+queue[0].x,'edit = '+!!edited),
        currentSource('Направление движения','src/Voxels/TerrainStream.cpp',294,302,[298,299,300,301],
          'Если скалярное произведение положительно, чанк впереди. Для новых заявок флаг lodOnly выключен.',
          'dx = -3','distance = 9','ahead = '+(direction?-3:3))]
    }
  ]
  return <LessonSteps names={['Радиусы','Центр','Запас','Очередь']} index={index} select={show} step={steps[index]}/>
}

function Ticket({label,values,compare}:{label:string,values:number[],compare?:number[]}){
  return <Diagram label={label}>
    {values.map((n,i)=>{
      const diff=compare&&compare[i]!==n
      return <g transform={'translate(6 '+(12+i*45)+')'} key={i}>
        <rect width="198" height="37" rx="5" fill={diff?'var(--warning-bg)':'var(--diagram-cell)'}/>
        <text x="76" y="24">{['Мир','Поколение','Ревизия'][i]}</text>
        <text x="166" y="24" className={diff?'warnLabel':'gpuBlue'}>{n}</text>
      </g>
    })}
  </Diagram>
}

export function JobWalk({scenario,change,step,seek}:{scenario:number,change:Setter,step:number,seek:Setter}){
  const {sent,current,stale}=tickets(scenario)
  const job=<Ticket label="Билет задания" values={sent}/>
  const controls=<><Choices label="Пока поток занят" options={requests} value={scenario} set={change}/>
    <Slider label="Шаг" min={1} max={4} value={step+1} set={n=>seek(n-1)}/>
    <button className="secondary" onClick={()=>seek(0)} disabled={step===0}>С начала</button></>
  const stream='TerrainStream.cpp'
  const ticket='ticket = ('+sent.join(', ')+')'
  const compare=source('Сравнение',stream,265,274,stale?[268,269,270,271,272,273]:[268,269,270,271],
    'Ищем текущий запрос по координатам. Для принятия должны совпасть весь билет и идентификатор мира.',ticket,'current = ('+current.join(', ')+')')
  const steps:LessonFrame[]=[
    {
      title:'Что попадает в очередь?',
      body:'Передаём рабочему потоку копию настроек, билет и сохранённые правки чанка. Пока поток занят, владелец мира может принять новые правки.',
      figures:<><Stack label="Снимок" rows={['Настройки','Столбцы','Правки']}/>{job}</>,controls,
      result:'Билет чанка (0, 0, 0) остаётся у задания до конца работы. Выбери, что произойдёт за время расчёта.',
      code:[source('Снимок',stream,246,259,[247,248,249,255,258],'Snapshot копирует билет и набор изменений в Job.',ticket),
        source('Отправка',stream,301,311,[305,306,307,308,309],'Pump отправляет снимок и отмечает запрос как переданный рабочему потоку.')]
    },{
      title:'Что делает рабочий поток?',
      body:'Поток забирает задание, создаёт ячейки, применяет правки снимка и упаковывает чанк. Новый запрос не меняет уже отправленный билет.',
      figures:<>{job}<Stack label="Работа потока" rows={['Генерация','Правки','Упаковка']} active={2}/></>,controls,
      result:'Событие — «'+requests[scenario]+'». '+(stale?'Мир уже ждёт другой билет.':'Запрос всё ещё актуален.'),
      code:[source('Выполнение','GenerationQueue.cpp',69,83,[71,72,75,78,81,83],'В результат копируется исходный билет. Правки накладываются после расчёта рельефа и до упаковки.',ticket)]
    },{
      title:'Почему координат недостаточно?',
      body:'Чанк с тем же адресом могли выгрузить, изменить или создать заново в другом мире. Сравни три поля билета. Оранжевым отмечены различия.',
      figures:<>{job}<Ticket label="Текущий запрос" values={current} compare={sent}/></>,controls,
      result:stale?'Билеты различаются. Старые блоки нельзя записать поверх новых.':'Билеты совпадают. Чанк можно передать владельцу мира.',code:[compare]
    },{
      title:'Какие блоки попадут в мир?',
      body:'Рассмотрим чанк в активном окне. Принимаем его только при совпадении билетов. Иначе очередь продолжает обработку без замены блоков.',
      figures:<><Ticket label="Текущий запрос" values={current} compare={sent}/>
        <Stack label="Решение" active={1} rows={stale?['stale +1','Отбросить','Мир без замены']:['Replace','Снять загрузку','applied +1']}/></>,controls,
      result:stale?'Запоздавший результат отброшен. Новый запрос остаётся в силе.':'Движок заменил блоки и удалил выполненный запрос.',
      code:stale?[compare]:[source('Принятие',stream,287,297,[288,289,290,292,296,297],'Для активного чанка Replace записывает блоки, SetLoading снимает флаг загрузки, а счётчик applied увеличивается.', 'applied +1'),compare]
    }
  ]
  return <LessonSteps names={['Запрос','Расчёт','Сверка','Результат']} index={step} select={seek} step={steps[step]}/>
}
