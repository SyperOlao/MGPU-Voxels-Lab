import {useState} from 'react'
import {ArrowRight,ChartNoAxesColumn,Cpu,RotateCcw} from 'lucide-react'
import {FramePlayer} from './framePlayer'
import {Source} from './sfrSource'
import {strips} from './dualBalanceModel'
import {phases,turns,unseenRun,type Turn,type UnseenRun} from './dualUnseenModel'
import {UnseenView} from './dualUnseenView'
import './dualUnseen.css'

const ms=(n:number)=>n.toLocaleString('ru-RU')+'\u00a0мс'
const pair=(n:number)=>n+' / '+(strips-n)

function Decision({step,run}:{step:number,run:UnseenRun}){
  const {turn,expected,measured,corrected,layers}=run
  const known=strips-turn
  const plan=[null,expected,measured,corrected][step]
  const changed=corrected.first!==measured.first
  const text=[
    <><b>Камера резко повернулась вправо.</b> {known?'CPU переносит замеры для '+known+' из 12 полос вместе с изображением маяка.':'Совпадающих участков нет. CPU отбрасывает старые замеры.'} Лес был за правым краем. По времени прошлого кадра нельзя узнать, сколько займёт его отрисовка.</>,
    <><b>CPU проверяет, какие объекты попали в поле зрения.</b> Для полосы леса он берёт 1 единицу на фон, 2 на геометрию и 1 на листву. С этими оценками он сравнивает 11 границ и выбирает деление {pair(expected.first)}. Прогноз до сборки — {ms(expected.ready)}.</>,
    <><b>Получены первые замеры нового ракурса.</b> {layers?
      'В двух полосах несколько слоёв листвы закрывают одни и те же пиксели. GPU обработали больше фрагментов, чем ожидал CPU. Каждая из этих полос стоила 8 единиц вместо 4.':
      'Лишних слоёв листвы нет. Все полосы леса стоили по 4 единицы, как предполагал CPU.'} До сборки прошло {ms(measured.ready)}. Уже выполненную работу перераспределить нельзя.</>,
    <><b>Камера остановилась.</b> CPU заново проверил границы по измеренной стоимости полос. {changed?
      'Он передал ещё одну полосу быстрой GPU 1. Время до сборки сократилось с '+ms(measured.ready)+' до '+ms(corrected.ready)+'.':
      'Деление '+pair(corrected.first)+' осталось лучшим. Перенос целой полосы не ускорил бы сборку.'}</>
  ]
  return <div className="uv-decision" aria-live="polite">
    {plan&&<div className="uv-times">
      <span className="dg-one">GPU 1 · {plan.first} из {strips} <b>{ms(plan.ms1)}</b></span>
      <span className="dg-two">GPU 2 · {strips-plan.first} из {strips} <b>{ms(plan.ms2)}</b></span>
    </div>}
    <div className="sg-hint"><p>{text[step]}</p></div>
  </div>
}

function Comparison({run}:{run:UnseenRun}){
  const {baseline,measured,corrected}=run
  const rows=[
    {label:'Считать новые полосы небом',result:baseline},
    {label:'Оценить видимые объекты',result:measured},
    {label:'Учесть свежие замеры',result:corrected}
  ]
  const maximum=Math.max(...rows.map(r=>r.result.ready))
  const saved=baseline.ready-measured.ready
  return <section className="card sg-part">
    <h2><ChartNoAxesColumn/>Сколько стоит ошибка прогноза?</h2>
    <p>Первые две строки показывают один и тот же поворот с разными решениями CPU. Третья — повторный рендер после получения замеров. В каждой строке указаны число полос для GPU 1 и GPU 2 и время до сборки.</p>
    <div className="uv-compare">
      {rows.map(({label,result})=><div key={label}>
        <strong>{label}</strong>
        <span>{pair(result.first)}</span>
        <div><i style={{width:100*result.ready/maximum+'%'}}/></div>
        <b>{ms(result.ready)}</b>
      </div>)}
    </div>
    <p>{saved>0?'Оценка по объектам сэкономила '+ms(saved)+' уже в первом кадре после поворота.':
      'При этом угле оба подхода выбрали одну границу. Более точный прогноз времени не всегда меняет распределение полос.'}
      {' '}В каждой строке берём большее из двух времён GPU, поскольку для сборки нужны обе части.</p>
    <div className="sg-hint"><p><b>Сравни два варианта леса.</b> Открой «Замер GPU» и переключи дополнительные слои листвы. Оценка CPU остаётся прежней, потому что границы объектов и типы материалов те же. Меняется число фрагментов, которые реально обрабатывают карты.</p></div>
  </section>
}

