import {useMemo,useState} from 'react'
import {ArrowLeft,ArrowRight,ArrowRightLeft,Check,ChevronRight,Crosshair,Database,Layers,LockKeyhole,Plus,UnlockKeyhole} from 'lucide-react'
import {FramePlayer} from './framePlayer'
import {GraphicsCard} from './singleGpuArt'
import {bufferFrame,columns,intersection,rows} from './bufferModel'
import {depthLabel,Picture,PixelPicker} from './bufferPicture'
import {exchange,rgba,transferSize,transferState,transferSteps,type Exchange,type Layout} from './dualBufferModel'

type Settings={layout:Layout,behind:boolean}
type Demo=Settings&{pair:Exchange}
const mb=(bytes:number)=>(bytes/1e6).toLocaleString('ru-RU',{maximumFractionDigits:2})+' МБ'
const count=(n:number)=>n.toLocaleString('ru-RU')

function PixelTransfer({pair,pixel}:{pair:Exchange,pixel:number}){
  const a=pair.first[pixel].visible,b=pair.second[pixel].visible
  const out=pair.result[pixel],screen=pair.cut!==null
  return <details className="buf-note">
    <summary>Что передали для этого пикселя?</summary>
    {!a&&screen?<p>Эта точка справа от границы. Её уже нарисовала GPU 2. Для неё из GPU 1 не пришло ни одного байта.</p>:<>
      <div className="xb-bytes">
        <strong>GPU 1</strong><ArrowRight size={18}/>
        {rgba(a).map((value,i)=><div key={i}><span>{['Красный','Зелёный','Синий','Альфа'][i]}</span><b>{value}</b></div>)}
        {pair.sendDepth&&<div><span>Глубина</span><b>{depthLabel(a?.depth??1)}</b></div>}
        <ArrowRight size={18}/><strong>GPU 2</strong>
      </div>
      <p>Первые четыре числа занимают по байту. Три задают цвет, а четвёртое, альфа, показывает, {a?'что клетка закрашена (255).':'что клетка пуста (0). Поэтому здесь видна картинка GPU 2.'}
        {pair.sendDepth&&' Ещё 4 байта занимает глубина. '+(b&&a?'GPU 2 сравнивает её со своим числом '+depthLabel(b.depth)+'.':'Для пустой клетки ставим 1.')}</p>
    </>}
    <p>В итоге цвет <code>{out.visible.color.toUpperCase()}</code> взят с GPU {out.gpu}. Вершины, индексы и текстуры моделей при сборке кадра остаются на своих картах.</p>
  </details>
}

