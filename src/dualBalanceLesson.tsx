import {useState} from 'react'
import {ArrowLeft,ArrowRight,Calculator,ChartNoAxesColumn,Cpu,Pause,Play,RotateCcw} from 'lucide-react'
import {GraphicsCard,Landscape} from './singleGpuArt'
import {useAutoStep} from './stepMotion'
import {Source} from './sfrSource'
import {balanceRun,profiles,strips,type BalanceFrame} from './dualBalanceModel'
import './dualBalance.css'

const num=(n:number)=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})
const ms=(n:number)=>num(n)+' мс'
const pair=(n:number)=>n+' / '+(strips-n)
const percent=(n:number)=>num(100*n/strips)+'%'

function Workload({first,second}:BalanceFrame){
  return <div className="dg-board">
    <div className="dg-device dg-one">
      <GraphicsCard/>
      <strong>GPU 1 · {percent(first)}</strong>
      <span>Слева · {first} из {strips}</span>
    </div>
    <ArrowLeft aria-hidden="true"/>
    <div className="dg-scene" aria-hidden="true">
      <Landscape frame={2}/>
      <div className="ab-grid">
        {Array.from({length:strips},(_,i)=><div key={i} className={i<first?'dg-one':'dg-two'}><span>{i+1}</span></div>)}
      </div>
      <div className="dg-divider" style={{left:100*first/strips+'%'}}/>
    </div>
    <ArrowRight aria-hidden="true"/>
    <div className="dg-device dg-two">
      <GraphicsCard/>
      <strong>GPU 2 · {percent(second)}</strong>
      <span>Справа · {second} из {strips}</span>
    </div>
  </div>
}

function Timings({frame,startMs}:{frame:BalanceFrame,startMs:number}){
  const {draw,copy,firstMs,secondMs,ready}=frame
  const width=(time:number)=>({width:100*time/startMs+'%'})
  const gap=Math.abs(firstMs-secondMs)
  return <div className="ab-timings">
    <div className="dg-legend">
      <span><i className="dg-draw1"/>Рисует GPU 1</span>
      <span><i className="dg-draw2"/>Рисует GPU 2</span>
      {copy>0&&<span><i className="dg-send"/>Передача · {ms(copy)}</span>}
      <span><i className="dg-wait"/>Ожидание · {ms(gap)}</span>
    </div>
    <div className="dg-bars">
      <strong>GPU 1</strong>
      <div><i className="dg-draw1" style={width(draw)}/><i className="dg-send" style={width(copy)}/><i className="dg-wait" style={width(ready-firstMs)}/></div>
      <b>{ms(firstMs)}</b>
      <strong>GPU 2</strong>
      <div><i className="dg-draw2" style={width(secondMs)}/><i className="dg-wait" style={width(ready-secondMs)}/></div>
      <b>{ms(secondMs)}</b>
    </div>
    <p>Обе карты стартовали вместе. <b>До сборки прошло {ms(ready)}.</b>{' '}
      {gap>0?'GPU '+(firstMs<secondMs?'1':'2')+' закончила раньше на '+ms(gap)+'.':'Обе части готовы одновременно.'}
      {startMs>ready&&' Это на '+ms(startMs-ready)+' быстрее, чем при первом замере.'}</p>
  </div>
}

function Calculation({first,second,firstMs,secondMs,draw,copy,rate1,rate2,ideal,lower,upper,target}:BalanceFrame){
  const rounded=rate1!==Number(rate1.toFixed(2))
  const speed1=rounded?'('+first+' ÷ '+num(firstMs)+')':num(rate1)
  return <section className="card sg-part">
    <h2><Calculator/>Как CPU получил {pair(target)}?</h2>
    <p>Модель видеокарты и объём памяти не говорят, как быстро она нарисует эту сцену. CPU делит число готовых полос на время работы каждой карты. Получается скорость в полосах за миллисекунду. Время ожидания не учитываем.</p>
    <div className="dg-memory ab-rates">
      <div className="dg-one">
        <h3>GPU 1</h3>
        <strong>{first} ÷ {num(firstMs)} {rounded?'≈':'='} {num(rate1)}</strong>
        <p>Рисование за {ms(draw)}{copy>0?' и передача за '+ms(copy):''}.</p>
      </div>
      <div className="dg-two">
        <h3>GPU 2</h3>
        <strong>{second} ÷ {num(secondMs)} = {num(rate2)}</strong>
        <p>Рисование за {ms(secondMs)}.</p>
      </div>
    </div>
    <p><b>Доля GPU 1 равна её скорости, делённой на сумму скоростей.</b> Умножаем эту долю на 12 полос.</p>
    <div className="ab-formula">
      <strong>{strips} × {speed1} ÷ ({speed1} + {num(rate2)}) {Number.isInteger(ideal)?'=':'≈'} {num(ideal)}</strong>
      <span>GPU 1 получает {target} из {strips}, GPU 2 — {strips-target} из {strips}.</span>
    </div>
    {Number.isInteger(ideal)?<p>{target===strips/2?
      'За одно и то же время карты выполняют одинаковую работу. Здесь деление пополам подходит.':
      'За одно и то же время GPU '+(rate1>rate2?'1':'2')+' обрабатывает вдвое больше полос. Когда время сравняется, сохраним это деление.'}</p>:
      <p>Передача замедляет GPU 1. Полосы можно отдавать только целиком, поэтому CPU сравнивает два варианта.{' '}
        {pair(lower.count)} займёт {ms(lower.ms)}, а {pair(upper.count)} — {ms(upper.ms)}. Выбираем меньшее время.</p>}
  </section>
}

