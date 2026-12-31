import {useState} from 'react'
import {Choices,Diagram,LessonView,Slider,type LessonFrame,type LessonProps} from './lessonView'
import {clickExample,worldXZ,type ClickExample,type SliceCell} from './lessonModels'
import {range} from './model'
import {excerpt} from './traceSteps'
import {materials,palette} from './volume'
import {withUnit} from './assembly'
import {clickReadings} from './architectureReadings'

export const clickTitles=['Пиксель','Луч','Обход DDA','Запись','Соседи']
const app=10,voxels=4,ray=6,terrain=9,world=3,coord=2
const addressOf=(c:SliceCell|null)=>c?'('+worldXZ(c).join(', 5, ')+')':'нет'
const numberLabel=(p:SliceCell)=>worldXZ(p).join(', ')

function Pixel({pixel,select}:{pixel:number,select:(x:number)=>void}){
  return <Diagram label="Окно 5 × 3 пикселя">
    <rect x="12" y="12" width="186" height="114" rx="6" fill="#204670"/>
    {range(15).map(i=><rect key={i} x={16+i%5*36} y={16+Math.floor(i/5)*36} width="34" height="34"
      fill={i<5?'#b9dffe':i<9?'#809dbf':i===9?'#e7f2fe':'#7bc6a3'}/>)}
    <g transform={'translate('+(33+pixel*36)+' 69)'}>
      <rect x="-17" y="-17" width="34" height="34" fill="#ffbc66" stroke="#ad5613" strokeWidth="2"/>
      <path d="M0 -12V12M-12 0H12" stroke="#6b350d" strokeWidth="2"/>
    </g>
    {range(5).map(x=><rect key={x} x={15+x*36} y="51" width="36" height="36" fill="transparent"
      cursor="pointer" onClick={()=>select(x)}/>)}
    <text x="105" y="147">x = {pixel}, y = 1</text>
  </Diagram>
}

function Mouse({place}:{place:boolean}){
  return <Diagram label="Кнопка мыши">
    <rect x="68" y="8" width="74" height="106" rx="34" fill="white" stroke="#7498c7" strokeWidth="2"/>
    <path d="M105 9Q69 9 69 44V55H105Z" fill={place?'#e4eefb':'#6aa8fc'}/>
    <path d="M105 9V55M69 55H141" stroke="#7498c7" strokeWidth="1.5"/>
    <rect x="97" y="19" width="16" height="29" rx="8" fill={place?'#3277dd':'#b8cce4'} stroke="#3766a4"/>
    <text x="105" y="141" className="gpuBlue">{place?'СКМ · поставить':'ЛКМ · убрать'}</text>
  </Diagram>
}

function Projection({slope}:{slope:number}){
  const y=(d:number)=>75-d*slope,length=Math.min(164,67/Math.abs(slope))
  return <Diagram label="Две точки луча">
    {[28,56].map((d,i)=><g key={d}>
      <path d={'M'+(26+d)+' 5v140'} stroke="#96b8e4" strokeDasharray="4 3"/>
      <text x={26+d+13} y={y(d)+(slope>0?19:-9)} className="gpuBlue">{i?'B':'A'}</text>
    </g>)}
    <path data-draw="" data-motion="0.08 0.46" d={'M26 75L'+(26+length)+' '+y(length)} stroke="#db771a" strokeWidth="2.5"/>
    <path d="M6 67H18V83H6Z M18 72L26 67V83L18 78Z" fill="#183d78"/>
    {[28,56].map(d=><circle key={d} cx={26+d} cy={y(d)} r="4" fill="#165bc0"/>)}
    <text x="159" y="142" className="smallLabel">ΔZ / ΔX = {slope}</text>
  </Diagram>
}

