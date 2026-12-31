import {splitFrame} from './dualGpuModel'

// Tenths of a millisecond. Both adapters run the full scene passes.
// Only final output and the copy to the shared resource scale with width.
export function dualCpuPlan(share:number){
  const split=splitFrame(share)
  const submit=20,waitStart=submit+10
  const leftDraw=submit+60+Math.round(40*share/100)
  const sharedReady=leftDraw+Math.round(20*share/100)
  const rightDraw=submit+60+Math.round(40*(100-share)/100)
  const assemble=Math.max(sharedReady,rightDraw)
  const finish=assemble+5
  // SFRApp::Draw first waits on the CPU for GPU 2's render submission.
  // It then enqueues a GPU wait on the shared fence before the final copy.
  return {split,submit,waitStart,leftDraw,sharedReady,rightDraw,assemble,finish,
    cpuWait:rightDraw-waitStart,queueWait:assemble-rightDraw}
}

export type DualCpuPlan=ReturnType<typeof dualCpuPlan>
export const queueStages=['План','Запуск','Поток CPU','Очередь','Сборка','Итог']

export function queueMoment(plan:DualCpuPlan,step:number){
  const {submit,waitStart,sharedReady,rightDraw,assemble,finish}=plan
  // Sample the copy in progress even when both inputs became ready at once.
  const now=[0,submit,waitStart,rightDraw,assemble+2,finish][step]
  return {
    now,
    cpuBlocked:now>=waitStart&&now<rightDraw,
    queueBlocked:now>=rightDraw&&now<sharedReady,
    sharedFence:now>=sharedReady?42:41,
    localFence:now>=finish?86:now>=rightDraw?85:84,
    copySubmitted:now>=rightDraw,
    copying:now>=assemble&&now<finish,
    reusable:now>=finish
  }
}
