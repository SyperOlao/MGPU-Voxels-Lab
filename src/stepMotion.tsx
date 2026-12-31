import {useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react'
import {Pause,Play,RotateCcw,SkipForward} from 'lucide-react'
import type {Step} from './traceSteps'
import {cueAt,stepDuration,timing} from './stepTiming'
import {prepareScene} from './motionScene'
import {getMotionSpeed,motionDelta,motionSpeeds,setMotionSpeed,subscribeMotionSpeed} from './motionSpeed'

type State='playing'|'paused'|'done'
type Clock={state:State,seek:(t:number)=>void,pause:()=>void,play:(restart?:boolean)=>void}
const clocks=new WeakMap<HTMLElement,Clock>()

export function SpeedSelect({label='Скорость анимации'}:{label?:string}){
  const speed=useSyncExternalStore(subscribeMotionSpeed,getMotionSpeed,getMotionSpeed)
  return <select value={speed} aria-label={label} title="Скорость анимации во всей лаборатории"
    onChange={event=>setMotionSpeed(Number(event.currentTarget.value))}>
    {motionSpeeds.map(n=><option key={n} value={n}>{n.toLocaleString('ru-RU')}×</option>)}
  </select>
}

// The outer player owns step changes. It may advance only after the nested
// animation has reached its last frame, even after a manual seek or pause.
export function useAutoStep(running:boolean,index:number,end:number,ms:number,next:()=>void,stop:()=>void,part=0){
  const ref=useRef<HTMLDivElement>(null)
  const prev=useRef({index,running})
  useEffect(()=>{
    const scope=ref.current
    if(!scope)return
    const clock=()=>clocks.get(scope)
    const was=prev.current
    prev.current={index,running}
    if(!running){
      if(was.running&&was.index===index&&index<end)clock()?.pause()
      return
    }
    if(index>=end){stop();return}
    if(!was.running&&clock()?.state!=='playing'&&!matchMedia('(prefers-reduced-motion: reduce)').matches)clock()?.play()
    let last=performance.now(),elapsed=0,frame=0
    const loop=(now:number)=>{
      const state=clock()?.state
      if(state!=='paused')elapsed+=motionDelta(now,last)
      last=now
      if(elapsed>=ms&&(!state||state==='done'))next()
      else frame=requestAnimationFrame(loop)
    }
    frame=requestAnimationFrame(loop)
    return ()=>cancelAnimationFrame(frame)
  },[index,running,end,ms,part])
  return {ref,'data-step-view':'','data-step-ms':running?ms:undefined}
}

export function StepMotion({s,source,raw,context}:{s:Step,source:string,raw:string[],context?:string}){
  const bar=useRef<HTMLDivElement>(null)
  const slider=useRef<HTMLInputElement>(null)
  const clock=useRef<Clock|null>(null)
  const [state,status]=useState<State>('done')
  const [index,select]=useState(0)
  const cues=timing(s,source,raw)
  const key=JSON.stringify([source,s.from,s.to,s.phase,s.title,s.active,s.values,s.text,context])
  useLayoutEffect(()=>{
    const panel=bar.current!.closest<HTMLElement>('.lessonCode')!
    const scope=panel.closest<HTMLElement>('[data-step-view]')??panel.closest<HTMLElement>('.gpuWalk,.sideBySide,.greedyRunner')??panel
    const range=slider.current!
    const pre=panel.querySelector('pre')!
    const lines=Array.from(pre.querySelectorAll<HTMLElement>('.srcLine'))
    const reduced=matchMedia('(prefers-reduced-motion: reduce)')
    let scene:ReturnType<typeof prepareScene>|undefined
    let time=0,lastCue=-1,last=0,frame=0
    const duration=stepDuration(cues.length)
    const align=()=>{
      const selected=pre.querySelectorAll<HTMLElement>('.activeSrc')
      if(!selected.length||pre.scrollHeight<=pre.clientHeight)return
      const top=selected[0].offsetTop,tail=selected[selected.length-1],bottom=tail.offsetTop+tail.offsetHeight
      if(top<pre.scrollTop+5||bottom>pre.scrollTop+pre.clientHeight-5){
        pre.scrollTop=top-Math.max(4,(pre.clientHeight-(bottom-top))/2)
      }
    }
    const paint=(p:number)=>{
      time=p
      const current=cueAt(cues,p)
      const id=p===1?cues.length:current
      if(id!==lastCue){
        lastCue=id
        const selected=p===1?s.active:cues[current].lines
        lines.forEach((line,i)=>line.classList.toggle('activeSrc',selected.includes(s.from+i)))
        select(current)
        align()
      }
      range.value=String(Math.floor(p*1000))
      range.setAttribute('aria-valuetext',Math.floor(p*100)+' %')
      scene?.paint(p,cues[current])
    }
    const setState=(value:State)=>{
      controller.state=value
      panel.dataset.motionState=value
      status(value)
    }
    const tick=(now:number)=>{
      const interval=Number(scope.dataset.stepMs)
      const length=interval?Math.min(duration,interval*.85):duration
      const delta=motionDelta(now,last)
      last=now
      paint(Math.min(1,time+delta/length))
      if(time<1)frame=requestAnimationFrame(tick)
      else setState('done')
    }
    const controller:Clock={
      state:'done',
      seek(p){
        cancelAnimationFrame(frame)
        if(p<1)scene??=prepareScene(scope,panel,cues)
        paint(p)
        setState(p===1?'done':'paused')
      },
      pause(){
        if(time<1)controller.seek(time)
      },
      play(restart=false){
        cancelAnimationFrame(frame)
        scene??=prepareScene(scope,panel,cues)
        paint(restart||time===1?0:time)
        setState('playing')
        last=performance.now()
        frame=requestAnimationFrame(tick)
      }
    }
    clock.current=controller
    clocks.set(scope,controller)
    const respectMotion=()=>{if(reduced.matches)controller.seek(1)}
    reduced.addEventListener('change',respectMotion)
    if(reduced.matches)controller.seek(1)
    else controller.play(true)
    const observer=new ResizeObserver(align)
    observer.observe(pre)
    return ()=>{
      cancelAnimationFrame(frame)
      observer.disconnect()
      reduced.removeEventListener('change',respectMotion)
      scene?.dispose()
      clocks.delete(scope)
      clock.current=null
    }
  },[key])
  const cue=cues[index]??cues[0]
  const playing=state==='playing',done=state==='done'
  const toggle=playing?'Приостановить анимацию':done?'Повторить анимацию':'Продолжить анимацию'
  return <div ref={bar} className="stepMotion" role="group" aria-label="Анимация шага">
    <button type="button" aria-label={toggle} title={toggle} onClick={()=>playing?clock.current?.pause():clock.current?.play()}>
      {playing?<Pause/>:done?<RotateCcw/>:<Play/>}
    </button>
    <input ref={slider} type="range" min="0" max="1000" defaultValue="1000" aria-label="Ход анимации шага"
      onChange={event=>clock.current?.seek(+event.currentTarget.value/1000)}/>
    <span className="motionReadout">
      <span className="motionAction">{done?'':cue.action||(cues.length>1?'Часть '+(index+1)+' из '+cues.length:'Выполнение')}</span>
      <span className="motionLines">{done?'Шаг завершён':'Стр. '+cue.lines[0]+(cue.lines.length>1?'–'+cue.lines.at(-1):'')}</span>
    </span>
    <button type="button" disabled={done} aria-label="Показать итог шага" title="Показать итог шага" onClick={()=>clock.current?.seek(1)}><SkipForward/></button>
    <label className="motionRate"><span>Скорость</span><SpeedSelect/></label>
  </div>
}
