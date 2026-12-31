import {useState} from 'react'
import {ArrowRight,Calculator,Cpu,ExternalLink,Layers,Pause,Play,RotateCcw} from 'lucide-react'
import {strips} from './dualBalanceModel'
import {Panorama} from './dualUnseenView'
import {useAutoStep} from './stepMotion'
import {Source} from './sfrSource'
import {
  reportMs,reserveLimit,reservePlan,reserveTrials,stripAt,
  type Delayed,type Lane,type ReservePlan
} from './dualReserveModel'
import './dualReserve.css'

const ms=(n:number)=>n+'\u00a0мс'
type Moment={plan:ReservePlan,time:number}

function Frame({plan,time}:Moment){
  const cells=Array.from({length:strips},(_,i)=>stripAt(plan,i,time))
  const count=(gpu:number)=>cells.filter(c=>c.gpu===gpu).length
  return <div className="rv-frame">
    <div className="rv-scene" data-flip={plan.delayed===1} aria-hidden="true">
      <Panorama turn={4} layers={plan.delayed!==0}/>
      <div className="rv-strips">
        {cells.map(({gpu,state},i)=><span key={i} data-gpu={gpu} data-state={state}><b>{i+1}</b></span>)}
      </div>
    </div>
    <div className="rv-owners">
      <span><i className="dg-draw1"/>GPU 1 · {count(1)}</span>
      <span><i className="rv-stock"/>У CPU · {count(0)}</span>
      <span><i className="dg-draw2"/>GPU 2 · {count(2)}</span>
    </div>
  </div>
}

function Schedule({plan,time}:Moment){
  const {a,b,arrival,reserve,finish}=plan
  const scale=Math.max(12,Math.ceil(finish/2)*2)
  const width=(t:number)=>100*t/scale+'%'
  const lane=(row:Lane,gpu:number)=>{
    const jobs=(n:number,later=false)=>Array.from({length:n},(_,i)=>
      <i key={i} className={'dg-draw'+gpu} data-later={later} style={{width:width(row.cost)}}/>)
    return <div className="rv-line">
      <strong>GPU {gpu}</strong>
      <div className="rv-track">
        {row.extra>0&&<i className="rv-extra" style={{width:width(row.extra)}}/>}
        {jobs(row.initial)}
        {row.gap>0&&<i className="rv-gap" style={{width:width(row.gap)}}/>}
        {jobs(row.assigned,true)}
        {row.finish<finish&&<i className="dg-wait" style={{width:width(finish-row.finish)}}/>}
        {reserve>0&&<span className="rv-arrival" style={{left:width(arrival)}}/>}
        <span className="rv-now" style={{left:width(time)}}/>
      </div>
      <b>{ms(row.finish)}</b>
    </div>
  }
  return <div className="rv-schedule">
    <div className="rv-line" aria-hidden="true">
      <div className="rv-axis">{Array.from({length:scale/2+1},(_,i)=><span key={i}>{2*i}</span>)}</div>
    </div>
    {lane(a,1)}
    {lane(b,2)}
    <div className="dg-legend">
      {plan.delayed!==0&&<span><i className="rv-extra"/>Листва · {ms(reportMs)}</span>}
      {reserve>0&&<span><i className="rv-stock"/>Из резерва · выдача в {ms(arrival)}</span>}
      <span><i className="rv-gap"/>Ждёт CPU</span>
      <span><i className="dg-wait"/>Ждёт другую GPU</span>
    </div>
  </div>
}

function Commentary({plan,time}:Moment){
  const {a,b,reserve,arrival,delayed,finish}=plan
  if(time===finish)return <><b>Все 12 участков готовы.</b> GPU 1 нарисовала {a.initial+a.assigned}, GPU 2 — {b.initial+b.assigned}. Можно начинать сборку.</>
  if(time<reportMs)return <><b>Стартовые очереди.</b> У GPU 1 есть {ms(a.initial*a.cost)} обычной работы, у GPU 2 — {ms(b.initial*b.cost)}. {reserve?'Золотые полосы пока у CPU.':'Все участки уже назначены.'}</>
  if(!reserve)return <><b>Резерв пуст.</b> {delayed?'CPU заметил задержку, но уже отправил все команды. Перенести участок на свободную карту в этом кадре не получится.':'Прогноз совпал с замерами. Обе карты закончат одновременно.'}</>
  if(time<arrival)return <><b>{delayed?'GPU '+delayed+' потратила 3 мс на листву.':'Карты идут по плану.'}</b> Конец первой порции у GPU 1 — {ms(a.end)}, у GPU 2 — {ms(b.end)}. CPU готовит вторую порцию к {ms(arrival)}.</>
  return <><b>CPU выдал резерв.</b> GPU 1 получила ещё {a.assigned}, GPU 2 — {b.assigned}. Золотая отметка под полосами времени показывает, где карты выполняют эти задачи.</>
}

