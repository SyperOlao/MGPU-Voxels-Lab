import {useState} from 'react'
import {basin,fullWater} from './flow'
import {Code} from './codeblock'
import {Slider} from './worldMap'
import {TraceButtons,usePlayback} from './traceUI'
import {excerpt} from './traceSteps'
import lines from './flowSource.json'

function Basin({left,right,y,closed}:ReturnType<typeof basin>){
  function water(x:number,y:number,n:number){
    const height=64*n/fullWater
    return n>0&&<g>
      <rect x={x} y={350-y*64-height} width="64" height={height} fill="#45adf4"/>
      <rect x={x} y={350-y*64-height} width="64" height="2" fill="#1164bc"/>
    </g>
  }
  return <svg viewBox="0 0 360 362" role="img" aria-label={`Слева ${left} из 32 на высоте ${y}, справа ${right} из 32`}>
    <g fill="#446184" fontSize="16" textAnchor="middle">
      <text x="148" y="21">X = 15</text><text x="212" y="21">X = 16</text>
      {[0,1,2,3,4].map(i=><text key={i} x="27" y={323-i*64}>Y {i}</text>)}
    </g>
    {[0,1,2,3,4].map(row=><g key={row}>
      {[0,1,2,3].map(col=>{
        const rock=!row||row===1&&(col===0||col===3||col===2&&closed)
        return <rect key={col} x={52+col*64} y={286-row*64} width="64" height="64"
          fill={rock?'#778ca9':'#e9f4ff'} stroke={rock?'#5e7594':'#c6daee'}/>
      })}
    </g>)}
    {water(116,y,left)}{water(180,1,right)}
    {closed&&<text x="212" y="260" textAnchor="middle" fill="white" fontSize="15">Камень</text>}
    <path d="M180 30V350" stroke="#154d9c" strokeWidth="2" strokeDasharray="5 5"/>
  </svg>
}

export function FlowLesson(){
  const [amount,fill]=useState(fullWater)
  const player=usePlayback(6),i=player.idx
  const state=basin(i,amount),{left,right,y}=state
  const s=i===0?excerpt('Добавляем воду',0,30,39,[31,32,33,35],
    'После правки движок ставит воду в очередь. Один полный блок содержит 32 единицы воды.'):
    i<4?excerpt('Падение на одну ячейку',0,85,95,[90,92,93,94],
      'За такт длительностью 1/12 секунды вода проходит одну ячейку вниз. Новые уровни вступают в силу после расчёта всех переносов.'):
    i===4?excerpt('Преграда на стыке чанков',0,106,115,[110,111,112],
      'Каменное дно останавливает падение. Справа тоже камень, поэтому вода остаётся слева.'):
    i===5?excerpt('Убираем камень справа',0,41,46,[45,46],
      'Проход открыт. Пока видеокарта не закончила работу с предыдущим мешем, движок откладывает перенос воды.'):
    excerpt('Выравнивание уровней',0,116,130,[118,121,122,127,128,129],
      'Вода перетекает по одной единице через границу чанков. На ровном дне разница в одну единицу уже устойчива.')
  s.values=['Y = '+y,'X15 = '+left,'X16 = '+right,'Σ = '+(left+right)]
  return <div {...player.motion} className="stageCode">
    <div className="worldGrid">
      <div className="worldFigure">
        <Basin {...state}/>
        <small>Срез Z = 8 · Пунктир отмечает границу чанков</small>
      </div>
      <div className="worldControls">
        <small>Локальная версия · Упрощённый пример из TestWaterFlow</small>
        <div aria-live="polite"><h3>{s.title}</h3><p>{s.text}</p></div>
        <Slider label="Объём воды" min={1} max={fullWater} value={amount} set={fill}/>
        <div>
          <div className="field">Слева · X = 15<b>{left} / 32</b></div>
          <div className="field">Справа · X = 16<b>{right} / 32</b></div>
          <div className="field">Всего в бассейне<b>{left+right} / 32</b></div>
        </div>
      </div>
    </div>
    <div className="traceShell"><div className="greedyRunner">
      <TraceButtons player={player} finish="Итог"/>
    </div></div>
    <Code s={s} local={{preview:true,path:'Voxels/WaterSimulation.cpp',lines:lines.slice(s.from-1,s.to)}} motionId={'flow-'+i}/>
  </div>
}