function Compare({pair,layout,behind,change,move}:Demo&{change:(next:Layout)=>void,move:(far:boolean)=>void}){
  const [pixel,pick]=useState(intersection),[depth,view]=useState(false)
  const a=pair.first[pixel].visible,b=pair.second[pixel].visible
  const out=pair.result[pixel],objects=layout.mode==='objects'
  function panel(id:1|2|3,title:string,frame:Exchange['first']){
    const point=frame[pixel].visible
    const showDepth=id!==3&&depth
    return <div className={'xb-panel '+(id===1?'dg-one':id===2?'dg-two':'xb-final')}>
      <h3>{id<3?<GraphicsCard/>:<Layers/>}{title}</h3>
      <PixelPicker label={title+(showDepth?' · глубина':' · цвет')} frame={frame} pixel={pixel} pick={pick} depth={showDepth}/>
      <div className="xb-sample">
        {point?<><i style={{background:point.color}}/>{point.name}<b>{id===3?'GPU '+out.gpu:depthLabel(point.depth)}</b></>:
          <span>{objects?'Пусто':'Вне участка'}</span>}
      </div>
    </div>
  }
  return <section className="card">
    <div className="sg-bar">
      <h2><ArrowRightLeft/>Как собрать один кадр?</h2>
      <div className="sg-choices" role="group" aria-label="Что делим между картами">
        <button aria-pressed={objects} onClick={()=>{if(!objects)change({mode:'objects',sendDepth:true})}}>Делим объекты</button>
        <button aria-pressed={!objects} onClick={()=>{if(objects)change({mode:'screen',share:50})}}>Делим экран</button>
      </div>
    </div>
    <div className="xb-setup">
      <p>{objects?<>GPU 1 рисует <b>куб</b> и отправляет {pair.sendDepth?<b>цвет и глубину</b>:<b>только цвет</b>}. GPU 2 рисует <b>пейзаж</b>. {pair.sendDepth?'Для каждой точки она выбирает цвет с меньшей глубиной. Чем меньше число, тем ближе объект.':'Без глубины куба GPU 2 не знает, что ближе. В этом опыте она просто кладёт куб поверх пейзажа.'}</>:
        <>GPU 1 передаёт <b>цвет левой части</b>, GPU 2 добавляет <b>правую</b>. Эти области не пересекаются. Подвинь границу и посмотри, как куб переходит с одной карты на другую.</>}</p>
      <div className="buf-tools">
        {objects?<><div className="sg-choices" role="group" aria-label="Положение куба">
          <button aria-pressed={!behind} onClick={()=>move(false)}>Куб перед ёлкой</button>
          <button aria-pressed={behind} onClick={()=>move(true)}>Куб за ёлкой</button>
        </div>
        <label className="sg-check"><input type="checkbox" checked={layout.sendDepth}
          onChange={e=>change({...layout,sendDepth:e.target.checked})}/>Передавать глубину</label></>:
        <label className="xb-share">Доля GPU 1
          <input type="range" min={25} max={75} step={25} value={layout.share} aria-label="Ширина участка GPU 1"
            aria-valuetext={layout.share+'%'} onChange={e=>change({...layout,share:+e.currentTarget.value})}/>
          <b>{layout.share}%</b>
        </label>}
        <div className="sg-choices" role="group" aria-label="Исходные буферы видеокарт">
          <button aria-pressed={!depth} onClick={()=>view(false)}>Цвет</button>
          <button aria-pressed={depth} onClick={()=>view(true)}>Глубина</button>
        </div>
      </div>
    </div>
    <div className="xb-scene">
      {panel(1,objects?'GPU 1 · куб':'GPU 1 · слева',pair.first)}
      <Plus aria-hidden="true"/>
      {panel(2,objects?'GPU 2 · пейзаж':'GPU 2 · справа',pair.second)}
      <ArrowRight aria-hidden="true"/>
      {panel(3,'Кадр на GPU 2',pair.result)}
    </div>
    <div className="buf-result" aria-live="polite">
      <h3><Crosshair/>Пиксель ({pixel%columns}, {Math.floor(pixel/columns)})</h3>
      <p>{!objects? a?'GPU 2 вставляет сюда цвет с GPU 1. Глубина этой точки осталась на первой карте.':'Эту точку GPU 2 нарисовала сама. Для неё ничего пересылать не пришлось.':
        !a?'Куб не попал в эту точку. GPU 2 оставляет свой цвет.':
        !pair.sendDepth?out.wrong?'Ошибка! GPU 2 наклеила куб поверх ёлки, хотя он дальше. Включи передачу глубины.':'Без глубины мы кладём куб поверх пейзажа. Здесь он действительно ближе, поэтому цвет совпал.':
        <>Куб — <b>{depthLabel(a.depth)}</b>, {b!.name.toLowerCase()} — <b>{depthLabel(b!.depth)}</b>. {out.gpu===1?'Куб ближе. GPU 2 берёт присланный цвет.':'Куб дальше. GPU 2 оставляет свой цвет.'}</>}</p>
      {pixel!==intersection&&<button className="textlink" onClick={()=>pick(intersection)}>К кубу<ChevronRight size={16}/></button>}
    </div>
    <div className={'buf-note'+(pair.errors?' xb-error':'')} aria-live="polite">
      {pair.errors?<><b>Ошибочных пикселей — {count(pair.errors)} из {count(columns*rows)}.</b> Включи глубину, чтобы ёлка снова закрыла часть куба.</>:
        !objects?'Даже если граница проходит через куб, итоговая картинка остаётся целой. Для сборки передаём только цвет.':
        behind?'Попробуй снять галочку «Передавать глубину». Сможет ли GPU 2 понять, что ёлка ближе?':'Теперь поставь куб за ёлку и сравни результат с глубиной и без неё.'}
      {' '}Нажми на любую картинку, чтобы проверить другую точку. {depth?'На картах глубины тёмное ближе, светлое дальше. Итог показан в цвете.':'Штриховка обозначает пустое место.'}
    </div>
    <PixelTransfer pair={pair} pixel={pixel}/>
  </section>
}

