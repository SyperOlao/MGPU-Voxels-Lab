import {useId,useState} from 'react'
import {Pause,Play,RotateCcw,StepForward} from 'lucide-react'
import {useAutoStep} from './stepMotion'
import {strips} from './dualBalanceModel'
import {forestWidth,type CameraFrame} from './dualCameraModel'
import './dualCamera.css'

export function Pine({x,y,scale}:{x:number,y:number,scale:number}){
  return <g transform={'translate('+x+' '+y+') scale('+scale+')'}>
    <path d="M-10 0h46v4h-46z" fill="#18493a" opacity=".48"/>
    <path d="M-6 0v-39H6V0Z" fill="#874933"/><path d="M0 0v-39h6V0Z" fill="#492d2d"/>
    {[27,21,14,7].map((w,i)=><g key={w} transform={'translate(0 '+(-18-i*17)+')'}>
      <rect x={-w} y="-21" width={2*w} height="21" fill={i<2?'#128059':'#36a558'}/>
      <path d={'M0 0v-21h'+w+'V0Z'} fill={i<2?'#0c504a':'#13714b'}/>
      <rect x={-w} y="-21" width={w} height="5" fill="#93d654"/>
      <rect x={-w} y="-16" width="5" height="9" fill="#5dbc4a"/>
    </g>)}
  </g>
}

export function Forest(){
  return <>
    <path d="M0 188V126H20V96H44V76H68V56H91V42H118V61H144V85H170V95H232V74H254V54H279V66H299V87H326V114H347V141H360V188Z" fill="#5397a1"/>
    <path d="M20 96H44V76H68V56H91V42H118V61H92V79H67V96H50V118H20Z" fill="#90bead"/>
    <path d="M68 56H91V42H118V61H144V72H112V63H92V69H68Z" fill="#e1f6fa"/>
    <path d="M0 142H24V128H66V111H145V136H239V109H304V125H336V151H360V240H0Z" fill="#285950"/>
    {[34,80,113,139,220,259,291,326].map((x,i)=><Pine key={x} x={x} y={i%3===0?153:133} scale={i%2?.86:.64}/>)}
    <path d="M0 167H43V149H94V137H211V156H293V141H339V169H360V240H0Z" fill="#74452f"/>
    <path d="M0 186H66V163H133V176H206V196H264V173H321V191H360V240H0Z" fill="#4a4145"/>
    {Array.from({length:42},(_,i)=><rect key={i} x={i*47%344} y={181+(i*19)%47} width="14" height="12" fill={['#77554c','#334352','#605461'][i%3]}/>)}
    <path d="M0 167H43V149H94V137H211V156H293V141H339V169H360" stroke="#468832" strokeWidth="17" fill="none"/>
    <path d="M0 158H43V140H94V128H211V147H293V132H339V160H360" stroke="#92d444" strokeWidth="7" fill="none"/>
    <path d="M167 145H216V167H203V192H225V240H176V198H158V171H167Z" fill="#1683ce"/>
    <path d="M169 146H189V168H178V191H195V240H180V197H161V170H169Z" fill="#55e4f8"/>
    <path d="M161 168H191M161 192H204M181 224H195" stroke="#c7ffff" strokeWidth="5"/>
    <g transform="translate(113 94)">
      <path d="M0 0H67V42H0Z" fill="#db853e"/><path d="M42 0H67V42H42Z" fill="#8b452a"/>
      <path d="M46 -30H56V0H46Z" fill="#604248"/>
      <path d="M-6 6V-3H3V-11H12V-19H21V-27H53V-19H62V-11H69V-3H76V6Z" fill="#993f2e"/>
      <path d="M-6 0H4V-9H13V-17H22V-25H29V-17H36V-9H45V0Z" fill="#ffb143"/>
      <path d="M7 42V14H21V42ZM27 14H39V28H27ZM49 14H60V28H49Z" fill="#66302a"/>
      <path d="M29 16H37V26H29ZM51 16H58V26H51Z" fill="#fff49c"/>
    </g>
    <Pine x={27} y={150} scale={.93}/><Pine x={75} y={145} scale={1.26}/>
    <Pine x={106} y={172} scale={.72}/><Pine x={243} y={157} scale={1.1}/>
    <Pine x={285} y={136} scale={1.32}/><Pine x={329} y={162} scale={.95}/>
    <path d="M0 213H34V196H86V181H142V240H0ZM247 220H273V194H324V176H360V240H247Z" fill="#203849"/>
    <path d="M0 213H34V196H86V181H142M247 220H273V194H324V176H360" fill="none" stroke="#309354" strokeWidth="9"/>
    <Pine x={49} y={197} scale={.59}/><Pine x={125} y={181} scale={.54}/><Pine x={305} y={196} scale={.7}/>
  </>
}

