import {useId} from 'react'
import {ArrowRight} from 'lucide-react'
import {strips} from './dualBalanceModel'
import {Forest,Pine} from './dualCameraView'
import type {UnseenRun} from './dualUnseenModel'

// The lighthouse occupies columns 10 and 11 of the old view. The forest
// starts just beyond its right edge. Each column spans 60 SVG units.
export function Panorama({turn,layers=false}:{turn:number,layers?:boolean}){
  const sky=useId()
  return <svg viewBox="0 0 720 240" aria-hidden="true">
    <defs>
      <linearGradient id={sky} x2="0" y2="1">
        <stop stopColor="#468ee5"/><stop offset="1" stopColor="#c9f3ff"/>
      </linearGradient>
    </defs>
    <rect width="720" height="240" fill={'url(#'+sky+')'}/>
    <g className="pc-pan" style={{transform:'translateX('+(-turn*60)+'px)'}}>
      <rect x="385" y="41" width="70" height="70" fill="#ffffdd" opacity=".24"/>
      <rect x="396" y="52" width="48" height="48" fill="#fff3ac"/>
      {[[28,89],[224,133],[486,50],[661,95],[936,42],[1110,92],[1280,145]].map(([x,y])=>
        <g key={x} transform={'translate('+x+' '+y+')'}>
          <path d="M0 0H142V11H0Z" fill="#c6e8fa"/>
          <path d="M0 0V-12H22V-25H45V-39H87V-25H104V-16H126V-9H142V0Z" fill="#f3fbff"/>
        </g>)}
      <path d="M0 180H1440V240H0Z" fill="#3baad6"/>
      <path d="M0 192H1440V240H0Z" fill="#2989c6"/>
      <path d="M0 222H1440V240H0Z" fill="#2370af"/>
      {Array.from({length:34},(_,i)=><rect key={i} x={i*173%1440} y={184+i*19%51} width={i%3===0?49:23} height="4" fill="#8de3ed" opacity=".8"/>)}
      <g transform="translate(540 0)">
        <path d="M0 240V201H14V185H34V165H86V181H104V208H120V240Z" fill="#33465f"/>
        <path d="M0 201H14V185H34V165H86V181H66V194H34V211H12V226H0Z" fill="#647b8c"/>
        <path d="M26 166H93V177H26Z" fill="#77b557"/>
        <path d="M36 166V131H41V97H45V69H76V97H80V131H85V166Z" fill="#fff5db"/>
        <path d="M41 97H80V117H41ZM36 139H85V155H36Z" fill="#e94e35"/>
        <path d="M60 69H76V97H80V131H85V166H60Z" fill="#282b57" opacity=".23"/>
        <path d="M33 72H88V62H80V38H42V62H33Z" fill="#293d58"/>
        <path d="M48 44H73V61H48Z" fill="#ffce55"/>
        <path d="M36 38V32H45V24H54V16H67V24H76V32H85V38Z" fill="#c84132"/>
        <path d="M48 81H55V91H48ZM48 121H55V131H48ZM54 150H65V166H54Z" fill="#22364c"/>
      </g>
      <g transform="translate(720 0) scale(.666667 1)">
        <Forest/>
        {layers&&<><Pine x={212} y={191} scale={1.16}/><Pine x={265} y={189} scale={.86}/><Pine x={321} y={202} scale={1.3}/></>}
      </g>
    </g>
  </svg>
}

function Costs({values,start,compare}:{values:(number|null)[],start:number,compare?:number[]}){
  return <div className="uv-costs">
    {values.map((n,i)=><span key={i} data-new={i>=start} data-error={compare&&compare[i]!==n}>{n??'?'}</span>)}
  </div>
}

export function UnseenView({run,step}:{run:UnseenRun,step:number}){
  const {turn,old,history,forecast,observed,expected,corrected}=run
  const known=strips-turn,first=(step===3?corrected:expected).first
  const split=100*first/strips+'%'
  return <div className="uv-pair">
    <div className="uv-old">
      <h3>Прошлый кадр</h3>
      <div className="uv-window">
        <Panorama turn={0}/>
        <div className="uv-gone" style={{width:100*turn/strips+'%'}}/>
      </div>
      <Costs values={old} start={strips}/>
      <p>{known?'Затемнённая часть ушла из вида.':'Весь прошлый кадр ушёл из вида.'}</p>
    </div>
    <ArrowRight size={24} aria-hidden="true"/>
    <div className="uv-current">
      <h3>После поворота <span>Новые полосы · {turn} из {strips}</span></h3>
      <div className="uv-window">
        <Panorama turn={turn} layers={step>=2&&run.layers}/>
        <div className="uv-new" style={{width:100*turn/strips+'%'}}/>
        {step>0&&<div className="pc-line" style={{left:split}}/>}
      </div>
      <Costs values={step===0?history:forecast} start={known}/>
      {step>=2&&<Costs values={observed} start={known} compare={forecast}/>}
      {step>0&&<div className="pc-owners">
        <b style={{width:split}}>GPU 1</b>
        <b>GPU 2</b>
      </div>}
      <p>{step===0?'Знак «?» означает, что замера нет.':step===1?'Оценка CPU для каждой полосы. Белая линия разделяет области GPU.':
        'Верхний ряд — прогноз, нижний — замер.'+(run.layers?' Красным отмечены расхождения.':' Оценки совпали.')}</p>
    </div>
  </div>
}
