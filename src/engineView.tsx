import {useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowRight,ChevronRight,Code2,ListOrdered} from 'lucide-react'
import type {Analysis} from './engineAnalysis'
import {HighlightedCode} from './codeHighlight'
import {renderIsland,initialView} from './singleGpuExperiments'

export const number=(n:number,digits=2)=>n.toLocaleString('ru-RU',{maximumFractionDigits:digits})

export function Explanation({title,children,code,hlsl=false}:{title:string,children:ReactNode,code:string,hlsl?:boolean}){
  const language=hlsl?'HLSL':'C++'
  return <div className="eng-explain">
    <div aria-live="polite"><h3>{title}</h3><p>{children}</p></div>
    <div className="eng-code">
      <b><Code2 size={16}/>{language} · учебный пример</b>
      <pre><HighlightedCode code={code} language={language}/></pre>
    </div>
  </div>
}

export function Breakdown({data,running=false}:{data:Analysis,running?:boolean}){
  const {title,rows,focus=0,project,link,experiment,language='C++'}=data
  const [picked,select]=useState<number>()
  const index=picked??focus
  const row=rows[index]
  return <>
    <div className="eng-grid eng-log eng-analysis">
      <div>
        <h3><ListOrdered size={19}/>{title}</h3>
        <div className="eng-entries" role="group" aria-label={title}>
          {rows.map(({label,value},i)=><button key={label} aria-pressed={i===index} onClick={()=>select(i)}>
            <span>{label}</span><strong>{value}</strong><ChevronRight size={15}/>
          </button>)}
        </div>
      </div>
      <div className="eng-message" aria-live={running?'off':'polite'} aria-atomic="true">
        <h3>{row.title}</h3>
        <p>{row.text}</p>
        <div className="eng-code">
          <b><Code2 size={16}/>{language} · учебный пример</b>
          <pre><HighlightedCode code={row.code} language={language}/></pre>
        </div>
      </div>
      <div className="eng-project">
        <b>В MGPU-Voxels</b>
        <p>{project}</p>
        <a className="textlink" href={link[1]}>{link[0]}<ArrowRight size={15}/></a>
      </div>
    </div>
    <details>
      <summary>{experiment[0]}</summary>
      <p>{experiment[1]}</p>
      <p>{experiment[2]}</p>
    </details>
  </>
}

// The island has a fixed vertical field of view. A narrower viewport crops
// its sides after reprojection. Before resize the old image simply stretches.
export function Island({correct=true}:{correct?:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const {rgba,width,height}=renderIsland(initialView)
    const el=canvas.current!
    el.width=width
    el.height=height
    el.getContext('2d')!.putImageData(new ImageData(rgba,width,height),0,0)
  },[])
  return <canvas className="eng-island" ref={canvas} style={{objectFit:correct?'cover':'fill'}} aria-hidden="true"/>
}