type View=Pick<CameraFrame,'turn'|'forestStart'|'first'>
function CameraView({turn,forestStart,first,span,numberForest}:View&{span:number,numberForest?:boolean}){
  const sky=useId()
  return <div className="pc-window">
    <div className="pc-owners">
      <b style={{width:100*first/strips+'%'}}>GPU 1<span> · {first}</span></b>
      <b>GPU 2<span> · {strips-first}</span></b>
    </div>
    <svg viewBox="0 0 720 240" aria-hidden="true">
      <defs>
        <linearGradient id={sky} x2="0" y2="1">
          <stop stopColor="#409fec"/><stop offset="1" stopColor="#c9f1ff"/>
        </linearGradient>
      </defs>
      <rect width="720" height="240" fill={'url(#'+sky+')'}/>
      <g className="pc-pan" style={{transform:'translateX('+(-turn*10)+'px)'}}>
        <rect x="145" y="33" width="62" height="62" fill="#fffed1" opacity=".24"/>
        <rect x="154" y="42" width="44" height="44" fill="#ffe885"/>
        {[[29,113,1],[202,163,1.3],[320,45,.8],[458,94,1],[570,36,1.2],[674,174,.9],[62,192,.58]].map(([x,y,s])=>
          <g key={x} transform={'translate('+x+' '+y+') scale('+s+')'}>
            <path d="M0 0H102V9H0Z" fill="#d0edfe"/>
            <path d="M0 0V-10H21V-20H37V-29H68V-16H83V-10H102V0Z" fill="#fff" opacity=".94"/>
          </g>)}
      </g>
      <g className="pc-pan" style={{transform:'translateX('+forestStart*720/strips+'px)'}}>
        <g transform={'scale('+span/forestWidth+' 1)'}><Forest/></g>
      </g>
    </svg>
    <div className="pc-strips" aria-hidden="true">
      {Array.from({length:strips},(_,i)=><span key={i} className={i<first?'dg-one':'dg-two'}>
        <i data-forest={i>=forestStart&&i<forestStart+span}>
          {numberForest&&i>=forestStart&&i<forestStart+span&&i-forestStart+1}
        </i>
      </span>)}
    </div>
    <div className="pc-line" style={{left:100*first/strips+'%'}}/>
  </div>
}

type PlayerProps={
  frame:View & {index:number}
  span:number
  numberForest?:boolean
  sweep:number[]
  onTurn:(turn:number)=>void
  onReset:()=>void
}

export function CameraPlayer({frame,span,numberForest,sweep,onTurn,onReset}:PlayerProps){
  const [position,seek]=useState(0),[running,play]=useState(false)
  const max=strips-span
  function advance(pos:number){
    seek(pos)
    onTurn(sweep[pos])
  }
  function turn(value:number){
    play(false)
    advance(sweep.indexOf(value))
  }
  const auto=useAutoStep(running,frame.index,Infinity,650,()=>advance((position+1)%sweep.length),()=>play(false))
  return <div {...auto}>
    <div className="pc-stage">
      <CameraView {...frame} span={span} numberForest={numberForest}/>
      <label className="pc-angle">
        <span>Лес справа</span>
        <input type="range" min="0" max={max} step="1" value={frame.turn} aria-label="Поворот камеры"
          aria-valuetext={'Начало леса с полосы '+(frame.forestStart+1)} onChange={e=>turn(+e.target.value)}/>
        <span>Лес слева</span>
      </label>
    </div>
    <div className="pc-controls">
      <button className="primary" onClick={()=>play(!running)}>{running?<Pause size={16}/>:<Play size={16}/>}{running?'Пауза':'Автоповорот'}</button>
      <button className="secondary" onClick={()=>{play(false);advance(position)}}><StepForward size={16}/>Ещё кадр</button>
      <button className="secondary" onClick={()=>turn(frame.turn<max/2?max:0)}>Резкий поворот</button>
      <button className="secondary" onClick={()=>{play(false);seek(0);onReset()}}><RotateCcw size={15}/>Сначала</button>
    </div>
  </div>
}