function Outcome({plan}:{plan:ReservePlan}){
  const {a,b,arrival,delayed,finish,idle,reserve}=plan
  const baseline=reservePlan(arrival,delayed,0).finish
  const difference=baseline-finish
  const wait=Math.abs(a.finish-b.finish)
  return <div className="rv-outcome" aria-live="polite">
    <p><b>До сборки — {ms(finish)}.</b>{' '}
      {reserve>0&&<>Без резерва — {ms(baseline)}. {difference>0?'Выигрыш — '+ms(difference)+'.':difference<0?'Потеря — '+ms(-difference)+'.':'Время совпало.'} </>}
      {idle===0&&'Обе карты заняты от старта до конца.'}
      {a.gap>0&&'GPU 1 ждёт команды CPU '+ms(a.gap)+'. '}
      {b.gap>0&&'GPU 2 ждёт команды CPU '+ms(b.gap)+'. '}
      {wait>0&&'GPU '+(a.finish<b.finish?1:2)+' ждёт напарницу '+ms(wait)+' перед сборкой.'}
    </p>
  </div>
}

function Budget({plan}:{plan:ReservePlan}){
  const {arrival,a,b,reserve}=plan
  const {first,second,limit}=reserveLimit(arrival)
  return <section className="card sg-part">
    <h2><Calculator/>Как CPU получил этот запас?</h2>
    <p>Первые замеры поступят через {ms(reportMs)}. Ещё {ms(arrival-reportMs)} отведено на решение и отправку команд. Значит, каждой карте на старте нужно дать работу хотя бы на <b>{ms(arrival)}</b>.</p>
    <div className="rv-math">
      <div><span>GPU 1 · 1 мс на участок</span><strong>{arrival} ÷ 1 = {first}</strong></div>
      <div><span>GPU 2 · 2 мс на участок</span><strong>{arrival} ÷ 2 = {(arrival/2).toLocaleString('ru-RU')}{arrival%2!==0&&' → '+second}</strong></div>
      <div><span>Можно оставить у CPU</span><strong>12 − {first} − {second} = {limit}</strong></div>
    </div>
    <p>Число участков округляем вверх. {arrival%2!==0&&<>Если дать второй карте только {second-1}, она справится за {ms((second-1)*2)} и может остаться без работы на 1 мс. </>}
      {limit>0?<>При обычной скорости обеих карт верхняя граница резерва — <b>{limit} из 12</b>.</>:'Без задержек к моменту новой выдачи карты успеют нарисовать все 12 участков. Чтобы оставить запас, CPU нужно отправить команды раньше.'}</p>
    <div className="sg-hint"><p><b>Твой резерв — {reserve} из 12.</b>{' '}
      {reserve>limit?'При обычной скорости задач до новой выдачи может не хватить. Дополнительная работа с листвой иногда скрывает эту паузу.':
        reserve<limit?'Очереди заполнены с запасом. CPU мог оставить больше участков для перераспределения.':
        'В начальных очередях ровно столько участков, сколько нужно до следующей выдачи.'}
      {reserve>0&&<> После замера CPU проверяет все способы раздать оставшиеся участки. В этом кадре он добавляет GPU 1 ещё <b>{a.assigned}</b>, GPU 2 — <b>{b.assigned}</b>. Так обе части будут готовы к {ms(plan.finish)}.</>}</p></div>
    <details>
      <summary>Как сравнить варианты раздачи вручную?</summary>
      <p>В начале CPU отдаёт первой карте примерно две трети назначенных участков, остальные — второй. Карта сможет начать новую порцию, когда закончит свою очередь и получит команды от CPU. Поэтому к более позднему из этих двух моментов прибавь время новых задач. Если их нет, достаточно времени окончания первой порции.</p>
      <p>Для каждого варианта CPU сравнивает время готовности двух карт. Выбирает тот, где последняя карта закончит раньше всего. При равенстве предпочитает меньшую сумму пауз. Поменяй резерв и проверь, почему условие «достаточно задач до выдачи» само по себе ещё не гарантирует одновременного финиша.</p>
    </details>
  </section>
}

