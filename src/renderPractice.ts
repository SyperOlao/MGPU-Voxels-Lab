import type {Exercise,Practice,PracticeTask} from './cppPractice'
import {cpuChapters,type CpuChapter} from './cpuCourseModel'
import {cpuLabIndex,cpuLabs,isCpuGroup} from './cpuPaths'
import {singleChapters,type SingleChapter} from './singleCourseModel'
import {chapters as dualChapters,type Chapter} from './dualCourseModel'
import {effectFor,effects,type EffectId} from './effectModel'
import {cpuExercises} from './cpuPractice'
import {singleExercises} from './singlePractice'
import {dualExercises} from './dualPractice'

// Use the lesson's canonical path for both the index and the saved draft.
// In particular, the two GPU courses have separate drafts for the same effect.
function task(path:string,label:string,exercise:Exercise):PracticeTask{
  return {id:path,href:'#'+path,label,exercise}
}

const cpuTasks=cpuChapters.flatMap(({id,path,title})=>
  isCpuGroup(id)?cpuLabs[id].map(([slug,name])=>task(path+'/'+slug,name,cpuExercises[slug])):
    [task(path,title,cpuExercises[id])])

export function cpuPractice({id,path}:CpuChapter,selected?:string):Practice{
  const slug=isCpuGroup(id)?cpuLabs[id][cpuLabIndex(id,selected)][0]:null
  return {tasks:cpuTasks,id:slug?path+'/'+slug:path}
}

function effectTasks(path:string,bank:Record<EffectId,Exercise>){
  return effects.map(({id,name})=>task(path+'/'+id,name,bank[id]))
}
const singleTasks=singleChapters.flatMap(({id,path,title})=>
  id==='effects'?effectTasks(path,singleExercises.effects):[task(path,title,singleExercises[id])])
const dualTasks=dualChapters.flatMap(({id,path,title})=>
  id==='effects'?effectTasks(path,dualExercises.effects):[task(path,title,dualExercises[id])])

export function singlePractice({id,path}:SingleChapter,selected?:string):Practice{
  return {tasks:singleTasks,id:id==='effects'?path+'/'+effectFor(false,selected).id:path}
}
export function dualPractice({id,path}:Chapter,selected?:string):Practice{
  return {tasks:dualTasks,id:id==='effects'?path+'/'+effectFor(true,selected).id:path}
}
