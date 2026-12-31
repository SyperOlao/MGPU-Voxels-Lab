import {ArrowRight,Cpu,GitFork} from 'lucide-react'
import {Source} from './sfrSource'
import {FramePlayer} from './framePlayer'
import {GraphicsCard,Landscape,Processor} from './singleGpuArt'
import {shares} from './dualGpuModel'
import {dualCpuPlan,queueMoment,queueStages,type DualCpuPlan} from './dualCpuModel'
import './dualCpu.css'

const ms=(ticks:number)=>(ticks/10).toLocaleString('ru-RU')+' мс'
type Controls={plan:DualCpuPlan,change:(share:number)=>void}

function Assignments({plan,change}:Controls){
  const {share,left,right,width,height}=plan.split
  return <section className="card">
    <div className="sg-bar"><h2><GitFork/>Как CPU распределяет кадр между двумя GPU?</h2></div>
    <p className="cq-lead">В примере <b>MGPU-SFR</b> процессор (CPU) передаёт обеим видеокартам одинаковые параметры камеры, света и объектов. Затем он решает, какую часть кадра взять с каждой карты, и записывает для них отдельные списки команд.</p>
    <div className="cq-plan">
      <div className="cq-host">
        <Processor/>
        <h3>CPU · Кадр 12</h3>
        <span>{width} × {height} пикселей</span>
        <label>Доля GPU 1 <b>{share}%</b>
          <input type="range" min={shares[0]} max={shares.at(-1)} step="5" value={share}
            aria-label="Доля кадра для GPU 1" aria-valuetext={share+'%'} onChange={e=>change(+e.target.value)}/>
        </label>
      </div>
      <svg className="cq-branch" viewBox="0 0 100 200" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 100H40V48H95M82 42L95 48L82 54" stroke="var(--blue)"/>
        <path d="M0 100H40V152H95M82 146L95 152L82 158" stroke="var(--success)"/>
      </svg>
      {[1,2].map(n=>{
        const first=n===1
        const clipPath=first?'inset(0 '+(100-share)+'% 0 0)':'inset(0 0 0 '+share+'%)'
        return <div key={n} className={'cq-job '+(first?'dg-one':'dg-two')}>
          <GraphicsCard/>
          <div>
            <h3>GPU {n} · {first?share:100-share}%</h3>
            <strong>Столбцы {first?'0–'+(left-1):left+'–'+(width-1)}</strong>
            <p>{first?'Копирует левую часть в общий буфер.':'Пишет правую часть в буфер окна.'}</p>
          </div>
          <div className="cq-preview" aria-hidden="true">
            <div className="dg-picture"><div style={{clipPath}}><Landscape frame={2}/></div></div>
          </div>
        </div>
      })}
    </div>
    <div className="dg-intro">
      <p aria-live="polite"><b>Передвинь границу ползунком.</b> Сейчас GPU 1 отдаёт {left} столбцов, GPU 2 оставляет {right}. Для сборки CPU записывает третий список команд. Его выполнит GPU 2, к которой подключён монитор.</p>
      <p>Обе карты сначала рисуют сцену целиком. Граница ограничивает вывод цвета. Даже при делении 50 на 50 каждая карта рассчитывает тени для всей сцены.</p>
      <details>
        <summary>Откуда CPU знает, какую долю дать каждой карте?</summary>
        <p>Долю задаёт программа. При сборе статистики MGPU-SFR уменьшает долю первой карты на 5 процентных пунктов за шаг и записывает результаты. По ним можно сравнить время кадра при разных границах. Здесь ты меняешь долю ползунком. Учитывай и время передачи цвета.</p>
        <p>CPU рассчитывает прямоугольники по доле <code>percentOfUsePrimeDevice</code> и ширине окна. Команда <code>SetScissorRects</code> ограничивает вывод каждой карты её прямоугольником. На схеме опущена узкая полоса на стыке областей.</p>
        <div className="dc-sources">
          <Source label="Перебор долей" lines="772-L792"/>
          <Source label="Расчёт границы" lines="1463-L1494"/>
          <Source label="Область вывода" lines="1283-L1293"/>
          <Source label="Два списка рисования" lines="1400-L1428"/>
        </div>
      </details>
      <a className="textlink sg-more" href="#dual-gpu/balance">Как CPU подбирает доли для GPU разной мощности<ArrowRight size={16}/></a>
    </div>
  </section>
}

