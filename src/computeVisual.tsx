import {excerpt} from './traceSteps'
import {Matrix} from './renderView'
import snapshot from './computeSources.json'
export type {Experiment} from './cpuVisual'

export function source(id:keyof typeof snapshot.parts,title:string,active:number[],hint:string){
  const {path,from,lines}=snapshot.parts[id]
  return {...excerpt(title,0,from,from+lines.length-1,active,hint),
    local:{path,lines,repoRelative:true,revision:snapshot.sha}}
}
const palette=['#2068a9','#14866d','#ab5831','#6947ae','#973976','#405990','#50762c','#a24849']
export function Numbers({label,values,focus=-1}:{label:string,values:number[],focus?:number}){
  return <Matrix label={label} width={4} values={values.map(String)}
    colors={values.map((n,i)=>i===focus?'#1562ce':focus>=0?'#526881':palette[(n&7)])}/>
}
export const hex=(v:number)=>'0x'+v.toString(16).padStart(8,'0').toUpperCase()
