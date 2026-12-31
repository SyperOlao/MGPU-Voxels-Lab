import {useState} from 'react'
import {ArrowRight,ChevronRight,Clock3,Cpu,ExternalLink,Pause,Play,RotateCcw,Timer} from 'lucide-react'
import {Panorama} from './dualUnseenView'
import {useAutoStep} from './stepMotion'
import {Source} from './sfrSource'
import {
  assistPlan,decision,dispatch,helperMs,modes,taskState,tileMs,withoutHelp,
  type AssistPlan,type Mode
} from './dualAssistModel'
import './dualAssist.css'

const ms=(n:number)=>n.toLocaleString('ru-RU')+'\u00a0мс'
const pos=(n:number)=>100*n/withoutHelp+'%'
const status={reserved:'У CPU',queued:'В очереди',rendering:'Рисует',copying:'Передача',ready:'Готово'}
type Moment={plan:AssistPlan,time:number}

function Tiles({plan,time}:Moment){
  const {mode,tasks}=plan
  const whole=mode==='whole'
  return <div className="ha-stage">
    <div className="ha-view">
      <div className="ha-picture">
        <Panorama turn={4} layers/>
        <div className="ha-region" data-ready={time>=decision}>GPU 1 · 1–10</div>
        <div className="ha-edge" data-whole={whole} aria-hidden="true">
          {tasks.map(t=><span key={t.name} data-state={taskState(t,time)} data-gpu={t.gpu}>{t.name}</span>)}
        </div>
      </div>
      <p>Полосы 1–10 · {time>=decision?'GPU 1 закончила':'GPU 1 рисует'}</p>
    </div>
    <ChevronRight className="ha-zoom" aria-hidden="true"/>
    <div className="ha-detail">
      <div className="ha-tiles" data-whole={whole}>
        {tasks.map(t=>{
          const state=taskState(t,time)
          return <div key={t.name} data-state={state} data-gpu={t.gpu}>
            <strong>{t.name}</strong>
            <span>{status[state]}{state!=='reserved'&&' · GPU '+t.gpu}</span>
          </div>
        })}
      </div>
      <p>{whole?'Две целые полосы':'Полосы 11 и 12 · верх А, низ Б'}</p>
    </div>
  </div>
}

function Timeline({plan,time}:Moment){
  const {tasks,help,submitted,drawn,available,finish,mode}=plan
  const block=(from:number,to:number,kind:string,label='')=>to>from&&
    <span key={from} className={'ha-'+kind} style={{left:pos(from),width:pos(to-from)}}>{label&&<b>{label}</b>}</span>
  return <div className="ha-chart">
    <div className="ha-axis" aria-hidden="true">
      {[0,2,4,6,8].map(t=><span key={t} style={{left:pos(t)}}>{t}</span>)}
    </div>
    <strong>GPU 1</strong>
    <div className="ha-lane">
      {block(0,decision,'draw1','1–10')}
      {mode==='reserve'&&block(decision,submitted,'dispatch')}
      {help?<>{block(submitted,drawn,'draw1','12Б')}{block(drawn,available,'copy')}</>:
        block(mode==='reserve'?submitted:decision,finish,'wait')}
    </div>
    <strong>GPU 2</strong>
    <div className="ha-lane">
      {tasks.filter(t=>t.gpu===2).map(t=>block(t.start,t.end,'draw2',t.name))}
      {help&&block(plan.otherDone,finish,'wait')}
    </div>
    <div className="ha-overlay" aria-hidden="true">
      <div style={{left:pos(time)}}/>
      <i style={{left:pos(time)}}/>
    </div>
  </div>
}

function Explain({plan,time}:Moment){
  const {mode,help,submitted,drawn,finish,copyMs}=plan
  if(time<decision)return <>Обе карты работают. CPU ожидал, что GPU 2 закончит за 4 мс. {time>=4?'К этому моменту она успела нарисовать только полосу 11.':'В лесу оказалось больше слоёв листвы, чем он предполагал.'}</>
  if(time>=finish)return <><b>Можно собирать этот кадр.</b> {help?
    'Результат 12Б доступен GPU 2. Сборка начинается на '+ms(withoutHelp-finish)+' раньше.':
    'GPU 2 сама закончила полосу 12. Сборка начинается через '+ms(withoutHelp)+' от старта.'}</>
  if(mode==='whole')return <><b>Полоса 12 уже в работе.</b> GPU 2 начала её на отметке 4 мс. CPU не может отрезать половину уже запущенной отрисовки и перенести её на GPU 1.</>
  if(mode==='queued')return <><b>Задание 12Б уже отправлено.</b> {time<6?'GPU 2 пока рисует 12А, но 12Б уже стоит в её очереди.':'GPU 2 уже рисует 12Б.'} Повторная отправка на GPU 1 не отменит исходную работу.</>
  if(!help)return <><b>CPU оставляет 12Б на GPU 2.</b> При передаче за {ms(copyMs)} помощь дала бы результат через {ms(plan.withHelp)} от старта. Быстрее начать сборку не получится.</>
  if(time<submitted)return <><b>GPU 1 свободна. CPU может поручить ей 12Б.</b> GPU 2 уже рисует 12А. Нижняя половина ещё у CPU, поэтому её можно отдать первой карте без дублирования.</>
  if(time<drawn)return <><b>GPU 1 рисует 12Б.</b> CPU исключил этот участок из заданий GPU 2 и отправил отдельный список команд на GPU 1. {time<plan.otherDone?'Карты параллельно рисуют разные половины полосы 12.':'GPU 2 закончила 12А и ждёт результат.'}</>
  return <><b>GPU 1 передаёт цвет.</b> GPU 2 ждёт сигнала о готовности 12Б в общей памяти. До него начинать сборку рано.</>
}

