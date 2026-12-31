import {useState,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,BookOpen,Check,ChevronDown,ChevronRight,Code2,Lightbulb,Pause,Play,RotateCcw,X} from 'lucide-react'
import {Code} from './codeblock'
import {worldExcerpt} from './lessonView'
import {useAutoStep} from './stepMotion'
import {useQuickCheck} from './study'
import './startWalk.css'

export type WalkMoment={
  id:string,label:string,title:string,text:string,result:string,error?:boolean
  call:string,codeHint:string,file:Parameters<typeof worldExcerpt>[1],from:number,to:number,lines:readonly number[],value:string
  question:string,answers:readonly string[],correct:number,why:string
}
export type WalkPlayer={running:boolean,play:(running:boolean)=>void}

export function WalkLinks({links,remember}:{links:readonly (readonly [string,string])[],remember:()=>void}){
  return <div className="cw-linked" role="group" aria-label="Связанные вкладки">
    {links.map(([label,path])=><a key={path} href={'#'+path} onClick={e=>{
      if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey)remember()
    }}><BookOpen size={15}/>{label}<ChevronRight size={15}/></a>)}
  </div>
}

function WalkCode({moment,id}:{moment:WalkMoment,id:string}){
  const {call,lines,codeHint,file,from,to,value}=moment
  const excerpt=worldExcerpt(call,file,from,to,[...lines],codeHint,value)
  return <div id={id} className="sw-source">
    <Code worldFile={excerpt.worldFile} s={excerpt}/>
    <div><h3>Как прочитать код</h3><p>{codeHint}</p></div>
  </div>
}

function WalkQuestion({moment,stop,id}:{moment:WalkMoment,stop:()=>void,id:string}){
  const [answer,setAnswer]=useQuickCheck(id+'.'+moment.id,moment.question)
  const right=answer===moment.correct
  return <div className="sw-check" role="group" aria-labelledby={id}>
    <div><Lightbulb size={20}/><span><b>Вопрос к шагу</b><span id={id}>{moment.question}</span></span></div>
    <div className="sw-answers">
      {moment.answers.map((label,i)=><button key={label} aria-pressed={i===answer}
        className={answer===i?(right?'sw-yes':'sw-no'):''} onClick={()=>{stop();setAnswer(i)}}>
        {answer===i&&(right?<Check size={16}/>:<X size={16}/>)}{label}
      </button>)}
    </div>
    {answer!==undefined&&<p role="status"><strong>{right?'Верно. ':'Попробуй ещё раз. '}</strong>{moment.why}</p>}
  </div>
}

type Props<T extends WalkMoment>=WalkPlayer & {
  kind:string,number:string,title:string,moments:readonly T[]
  initialIndex?:number
  related?:(moment:T,index:number)=>ReactNode
  children:(moment:T,pick:(index:number)=>void)=>ReactNode
  playback?:(moment:T)=>{part:number,ms:number,next?:()=>void,manual?:boolean}|undefined
  onEnter?:(next:T,previous:T)=>void
  nextIndex?:(current:T)=>number|undefined
  onRestart?:()=>void
}

export function MapWalk<T extends WalkMoment>({kind,number,title,moments,running,play,children,playback,onRestart,onEnter,nextIndex,initialIndex=0,related}:Props<T>){
  const [index,select]=useState(initialIndex)
  const [code,showCode]=useState(false)
  const moment=moments[index],last=moments.length-1
  const action=playback?.(moment)
  function enter(i:number){
    if(i!==index)onEnter?.(moments[i],moment)
    select(i)
  }
  const forward=()=>enter(nextIndex?.(moment)??index+1)
  const end=index===last&&action?.next?last+1:last
  const auto=useAutoStep(running,index,end,action?.ms??6500,action?.next??forward,()=>play(false),action?.part)
  const stop=()=>play(false)
  const pick=(i:number)=>{stop();enter(i)}
  const restart=index===last&&!action?.next
  const reset=()=>{onRestart?.();select(0)}
  const toggle=()=>{
    if(restart)reset()
    play(!running)
  }
  return <section className="card startWalk" id={kind+'-walk'} tabIndex={-1} aria-labelledby={kind+'-title'}>
    <div className="sw-head">
      <h2 id={kind+'-title'}><span>{number}</span>{title}</h2>
      <div className="sw-controls">
        <button className="secondary" onClick={toggle} aria-pressed={running}>
          {running?<Pause size={15}/>:<Play size={15}/>}{running?'Пауза':'Автопоказ'}
        </button>
        <button className="secondary" disabled={!index} aria-label="Назад по разбору" onClick={()=>pick(index-1)}><ArrowLeft size={17}/></button>
        <button className="primary" onClick={()=>{stop();if(restart)reset();else if(action?.manual&&action.next)action.next();else forward()}}>
          {restart?<><RotateCcw size={16}/>Сначала</>:<>Дальше<ArrowRight size={16}/></>}
        </button>
      </div>
    </div>
    <div className="sw-rail" role="group" aria-label="Этапы разбора">
      {moments.map(({id,label},i)=><button key={id} onClick={()=>pick(i)} aria-current={index===i?'step':undefined}
        className={i<index?'sw-done':''}>
        <span>{i<index?<Check size={15}/>:i+1}</span>{label}
      </button>)}
    </div>
    <div className="sw-body" {...auto}>
      <div className="sw-stage" key={moment.id}>{children(moment,pick)}</div>
      <div className="sw-explain">
        <div aria-live="polite" aria-atomic="true">
          <h3>{moment.title}</h3>
          <p>{moment.text}</p>
          <p className="sw-result" data-error={moment.error}>{moment.result}</p>
        </div>
        <button className="textlink sw-toggle" aria-expanded={code} aria-controls={code?kind+'-source':undefined}
          onClick={()=>{stop();showCode(!code)}}>
          <Code2 size={17}/><span>{code?'Скрыть код':'Показать код'} · {moment.call}</span><ChevronDown size={16}/>
        </button>
        {related?.(moment,index)}
      </div>
    </div>
    {code&&<WalkCode moment={moment} id={kind+'-source'}/>}
    <WalkQuestion key={moment.question} moment={moment} stop={stop} id={kind+'-question'}/>
  </section>
}
