import {useState} from 'react'
import {ArrowRight,Camera,ChartNoAxesColumn,Cpu} from 'lucide-react'
import {CameraPlayer} from './dualCameraView'
import {strips} from './dualBalanceModel'
import {compareViews,denseWidth,initialView,methods,movingSweep,type FastGpu,type Method,type ViewSample} from './dualMovingModel'
import {Source} from './sfrSource'
import './dualMoving.css'

const ms=(n:number)=>n.toLocaleString('ru-RU')+'\u00a0мс'
const pair=(n:number)=>n+' / '+(strips-n)
const names={area:'По площади',previous:'По прошлому кадру',motion:'С учётом поворота'}
type Views=ReturnType<typeof compareViews>

function ForestHandoff({view,previous}:{view:ViewSample,previous:ViewSample}){
  const before=previous.leftForest,after=view.leftForest
  const from=Math.min(before,after)+1,to=Math.max(before,after)
  const source=after>before?2:1,destination=after>before?1:2
  return <p className="ml-handoff">
    {before===after?
      (view.turn===previous.turn?'Полосы леса остались на тех же GPU.':'Лес сместился, но его полосы пока остались на тех же GPU.'):
      <><b>{from===to?'Полоса леса '+from:'Полосы леса '+from+'–'+to}</b> <span>GPU {source}<ArrowRight size={15} aria-label="теперь рисует"/>GPU {destination}</span></>}
  </p>
}

function Work({view}:{view:ViewSample}){
  const {first,fast,leftForest:trees,left,right,ms1,ms2,ready}=view
  const cards=[
    {n:1,count:first,forest:trees,cost:left,time:ms1},
    {n:2,count:strips-first,forest:denseWidth-trees,cost:right,time:ms2}
  ]
  return <div className="ml-work">
    {cards.map(({n,count,forest,cost,time})=><div key={n} className={n===1?'dg-one':'dg-two'}>
      <div className="ml-label"><strong>GPU {n} · ×{n===fast?2:1}</strong><b>{ms(time)}</b></div>
      <div className="pc-track">
        <i style={{width:100*time/ready+'%'}}/>
        {time<ready&&<i className="dg-wait" style={{width:100*(ready-time)/ready+'%'}}/>}
      </div>
      <span>Небо × {count-forest} · Лес × {forest}</span>
      <b>{cost} из {left+right} единиц работы</b>
    </div>)}
  </div>
}

function Compare({views,method,select,shift}:{views:Views,method:Method,select:(m:Method)=>void,shift:number}){
  const {area,previous,motion}=views
  const saved=previous.ready-motion.ready,areaGain=area.ready-motion.ready
  const longest=Math.max(area.ready,previous.ready,motion.ready)
  return <section className="card sg-part">
    <h2><ChartNoAxesColumn/>Какой способ быстрее в этом кадре?</h2>
    <p>Выбери способ, чтобы увидеть его границу на пейзаже. В каждой строке показаны доли GPU 1 и GPU 2 в полосах и время до сборки. Обе карты стартуют вместе.</p>
    <div className="ml-methods" role="group" aria-label="Как CPU выбирает границу">
      {methods.map(key=>{
        const {first,ready}=views[key]
        return <button key={key} aria-pressed={key===method} onClick={()=>select(key)}>
          <strong>{names[key]}</strong>
          <span>{pair(first)}</span>
          <i><i style={{width:100*ready/longest+'%'}}/></i>
          <b>{ms(ready)}</b>
        </button>
      })}
    </div>
    <p><b>{names[method]}.</b>{' '}
      {method==='area'?'Быстрая карта всегда получает восемь полос, другая — четыре. При повороте камеры одна и та же площадь может потребовать совсем разного времени.':
        method==='previous'?'CPU использует прошлые замеры полос на прежних местах. Если лес переместился, часть дорогих полос может неожиданно достаться медленной карте.':
        'CPU сдвигает прошлые оценки вслед за сценой и заново выбирает границу. Так он может учесть поворот ещё до отправки команд.'}</p>
    <div className="sg-hint"><p>{shift===0?
      <>{areaGain>0?'При делении по площади сборка начинается на '+ms(areaGain)+' позже, чем с учётом сложности полос. ':'Сейчас деление по площади даёт такое же время, как прогноз. '}
        Нажми «Резкий поворот», чтобы увидеть, как прошлый замер устаревает за один кадр.</>:
      <>Лес сместился {shift>0?'влево':'вправо'} на {Math.abs(shift)} из {strips} полос.{' '}
        {saved>0?'С учётом этого сдвига сборку можно начать на '+ms(saved)+' раньше, чем по старым замерам.':'В этом ракурсе оба способа по замерам дают одинаковое время.'}
        {' '}Нажми «Ещё кадр», чтобы повторить замер без поворота.</>}</p></div>
  </section>
}

