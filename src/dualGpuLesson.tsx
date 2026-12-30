import {useState} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronsLeftRight,Columns2,Copy,Layers,LockKeyhole,Timer,UnlockKeyhole} from 'lucide-react'
import {FramePlayer} from './framePlayer'
import {GraphicsCard,Landscape,Monitor} from './singleGpuArt'
import {composition,fastestShare,phases,shares,splitFrame,splitTiming,type Split} from './dualGpuModel'

type Controls={split:Split,change:(share:number)=>void}
const mb=(bytes:number)=>(bytes/1e6).toLocaleString('ru-RU',{maximumFractionDigits:2})+' МБ'
const ms=(ticks:number)=>(ticks/10).toLocaleString('ru-RU')+' мс'
const percent=(n:number)=>n+'%'

function Division({split,change}:Controls){
  const {share,left,right,width,height}=split
  return <section className="card">
    <div className="sg-bar">
      <h2><Columns2/>Как поделить кадр?</h2>
      <div className="sg-choices" role="group" aria-label="Доли двух видеокарт">
        {[30,50,70].map(n=><button key={n} aria-pressed={share===n} onClick={()=>change(n)}>{n} / {100-n}</button>)}
      </div>
    </div>
    <div className="dg-board">
      <div className="dg-device dg-one">
        <GraphicsCard/>
        <strong>GPU 1 · {share}%</strong>
        <span>Слева · {left} × {height}</span>
      </div>
      <ArrowLeft aria-hidden="true"/>
      <div className="dg-scene">
        <Landscape frame={2}/>
        <div className="dg-divider" style={{left:percent(share)}}><ChevronsLeftRight size={32}/></div>
        <input type="range" min={shares[0]} max={shares[shares.length-1]} step={5} value={share}
          aria-label="Граница между видеокартами" aria-valuetext={`GPU 1 — ${share}%, GPU 2 — ${100-share}%`}
          onChange={e=>change(+e.currentTarget.value)}/>
        <div className="dg-rule"><i style={{width:percent(share)}}/></div>
      </div>
      <ArrowRight aria-hidden="true"/>
      <div className="dg-device dg-two">
        <GraphicsCard/>
        <strong>GPU 2 · {100-share}%</strong>
        <span>Справа · {right} × {height}</span>
      </div>
    </div>
    <div className="dg-intro">
      <p><b>Перетащи белую линию.</b> Какая бы доля ни досталась каждой карте, ширина картинки остаётся прежней. Сейчас это {left} + {right} = {width} пикселей.</p>
      <p>Такое разделение кадра называют <b>Split Frame Rendering (SFR)</b>. Процессор отправляет обеим картам команды для одного кадра. Обе видят мир из одной точки в один момент. Даже если граница проходит через блок, его края совпадут.</p>
    </div>
  </section>
}

type Region='left'|'right'|'all'|'empty'|'joined'

// Keep the camera and projection fixed. Only the output rectangle changes.
function Picture({split,region='all',depth=false,leftFrame=2}:{split:Split,region?:Region,depth?:boolean,leftFrame?:number}){
  const leftClip=`inset(0 ${100-split.share}% 0 0)`
  const clipPath=region==='left'?leftClip:
    region==='right'?`inset(0 0 0 ${split.share}%)`:'none'
  return <div className={'dg-picture'+(depth?' dg-depth':'')} aria-hidden="true">
    {region!=='empty'&&<div style={{clipPath}}><Landscape frame={2}/></div>}
    {region==='joined'&&<div style={{clipPath:leftClip}}><Landscape frame={leftFrame}/></div>}
  </div>
}