export function DualUnseenLesson(){
  const [turn,choose]=useState<Turn>(4),[layers,toggle]=useState(true)
  const run=unseenRun(turn,layers)
  return <div className="sg-lesson dg-lesson pc-lesson uv-lesson">
    <FramePlayer title="Как оценить нагрузку за краем кадра?" count={phases.length}>{(step,jump)=><>
      <p className="pc-lead">За краем кадра был лес. После поворота CPU уже знает, какие деревья попали в поле зрения. <b>Время их отрисовки он пока может только оценить.</b> Сравни прогноз с замерами двух GPU.</p>
      <div className="dg-steps" role="group" aria-label="Этапы прогноза">
        {phases.map((label,i)=><button key={label} aria-pressed={i===step} onClick={()=>jump(i)}><span>{i+1}</span>{label}</button>)}
      </div>
      <div className="uv-settings">
        <strong>Открылось полос</strong>
        <div className="sg-choices" role="group" aria-label="Сколько полос открылось после поворота">
          {turns.map(n=><button key={n} aria-pressed={n===turn} onClick={()=>{jump(step);choose(n)}}>{n===strips?'Весь кадр':n+' из '+strips}</button>)}
        </div>
        <label><input type="checkbox" checked={layers} onChange={e=>{jump(Math.max(step,2));toggle(e.target.checked)}}/>Дополнительные слои листвы</label>
      </div>
      <UnseenView step={step} run={run}/>
      <Decision step={step} run={run}/>
      <div className="uv-next">
        <button className="primary" onClick={()=>jump((step+1)%phases.length)}>
          {step===3?<><RotateCcw size={16}/>К повороту</>:<>{['Рассчитать прогноз','Получить замеры','Перераспределить'][step]}<ArrowRight size={16}/></>}
        </button>
        <span>Цифры под сценой — единицы работы. За 1 мс GPU 1 выполняет 4 единицы, GPU 2 — 2.</span>
      </div>
    </>}</FramePlayer>
    <Comparison run={run}/>
    <section className="card sg-part">
      <h2><Cpu/>Что доступно движку до запуска GPU?</h2>
      <p><b>Данные мира.</b> Для уже загруженных чанков CPU знает границы геометрии и материалы. Он может проверить, какие объекты попадают в поле зрения, и оценить, сколько места они займут на экране. Затраты на похожие объекты можно взять из предыдущих замеров. Видимость за другими объектами и число перекрывающихся поверхностей пока известны лишь приблизительно.</p>
      <p><b>История с проверкой.</b> Старый замер полезен, если на новом экране удалось найти ту же поверхность. Даже внутри общей части кадров из-за стены может открыться новый объект. При резком повороте сомнительные совпадения лучше отбросить.</p>
      <p><b>Запасной вариант.</b> Если нет ни совпадения, ни подходящей оценки объекта, можно начать со средней стоимости похожих участков или долей по скорости карт. После завершения работы GPU движок проверяет ошибку. Пока замеры не готовы, уже отправленные кадры используют прежний прогноз.</p>
      <details>
        <summary>Как устроен опыт и что делает MGPU-SFR?</summary>
        <p>Сцена сдвигается на целое число полос. В модели дальний фон стоит 1 единицу, маяк — 3, лес — 4 или 8. У карт одинаковые данные сцены. Таймеры отдельных полос доступны к следующему кадру, время передачи и сборки опущено.</p>
        <p>В MGPU-SFR замеры охватывают списки команд двух карт. Они показывают длительность работы каждой GPU в целом. Для такой подробной оценки понадобились бы дополнительные замеры по участкам или проходам. В проекте при сборе статистики доли перебирают, прогноз по объектам показан только в уроке.</p>
        <div className="dc-sources"><Source label="Метки GPU" lines="1400-L1428"/><Source label="Перебор долей" lines="770-L792"/></div>
      </details>
      <a className="textlink sg-more" href="#dual-gpu/assist">Может ли GPU 1 помочь GPU 2 ещё в этом кадре?<ArrowRight size={16}/></a>
      <a className="textlink sg-more" href="#dual-gpu/moving-load">Сравнить с поворотом, когда лес уже был виден<ArrowRight size={16}/></a>
    </section>
  </div>
}
