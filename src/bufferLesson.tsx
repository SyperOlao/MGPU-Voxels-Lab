import {useMemo,useReducer,useState} from 'react'
import {ArrowRight,Box,Camera,ChevronRight,Crosshair,Layers,MonitorPlay,Palette,RotateCcw,Scan,Triangle} from 'lucide-react'
import {advanceWindow,bufferFrame,bufferMemory,columns,intersection,paints,pixelAddress,rgba,windowBuffers,type BufferCount} from './bufferModel'
import {blue,depthLabel,Picture,PixelPicker} from './bufferPicture'
import './bufferLesson.css'

type Frame=ReturnType<typeof bufferFrame>

type ViewProps={frame:Frame,depth?:boolean,pixel:number,pick:(index:number)=>void}
function BufferView({frame,depth=false,pixel,pick}:ViewProps){
  const point=frame[pixel].visible
  const label=depth?'Буфер глубины':'Буфер цвета'
  return <div className="buf-layer">
    <h3>{depth?<Layers/>:<Palette/>}{label}</h3>
    <p>{depth?'Чем меньше число, тем ближе объект':'Цвет, который увидишь на экране'}</p>
    <PixelPicker label={label} frame={frame} depth={depth} pixel={pixel} pick={pick}/>
    <div className="buf-reading">
      <i style={{background:depth?blue(point.depth):point.color}}/>
      {depth?<><b>{depthLabel(point.depth)}</b><span>Ближе</span><i className="buf-ramp"/><span>Дальше</span></>:
        <><b>{point.name}</b><code>{point.color.toUpperCase()}</code></>}
    </div>
  </div>
}

function PixelBytes({frame,pixel,pick}:ViewProps){
  const [aligned,setAligned]=useState(false)
  const {x,y,rowBytes,pitch,padding,offset}=pixelAddress(pixel,aligned)
  const point=frame[pixel].visible
  return <div className="buf-bytes">
    <h3>Где лежат четыре байта этого цвета?</h3>
    <p>Развернём цветовую сетку в последовательность строк. Здесь цвет записан в формате RGBA8. Красный, зелёный, синий и непрозрачность занимают по одному байту от 0 до 255. Считаем строки, столбцы и байты с нуля.</p>
    <div className="sg-choices" role="group" aria-label="Расположение строк копии">
      <button aria-pressed={!aligned} onClick={()=>setAligned(false)}>Плотно</button>
      <button aria-pressed={aligned} onClick={()=>setAligned(true)}>С выравниванием</button>
    </div>
    <div className="buf-line" aria-hidden="true">
      <div style={{width:100*rowBytes/pitch+'%'}}>{rowBytes} Б цвета<i style={{left:x*100/columns+'%',width:100/columns+'%',background:point.color}}/></div>
      {padding>0&&<span>+{padding} Б</span>}
    </div>
    <div className="buf-channels">
      {rgba(point).map((value,n)=><div key={n}>
        <strong>{'RGBA'[n]} · {value}</strong><span>Байт {offset+n}</span>
      </div>)}
    </div>
    <p aria-live="polite">Пиксель ({x}, {y}) начинается со смещения <b>{y} × {pitch} + {x} × 4 = {offset} Б</b>. {aligned?
      'Между началами соседних строк теперь '+pitch+' байт. К данным строки добавили '+padding+' байт отступа. Значения каналов сохранились.':
      'В строке '+columns+' пикселей по 4 байта. Нажми «С выравниванием» и сравни смещения.'}</p>
    <div className="buf-byte-moves">
      <button className="secondary" disabled={x===columns-1} onClick={()=>pick(pixel+1)}>На пиксель вправо</button>
      <button className="secondary" disabled={pixel+columns>=frame.length} onClick={()=>pick(pixel+columns)}>На строку вниз</button>
      <button className="textlink" onClick={()=>pick(0)}>В начало</button>
    </div>
    <details>
      <summary>Зачем нужны отступы между строками?</summary>
      <p>При копировании текстуры через линейный буфер Direct3D 12 обычно требует шаг строки, кратный 256 байтам. Ближайшее подходящее число для {rowBytes} Б — 512. Отступ пропускают при переходе к следующей строке. В самой видеопамяти текстура может иметь другую раскладку.</p>
    </details>
  </div>
}

