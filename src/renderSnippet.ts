import {excerpt} from './traceSteps'
import snapshot from './renderSources.json'

export type Part=keyof typeof snapshot.parts
export function snippet(id:Part,title:string,active:number[],hint:string,...values:string[]){
  const {path,from,lines}=snapshot.parts[id]
  return {...excerpt(title,0,from,from+lines.length-1,active,hint,...values),
    local:{path,lines,repoRelative:true,revision:snapshot.sha}}
}