function Delivery({pair,layout,behind}:Demo){
  const previous=useMemo(()=>bufferFrame(behind,0,23),[behind])
  const steps=transferSteps(pair.sendDepth)
  const screen=layout.mode==='screen'
  return <FramePlayer title="Как данные попадают на экран?" count={steps.length}>
    {(step,jump)=>{
      const {colorReady,depthReady,ready,merged,shown}=transferState(pair.sendDepth,step)
      const message=shown?<>Программа запросила показ через <b>Present</b>. На мониторе появился целый кадр 2. Найди новое положение куба.</>:
        merged?<>GPU 2 {screen?'вставляет левую часть рядом со своей правой.':pair.sendDepth?'сравнивает глубины и записывает цвет ближайшей поверхности в каждой точке.':'кладёт куб поверх пейзажа без проверки глубины.'} Кадр 2 собран, но на экране ещё кадр 1.</>:
        ready?<>GPU 1 подала <b>сигнал готовности</b>. Общий счётчик (fence) достиг нужной отметки. Теперь GPU 2 может читать данные этого кадра. Сам сигнал не содержит пикселей.</>:
        depthReady?<>GPU 1 записала рядом вторую сетку — <b>глубину</b>. Теперь у каждого цвета есть число, с которым GPU 2 сможет сравнить свою глубину. Осталось подтвердить готовность.</>:
        colorReady?<>GPU 1 скопировала <b>цвет</b> в общую память. {screen?'Только левую часть кадра.':pair.sendDepth?'Пустые клетки тоже скопированы. Дальше нужно передать глубину.':'В этом опыте пропускаем глубину.'} GPU 2 ещё ждёт сигнал.</>:
        <>На экране кадр 1. Обе карты уже нарисовали свою часть кадра 2. Нажми «Пуск» или выбери шаг. Проследи, когда куб переместится на мониторе.</>
      return <>
        <div className="dg-steps" role="group" aria-label="Передача кадра между видеокартами">
          {steps.map((s,i)=><button key={s} aria-label={(i+1)+' '+s} onClick={()=>jump(i)} aria-pressed={i===step}>
            <span>{i<step?<Check size={15}/>:i+1}</span>{s}
          </button>)}
        </div>
        <div className="dg-flow xb-path">
          <div className="dg-one">
            <h3>GPU 1</h3>
            <div className="xb-tile"><Picture frame={pair.first}/></div>
            <span>{screen?'Левая часть':'Куб'} · кадр 2</span>
          </div>
          <ArrowRight className={colorReady?'dg-done':''} aria-hidden="true"/>
          <div>
            <h3>Общая память</h3>
            <div className="xb-shared">
              <div className="xb-channel">
                <div className="xb-tile">{colorReady&&<Picture frame={pair.first}/>}</div>
                <small>{colorReady?<Check size={14}/>:null}Цвет</small>
              </div>
              {pair.sendDepth&&<div className="xb-channel">
                <div className="xb-tile">{depthReady&&<Picture frame={pair.first} depth/>}</div>
                <small>{depthReady?<Check size={14}/>:null}Глубина</small>
              </div>}
            </div>
            <span className={ready?'dg-open':''}>{ready?<UnlockKeyhole size={15}/>:<LockKeyhole size={15}/>}{ready?'Готово':'Ждём сигнал'}</span>
          </div>
          <ArrowRight className={merged?'dg-done':''} aria-hidden="true"/>
          <div className="dg-two">
            <h3>GPU 2</h3>
            <div className="xb-tile"><Picture frame={merged?pair.result:pair.second}/></div>
            <span>{merged?'Весь кадр 2':screen?'Правая часть':'Пейзаж'}</span>
          </div>
          <ArrowRight className={shown?'dg-done':''} aria-hidden="true"/>
          <div>
            <h3>Монитор</h3>
            <div className="buf-screen"><div><Picture frame={shown?pair.result:previous}/></div></div>
            <span>На экране кадр {shown?2:1}</span>
          </div>
        </div>
        <p className="sg-caption" aria-live="polite">{message}</p>
        {screen?<div className="buf-note">
          <b>А обратно?</b> В примере MGPU-SFR картинка назад не идёт. Прежде чем снова использовать буфер, программа проверяет, закончила ли GPU 2 копирование.
        </div>:<div className="buf-note">
          <div className="xb-signals" aria-live="polite">
            <div data-ready={ready}><b>GPU 1 <ArrowRight size={16}/> GPU 2</b>{ready?'Запись готова, можно читать':'Сигнал готовности ещё не пришёл'}</div>
            <div data-ready={merged}><b>GPU 2 <ArrowRight size={16}/> GPU 1</b>{merged?'Копия получена, место свободно':'Общее место ещё занято'}</div>
          </div>
          Обратно идёт только сигнал. Когда GPU 2 забрала данные к себе, GPU 1 может снова писать в ту же область общей памяти.
        </div>}
      </>
    }}
  </FramePlayer>
}