function PixelStrip({frame,pixel,pick}:ViewProps){
  const row=Math.floor(pixel/columns)
  const first=row*columns+Math.max(0,Math.min(columns-5,pixel%columns-2))
  return <details className="buf-note buf-zoom">
    <summary>Заглянуть в пять соседних клеток</summary>
    <p>Это часть строки {row}. У каждой точки есть свой номер столбца. Нажми на столбец, чтобы найти эту точку на обеих картинках. Код с решёткой обозначает точный цвет.</p>
    <div className="buf-strip">
      <div><span>Столбец</span><span>Цвет</span><span>Глубина</span></div>
      {frame.slice(first,first+5).map(({visible},i)=>{
        const index=first+i
        return <button key={i} aria-pressed={index===pixel} onClick={()=>pick(index)}
          aria-label={'Столбец '+index%columns+', цвет '+visible.color+', глубина '+depthLabel(visible.depth)}>
          <span>{index%columns}</span>
          <i style={{background:visible.color}}/>
          <span style={{background:blue(visible.depth),color:visible.depth<.5?'white':'#152b4c'}}>{depthLabel(visible.depth)}</span>
        </button>
      })}
    </div>
  </details>
}

function PixelLesson(){
  const [behind,move]=useState(false),[paint,repaint]=useState(0),[pixel,pick]=useState(intersection)
  const frame=useMemo(()=>bufferFrame(behind,paint),[behind,paint])
  const {base,cube,visible}=frame[pixel]
  const overlap=cube&&base.name==='Ёлка'
  return <section className="card buf-demo">
    <div className="sg-part">
      <h2><Scan/>Один пиксель в двух буферах</h2>
      <p><b>Буфер</b> — участок памяти для данных. При рисовании GPU читает координаты и настройки из одних буферов, а цвет и глубину записывает в другие. Здесь обе метки указывают на один пиксель. Поставь куб за ёлку и сравни обе записи.</p>
      <div className="buf-tools">
        <div className="sg-choices" role="group" aria-label="Где находится куб">
          {['Перед ёлкой','За ёлкой'].map((s,i)=><button key={s} aria-pressed={behind===!!i} onClick={()=>move(!!i)}>{s}</button>)}
        </div>
        <button className="secondary" aria-description={paints[paint].name+' куб'} onClick={()=>repaint((paint+1)%paints.length)}>
          <i style={{background:paints[paint].left}}/>Перекрасить куб
        </button>
      </div>
    </div>
    <div className="buf-pair">
      <BufferView frame={frame} pixel={pixel} pick={pick}/>
      <BufferView frame={frame} depth pixel={pixel} pick={pick}/>
    </div>
    <div className="buf-result" aria-live="polite">
      <h3><Crosshair/>Пиксель ({pixel%columns}, {Math.floor(pixel/columns)})</h3>
      <p>{cube?
        <>Сначала в этой клетке — {base.name.toLowerCase()} с глубиной <b>{depthLabel(base.depth)}</b>. У куба <b>{depthLabel(cube.depth)}</b>. {visible===cube?'Куб ближе, поэтому видеокарта меняет обе записи — и цвет, и глубину.':'Куб дальше, поэтому видеокарта оставляет обе записи как есть.'}</>:
        <>Куб не попал в эту клетку. Здесь виден только один объект — {base.name.toLowerCase()}. Его глубина — <b>{depthLabel(base.depth)}</b>.</>}</p>
      {!overlap&&<button className="textlink" onClick={()=>pick(intersection)}>К пересечению<ChevronRight size={16}/></button>}
    </div>
    <div className="buf-note">
      <b>Перекрась куб.</b> Цвет изменится только там, где куб виден. Глубина останется прежней, ведь куб не двигался. Выбери другой пиксель мышью или стрелками.
    </div>
    <PixelStrip frame={frame} pixel={pixel} pick={pick}/>
    <PixelBytes frame={frame} pixel={pixel} pick={pick}/>
  </section>
}