function Scenarios({plan,pick}:{plan:ReservePlan,pick:(n:number)=>void}){
  const {arrival,reserve}=plan
  const trials=reserveTrials(arrival)
  const safe=trials.filter(t=>t.balanced===3)
  return <section className="card sg-part">
    <h2><Layers/>Какой запас выручит обе карты?</h2>
    <p>До старта CPU ещё не знает, какая карта отстанет. Он может проверить на прошлых замерах несколько вариантов ошибки. Без задержки карты заканчивают вместе при распределении <b>8 и 4</b>. Если листва задержит GPU 1, нужно <b>7 и 5</b>. Если задержит GPU 2 — <b>9 и 3</b>.</p>
    <p>Чтобы сохранить все три варианта, до замера первой карте можно назначить максимум 7 участков, второй — 3. Значит, нужен резерв хотя бы <b>12 − 7 − 3 = 2</b>. Теперь проверим, хватит ли при этом работы до выдачи в {ms(arrival)}.</p>
    <div className="rv-trials" role="group" aria-label="Число участков в резерве и число случаев без простоя">
      {trials.map(({reserve:n,balanced})=><button key={n} aria-pressed={reserve===n}
        aria-label={'Резерв '+n+', без простоя в '+balanced+' из 3 случаев'}
        data-safe={balanced===3} onClick={()=>pick(n)}>
        <strong>{n}</strong><span>{balanced} / 3</span>
      </button>)}
    </div>
    <p className="rv-caption">Сверху — размер резерва. Снизу — в скольких случаях из трёх обе карты работали без пауз. Выбери число, чтобы проверить его на шкале выше.</p>
    <div className="sg-hint" aria-live="polite"><p>
      <b>Сейчас без пауз — {trials[reserve].balanced} из 3.</b>{' '}
      {safe.length?<>При выдаче в {ms(arrival)} все три случая проходят без пауз с резервом от {safe[0].reserve} до {safe[safe.length-1].reserve}. Режим «Авто» выбирает верхнюю границу, чтобы сохранить больше свободы для перераспределения.</>:
        <>Запас для подстраховки больше, чем позволяют очереди. При такой поздней выдаче ни одно число не спасает от простоя во всех трёх случаях. Попробуй передать команды к 6 мс.</>}
    </p></div>
  </section>
}

