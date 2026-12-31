import {useState} from 'react'
import {ArrowRight,Camera,ChartColumn,Cpu} from 'lucide-react'
import {strips} from './dualBalanceModel'
import {cameraFrame,forestMs,forestWidth,skyMs,sweep,toleranceMs,type CameraFrame} from './dualCameraModel'
import {CameraPlayer} from './dualCameraView'
import {Source} from './sfrSource'

const ms=(n:number)=>n.toLocaleString('ru-RU')+'\u00a0мс'
const pair=(n:number)=>n+' / '+(strips-n)
const historySize=12
const totalMs=forestWidth*forestMs+(strips-forestWidth)*skyMs
const scale=(n:number)=>100*n/totalMs+'%'

function Timers({first,leftForest,rightForest,ms1,ms2,ready}:CameraFrame){
  return <div className="pc-timers">
    {[[first,leftForest,ms1],[strips-first,rightForest,ms2]].map(([count,trees,time],i)=>
      <div className={i?'dg-two':'dg-one'} key={i}>
        <div className="pc-counts">
          <strong>GPU {i+1}</strong>
          <span>Небо × {count-trees} · Лес × {trees}</span>
          <b>{ms(time)}</b>
        </div>
        <div className="pc-track">
          <i style={{width:scale(time)}}/>
          <i className="dg-wait" style={{width:scale(ready-time)}}/>
        </div>
      </div>
    )}
  </div>
}

function Decision({frame,previous}:{frame:CameraFrame,previous?:CameraFrame}){
  const {first,ms1,ms2,ready,next,index}=frame
  const gap=Math.abs(ms1-ms2)
  const turned=previous&&previous.turn!==frame.turn
  return <div className="pc-decision" aria-live="polite">
    <p><b>Кадр {index} · {pair(first)}.</b> {turned?'Камера повернулась. Границу CPU выбрал по прошлому кадру. ':''}
      {gap>0?'GPU '+(ms1<ms2?'1':'2')+' ждёт '+ms(gap)+' (штриховка). ':'Обе части готовы одновременно. '}
      До сборки — <b>{ms(ready)}.</b></p>
    <div className="sg-hint">
      <Cpu size={21} aria-hidden="true"/>
      <p><b>Следующий кадр · {pair(next)}.</b>{' '}
        {next===first?(gap?'Разница в пределах '+ms(toleranceMs)+'. CPU сохраняет границу.':'Время совпало. CPU оставляет границу на месте.'):
          'GPU '+(next>first?'1':'2')+' закончила раньше. CPU отдаст ей соседнюю полосу и сдвинет границу '+(next>first?'вправо':'влево')+'.'}</p>
    </div>
  </div>
}

function History({frames}:{frames:CameraFrame[]}){
  const current=frames[frames.length-1]
  const diff=current.fixed-current.ready
  return <section className="card sg-part">
    <h2><ChartColumn/>Всегда ли сдвиг границы помогает?</h2>
    <p>Сравни время до сборки при одном и том же ракурсе. Слева в каждой паре картам всегда дают по половине экрана. Справа CPU меняет доли по замерам. Чем ниже столбик, тем лучше.</p>
    <div className="dg-legend">
      <span><i className="pc-fixed"/>Поровну · {ms(current.fixed)}</span>
      <span><i className="pc-adaptive"/>С перераспределением · {ms(current.ready)}</span>
    </div>
    <div className="pc-plot">
      <div className="pc-axis" aria-hidden="true"><span>{ms(totalMs)}</span><span>{ms(totalMs/2)}</span><span>0</span></div>
      <div className="pc-history" role="list" aria-label="Время до сборки по кадрам" style={{gridTemplateColumns:'repeat('+historySize+',1fr)'}}>
        {frames.map(f=><div key={f.index} role="listitem" aria-label={'Кадр '+f.index+', поровну '+ms(f.fixed)+', с перераспределением '+ms(f.ready)}
          title={'Кадр '+f.index+' · '+ms(f.fixed)+' / '+ms(f.ready)}>
          <div>
            <i className="pc-fixed" style={{height:scale(f.fixed)}}/>
            <i className="pc-adaptive" style={{height:scale(f.ready)}}/>
          </div>
          <span>{f.index}</span>
        </div>)}
      </div>
    </div>
    <p><b>Кадр {current.index}. </b>{diff<0?
      'С прежней границей потеряли '+ms(-diff)+' по сравнению с делением пополам. Когда лес смещается, замер прошлого кадра может устареть.':
      diff>0?'Сборку можно начать на '+ms(diff)+' раньше. Более широкая часть экрана досталась карте, у которой больше неба.':
      current.next!==current.first?'Сейчас оба способа дают одинаковое время. Изменение границы мы увидим только в следующем кадре.':
      'Оба способа дают одинаковое время. Можно сохранить границу.'}</p>
    <div className="sg-hint"><p><b>Попробуй резкий поворот.</b> Нажми «Сначала», затем дважды «Ещё кадр». Когда деление достигнет 8 / 4, нажми «Резкий поворот». Теперь GPU 1 рисует весь лес и часть неба. Нажимай «Ещё кадр», пока время снова не сравняется.</p></div>
  </section>
}