function Memory({split}:{split:Split}){
  const [whole,setWhole]=useState(true)
  return <section className="card sg-part">
    <h2><Layers/>Что лежит в памяти каждой карты?</h2>
    <p><b>Буфер</b> — участок памяти. У каждой видеокарты свои буферы вершин и индексов для формы объектов, свои текстуры и параметры камеры. Например, обеим картам нужна модель блока, если он попал на границу.</p>
    <div className="sg-choices" role="group" aria-label="Область отрисовки сцены">
      <button aria-pressed={whole} onClick={()=>setWhole(true)}>Как в MGPU-SFR</button>
      <button aria-pressed={!whole} onClick={()=>setWhole(false)}>Только свой участок</button>
    </div>
    <div className="dg-memory">
      {(['left','right'] as const).map((region,i)=><div className={i?'dg-two':'dg-one'} key={region}>
        <h3>GPU {i+1} · {i?'правая':'левая'} часть</h3>
        <div className="dg-tiles">
          <div><Picture split={split} region={whole?'all':region}/>Цвет</div>
          <div><Picture split={split} depth region={whole?'all':region}/>Глубина</div>
          <div><Picture split={split} region={region}/>Для сборки</div>
        </div>
        <p>{i?<>Записывает в буфер окна участок шириной <b>{split.right} пикс.</b> Слева оставляет место для части с GPU 1.</>:
          <>Сохраняет участок шириной <b>{split.left} пикс.</b> в отдельной текстуре. Цвет этих пикселей нужно передать на GPU 2.</>}</p>
      </div>)}
    </div>
    <p>В <b>буфере цвета</b> лежит картинка. <b>Буфер глубины</b> помогает определить, что ближе к камере. На схеме ближние объекты темнее. После проверки глубины у каждого пикселя уже есть цвет. Для сборки этих двух участков достаточно передать цвет.</p>
    <div className="sg-hint"><p aria-live="polite">{whole?
      <>В примере <b>MGPU-SFR</b> обе карты сначала рисуют сцену целиком. Каждая берёт свой участок на этапе вывода. Поэтому деление 50 / 50 ещё не означает, что каждая выполнила половину вычислений.</>:
      <>Здесь каждая карта закрашивает только свою область. Штриховка показывает пропущенные пиксели. Это упрощённый вариант SFR. Некоторые задачи, например расчёт теней, всё равно могут повторяться.</>}</p></div>
    <details>
      <summary>У двух карт по 8 ГБ. Можно ли использовать все 16 ГБ?</summary>
      <p>У карт отдельная память. Если модели и текстуры заняли по 3 ГБ на каждой, то у каждой осталось по 5 ГБ. Обе копии нужны для работы, и свободное место само по себе не объединяется. Чтобы обмениваться данными, программа явно создаёт общий ресурс или копирует данные.</p>
    </details>
  </section>
}

function MixedFrames(){
  // At 35% the seam sits between the block's old and new positions.
  const split=splitFrame(35)
  return <details className="dg-mixed">
    <summary>Что может пойти не так без сигнала готовности?</summary>
    <p>Пусть граница стоит на 35%. В кадре 1 блок был слева от неё, а в кадре 2 сдвинулся вправо. Если GPU 2 прочитает прежнюю левую часть, один блок окажется сразу в двух местах.</p>
    <div>
      <div><Picture split={split} region="joined" leftFrame={1}/>Слева кадр 1, справа кадр 2</div>
      <div><Picture split={split} region="joined"/>Обе части из кадра 2</div>
    </div>
    <p>Поэтому перед чтением общей текстуры GPU 2 ждёт отметку именно для текущей передачи.</p>
  </details>
}