function Timeline({plan,step}:{plan:DualCpuPlan,step:number}){
  const {submit,waitStart,leftDraw,sharedReady,rightDraw,assemble,finish}=plan
  const state=queueMoment(plan,step)
  const pos=(n:number)=>100*n/finish+'%'
  const bar=(kind:string,start:number,end:number,title:string)=>end>start&&
    <i className={'cq-'+kind} style={{left:pos(start),width:pos(end-start)}} title={title+' · '+ms(start)+' – '+ms(end)}/>
  return <div className="cq-time">
    <div className="cq-chart" role="img" aria-label={`Сейчас ${ms(state.now)}. CPU ждёт GPU 2 с ${ms(waitStart)} до ${ms(rightDraw)}. GPU 1 передаёт цвет к ${ms(sharedReady)}. Сборка с ${ms(assemble)} до ${ms(finish)}.`}>
      <div className="cq-names"><b>CPU</b><b>GPU 1</b><b>GPU 2</b></div>
      <div className="cq-lanes">
        <div>
          {bar('hostWork',0,submit,'Подготовка двух списков')}
          {bar('hostWork',submit,waitStart,'Запись списка сборки')}
          {bar('wait',waitStart,rightDraw,'Поток CPU ждёт GPU 2')}
        </div>
        <div>
          {bar('first',submit,leftDraw,'Сцена и левая область')}
          {bar('copy',leftDraw,sharedReady,'Передача в общий буфер')}
        </div>
        <div>
          {bar('second',submit,rightDraw,'Сцена и правая область')}
          {bar('wait',rightDraw,assemble,'Очередь GPU 2 ждёт GPU 1')}
          {bar('copy',assemble,finish,'Сборка в буфере окна')}
        </div>
        <span className="cq-future" style={{left:pos(state.now)}}/>
        <span className="cq-now" style={{left:pos(state.now)}}><b style={{transform:'translateX(-'+pos(state.now)+')'}}>{ms(state.now)}</b></span>
      </div>
    </div>
    <div className="cq-key">
      <span><i className="cq-hostWork"/>Запись</span><span><i className="cq-first"/>GPU 1</span>
      <span><i className="cq-second"/>GPU 2</span><span><i className="cq-copy"/>Копирование</span>
      <span><i className="cq-wait"/>Ожидание</span>
    </div>
    <div className="cq-states" aria-live="polite">
      <div data-wait={state.cpuBlocked}><strong>Поток CPU</strong>
        <span>{state.cpuBlocked?'Ждёт GPU 2':state.copySubmitted?'Запросил показ':step===0?'Готовит кадр':'Готовит сборку'}</span>
      </div>
      <div data-done={state.sharedFence===42}><strong>Общий fence · {state.sharedFence}</strong>
        <span>{state.sharedFence===42?'Левую часть можно читать':'Ждём сигнал 42 от GPU 1'}</span>
      </div>
      <div data-wait={state.queueBlocked} data-done={state.reusable}><strong>Fence GPU 2 · {state.localFence}</strong>
        <span>{state.reusable?'Кадр собран':state.queueBlocked?'Очередь ждёт GPU 1':state.copying?'Идёт сборка':step===0?'Команды ещё на CPU':'Рисует сцену'}</span>
      </div>
    </div>
  </div>
}

function QueueWalk({plan,change}:Controls){
  const {split,sharedReady,rightDraw,assemble,finish,cpuWait,queueWait}=plan
  const moments=[
    {
      title:'CPU готовит один кадр для обеих карт.',
      text:'Сначала процессор проверяет, свободны ли ресурсы кадра. Затем записывает одинаковые параметры камеры и света в отдельные буферы GPU 1 и GPU 2.',
      label:'Обновление данных',lines:'1070-L1074'
    },
    {
      title:'CPU запускает работу в двух очередях.',
      text:'CPU отправляет список GPU 2, затем список GPU 1. У каждой карты своя очередь, поэтому они могут работать одновременно. После копирования цвета очередь GPU 1 выполнит Signal и установит общую отметку 42.',
      label:'ExecuteCommandList и Signal',lines:'1430-L1433'
    },
    {
      title:'Теперь ждёт поток CPU.',
      text:`Процессор закончил запись третьего списка. Вызов WaitForFenceValue приостанавливает этот поток на ${ms(cpuWait)}, пока GPU 2 не закончит рисование и её счётчик не достигнет 85. Обе карты продолжают работать.`,
      label:'Ожидание на CPU',lines:'1435-L1443'
    },
    {
      title:'CPU ставит ожидание в очередь GPU 2.',
      text:'Правая часть готова. CPU вызывает Wait для общей отметки 42, отправляет список сборки и вызывает Present. '+
        (queueWait?`Поток CPU вышел из Wait. Команды сборки в очереди GPU 2 задержатся ещё на ${ms(queueWait)}.`:
          'Сигнал GPU 1 уже получен, поэтому очередь сразу начинает сборку.'),
      label:'Wait, сборка и Present',lines:'1443-L1448'
    },
    {
      title:'GPU 2 собирает обе части.',
      text:`Слева цвет доступен через ${ms(sharedReady)}, справа — через ${ms(rightDraw)}. Сборка начинается на отметке ${ms(assemble)}. GPU 2 читает левую часть из общего буфера и вставляет в свой буфер окна. CPU не копирует пиксели.`,
      label:'Команды копирования',lines:'1435-L1441'
    },
    {
      title:`Через ${ms(finish)} кадр готов к показу.`,
      text:'Очередь GPU 2 завершила третий список. Её счётчик достиг 86. CPU сохранил это число при отправке списка и проверит его, когда снова понадобится этот набор ресурсов. Момент появления кадра на мониторе зависит от системы показа.',
      label:'Повторное использование',lines:'908-L914'
    }
  ]
  return <FramePlayer title="Когда ждёт CPU, а когда GPU?" count={moments.length}>{(step,jump)=>{
    const moment=moments[step]
    return <>
      <div className="dg-steps" role="group" aria-label="Этапы работы очередей">
        {queueStages.map((label,i)=><button key={label} aria-pressed={i===step} onClick={()=>jump(i)}><span>{i+1}</span>{label}</button>)}
      </div>
      <div className="cq-scenarios">
        <strong>Доля GPU 1 · {split.share}%</strong>
        <div className="sg-choices" role="group" aria-label="Сравнить доли GPU 1">
          {[25,40,65].map(value=><button key={value} aria-pressed={split.share===value} onClick={()=>{jump(step);change(value)}}>{value}%</button>)}
        </div>
        <span>Время по модели · {ms(finish)} на кадр</span>
      </div>
      <Timeline plan={plan} step={step}/>
      <div className="dg-intro cq-explain">
        <p aria-live="polite"><b>{moment.title}</b> {moment.text}</p>
        <Source label={moment.label} lines={moment.lines}/>
      </div>
    </>
  }}</FramePlayer>
}