function Explanation({view}:{view:ViewSample}){
  const {fast,left,right,ms1,ms2}=view
  return <section className="card sg-part">
    <h2><Cpu/>Как CPU учитывает и скорость, и сложность?</h2>
    <p><b>1. Сравнивает карты на одинаковой работе.</b> В этом опыте медленная карта выполняет 2 единицы работы за миллисекунду, быстрая — 4. Всего в кадре 24 единицы. В идеале за 4 мс быстрая карта возьмёт 16 единиц, а медленная — 8.</p>
    <p><b>2. Оценивает каждую полосу.</b> Допустим, движок получил отдельные замеры полос прошлого кадра. Если быстрая карта потратила на полосу 1 мс, это 4 единицы работы. На медленной та же полоса займёт 2 мс. По двум суммарным временам GPU узнать стоимость каждой полосы нельзя.</p>
    <p><b>3. Учитывает поворот камеры.</b> В режиме прогноза CPU переносит оценки на новые позиции по сдвигу изображения. Полосы, которые раньше были за краем экрана, он сначала считает небом. Это допущение подходит для нашего пейзажа. В игре из-за края могут появиться новые объекты, поэтому прогноз нужно проверять по свежим замерам.</p>
    <p><b>4. Проверяет 11 положений границы.</b> Для каждого варианта CPU делит объём работы на скорость соответствующей карты. Время до сборки задаёт та, которая закончит позже. CPU выбирает границу с наименьшим таким временем и записывает команды для обеих GPU.</p>
    <div className="ml-math">
      <strong className="dg-one">GPU 1 · {left} ÷ {fast===1?4:2} = {ms(ms1)}</strong>
      <strong className="dg-two">GPU 2 · {right} ÷ {fast===2?4:2} = {ms(ms2)}</strong>
      <b>До сборки · {ms(Math.max(ms1,ms2))}</b>
    </div>
    <p><b>5. Меняет области рисования в новом кадре.</b> В этом примере геометрия леса и текстуры уже есть у обеих карт. Когда полоса переходит к другой GPU, та рисует её заново с новой позиции камеры. Готовые пиксели прошлого кадра для этого не нужны.</p>
    <details>
      <summary>Почему даже с точным прогнозом иногда остаётся ожидание?</summary>
      <p>Выбери быструю GPU 1 и сдвинь ползунок на одно деление от «Лес справа» к центру. Если отдать первой карте 9 полос, карты закончат за 3,75 и 4,5 мс. Перенос ещё одной полосы леса даст 4,75 и 2,5 мс. CPU выбирает первый вариант, потому что начать сборку через 4,5 мс лучше, чем через 4,75 мс. Разделить саму полосу в этом опыте нельзя.</p>
    </details>
    <details>
      <summary>Что упрощено по сравнению с MGPU-SFR?</summary>
      <p>Здесь каждая карта рисует только свой участок. Время полос складывается, скорость отличается ровно вдвое, а стоимость обмена и самих замеров опущена. В реальной сцене смещение зависит от положения объектов и камеры. При смене ракурса могут измениться видимость, освещение и тени.</p>
      <p>В MGPU-SFR измеряются списки команд двух GPU, многие проходы выполняются на обеих картах целиком. При сборе статистики программа перебирает доли. Отдельные таймеры полос и прогноз в этом уроке — учебная модель.</p>
      <div className="dc-sources"><Source label="Метки времени GPU" lines="1400-L1428"/><Source label="Перебор долей" lines="770-L792"/></div>
    </details>
    <a className="textlink sg-more" href="#dual-gpu/unseen">Что делать, если лес появился из-за края кадра<ArrowRight size={16}/></a>
    <a className="textlink sg-more" href="#dual-gpu/camera">Сравнить с поворотом на одинаковых GPU<ArrowRight size={16}/></a>
  </section>
}

export function DualMovingLesson(){
  const [{index,previous,views,method},update]=useState(()=>({...initialView(1),method:'motion' as Method}))
  const view=views[method]
  const {fast,turn,first,ready}=view
  const fastCount=fast===1?first:strips-first
  const fastCost=fast===1?view.left:view.right
  function advance(angle:number){
    update(last=>{
      const sample=last.views[last.method]
      return {index:last.index+1,previous:sample,method:last.method,views:compareViews(angle,sample.fast,sample)}
    })
  }
  function changeFast(gpu:FastGpu){
    update(last=>({...last,views:compareViews(last.views.area.turn,gpu,last.previous)}))
  }
  return <div className="sg-lesson dg-lesson pc-lesson ml-lesson">
    <section className="card">
      <div className="sg-bar">
        <h2><Camera/>Почему быстрая GPU иногда рисует меньше экрана?</h2>
        <div className="sg-choices" role="group" aria-label="Какая GPU вдвое быстрее">
          {([1,2] as const).map(n=><button key={n} aria-pressed={fast===n} onClick={()=>changeFast(n)}>GPU {n} вдвое быстрее</button>)}
        </div>
      </div>
      <p className="pc-lead">Одна полоса неба стоит <b>1 единицу работы</b>, полоса густого леса — <b>4 единицы</b>. Запусти автоповорот. Когда лес переходит с одной карты на другую, CPU двигает белую границу, чтобы карты закончили почти одновременно.</p>
      <CameraPlayer frame={{...view,index}} span={denseWidth} numberForest sweep={movingSweep} onTurn={advance}
        onReset={()=>update({...initialView(fast),method:'motion'})}/>
      <ForestHandoff view={view} previous={previous}/>
      <Work view={view}/>
      <div className="pc-decision">
        <div className="sg-hint"><p>
          <b>Кадр {index} · {names[method].toLowerCase()}.</b> Быстрая GPU {fast} получила {fastCount} из {strips} полос и {fastCost} из {view.left+view.right} единиц работы.{' '}
          {fastCount<strips/2&&fastCost>12?'На меньшем участке ей досталось больше работы. ':''}
          <b>До сборки — {ms(ready)}.</b>{' '}
          {view.ms1===view.ms2?'Обе карты закончили вместе.':'GPU '+(view.ms1<view.ms2?'1':'2')+' ждёт '+ms(Math.abs(view.ms1-view.ms2))+'.'}
        </p></div>
      </div>
      <p className="pc-note">Числа 1–4 под пейзажем отмечают одни и те же участки леса. Синий цвет означает GPU 1, зелёный — GPU 2. Первый кадр сравниваем с пробным делением по площади. Ниже можно выбрать другой способ распределения.</p>
    </section>
    <Compare views={views} method={method} shift={turn-previous.turn} select={method=>update(last=>({...last,method}))}/>
    <Explanation view={view}/>
  </div>
}
