import {useState,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight,Pause,Play,RotateCcw,Route} from 'lucide-react'
import {useAutoStep} from './stepMotion'

type PlayerProps={
  title:string
  count:number
  children:(step:number,jump:(step:number)=>void)=>ReactNode
}

export function FramePlayer({title,count,children}:PlayerProps){
  const [step,select]=useState(0),[running,play]=useState(false)
  const last=count-1
  const auto=useAutoStep(running,step,last,4100,()=>select(step+1),()=>play(false))
  const jump=(n:number)=>{play(false);select(n)}
  return <section className="card">
    <div className="sg-bar">
      <h2><Route/>{title}</h2>
      <div className="sg-controls">
        <button className="secondary" onClick={()=>{if(step===last)select(0);play(!running)}}>
          {running?<Pause size={15}/>:<Play size={15}/>}{running?'Пауза':'Пуск'}
        </button>
        <button className="icon" aria-label="Предыдущий этап" disabled={!step} onClick={()=>jump(step-1)}><ChevronLeft/></button>
        <span>{step+1} из {count}</span>
        <button className="icon" aria-label={step===last?'Вернуться к началу':'Следующий этап'} onClick={()=>jump(step===last?0:step+1)}>
          {step===last?<RotateCcw size={19}/>:<ChevronRight/>}
        </button>
      </div>
    </div>
    <div {...auto}>{children(step,jump)}</div>
  </section>
}