type GridProps={model:ClickExample,label:string,step?:number,after?:boolean,showRay?:boolean}
function Grid({model,label,step=model.path.length-1,after=false,showRay=true}:GridProps){
  const {path,target,slope}=model
  const cells=after?model.edited:model.grid
  const cell=path[step]
  const end=step===path.length-1
  const limit=Math.min(cell.tx,cell.ty)
  const entry=step?Math.min(path[step-1].tx,path[step-1].ty):0
  const t=cell.hit?entry:end?limit:step?(entry+limit)/2:0
  const caption=showRay
    ?end?model.hit?'Попадание':'Промах':'Шаг '+(step+1)+' из '+path.length
    :target?materials[cells[target.y][target.x]]:'Без изменений'
  return <Diagram label={label}>
    <g transform="translate(42 2)">
      {cells.map((row,y)=>row.map((id,x)=>{
        const touched=showRay&&path.slice(0,step+1).some(p=>p.x===x&&p.y===y)
        const selected=target?.x===x&&target.y===y
        return <rect key={x} x={x*14} y={(8-y)*14} width="13.5" height="13.5" rx="1"
          fill={id?palette[id]:touched?'var(--diagram-highlight)':'var(--diagram-cell)'}
          stroke={selected&&(!showRay||end)?'#047755':cell.x===x&&cell.y===y&&showRay?'#1e59d0':'#fff'}
          strokeWidth={(selected&&(!showRay||end))||(touched&&cell.x===x&&cell.y===y)?1.8:.6}/>
      }))}
      <path d="M56 0V126M0 42H126" stroke="#6e89ae" strokeDasharray="3 3" fill="none"/>
      {showRay&&<g>
        <path data-draw="" data-motion="0.25 0.78" d={'M7 63l'+(14*t)+' '+(-14*t*slope)} stroke="#d96c0d" strokeWidth="2.2"/>
        <circle cx="7" cy="63" r="3" fill="#1e50a7"/>
        <circle data-motion="0.25 0.78" cx={7+14*t} cy={63-14*t*slope} r="3.3" fill="#e1710b"/>
      </g>}
    </g>
    <text x="21" y="26" className="smallLabel">+Z</text>
    <text x="188" y="119" className="smallLabel">+X</text>
    <text x="105" y="148" className={showRay?'smallLabel':'gpuBlue'}>{caption}</text>
  </Diagram>
}

function HitInfo({model,step}:{model:ClickExample,step:number}){
  const cell=model.path[step],prev=model.path[step-1]
  const axes=!prev?'Старт':cell.x!==prev.x?cell.y!==prev.y?'X и Z':'X':'Z'
  return <Diagram label="Текущая ячейка · XZ">
    <text x="105" y="26">{prev?'Шаг по '+axes:'Старт'}</text>
    <rect x="24" y="42" width="162" height="61" rx="8" fill={cell.hit?'var(--warning-bg)':'var(--diagram-highlight)'}/>
    <text x="105" y="67" className="tileLabel">{numberLabel(cell)}</text>
    <text x="105" y="92">{cell.hit?'Камень':'Воздух'}</text>
    <text x="105" y="133" className="smallLabel">Сосед по грани · {cell.prev<0?'нет':numberLabel(prev)}</text>
  </Diagram>
}

function Chunks({model}:{model:ClickExample}){
  const {address,target}=model
  return <Diagram label="Четыре чанка · XZ">
    {range(4).map(i=>{
      const x=i%2-1,z=-Math.floor(i/2)
      const n=address?.queue.findIndex(([a,b])=>x===a&&z===b)??-1
      return <g key={i} transform={'translate('+(36+i%2*70)+' '+(9+Math.floor(i/2)*70)+')'}>
        <rect width="68" height="68" rx="3" fill={n===0?'#2660c8':n>0?'var(--diagram-highlight)':'var(--diagram-cell)'}/>
        <text x="34" y="40" className={n===0?'lightLabel':'tileLabel'}>{x}, {z}</text>
      </g>
    })}
    {target&&<circle cx={36+(worldXZ(target)[0]+16.5)*70/16} cy={9+(15.5-worldXZ(target)[1])*70/16}
      r="4.3" fill="#ee7d19" stroke="white" strokeWidth="1.6"/>}
  </Diagram>
}

function Queue({queue}:{queue:number[][]}){
  return <Diagram label="Очередь dirty">
    {!queue.length&&<text x="105" y="81">Пусто</text>}
    {queue.map(([x,z],i)=><g key={i} transform={'translate(30 '+(77-queue.length*22+i*44)+')'}>
      <rect width="150" height="37" rx="6" fill={i?'var(--diagram-highlight)':'#2660c8'}/>
      <text x="75" y="24" className={i?'tileLabel':'lightLabel'}>({x}, 0, {z})</text>
    </g>)}
  </Diagram>
}