function Compare({plan}:Pick<Controls,'plan'>){
  const {queueWait,cpuWait,sharedReady,rightDraw}=plan
  return <section className="card sg-part">
    <h2><Cpu/>Два способа дождаться результата</h2>
    <p><b>Fence</b> — счётчик, который очередь обновляет после выполнения группы команд. У каждой очереди свой счётчик. Для передачи цвета GPU 1 дополнительно выставляет общую отметку, которую может проверить GPU 2. Числа 42, 85 и 86 в опыте условные. Все три относятся к кадру 12.</p>
    <div className="cq-compare">
      <div><h3>Поток CPU ждёт {ms(cpuWait)}</h3>
        <p>В MGPU-SFR вызов <code>WaitForFenceValue(85)</code> проверяет локальную отметку GPU 2. Если она ещё не достигнута, поток CPU приостанавливается. Остальные потоки могут работать.</p>
        <Source queue label="WaitForFenceValue" lines="139-L150"/>
      </div>
      <div><h3>Очередь GPU 2 ждёт {ms(queueWait)}</h3>
        <p><code>Wait(sharedFence, 42)</code> ставит условие перед копированием. Этот вызов сразу возвращает управление CPU. Очередь пропустит команды дальше, когда GPU 1 подтвердит запись.</p>
        <Source queue label="Wait" lines="241-L244"/>
      </div>
    </div>
    <div className="sg-hint"><p><b>Сравни 25%, 40% и 65% на шаге «Очередь».</b>{' '}
      {queueWait?'Сейчас правая часть готова первой. Уменьши долю GPU 1, чтобы GPU 2 меньше ждала передачу.':
        sharedReady===rightDraw?'Обе части готовы одновременно. В этой модели GPU 1 получает меньшую область, потому что ей нужно ещё и передать цвет.':
        'GPU 1 передаёт цвет раньше, чем GPU 2 заканчивает рисование. Можно увеличить долю GPU 1, чтобы разгрузить вторую карту.'}
    </p></div>
    <details>
      <summary>Как рассчитано время и что взято из MGPU-SFR?</summary>
      <p>Порядок вызовов взят из ветки <code>SFRApp::Draw</code>, где работают обе карты. Отдельное ожидание на CPU — решение этого примера. Для команд одной графической очереди уже действует порядок отправки. В соседнем опыте «Синхронизация» показана другая схема с двумя общими счётчиками.</p>
      <p>Время учебное. CPU готовит два списка за 2 мс, третий за 1 мс. Разницу между моментами запуска карт опускаем. Каждая тратит 6 мс на сцену и до 4 мс на вывод пропорционально своей доле. Передача с GPU 1 занимает до 2 мс пропорционально ширине участка, сборка — 0,5 мс. Задержки показа не учитываются.</p>
      <div className="dc-sources"><Source label="SFRApp::Draw" lines="1394-L1449"/>
        <Source label="Общий fence" lines="63-L64"/>
        <Source queue label="Номер отправленного списка" lines="216-L228"/>
      </div>
    </details>
    <a className="textlink sg-more" href="#dual-gpu/sync">Что случится, если убрать ожидание<ArrowRight size={16}/></a>
  </section>
}

export function DualCpuLesson({share,change}:{share:number,change:(share:number)=>void}){
  const plan=dualCpuPlan(share)
  return <div className="sg-lesson dg-lesson cq-lesson">
    <Assignments plan={plan} change={change}/>
    <QueueWalk plan={plan} change={change}/>
    <Compare plan={plan}/>
  </div>
}
