import {unseenRun} from './dualUnseenModel'

export const modes=[
  {id:'reserve',name:'Резерв у CPU'},
  {id:'queued',name:'Всё в очереди GPU 2'},
  {id:'whole',name:'Целые полосы'}
] as const
export type Mode=typeof modes[number]['id']

// Continue the dense forest example. The last two strips on GPU 2 take
// four ms each, twice as long as predicted. All times are in milliseconds.
const scene=unseenRun(4,true)
export const decision=scene.measured.ms1
// At the decision point only strip 11 on GPU 2 has finished. Use its
// duration to price the two similar halves of strip 12.
const stripMs=scene.measured.times[scene.expected.first]
export const withoutHelp=stripMs*2
export const dispatch=0.25
export const tileMs=stripMs/2
export const helperMs=tileMs/2

export function assistPlan(mode:Mode,copyMs:number){
  const submitted=decision+dispatch
  const drawn=submitted+helperMs
  const available=drawn+copyMs
  const otherDone=3*tileMs
  const withHelp=Math.max(available,otherDone)
  // Only an unsubmitted job can change owners. Keep it local on a tie.
  const help=mode==='reserve'&&withHelp<withoutHelp
  const finish=help?withHelp:withoutHelp
  const jobs=mode==='whole'?['11','12']:['11А','11Б','12А','12Б']
  const duration=withoutHelp/jobs.length
  const tasks=jobs.map((name,i)=>{
    const reserved=mode==='reserve'&&i===jobs.length-1
    const moved=reserved&&help
    const start=moved?submitted:i*duration
    return {name,reserved,gpu:moved?1:2,submitted:reserved?submitted:0,
      start,end:moved?drawn:start+duration,ready:moved?available:start+duration}
  })
  return {mode,copyMs,submitted,drawn,available,otherDone,withHelp,help,finish,tasks}
}

export type AssistPlan=ReturnType<typeof assistPlan>
export function taskState(task:AssistPlan['tasks'][number],time:number){
  if(time<task.submitted)return 'reserved'
  if(time<task.start)return 'queued'
  if(time<task.end)return 'rendering'
  if(time<task.ready)return 'copying'
  return 'ready'
}