export function ClickLesson({index,go,extended}:LessonProps){
  const [pixel,setPixel]=useState(1),[place,setPlace]=useState(false),[material,select]=useState(1)
  const [cursor,seek]=useState<number|null>(null)
  const model=clickExample(pixel,place,material)
  const {path,hit,target,previous,address,slope,type}=model
  const last=path.length-1,step=cursor??last,cell=path[step],prev=path[step-1]
  const crossed=!prev?0:Number(cell.x!==prev.x)+Number(cell.y!==prev.y)
  const queue=address?.queue??[]
  const stopped=!hit?'Луч прошёл мимо всех блоков. Мир не меняется.':'Луч пересёк две границы сразу. Предыдущая клетка касается камня по ребру, поэтому поставить туда блок нельзя.'
  const selected='('+pixel+', 1)'
  const choosePixel=(x:number)=>{setPixel(x);seek(null)}
  const next=path[step+1]
  const advance=cell.tx===cell.ty?'Границы по X и Z одинаково близко. Шагаем по обеим осям.':
    'Ближайшая граница по '+(cell.tx<cell.ty?'X':'Z')+'.'
  const controls=<>
    <Slider label="Пиксель X" max={4} value={pixel} set={choosePixel}/>
    <Choices label="Действие мыши" options={['ЛКМ · убрать','СКМ · поставить']} value={+place} set={i=>setPlace(!!i)}/>
  </>
  const targetCode=excerpt('Выбор цели',voxels,233,240,target?[235,239,240]:[235,236,237],
    'При удалении берём hit.block. Для установки нужна соседняя ячейка placement. Без неё EditAt завершится до вызова Edit.',
    'place = '+place,'target = '+addressOf(target))
  const hitCode=excerpt('Попадание',ray,57,65,hit?[59,60,61]:[63,64,65],
    'При встрече с твёрдым блоком возвращаются его координаты и previous. Если луч выходит из мира раньше, функция возвращает пустой результат.',
    'block = '+addressOf(hit),'placement = '+addressOf(previous))
  const markLines=[114]
  if(address){
    if(address.u===0||address.u===15)markLines.push(address.u===0?120:121)
    if(address.v===0||address.v===15)markLines.push(address.v===0?124:125)
  }
  const steps:LessonFrame[]=[
    {
      title:'Что получает игра при клике?',
      body:'Возьмём обычный запуск и окно из 5 × 3 пикселей. Выбери пиксель в средней строке на схеме или ползунком. В игре левая кнопка убирает блок, средняя ставит выбранный материал перед ним.',
      figures:<><Pixel pixel={pixel} select={choosePixel}/><Mouse place={place}/></>,controls,link:8,
      result:'В EditAt передаются пиксель '+selected+', размеры окна и камера последнего подготовленного кадра. '+(place?'Ищем место для нового блока.':'Ищем блок для удаления.'),
      code:[
        excerpt('Кнопка и пиксель',app,200,212,[place?201:200,202,203,205,place?208:210,212],
          'GET_X_LPARAM и GET_Y_LPARAM извлекают координаты курсора. Для средней кнопки place равен true. Во время бенчмарка правки отключены.',
          'x = '+pixel,'y = 1','place = '+place),
        excerpt('Вызов EditAt',app,212,222,[212,213,215,216,217,218,219,220],'Клик проходит дальше, только если доступны окно, воксельный модуль и сохранённая камера.',
          'width = 5','height = 3'),
        excerpt('Камера кадра',app,112,118,[116,117],'В конце Update сохраняется камера, с которой готовился кадр. Её матрицы нужны для построения луча.')
      ]
    },
    {
      title:'Как пиксель задаёт луч в мире?',
      body:'Берём центр одного пикселя и переводим его в мировые координаты на двух глубинах. Получаются точки A и B. Луч идёт от A через B до первого твёрдого блока или края мира. На схеме показан срез на высоте Y = 5.',
      figures:<><Projection slope={slope}/><Grid model={model} label="Вид сверху · XZ"/></>,controls,link:8,
      result:hit?'Первый камень находится в '+addressOf(hit)+'. '+(place?target?'Ставим блок перед ним в '+addressOf(target)+' (зелёная рамка).':stopped:'Зелёная рамка отмечает камень для удаления.'):stopped,
      code:[
        excerpt('Из экрана в мир',voxels,225,235,[228,229,233,234,235],
          'Сдвиг на 0,5 переносит точку в центр пикселя. unproject использует матрицы камеры. В примере камера смотрит вдоль +X, а шаг вправо на экране уменьшает Z.',
          'pixel = ('+(pixel+.5)+', 1.5)','A = unproject(0)','B = unproject(0.5)'),
        excerpt('Поиск в мире',ray,85,90,[88,89],'Raycast передаёт границы мира и проверку IsSolid в TraceGrid. За показанным фрагментом в примере только воздух.',
          'ΔZ / ΔX = '+slope),targetCode
      ]
    },
    {
      title:'Как луч находит первый камень?',
      body:'DDA идёт от клетки к клетке. В каждой проверяем блок и ищем ближайшую границу по X или Z. При равенстве пересекаем обе границы сразу. Передвигай ползунок, чтобы пройти путь по одной клетке.',
      figures:<><Grid model={model} label="Путь луча" step={step}/><HitInfo model={model} step={step}/></>,
      controls:<>{controls}<Slider label="Клетка на пути" value={step+1} min={1} max={path.length} set={n=>seek(n-1)}/></>,link:8,
      result:next?'Здесь воздух. '+advance+' Следующая клетка '+addressOf(next)+'.':
        !target?stopped:place?'Для установки берём соседнюю клетку '+addressOf(previous)+'.':'Первый камень найден. Удаляем блок '+addressOf(hit)+'.',
      code:[
        step===0?excerpt('Начальная клетка',ray,42,55,[43,47,48,54,55],'Для каждой оси находим первую границу и расстояние между следующими пересечениями.',
          'cell = '+addressOf(cell)):
          excerpt('Переход',ray,67,81,crossed===2?[70,72,75,76,81]:[72,75,76,78,79],
            'crossed считает, по скольким осям луч сделал шаг. Только при одном переходе previous сохраняет соседа по грани.',
            'crossed = '+crossed,'previous = '+(cell.prev<0?'нет':addressOf(prev))),
        step===last?hitCode:excerpt('Следующая граница',ray,57,65,[60,63],'Для пустой клетки сравниваем время до пересечения границ. Луч идёт горизонтально, поэтому плоскость по Y он не пересечёт.',
          'solid = false','min = '+(cell.tx===cell.ty?'X, Z':cell.tx<cell.ty?'X':'Z'))
      ]
    },
    {
      title:'В какую ячейку записать материал?',
      body:'Сравни один и тот же срез до и после клика. При удалении записываем воздух вместо камня. При установке меняется только свободная ячейка перед камнем. Зелёная рамка отмечает изменяемую клетку.',
      figures:<><Grid model={model} label="До клика" showRay={false}/><Grid model={model} label="После клика" after showRay={false}/></>,
      controls:<>{controls}{place&&<Choices label="Материал" options={materials.slice(1,4)} value={material-1} set={n=>select(n+1)}/>}</>,link:11,
      result:target?'В '+addressOf(target)+' записан материал «'+materials[type]+'». Правка сохранится при выгрузке и повторной загрузке чанка в этом сеансе.':stopped,
      code:target&&address?[
        excerpt('Запись правки',terrain,8,13,[9,10,11],'Сначала SetBlock меняет мир. При успехе Locate находит чанк и локальный адрес. В edits_ хранится новый тип, в том числе Air.',
          'local = ('+address.u+', 5, '+address.v+')','type = '+['Air','Grass','Dirt','Stone'][type]),
        targetCode,...(place?[excerpt('Материал',app,284,290,[285+material],'В этом снимке движка клавиши 1, 2 и 3 выбирают траву, землю или камень.',
          'selected = '+materials[material])]:[])
      ]:[targetCode,hitCode]
    },
    {
      title:'Почему один клик затрагивает несколько чанков?',
      body:'На карте 2 × 2 тёмным выделен чанк с правкой, светло-синим — соседи по грани. У них могут открыться или скрыться грани блоков. Попробуй пиксели 1, 2 и 3. Сравни длину очереди пересборки.',
      figures:<><Chunks model={model}/><Queue queue={queue}/></>,controls,link:6,
      result:address?'Локальные X и Z равны '+address.u+' и '+address.v+'. В исходно пустую очередь попадёт '+withUnit(queue.length,'чанк','чанка','чанков')+'. '+(queue.length===3?'Диагональный сосед не участвует.':'Пересчитываются только затронутые чанки.'):stopped+' Очередь пуста.',
      code:address?[
        excerpt('Проверка границ',world,109,126,markLines,'MarkDirty отмечает свой чанк. Если координата равна 0 или 15, помечается и сосед с этой стороны. В примере Y = 5, поэтому проверяем только края по X и Z.',
          'p = ('+address.u+', 5, '+address.v+')','dirty = '+queue.length),
        excerpt('Адрес в чанке',coord,29,45,[32,41,42,43,44],'Для отрицательных координат ChunkIndex округляет вниз. Вычитаем начало чанка из мировых координат блока.',
          'chunk = ('+address.a+', 0, '+address.b+')'),
        excerpt('Очередь',world,88,96,[90,92,93,95,96],'Несуществующий сосед пропускается. Повторная правка меняет версию, но не дублирует уже поставленное задание.')
      ]:[targetCode,hitCode]
    }
  ]
  return <LessonView step={steps[index]} go={go} insight={extended?clickReadings(model,pixel,place,step)[index]:undefined}/>
}
