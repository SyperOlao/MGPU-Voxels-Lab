import {useState} from 'react'
import {basin,basinSide,fullWater,layouts,spread,type WaterFrame} from './flow'
import {Code} from './codeblock'
import {Choice,Slider} from './worldMap'
import {TraceButtons,usePlayback} from './traceUI'
import {FlowWalk,flowExcerpt as source} from './flowWalk'

function Basin({left,right,y,closed}:ReturnType<typeof basin>){
  function water(x:number,y:number,n:number){
    const height=64*n/fullWater
    return n>0&&<g>
      <rect x={x} y={350-y*64-height} width="64" height={height} fill="#45adf4"/>
      <rect x={x} y={350-y*64-height} width="64" height="2" fill="#1164bc"/>
    </g>
  }
  return <svg viewBox="0 0 360 362" role="img" aria-label={`Слева ${left} из 32 на высоте ${y}, справа ${right} из 32`}>
    <g fill="var(--body)" fontSize="16" textAnchor="middle">
      <text x="148" y="21">X = 15</text><text x="212" y="21">X = 16</text>
      {[0,1,2,3,4].map(i=><text key={i} x="27" y={323-i*64}>Y {i}</text>)}
    </g>
    {[0,1,2,3,4].map(row=><g key={row}>
      {[0,1,2,3].map(col=>{
        const rock=!row||row===1&&(col===0||col===3||col===2&&closed)
        return <rect key={col} x={52+col*64} y={286-row*64} width="64" height="64"
          fill={rock?'#778ca9':'var(--inset)'} stroke={rock?'#5e7594':'var(--edge)'}/>
      })}
    </g>)}
    {water(116,y,left)}{water(180,1,right)}
    {closed&&<text x="212" y="260" textAnchor="middle" fill="white" fontSize="15">Камень</text>}
    <path d="M180 30V350" stroke="#154d9c" strokeWidth="2" strokeDasharray="5 5"/>
  </svg>
}

function Pool({levels,moves}:WaterFrame){
  const n=basinSide
  const x=(i:number)=>Math.floor(i/n)*48+24,z=(i:number)=>(i%n)*48+24
  return <svg viewBox={`0 0 ${48*n} ${48*n}`} role="img" aria-label="Вид сверху. Числа показывают объём воды, стрелки — переносы за такт.">
    {levels.map((level,i)=><g key={i}>
      <rect x={x(i)-23} y={z(i)-23} width="46" height="46" rx="4"
        fill={level<0?'#768ca7':level?'#1762ba':'var(--diagram-cell)'} fillOpacity={level>0?.2+.8*level/fullWater:1}
        stroke={level>0?'#508dd7':'#bdcde0'}/>
      <text x={x(i)} y={z(i)+6} textAnchor="middle" fontSize="18" fontWeight="600"
        fill={level>=20?'white':'var(--heading)'}>{level>0?level:''}</text>
    </g>)}
    {moves.map(({from,to})=>{
      const dx=x(to)-x(from),dz=z(to)-z(from)
      return <g key={from+'-'+to} transform={`translate(${x(from)+dx/2} ${z(from)+dz/2}) rotate(${Math.atan2(dz,dx)*180/Math.PI})`}>
        <path d="M-10 -3H0V-8L11 0 0 8V3H-10Z" fill="#d95006" stroke="white" strokeWidth="1.5" strokeLinejoin="round"/>
      </g>
    })}
  </svg>
}

function damStep(i:number,{left,right}:ReturnType<typeof basin>){
  if(i===0)return source('Добавляем воду',49,58,[51,52,54,55,56,57],
    'После правки движок ставит воду в очередь. Один полный блок содержит 32 единицы воды.')
  if(i<4)return source('Падение на одну ячейку',106,121,[108,109,115,117,118,119,120],
    'За один такт (1/20 секунды) вода опускается на один блок. Вода, поступившая в ячейку, сможет двигаться дальше только в следующем такте.')
  if(i===4)return source('Преграда на стыке чанков',131,145,[134,138,139,140],
    'Снизу и со всех четырёх сторон камень. Для таких соседей available равен −1. Вода остаётся на месте.')
  if(i===5)return source('Убираем камень справа',60,71,[63,64],
    'Проход открыт. В этом шаге тест специально вызывает UpdateWater с флагом paused. Время накапливается, но переноса ещё нет.')
  return source('Выравнивание уровней',186,197,[189,192,193,194,195,196],
    'Вправо уходит половина разницы с округлением вниз. '+(left===right?'Уровни совпали.':'Лишняя единица остаётся слева. На ровном дне такой перепад устойчив.'))
}