function Cost({plan,change}:{plan:AssistPlan,change:(cost:number)=>void}){
  const {copyMs,withHelp,mode}=plan
  return <section className="card sg-part">
    <h2><Timer/>Когда помощь экономит время?</h2>
    <p>В режиме «Резерв у CPU» карта 2 заканчивает 12А на отметке {ms(plan.otherDone)}. Одна она потратила бы ещё {ms(tileMs)} на 12Б. GPU 1 рисует такой же участок вдвое быстрее, но ей нужно получить задание и передать результат.</p>
    <label className="dc-slider">Передача 12Б на GPU 2
      <input type="range" min="0" max="3" step="0.25" value={copyMs} aria-label="Время передачи участка 12Б"
        aria-valuetext={ms(copyMs)} onChange={e=>change(+e.target.value)}/>
      <b>{ms(copyMs)}</b>
    </label>
    <div className="ha-calc">
      <div><span>GPU 1 свободна</span><strong>{ms(decision)}</strong></div>
      <div><span>Решение и отправка</span><strong>+ {ms(dispatch)}</strong></div>
      <div><span>Рисование 12Б</span><strong>+ {ms(helperMs)}</strong></div>
      <div><span>Передача цвета</span><strong>+ {ms(copyMs)}</strong></div>
    </div>
    <div className="sg-hint" aria-live="polite"><p><b>С помощью — {ms(withHelp)}. Без неё — {ms(withoutHelp)}.</b>{' '}
      {withHelp<withoutHelp?'В режиме с резервом CPU поручает 12Б первой карте. Выигрыш — '+ms(withoutHelp-withHelp)+'.':
        withHelp===withoutHelp?'Время совпало. CPU оставляет 12Б на второй карте.':
        'Сборка задержалась бы на '+ms(withHelp-withoutHelp)+'. CPU оставляет 12Б на второй карте.'}</p></div>
    <p>Сборка ждёт обе карты. GPU 2 закончит свою часть через {ms(plan.otherDone)} от старта, а GPU 1 дорисует 12Б через {ms(plan.drawn)}. Чтобы выиграть время, передача должна занять меньше {ms(withoutHelp-plan.drawn)}.</p>
    {mode!=='reserve'&&<p>На шкале выше сейчас показан другой способ выдачи заданий. Передвинь ползунок, чтобы перейти в режим «Резерв у CPU».</p>}
  </section>
}