function Assembly({split}:{split:Split}){
  const captions=[
    <>Обе карты работают над <b>кадром 2</b>. GPU 1 подготовила левую часть. GPU 2 записала правую в буфер окна — место для следующей картинки. На мониторе пока кадр 1. Следи за оранжевым блоком.</>,
    <>GPU 1 копирует левую часть в <b>общую текстуру</b> — участок памяти, который доступен обеим картам. Для этого кадра нужно передать {split.left} × {split.height} пикселей по 4 байта, примерно <b>{mb(split.bytes)}</b>. GPU 2 пока ждёт подтверждения.</>,
    <>После копирования GPU 1 меняет общий счётчик готовности <b>fence</b>. В нашем примере он вырос с 41 до 42. При 41 очередь GPU 2 ждала. При 42 она может прочитать новую картинку.</>,
    <>GPU 2 вставляет слева участок шириной <b>{split.left} пикс.</b> в буфер окна. Правая часть уже там. Растягивать картинку или смешивать цвета не нужно. Кадр 2 собран, а на мониторе ещё кадр 1.</>,
    <>Программа запрашивает показ через <b>Present</b>. Здесь уже виден результат — целый кадр 2 с новым положением блока. Монитор получил одну картинку из буфера окна на GPU 2.</>
  ]
  return <FramePlayer title="Как две части попадают на один монитор?" count={phases.length}>
    {(step,jump)=>{
      const {copied,signalled,assembled,monitor}=composition(step)
      return <>
        <div className="dg-steps" role="group" aria-label="Шаги сборки кадра">
          {phases.map((name,i)=><button key={name} onClick={()=>jump(i)} aria-pressed={step===i}>
            <span>{i<step?<Check size={15}/>:i+1}</span>{name}
          </button>)}
        </div>
        <div className="dg-flow">
          <div className="dg-one">
            <h3>GPU 1</h3>
            <Picture split={split} region="left"/>
            <span>Левая часть</span>
          </div>
          <ArrowRight className={copied?'dg-done':''} aria-hidden="true"/>
          <div>
            <h3>Общая текстура</h3>
            <Picture split={split} region={copied?'left':'empty'}/>
            <span className={signalled?'dg-open':''}>{signalled?<UnlockKeyhole size={15}/>:<LockKeyhole size={15}/>}
              {signalled?'42 · готово':copied?'41 · ждём 42':'Пока пусто'}</span>
          </div>
          <ArrowRight className={assembled?'dg-done':''} aria-hidden="true"/>
          <div className="dg-two">
            <h3>Буфер окна GPU 2</h3>
            <Picture split={split} region={assembled?'joined':'right'}/>
            <span>{assembled?'Весь кадр 2':'Правая часть'}</span>
          </div>
          <ArrowRight className={monitor===2?'dg-done':''} aria-hidden="true"/>
          <div>
            <h3>Монитор</h3>
            <div className="dg-output"><Monitor frame={monitor}/></div>
            <span>На экране кадр {monitor}</span>
          </div>
        </div>
        <p className="sg-caption" aria-live="polite">{captions[step]}</p>
        <MixedFrames/>
      </>
    }}
  </FramePlayer>
}