function FlowPlayer({layout,amount,fill}:{layout:number,amount:number,fill:(n:number)=>void}){
  const dam=layout===layouts.length
  const frames=dam?[]:spread(layout,amount)
  const player=usePlayback(dam?6:frames.length-1),i=player.idx
  const state=basin(i,amount),{left,right,y}=state
  const s=dam?damStep(i,state):spreadStep(layout,frames[i],i)
  const total=dam?left+right:frames[i].levels.reduce((sum,n)=>sum+Math.max(0,n),0)
  const moved=dam?0:frames[i].moves.reduce((sum,m)=>sum+m.amount,0)
  const center=dam?0:frames[i].levels[Math.floor(basinSide**2/2)]
  s.values=dam?['Y = '+y,'X15 = '+left,'X16 = '+right,'Σ = '+total]:
    ['waterTick_ = '+i,'В центре = '+center,'Перенесено = '+moved,'Σ = '+total]
  return <div {...player.motion} className="stageCode">
    <div className="worldGrid">
      <div className="worldFigure">
        {dam?<Basin {...state}/>:<Pool {...frames[i]}/>}
        <small>{dam?'Срез Z = 8 · Пунктир отмечает границу чанков':'Вид сверху · Числа — объём из 32, стрелки — путь воды за такт'}</small>
      </div>
      <div className="worldControls">
        <small>{dam?'Разрез из TestWaterFlow':'Ровное дно · Такт '+i+' · '+i*50+' мс'}</small>
        <div aria-live="polite"><h3>{s.title}</h3><p>{s.text}</p></div>
        <Slider label={layout===2?'В каждом из двух блоков':'Объём воды'} min={1} max={fullWater} value={amount} set={n=>{player.jump(i);fill(n)}}/>
        <div>
          {dam?<><div className="field">Слева · X = 15<b>{left} / 32</b></div>
            <div className="field">Справа · X = 16<b>{right} / 32</b></div></>:
            <><div className="field">В центре<b>{center} / 32</b></div>
              <div className="field">Перенесено за такт<b>{moved}</b></div></>}
          <div className="field">Всего в бассейне<b>{total} / {amount*(layout===2?2:1)}</b></div>
        </div>
      </div>
    </div>
    <div className="traceShell"><div className="greedyRunner">
      <TraceButtons player={player} finish="Итог"/>
    </div></div>
    <Code s={s} local={s.local} motionId={'flow-'+i}/>
  </div>
}

function spreadStep(layout:number,{moves,levels}:WaterFrame,i:number){
  if(i===0)return source('Куда потечёт вода?',131,150,[134,138,140,141,144,145,150],[
    'В центре вода, под ней твёрдое дно. Нажми «Шаг» и посмотри, сколько получит каждый из четырёх соседей. Перехода по диагонали нет.',
    'Серые блоки — камень. Вода может идти только влево и вправо. Сравни первый такт с открытой площадкой при том же объёме.',
    'По обе стороны от пустой ячейки есть вода. Оба потока могут войти в центр за один такт. Сравни их вклады при начальном объёме 32.'
  ][layout])
  if(!moves.length)return source('Вода в равновесии',198,212,[201,203,204,205,211],
    'У каждой пары соседей на ровном дне разница не превышает единицы. Уровни не изменились, поэтому движок пропускает запись и очередь опустевает.')
  const center=Math.floor(basinSide**2/2)
  if(i===1){
    const amounts=moves.filter(m=>layout===2?m.to===center:m.from===center).map(m=>m.amount)
    const sent=amounts.join(' + ')
    const received=amounts.length>1?sent+' = '+levels[center]:sent
    return source(layout===2?'Встречные потоки':'Первое распределение',186,197,[189,192,193,194,195,196],
      layout===2?'В центр поступило '+received+' ед. '+(amounts.length===1?'Для второго переноса уже не хватило перепада.':'При расчёте второго переноса limit учитывает воду, уже поступившую в центр.'):
      'Из центра ушло '+sent+' ед. Осталось '+levels[center]+'. Соседи смогут передать полученную воду дальше только на следующем такте.')
  }
  return source('Вода расходится дальше',186,197,[189,192,193,194,195,196],
    'Теперь воду передают и те блоки, которые получили её раньше. Из available вычитаем отданный объём. В next учитываем и отток, и приток. Сумма по всему бассейну сохраняется.')
}

export function FlowLesson(){
  const [layout,choose]=useState(0),[amount,fill]=useState(fullWater)
  return <>
    <p>Один блок вмещает 32 единицы воды. Сначала вода падает вниз, затем остаток растекается по соседним блокам. Нажимай «Шаг» и следи за общей суммой в бассейне. Под моделью можно разобрать правила симуляции по строкам C++ из локальной версии движка.</p>
    <Choice names={[...layouts,'Плотина']} value={layout} set={choose}/>
    <FlowPlayer key={layout} {...{layout,amount,fill}}/>
    <FlowWalk/>
  </>
}