export function DualCameraLesson(){
  const [frames,save]=useState(()=>[cameraFrame(0)])
  const frame=frames[frames.length-1]
  return <div className="sg-lesson dg-lesson pc-lesson">
    <section className="card">
      <div className="sg-bar"><h2><Camera/>Как меняется нагрузка при повороте камеры?</h2></div>
      <p className="pc-lead">Две одинаковые GPU делят экран пополам. В этом опыте на полосу неба уходит <b>{ms(skyMs)}</b>, на полосу леса с тенями — <b>{ms(forestMs)}</b>. Запусти автоповорот и следи за белой границей.</p>
      <CameraPlayer frame={frame} span={forestWidth} sweep={sweep} onReset={()=>save([cameraFrame(0)])}
        onTurn={turn=>save(last=>[...last.slice(1-historySize),cameraFrame(turn,last[last.length-1])])}/>
      <Timers {...frame}/>
      <Decision frame={frame} previous={frames.at(-2)}/>
      <p className="pc-note">Ползунок поворачивает камеру. «Ещё кадр» сохраняет ракурс и применяет решение CPU. Высота столбиков под пейзажем показывает, сколько времени занимает каждая полоса.</p>
    </section>
    <History frames={frames}/>
    <section className="card sg-part">
      <h2><Cpu/>Что знает CPU в момент поворота?</h2>
      <p><b>CPU знает, куда смотрит камера.</b> Он уже обновил параметры вида для обеих карт. Сколько времени займут деревья, тени и прозрачная листва в новом ракурсе, станет ясно после выполнения команд.</p>
      <p><b>CPU сравнивает время двух GPU.</b> Определять, где именно небо, ему не нужно. Если разница больше {ms(toleranceMs)}, в следующем кадре карта, которая закончила раньше, получит ещё одну полосу. При разнице до {ms(toleranceMs)} включительно CPU сохраняет границу, чтобы она не прыгала туда и обратно.</p>
      <p><b>Почему хватает двух сдвигов, когда лес справа?</b> Сначала GPU 1 рисует небо за 3 мс, а GPU 2 — лес за 9 мс. Две полосы леса переходят к GPU 1. Теперь у неё 3 мс на небо и ещё 3 мс на лес. У GPU 2 остаются четыре полосы леса, тоже на 6 мс.</p>
      <p><b>Граница меняется только для новых команд.</b> CPU задаёт новые области рендера и копирования. Уже отправленные списки продолжают выполняться. Для сборки по-прежнему нужны результаты обеих карт.</p>
      <details>
        <summary>Как это соотносится с MGPU-SFR?</summary>
        <p>В учебной модели каждая карта рисует только свои полосы. Карты стартуют вместе, время передачи и сборки опущено. Замеры доступны к следующему кадру. В реальном рендере в очереди могут быть ещё несколько кадров, и реакция запоздает сильнее.</p>
        <p>В MGPU-SFR есть метки времени обеих GPU. При сборе статистики программа перебирает доли с шагом в 5 процентных пунктов. Многие проходы выполняются на обеих картах для всей сцены, а граница ограничивает вывод цвета. Автоподбор по времени здесь показан как отдельный учебный алгоритм.</p>
        <div className="dc-sources">
          <Source label="Замеры GPU" lines="1400-L1428"/>
          <Source label="Граница вывода" lines="1463-L1494"/>
          <Source label="Перебор долей" lines="770-L792"/>
        </div>
      </details>
      <a className="textlink sg-more" href="#dual-gpu/moving-load">Повернуть камеру, когда одна GPU вдвое быстрее другой<ArrowRight size={16}/></a>
      <a className="textlink sg-more" href="#dual-gpu/cpu">Как CPU синхронизирует сборку кадра<ArrowRight size={16}/></a>
    </section>
  </div>
}
