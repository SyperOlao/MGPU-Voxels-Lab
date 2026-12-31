import {useState} from 'react'
import {EffectLesson} from './effectLesson'
import {SharedPass} from './sharedPass'
import {chapters,type Chapter} from './dualCourseModel'
import {quizzes,attemptsKey} from './dualQuestions'
import {GpuCourse} from './gpuCourse'
import {dualPractice} from './renderPractice'
import {DualBufferLesson} from './dualBufferLesson'
import {VoxelGpuLesson} from './voxelGpuLesson'
import {Balance,SplitLesson} from './dualGpuLesson'
import {DualCpuLesson} from './dualCpuLesson'
import {DualBalanceLesson} from './dualBalanceLesson'
import {DualCameraLesson} from './dualCameraLesson'
import {DualMovingLesson} from './dualMovingLesson'
import {DualUnseenLesson} from './dualUnseenLesson'
import {DualAssistLesson} from './dualAssistLesson'
import {DualReserveLesson} from './dualReserveLesson'
import {Basics,Methods,SyncLab,Bandwidth} from './dualExperiments'

export function DualCourse({chapter,go,selected}:{chapter:Chapter,go:(page:number)=>void,selected?:string}){
  const [share,change]=useState(50)
  const id=chapter.id
  return <GpuCourse chapter={chapter} chapters={chapters} quizzes={quizzes} attemptsKey={attemptsKey}
    practice={dualPractice(chapter,selected)}
    previous={{path:'single-gpu',title:'Рендер на 1 GPU'}}>
    {id==='intro'&&<Basics/>}
    {id==='methods'&&<Methods/>}
    {id==='split'&&<SplitLesson share={share} change={change}/>}
    {id==='cpu'&&<DualCpuLesson share={share} change={change}/>}
    {id==='balance'&&<DualBalanceLesson/>}
    {id==='camera'&&<DualCameraLesson/>}
    {id==='moving'&&<DualMovingLesson/>}
    {id==='unseen'&&<DualUnseenLesson/>}
    {id==='assist'&&<DualAssistLesson/>}
    {id==='reserve'&&<DualReserveLesson/>}
    {id==='buffers'&&<DualBufferLesson go={go}/>}
    {id==='sync'&&<><SyncLab/><SharedPass/><a className="textlink worldLink" href="#exchange/risks">Проверить синхронизацию на примерах DX12 →</a></>}
    {id==='speed'&&<div className="sg-lesson dg-lesson"><Balance share={share} change={change}/><Bandwidth/></div>}
    {id==='chunks'&&<VoxelGpuLesson go={go}/>}
    {id==='effects'&&<EffectLesson dual selected={selected}/>}
  </GpuCourse>
}