const sizes=[[1920,1080],[2560,1440],[3840,2160]]
function Traffic({layout}:{layout:Layout}){
  const [size,resize]=useState(0)
  const [width,height]=sizes[size],{color,depth,total,sentWidth}=transferSize(layout,width,height)
  return <section className="card sg-part">
    <h2><Database/>Сколько данных пересылает GPU 1?</h2>
    <p>Посчитаем для выбранного способа сборки. На цвет одной точки уходит 4 байта. Если нужна глубина, добавляем ещё 4 байта.</p>
    <div className="sg-choices" role="group" aria-label="Разрешение кадра">
      {sizes.map(([w,h],i)=><button key={w} aria-pressed={i===size} onClick={()=>resize(i)}>{w} × {h}</button>)}
    </div>
    <div className="xb-cost" aria-live="polite">
      <div><h3>Цвет</h3><span>{sentWidth} × {height}</span><b>{mb(color)}</b></div>
      <Plus size={19}/>
      <div><h3>Глубина</h3><span>{depth?width+' × '+height:'Не передаём'}</span><b>{mb(depth)}</b></div>
      <ArrowRight size={22}/>
      <div><h3>За кадр</h3><span>{count(total)} байт</span><b>{mb(total)}</b></div>
    </div>
    <p>{layout.mode==='screen'?<>GPU 1 отправляет только <b>{layout.share}% ширины</b>. Свою часть GPU 2 уже хранит у себя.</>:
      <>В этой модели копируем всю сетку, включая пустые клетки вокруг куба. {depth?'Цвет и глубина занимают одинаковый объём.':'Без глубины объём вдвое меньше, но куб может перекрыть ближние объекты.'}</>}
      {' '}При 60 кадрах в секунду это <b>{mb(total*60)}/с</b> без сжатия, выравнивания и служебных данных.</p>
    <details>
      <summary>Как это связано с кодом проекта?</summary>
      <p>В примере <b>MGPU-SFR</b> обе карты сначала рисуют сцену целиком и делят экран на этапе вывода. GPU 1 копирует цвет своей области из <code>PrimeDeviceBackBuffer</code> в <code>CrossAdapterBackBuffer</code>. GPU 2 ждёт готовности своей части и сигнала от GPU 1, затем копирует присланную область в буфер окна. Для наглядности мы опустили отладочную полоску на стыке.</p>
      <p>Вариант с кубом и пейзажем — учебная модель разделения объектов для непрозрачных поверхностей. Так можно было бы собирать чанки MGPU-Voxels. В демонстрации река входит в фон. Для прозрачной воды нужен отдельный проход после сборки.</p>
    </details>
  </section>
}

export function DualBufferLesson({go}:{go:(page:number)=>void}){
  const [layout,change]=useState<Layout>({mode:'objects',sendDepth:true})
  const [behind,move]=useState(true)
  const pair=useMemo(()=>exchange(layout,behind),[layout,behind])
  const demo={layout,behind,pair}
  const config=layout.mode==='screen'?'screen'+layout.share:'objects'+layout.sendDepth
  return <div className="sg-lesson dg-lesson buf-lesson xb-lesson">
    <Compare {...demo} change={change} move={move}/>
    <Delivery key={config+behind} {...demo}/>
    <Traffic layout={layout}/>
    <button className="textlink sg-more" onClick={()=>go(17)}><ArrowLeft size={17}/>Как устроены буферы одной видеокарты</button>
    <button className="textlink sg-more" onClick={()=>go(15)}>Как разделить экран и нагрузку между картами<ArrowRight size={17}/></button>
    <button className="textlink sg-more" onClick={()=>go(16)}>Как собрать мир из чанков на двух GPU<ArrowRight size={17}/></button>
  </div>
}