function Measurements(){
  return <section className="card sg-part">
    <h2><ChartNoAxesColumn/>Откуда берутся замеры в MGPU-SFR?</h2>
    <p><b>Каждая GPU отмечает начало и конец своей работы.</b> CPU записывает эти команды в список. По готовности результатов программа вычитает две метки одной очереди и переводит разность в микросекунды по частоте её таймера. Счётчик fence помогает узнать, когда работу закончили. Сам по себе он не измеряет длительность.</p>
    <p><b>Время копирования уже учтено.</b> У GPU 1 вторая метка стоит после копирования цвета в общий буфер. У GPU 2 сборка идёт отдельным списком после замера. При сравнении долей важно учесть и время всего кадра.</p>
    <p><b>В проекте доли перебирают.</b> MGPU-SFR сохраняет статистику и уменьшает долю первой карты на 5 процентных пунктов. Обе карты рисуют сцену целиком, граница ограничивает вывод цвета. Поэтому уменьшение области вдвое не гарантирует такого же сокращения времени.</p>
    <div className="dc-sources">
      <Source label="Метки обеих GPU" lines="1400-L1428"/>
      <Source label="Чтение замеров" lines="900-L905"/>
      <Source queue label="Перевод в микросекунды" lines="83-L103"/>
      <Source label="Перебор долей" lines="770-L792"/>
    </div>
    <details>
      <summary>Как подстраивать доли, когда камера движется?</summary>
      <p>Небо может занимать столько же пикселей, сколько лес с тенями, но рисоваться быстрее. Один замер тогда плохо предсказывает следующий кадр. Программа может усреднять несколько завершённых замеров, понемногу сдвигать границу и проверять, сократилось ли время до сборки.</p>
      <p>При небольших колебаниях границу лучше оставить на месте. Если из-за копирования и повторной работы две карты проигрывают одной, стоит проверить рендер на одной быстрой карте.</p>
    </details>
    <a className="textlink sg-more" href="#dual-gpu/camera">Повернуть камеру и проследить, как CPU передаёт полосы между GPU<ArrowRight size={16}/></a>
    <a className="textlink sg-more" href="#dual-gpu/speed">Сравнить время кадра на одной и двух GPU<ArrowRight size={16}/></a>
  </section>
}

export function DualBalanceLesson(){
  const [profile,choose]=useState(0),[transfer,toggle]=useState(false)
  const [start,begin]=useState(strips/2),[step,select]=useState(0),[running,play]=useState(false)
  const frames=balanceRun(profiles[profile],transfer,start)
  const frame=frames[step],last=frames.length-1,done=step===last
  const {first,next,target}=frame
  const auto=useAutoStep(running,step,last,1200,()=>select(step+1),()=>play(false))
  function restart(n:number){
    play(false)
    begin(n)
    select(0)
  }
  return <div className="sg-lesson dg-lesson ab-lesson">
    <section className="card">
      <div className="sg-bar"><h2><Cpu/>Сколько работы дать каждой карте?</h2></div>
      <div className="ab-settings">
        <p>Программа на CPU даёт каждой карте по 6 одинаковых по сложности полос и замеряет время. <b>Кто успевает больше за миллисекунду, получает больше полос.</b> Цель — закончить вместе.</p>
        <p>В учебной модели каждая GPU рисует только свою часть. Выбери скорость рисования и запусти автоподбор.</p>
        <div className="sg-choices" role="group" aria-label="Скорость рисования">
          {profiles.map(({label},i)=><button key={label} aria-pressed={i===profile} onClick={()=>{if(i!==profile){restart(first);choose(i)}}}>{label}</button>)}
        </div>
        <label><input type="checkbox" checked={transfer} onChange={e=>{restart(first);toggle(e.target.checked)}}/>Передача с GPU 1 на GPU 2 · ещё 0,5 мс на полосу</label>
      </div>
      <div {...auto}>
        <Workload {...frame}/>
        <div className="ab-actions">
          <button className="primary" disabled={done} onClick={()=>play(!running)}>{running?<Pause size={16}/>:<Play size={16}/>}{running?'Пауза':'Автоподбор'}</button>
          <button className="secondary" disabled={done} onClick={()=>{play(false);select(step+1)}}>Следующий кадр<ArrowRight size={16}/></button>
          <button className="secondary" onClick={()=>restart(strips/2)}><RotateCcw size={16}/>Поровну</button>
        </div>
        <Timings frame={frame} startMs={frames[0].ready}/>
        <div className="ab-decision">
          <div className="sg-hint" aria-live="polite">
            <p><b>Замер {step+1} · {pair(first)}. </b>{done?
              'CPU оставляет доли без изменений. При таком делении сборка начинается раньше всего.':
              'Цель CPU — '+pair(target)+'. В следующем кадре GPU '+(next>first?'1':'2')+' получит ещё одну полосу. Новое деление — '+pair(next)+'.'}</p>
          </div>
          <p>CPU сдвигает границу на одну полосу за шаг, чтобы проверить эффект перед следующим сдвигом. При смене скорости или условий передачи подбор продолжится с текущей границы.</p>
        </div>
      </div>
    </section>
    <Calculation {...frame}/>
    <Measurements/>
  </div>
}
