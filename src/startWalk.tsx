import {useState} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronDown,Code2,Lightbulb,Pause,Play,RotateCcw,X} from 'lucide-react'
import {Code} from './codeblock'
import {worldExcerpt} from './lessonView'
import {startMoments,type StartMoment} from './startModel'
import {StartVisual} from './startVisual'
import {useAutoStep} from './stepMotion'
import './startWalk.css'

function StartCode({moment,gpu,failed}:{moment:StartMoment,gpu:boolean,failed:boolean}){
  const {id,call,lines,codeHint}=moment
  const value=id==='file'?'cmdLine = "'+(gpu?'--gpu':'')+'"':
    id==='options'?'options.gpu = '+gpu:id==='app'?'theApp.options_.gpu = '+gpu:'Initialize() → '+!failed
  const [from,to]=id==='file'?[7,8]:[17,22]
  const excerpt=worldExcerpt(call,'Source.cpp',from,to,[...lines],codeHint,value)
  return <div id="start-source" className="sw-source">
    <Code worldFile={excerpt.worldFile} s={excerpt}/>
    <div><h3>Как прочитать код</h3><p>{codeHint}</p></div>
  </div>
}

function StartQuestion({moment,stop}:{moment:StartMoment,stop:()=>void}){
  const [answer,setAnswer]=useState<number>()
  const right=answer===moment.correct
  return <div className="sw-check" role="group" aria-labelledby="start-question">
    <div><Lightbulb size={20}/><span><b>Проверь себя</b><span id="start-question">{moment.question}</span></span></div>
    <div className="sw-answers">
      {moment.answers.map((label,i)=><button key={label} aria-pressed={i===answer}
        className={answer===i?(right?'sw-yes':'sw-no'):''} onClick={()=>{stop();setAnswer(i)}}>
        {answer===i&&(right?<Check size={16}/>:<X size={16}/>)}{label}
      </button>)}
    </div>
    {answer!==undefined&&<p role="status"><strong>{right?'Верно. ':'Попробуй ещё раз. '}</strong>{moment.why}</p>}
  </div>
}

type Props={gpu:boolean,setGpu:(gpu:boolean)=>void,running:boolean,play:(running:boolean)=>void}

export function StartWalk({gpu,setGpu,running,play}:Props){
  const [index,select]=useState(0)
  const [failed,setFailed]=useState(false)
  const [code,showCode]=useState(false)
  const moments=startMoments(gpu,failed)
  const moment=moments[index],last=moments.length-1
  const auto=useAutoStep(running,index,last,6500,()=>select(index+1),()=>play(false))
  const stop=()=>play(false)
  const pick=(i:number)=>{stop();select(i)}
  const restart=index===last
  const toggle=()=>{
    if(restart)select(0)
    play(!running)
  }
  return <section className="card startWalk" id="start-walk" tabIndex={-1} aria-labelledby="start-title">
    <div className="sw-head">
      <h2 id="start-title"><span>01</span>Что происходит при запуске MGPU-Voxels?</h2>
      <div className="sw-controls">
        <button className="secondary" onClick={toggle} aria-pressed={running}>
          {running?<Pause size={15}/>:<Play size={15}/>}{running?'Пауза':'Автопоказ'}
        </button>
        <button className="secondary" disabled={!index} aria-label="Назад по запуску" onClick={()=>pick(index-1)}><ArrowLeft size={17}/></button>
        <button className="primary" onClick={()=>pick(restart?0:index+1)}>
          {restart?<><RotateCcw size={16}/>Сначала</>:<>Дальше<ArrowRight size={16}/></>}
        </button>
      </div>
    </div>
    <div className="sw-rail" role="group" aria-label="Этапы старта">
      {moments.map(({id,label},i)=><button key={id} onClick={()=>pick(i)} aria-current={index===i?'step':undefined}
        className={i<index?'sw-done':''}>
        <span>{i<index?<Check size={15}/>:i+1}</span>{label}
      </button>)}
    </div>
    <div className="sw-body" {...auto}>
      <div className="sw-stage">
        <StartVisual key={moment.id} scene={moment.id} gpu={gpu} failed={failed} setGpu={setGpu}
          setFailed={value=>{stop();setFailed(value)}} pick={pick}/>
      </div>
      <div className="sw-explain">
        <div aria-live="polite" aria-atomic="true">
          <h3>{moment.title}</h3>
          <p>{moment.text}</p>
          <p className="sw-result" data-error={failed&&index>=3}>{moment.result}</p>
        </div>
        <button className="textlink sw-toggle" aria-expanded={code} aria-controls={code?'start-source':undefined}
          onClick={()=>{stop();showCode(!code)}}>
          <Code2 size={17}/><span>{code?'Скрыть код':'Показать код'} · {moment.call}</span><ChevronDown size={16}/>
        </button>
      </div>
    </div>
    {code&&<StartCode moment={moment} gpu={gpu} failed={failed}/>}
    <StartQuestion key={moment.title} moment={moment} stop={stop}/>
  </section>
}