function Inputs(){
  const [bent,bend]=useState(false),[both,drawBoth]=useState(true),[shift,pan]=useState(false)
  const vertices=[[0,0],[6,0],[bent?4:6,6],[0,6]]
  const indices=both?[[0,1,2],[0,2,3]]:[[0,1,2]]
  const camera=shift?2:0
  const points=vertices.map(([x,y])=>[96+(x-camera)*28,42+y*28])
  return <section className="card sg-part">
    <h2><Box/>Как видеокарта узнаёт, что рисовать?</h2>
    <p>Посмотрим на одну сторону куба. Чтобы её нарисовать, видеокарта читает три списка. Меняй их по очереди и следи за формой и положением грани.</p>
    <div className="buf-inputs">
      <div className="buf-graph">
        <svg viewBox="0 0 360 252" role="img" aria-label={'Передняя грань. '+(both?'Два треугольника.':'Один треугольник.')+(bent?' Угол 2 сдвинут.':'')+(shift?' Камера смещена вправо.':'')}>
          <defs>
            <pattern id="buf-squares" x="12" y="14" width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M0 28V0H28" fill="none" stroke="#bfd3ef" style={{strokeWidth:1.5}}/>
            </pattern>
          </defs>
          <rect width="360" height="252" fill="url(#buf-squares)"/>
          <rect x={96-camera*28} y="42" width="168" height="168" fill="#ffffff85" stroke="#92afda" strokeDasharray="5 5"/>
          {indices.map((face,i)=>{
            const corners=face.map(n=>points[n])
            const middle=(axis:number)=>corners.reduce((sum,p)=>sum+p[axis],0)/3
            return <g key={i}>
              <polygon points={corners.map(p=>p.join(',')).join(' ')} fill={i?'#ff9027':'#ffce61'} stroke="#ce6516" strokeLinejoin="round"/>
              <text x={middle(0)} y={middle(1)+5} textAnchor="middle" fill="#653008" fontSize="16" fontWeight="bold">{face.join(' · ')}</text>
            </g>
          })}
          {points.map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}>
            <circle r="14" fill={i===3&&!both?'#7992b5':i===2?'#2263eb':'#1b385f'} stroke="white"/>
            <text textAnchor="middle" y="5" fill="white" fontWeight="bold">{i}</text>
          </g>)}
        </svg>
        <span aria-live="polite"><Camera size={17}/>{shift?'Камера вправо · грань влево':'Камера по центру'}</span>
      </div>
      <div className="buf-lists">
        <div>
          <h3>Буфер вершин</h3>
          <p>Где углы? Считаем клетки от угла 0. Первое число показывает, сколько идти вправо, второе — сколько вниз.</p>
          <div className="buf-tools">
            <code>{vertices.map(([x,y],i)=><span key={i} className={i===2?'buf-mark':''}>({x}, {y})</span>)}</code>
            <button className="secondary" onClick={()=>bend(!bent)}>{bent?'Вернуть':'Сдвинуть'} угол 2</button>
          </div>
        </div>
        <div>
          <h3>Буфер индексов</h3>
          <p>Какие углы соединить? Каждая тройка номеров задаёт один треугольник.</p>
          <div className="buf-tools">
            <code>{indices.map((face,i)=><span key={i}>{face.join(' · ')}</span>)}</code>
            <button className="secondary" onClick={()=>drawBoth(!both)}><Triangle size={15}/>{both?'Убрать':'Вернуть'} второй</button>
          </div>
        </div>
        <div>
          <h3>Буфер констант</h3>
          <p>Откуда смотрим? Положение камеры общее для всех углов. Сдвинь камеру, и вся грань сместится, а два списка выше останутся прежними.</p>
          <div className="buf-tools">
            <code><span>Камера X = {camera}</span></code>
            <button className="secondary" onClick={()=>pan(!shift)}>{shift?'Камеру в центр':'Камеру вправо'}</button>
          </div>
        </div>
      </div>
    </div>
    <details>
      <summary>Почему «константа», если камеру можно двигать?</summary>
      <p>Видеокарта читает одни и те же настройки, пока рисует эту грань. Для следующего кадра процессор может подготовить новые. Сюда же можно передать направление света.</p>
      <p>В примере для простоты осталось две координаты. В 3D у вершины есть ещё третья координата. Вместе с ней могут храниться направление поверхности и место на текстуре, откуда взять цвет.</p>
    </details>
  </section>
}

function Snapshot({id}:{id:number}){
  const frame=useMemo(()=>{
    const phase=(id-1)%8
    return bufferFrame(false,0,26+Math.min(phase,8-phase)*10)
  },[id])
  return <Picture frame={frame}/>
}

function WindowSequence({count}:{count:BufferCount}){
  const [{current,latest,ready,full,shown,slots},advance]=useReducer(advanceWindow,windowBuffers(1,1,count))
  return <>
    <div className="buf-display">
      <div className="buf-slots">
        {slots.map(({name,frame},i)=><div key={name}>
          <h3>Буфер {name}</h3>
          <div className={'buf-slot'+(i===shown?' buf-shown':frame?' buf-ready':'')}>
            {frame&&<Snapshot id={frame}/>}
          </div>
          <span>{frame?'Кадр '+frame:'Свободен'}</span>
          {frame&&<b>{i===shown?'На экране':frame===current+1?'К показу':'В очереди'}</b>}
        </div>)}
      </div>
      <ArrowRight aria-hidden="true"/>
      <div className="buf-screen">
        <div><Snapshot id={current}/></div>
        <b>Кадр {current} из буфера {slots[shown].name}</b>
      </div>
    </div>
    <div className="sg-present buf-play">
      <div className="sg-controls">
        <button className={ready?'secondary':'primary'} disabled={full} onClick={()=>advance('prepare')}>Подготовить кадр {latest+1}</button>
        <button className={ready?'primary':'secondary'} disabled={!ready} onClick={()=>advance('show')}>Показать кадр {current+1}<ArrowRight size={16}/></button>
        <button className="icon" aria-label="Начать с первого кадра" onClick={()=>advance('reset')}><RotateCcw size={18}/></button>
      </div>
      <p aria-live="polite">{full?
        <>{count===2?'Оба буфера заняты.':'Все три буфера заняты.'} Покажи кадр {current+1}, чтобы освободить буфер {slots[shown].name}.</>:ready?
        <>Кадр {current+1} готов, но на экране ещё кадр {current}. В свободном буфере {slots[latest%count].name} можно подготовить кадр {latest+1}.</>:
        <>На экране кадр {current}. Подготовь {count===2?'ещё один кадр':'ещё два кадра'} и следи за положением куба.</>}</p>
    </div>
  </>
}