export function DualAssistLesson(){
  const [mode,choose]=useState<Mode>('reserve'),[cost,setCost]=useState(.25)
  const [time,seek]=useState(decision),[running,play]=useState(false)
  const plan=assistPlan(mode,cost)
  const {finish,help}=plan
  const auto=useAutoStep(running,time,finish,175,()=>seek(time+.25),()=>play(false))
  const jump=(t:number)=>{play(false);seek(t)}
  const reset=(m:Mode)=>{choose(m);jump(decision)}
  return <div className="sg-lesson dg-lesson ha-lesson">
    <section className="card">
      <div className="sg-bar"><h2><Clock3/>Может ли свободная GPU помочь в этом же кадре?</h2></div>
      <div className="ha-intro">
        <p><b>Да, если у CPU осталось независимое задание, которое он ещё не отправил.</b> В кадре с густой листвой CPU ожидал, что GPU 2 справится за 4 мс. Прошло 5 мс. GPU 1 уже свободна, а второй карте без помощи нужно ещё 3 мс.</p>
        <div className="sg-choices" role="group" aria-label="Как CPU выдаёт задания">
          {modes.map(m=><button key={m.id} aria-pressed={mode===m.id} onClick={()=>reset(m.id)}>{m.name}</button>)}
        </div>
      </div>
      <div {...auto}>
        <Tiles plan={plan} time={time}/>
        <div className="ha-player">
          <div className="ha-transport">
            <button className="primary" onClick={()=>{if(time===finish)seek(0);play(!running)}}>
              {running?<Pause size={15}/>:<Play size={15}/>}{running?'Пауза':time===finish?'Повторить':time===decision?(help?'Отдать 12Б GPU 1':'Дождаться GPU 2'):'Продолжить'}
            </button>
            <button className="secondary" onClick={()=>jump(0)}><RotateCcw size={15}/>К началу</button>
            <button className="secondary" onClick={()=>jump(decision)}>К решению</button>
            <button className="secondary" onClick={()=>jump(finish)}>Результат</button>
            <strong>{ms(time)} из {ms(finish)}</strong>
          </div>
          <Timeline plan={plan} time={time}/>
          <div className="ha-scrub"><input type="range" min="0" max={finish} step="0.25" value={time} aria-label="Время от начала кадра"
            style={{width:'calc('+pos(finish)+' + 16px)'}} aria-valuetext={ms(time)} onChange={e=>jump(+e.target.value)}/></div>
          <div className="dg-legend">
            <span><i className="ha-draw1"/>GPU 1</span><span><i className="ha-draw2"/>GPU 2</span>
            {mode==='reserve'&&<span><i className="ha-dispatch"/>Отправка CPU</span>}
            {help&&<span><i className="ha-copy"/>Передача</span>}
            <span><i className="ha-wait"/>Ожидание</span>
          </div>
          <div className="sg-hint" aria-live={running?'off':'polite'}><p><Explain plan={plan} time={time}/></p></div>
          <p>Сравни три режима на отметке 5 мс. Где находится 12Б, когда освободилась GPU 1? Справа от указателя виден план до начала сборки.</p>
        </div>
      </div>
    </section>
    <Cost plan={plan} change={value=>{setCost(value);reset('reserve')}}/>
    <section className="card sg-part">
      <h2><Cpu/>Как движок организует помощь?</h2>
      <p><b>До рендера.</b> CPU делит работу на независимые участки. Обе карты получают доступ к геометрии, текстурам и данным камеры этого кадра. Для эффектов, читающих соседние пиксели, могут понадобиться края с запасом или отдельный проход после сборки.</p>
      <p><b>Во время кадра.</b> Чтобы узнать о задержке до конца кадра, движок ставит метки времени и сигналы завершения (fence) после отдельных участков. CPU видит, что GPU 1 свободна, а GPU 2 потратила на полосу 11 уже 4 мс вместо ожидаемых 2 мс. Если похожая полоса 12 займёт столько же, то на отметке 5 мс останется ещё 3 мс работы. CPU сравнивает два варианта для 12Б и отправляет задание ровно одной карте.</p>
      <p><b>Перед сборкой.</b> GPU 1 пишет дополнительный участок в общий ресурс и подаёт сигнал. GPU 2 ждёт этот сигнал перед чтением, добавляет 12Б к готовым частям и выводит кадр. Если свободных заданий нет, CPU использует замеры при планировании следующих кадров.</p>
      <details>
        <summary>Как это соотносится с MGPU-SFR и DirectX 12?</summary>
        <p>В MGPU-SFR обе карты получают подготовленные списки команд. После сигнала первой карты вторая собирает результат. В этом пути нет резерва для перераспределения внутри кадра. Обычная отправка списка в очередь DirectX 12 не даёт CPU возможности забрать отдельную команду из этого списка и перенести её в очередь другой карты.</p>
        <p>Время в опыте условное. Половины полос одинаковы по стоимости. Учтены дополнительные затраты на выдачу задания и обмен. Общие для вариантов затраты на подготовку, обычную передачу полос 1–10 и финальную сборку опущены. В реальном движке дробление на слишком мелкие участки тоже может замедлить кадр.</p>
        <div className="dc-sources">
          <Source label="Отправка и сборка в MGPU-SFR" lines="1430-L1448"/>
          <a className="textlink" target="_blank" rel="noreferrer" href="https://learn.microsoft.com/en-us/windows/win32/api/d3d12/nf-d3d12-id3d12commandqueue-executecommandlists">ExecuteCommandLists<ExternalLink size={14}/></a>
          <a className="textlink" target="_blank" rel="noreferrer" href="https://learn.microsoft.com/en-us/windows/win32/api/d3d12/nf-d3d12-id3d12commandqueue-signal">Signal<ExternalLink size={14}/></a>
        </div>
      </details>
      <a className="textlink sg-more" href="#dual-gpu/reserve">Сколько задач оставить в резерве у CPU?<ArrowRight size={16}/></a>
      <a className="textlink sg-more" href="#dual-gpu/unseen">Откуда взялась ошибка прогноза<ArrowRight size={16}/></a>
    </section>
  </div>
}