function Balance({split,change}:Controls){
  const [slow,setSlow]=useState(false)
  const {share}=split
  const best=fastestShare(slow)
  const {draw1,draw2,send,join,ready,total,wait}=splitTiming(share,slow)
  const size=(n:number)=>({width:percent(100*n/Math.max(140,total))})
  const speed=140/total
  return <section className="card sg-part">
    <h2><Timer/>Две карты рисуют вдвое быстрее?</h2>
    <p>Попробуй распределить работу так, чтобы обе части были готовы почти одновременно. Здесь каждая карта рисует только свой участок. Время условное, это учебный расчёт.</p>
    <div className="sg-choices" role="group" aria-label="Скорость видеокарт">
      <button aria-pressed={!slow} onClick={()=>setSlow(false)}>Одинаковая скорость</button>
      <button aria-pressed={slow} onClick={()=>setSlow(true)}>GPU 2 вдвое медленнее</button>
    </div>
    <div className="dg-adjust">
      <div>
        <div className="dg-labels"><b className="dg-one">GPU 1 · {share}%</b><b className="dg-two">GPU 2 · {100-share}%</b></div>
        <input type="range" min={shares[0]} max={shares[shares.length-1]} step={5} value={share}
          aria-label="Доля кадра для GPU 1" aria-valuetext={percent(share)} onChange={e=>change(+e.currentTarget.value)}/>
      </div>
      <button className="secondary" onClick={()=>change(50)}>Поровну</button>
      <button className="primary" onClick={()=>change(best)}>Подобрать доли</button>
    </div>
    <div className="dg-chart">
      <div className="dg-legend">
        <span><i className="dg-draw1"/>Рисует GPU 1</span>
        <span><i className="dg-draw2"/>Рисует GPU 2</span>
        <span><i className="dg-send"/>Передача</span>
        <span><i className="dg-wait"/>Ожидание</span>
        <span><i className="dg-join"/>Сборка</span>
      </div>
      <div className="dg-bars">
        <strong>GPU 1</strong>
        <div><i style={size(draw1)} className="dg-draw1"/><i style={size(send)} className="dg-send"/></div>
        <b>{ms(draw1+send)}</b>
        <strong>GPU 2</strong>
        <div><i style={size(draw2)} className="dg-draw2"/><i style={size(wait)} className="dg-wait"/><i style={size(join)} className="dg-join"/></div>
        <b>{ms(total)}</b>
      </div>
      <p>GPU 1 рисует {ms(draw1)} и передаёт цвет за {ms(send)}. GPU 2 рисует {ms(draw2)}{wait?' и ждёт ещё '+ms(wait):' и сразу может начать сборку'}. Обе части готовы через {ms(ready)}. Сборка занимает ещё {ms(join)}.</p>
    </div>
    <div className="sg-hint"><p aria-live="polite">
      <b>Кадр готов за {ms(total)}.</b> Одной GPU 1 понадобилось бы 14 мс. {total===140?'Время совпало.':
        total>140?'Вместе карты потратили больше времени.':'Ускорение примерно в '+speed.toLocaleString('ru-RU',{maximumFractionDigits:2})+' раза.'}
      {share===best?' Это лучший результат среди доступных делений для этой модели.':' Нажми «Подобрать доли», чтобы найти самый быстрый вариант с шагом 5%.'}
    </p></div>
    <details>
      <summary>Откуда взялись числа?</summary>
      <p>На каждой карте подготовка занимает 2 мс. На все пиксели нужно 12 мс, у замедленной GPU 2 — 24 мс. Для половины пикселей берём половину этого времени. Передача всей картинки заняла бы 2 мс, половины — 1 мс. На вставку участка отводим 0,5 мс.</p>
      <p>Карты начинают вместе. Для сборки нужны две вещи — законченная передача с GPU 1 и готовая правая часть на GPU 2. Берём большее из этих двух времён и прибавляем время сборки. Ожидание обновления монитора сюда не входит.</p>
    </details>
  </section>
}

function OtherWays(){
  return <section className="card sg-part">
    <h2><Copy/>А можно рисовать по очереди?</h2>
    <p>Да. При <b>Alternate Frame Rendering (AFR)</b> первая карта рисует целиком нечётные кадры, вторая — чётные. На экране они должны сменять друг друга по порядку.</p>
    <div className="dg-film">
      {[1,2,3,4].map(n=><div className={n%2?'dg-one':'dg-two'} key={n}>
        <strong>GPU {n%2?1:2}</strong><Landscape frame={n}/><span>Кадр {n}</span>
      </div>)}
    </div>
    <p>Если окно обслуживает GPU 2, от GPU 1 нужно передавать целые кадры. Если кадр 2 готов раньше кадра 1, ему придётся ждать. А в нашем примере SFR обе карты работали над <b>одним и тем же кадром</b>.</p>
  </section>
}

export function DualGpuLesson({go}:{go:(page:number)=>void}){
  const [share,change]=useState(50)
  const split=splitFrame(share)
  return <div className="sg-lesson dg-lesson">
    <Division split={split} change={change}/>
    <Memory split={split}/>
    <button className="textlink sg-more" onClick={()=>go(18)}>Проследить обмен буферами на примере одного пикселя<ArrowRight size={17}/></button>
    <Assembly split={split}/>
    <Balance split={split} change={change}/>
    <OtherWays/>
    <button className="textlink sg-more" onClick={()=>go(16)}>Как разделить чанки MGPU-Voxels между двумя картами<ArrowRight size={17}/></button>
    <button className="textlink sg-more" onClick={()=>go(17)}><ArrowLeft size={17}/>Как устроены буферы на одной видеокарте</button>
  </div>
}