const sizes=[[1920,1080],[2560,1440],[3840,2160]]
const mb=(bytes:number)=>(bytes/1e6).toLocaleString('ru-RU',{maximumFractionDigits:2})+' МБ'

function Output(){
  const [count,resize]=useState<BufferCount>(3),[size,select]=useState(0)
  const [width,height]=sizes[size]
  const {pixels,color,depth,window:swap,total}=bufferMemory(width,height,count)
  return <section className="card sg-part">
    <h2><MonitorPlay/>Зачем окну несколько буферов?</h2>
    <p>Пока монитор показывает один кадр, GPU рисует следующий в свободном буфере окна. В MGPU-Voxels таких буферов три. В каждом хранится только цвет. Сравни, сколько кадров можно подготовить до смены картинки на экране.</p>
    <div className="sg-choices" role="group" aria-label="Число буферов окна">
      {([2,3] as const).map(n=><button key={n} aria-pressed={count===n} onClick={()=>resize(n)}>{n} буфера</button>)}
    </div>
    <WindowSequence key={count} count={count}/>
    <div className="buf-memory">
      <h3>Сколько видеопамяти займут буферы?</h3>
      <p>Посчитаем отдельно цвет и глубину сцены, затем добавим {count===2?'два':'три'} цветных буфера окна. В этой модели все изображения одного размера, по 4 байта на пиксель в каждом.</p>
      <div className="sg-choices" role="group" aria-label="Разрешение для расчёта памяти">
        {sizes.map(([w,h],i)=><button key={w} aria-pressed={size===i} onClick={()=>select(i)}>{w} × {h}</button>)}
      </div>
      <div className="buf-budget" aria-live="polite">
        <div className="buf-total"><span>{pixels.toLocaleString('ru-RU')} пикселей</span><strong>Всего {mb(total)}</strong></div>
        <div className="buf-meter" aria-hidden="true">
          <i className="buf-color"/><i className="buf-depth"/>
          {Array.from({length:count},(_,i)=><i key={i} className="buf-window"/>)}
        </div>
        <div className="buf-legend">
          <span><i className="buf-color"/>Цвет сцены <b>{mb(color)}</b></span>
          <span><i className="buf-depth"/>Глубина <b>{mb(depth)}</b></span>
          <span><i className="buf-window"/>Окно × {count} <b>{mb(swap)}</b></span>
        </div>
      </div>
      <p>Третий буфер окна добавляет <b>{mb(color)}</b>. Сравни 1920 × 1080 и 3840 × 2160. При удвоении ширины и высоты объём растёт в четыре раза.</p>
    </div>
    <details>
      <summary>Как получилась оценка и что делает движок?</summary>
      <p>{width} × {height} × 4 байта × {count+2} = {total.toLocaleString('ru-RU')} байт. В одном МБ миллион байт. Здесь мы считаем только данные этих изображений. В игре размеры могут отличаться, а для геометрии, текстур, теней и выравнивания памяти потребуется дополнительное место.</p>
      <p>В MGPU-Voxels на этапе <code>RecordMain</code> GPU очищает цвет и устанавливает глубину 1, чтобы значения прошлого кадра не закрывали новые объекты. Затем он рисует сцену и проверяет глубину. На этапе <code>RecordOutput</code> GPU читает цвет сцены и рисует результат в текущем буфере окна. Набор буферов окна называют цепочкой обмена (swap chain).</p>
      <p>Запрос <code>Present</code> ставит кадр в очередь на показ. Здесь для ясности мы показываем его сразу по нажатию. В движке нужно дождаться готовности кадра, а использовать буфер повторно можно, когда он освободится. Пустая сетка означает «можно использовать снова». Стирать старую картинку для этого не обязательно.</p>
    </details>
  </section>
}

export function BufferLesson(){
  return <div className="sg-lesson buf-lesson">
    <PixelLesson/>
    <Inputs/>
    <Output/>
    <a className="textlink sg-more" href="#dual-buffers">Сравнить с буферами на 2 GPU<ArrowRight size={17}/></a>
  </div>
}