export function DualReserveLesson(){
  const [arrival,setArrival]=useState(6)
  const [manual,setManual]=useState<number|null>(null)
  const [delayed,setDelayed]=useState<Delayed>(2)
  const [time,seek]=useState(0),[running,play]=useState(false)
  const {limit}=reserveLimit(arrival)
  const plan=reservePlan(arrival,delayed,manual??limit)
  const {finish,reserve}=plan
  const auto=useAutoStep(running,time,finish,240,()=>seek(time+1),()=>play(false))
  const jump=(t:number)=>{play(false);seek(t)}
  const pick=(value:number|null)=>{setManual(value);jump(0)}
  return <div className="sg-lesson dg-lesson rv-lesson">
    <section className="card">
      <div className="sg-bar"><h2><Layers/>Сколько задач оставить в резерве у CPU?</h2></div>
      <p className="rv-lead"><b>Обеим картам должно хватить работы до следующей выдачи.</b> Остальные участки можно пока оставить у CPU. Разделим кадр на 12 задач. GPU 1 рисует участок за 1 мс, GPU 2 — за 2 мс.</p>
      <div className="rv-board">
        <Frame plan={plan} time={time}/>
        <div className="rv-settings">
          <label className="dc-slider">Вторая выдача
            <input type="range" min="4" max="8" value={arrival} aria-label="Когда поступят новые команды" aria-valuetext={ms(arrival)}
              onChange={e=>{setArrival(+e.target.value);jump(0)}}/><b>{ms(arrival)}</b>
          </label>
          <label className="dc-slider">Резерв у CPU
            <input type="range" min="0" max={strips-2} value={reserve} aria-label="Участков в резерве CPU" aria-valuetext={reserve+' из 12'}
              onChange={e=>pick(+e.target.value)}/><b>{reserve} из 12</b>
          </label>
          <div className="sg-choices rv-presets" role="group" aria-label="Выбрать резерв">
            <button aria-pressed={manual===null} onClick={()=>pick(null)}>Авто · {limit}</button>
            <button aria-pressed={manual===0} onClick={()=>pick(0)}>Без резерва</button>
            <button aria-pressed={manual===limit+3} onClick={()=>pick(limit+3)}>Избыток · {limit+3}</button>
          </div>
          <div className="sg-choices rv-delay" role="group" aria-label="Дополнительная работа в начале кадра">
            {(['Без задержки','Листва на GPU 1','Листва на GPU 2'] as const).map((label,i)=>
              <button key={i} aria-pressed={delayed===i} onClick={()=>{setDelayed(i as Delayed);jump(0)}}>{label}</button>)}
          </div>
        </div>
      </div>
      <div className="rv-player" {...auto}>
        <div className="rv-controls">
          <button className="primary" onClick={()=>{if(time===finish)seek(0);play(!running)}}>
            {running?<Pause size={15}/>:<Play size={15}/>}{running?'Пауза':time===finish?'Повторить':time?'Продолжить':'Запустить кадр'}
          </button>
          <button className="secondary" onClick={()=>jump(0)}><RotateCcw size={15}/>К началу</button>
          <button className="secondary" onClick={()=>jump(reportMs)}>Замер CPU</button>
          <button className="secondary" disabled={!reserve} onClick={()=>jump(arrival)}>Выдача</button>
          <button className="secondary" onClick={()=>jump(finish)}>Результат</button>
          <strong>{ms(time)} из {ms(finish)}</strong>
        </div>
        <Schedule plan={plan} time={time}/>
        <div className="sg-hint" aria-live={running?'off':'polite'}><p><Commentary plan={plan} time={time}/></p></div>
        <Outcome plan={plan}/>
      </div>
    </section>
    <Budget plan={plan}/>
    <Scenarios plan={plan} pick={pick}/>
    <section className="card sg-part">
      <h2><Cpu/>Как сохранить запас, пока обе карты рисуют?</h2>
      <p><b>Оценивать время в очереди.</b> Движок по меткам времени GPU измеряет, сколько занимали похожие участки. По сигналам завершения (fence) он отслеживает готовые порции. Две задачи с густой листвой могут занять больше времени, чем пять участков неба.</p>
      <p><b>Измерять задержку выдачи.</b> В прошлых кадрах CPU отмечает, когда получил данные о готовых участках и как долго готовил и отправлял следующие команды. Если выдача обычно занимает 1 мс, но иногда растягивается до 2 мс, для расчёта можно взять 2 мс. Это уменьшит резерв, зато защитит от такой задержки.</p>
      <p><b>Пополнять очередь заранее.</b> Если в очереди осталось 2 мс работы, а выдача может занять 2 мс, CPU уже пора готовить следующую порцию. Такую проверку можно повторять несколько раз за кадр отдельно для каждой карты.</p>
      <p><b>Проверять причину простоя.</b> Если карта часто ждёт CPU, нужно раньше отправлять работу или давать больше сразу. Если она заканчивает задолго до другой карты, а резерв уже пуст, стоит пересмотреть доли и оставить больше независимых задач для позднего назначения. Полностью исключить простой при любом повороте камеры нельзя.</p>
      <details>
        <summary>Что упрощено в этом опыте?</summary>
        <p>Это пример алгоритма движка для двух порций работ в одном кадре. Стоимость каждой полосы постоянна. Листва добавляет одной карте отдельный проход на 3 мс в начале кадра. Обеим картам доступны данные сцены. Обмен результатами и сборка опущены. В настоящем рендере затраты на передачу тоже влияют на выбор карты.</p>
        <p>В MGPU-SFR используются заранее подготовленные списки команд. Резерв и расчёт порций показаны только в учебной модели.</p>
        <div className="dc-sources">
          <Source label="Выдача команд в MGPU-SFR" lines="1430-L1448"/>
          <a className="textlink" target="_blank" rel="noreferrer" href="https://learn.microsoft.com/en-us/windows/win32/direct3d12/timing">Метки времени GPU<ExternalLink size={14}/></a>
          <a className="textlink" target="_blank" rel="noreferrer" href="https://learn.microsoft.com/en-us/windows/win32/api/d3d12/nf-d3d12-id3d12fence-getcompletedvalue">GetCompletedValue<ExternalLink size={14}/></a>
        </div>
      </details>
      <a className="textlink sg-more" href="#dual-gpu/assist">Когда передача участка окупается<ArrowRight size={16}/></a>
    </section>
  </div>
}
