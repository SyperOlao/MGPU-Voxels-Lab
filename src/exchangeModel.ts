// Sizes in bytes, clock values in milliseconds. Each fence belongs to one timeline.
export const align=(n:number,unit:number)=>Math.ceil(n/unit)*unit
export const reached=(completed:number,target:number)=>completed>=target
export function objectCapacity(count:number,previous:number){
  return previous>=count?previous:count===1?1:align(count,64)
}
export function meshReserve(side:number,layers:number,mode:number,free:number){
  const batch=4*3
  const reserve=mode===2?0:mode===1?Math.min(128,batch+2*side*layers):batch
  const released=reserve?Math.min(4,Math.max(0,free-reserve)):free
  return {reserve,released,remaining:free-released}
}
export function constants(bytes:number,index:number){
  const stride=align(bytes,256),offset=index*stride
  return {bytes,stride,offset,end:offset+bytes,padding:stride-bytes}
}

export function uploadPage(bytes:number,alignment:number,pages=[{size:2048,used:1536},{size:2048,used:624}]){
  const reserved=align(bytes,alignment)
  const index=pages.findIndex(p=>align(p.used,alignment)+reserved<=p.size)
  const page=pages[index]??{size:Math.max(2048,reserved),used:0}
  const offset=align(page.used,alignment)
  return {index:index<0?pages.length:index,created:index<0,size:page.size,used:page.used,
    offset,reserved,end:offset+reserved,waste:offset-page.used+reserved-bytes}
}

export function texture(width:number,height:number,bpp=4){
  const row=width*bpp,pitch=align(row,256)
  return {row,pitch,payload:row*height,upload:pitch*height,pad:pitch-row}
}

export function chunkTransfer(n:number,edits:boolean,resident:boolean){
  const ids=16**3,header=64,sides=6*16**2
  const generation=n*(256*16+32*16+(edits?ids:0))
  const mesh=n*(header+(resident?sides:18**3))
  return {generation,mesh,copy:n*header+(resident?0:n*18**3),returnIds:n*ids*(edits?2:1),
    saved:resident?n*(18**3-sides):0}
}

export function dependency(producedAt:number,mode:'event'|'queue'|'poll',at=2){
  const ready=producedAt<=at
  const cpu=mode==='event'?Math.max(at,producedAt):at
  const gpu=mode==='poll'&&!ready?null:Math.max(at,producedAt)
  return {ready,cpu,gpu,waitCpu:cpu-at,waitGpu:gpu===null?0:gpu-cpu}
}

// The temporary barrier list is returned to the pool even when it was empty.
export function submissions(pending:boolean[],done:number){
  const lists=pending.flatMap((p,i)=>p?['B'+i,'L'+i]:['L'+i])
  const recycled=reached(done,12)?2*pending.length:0
  return {lists,recycled,held:2*pending.length-recycled}
}

export function frameReuse(frame:number,completed:number,backlog:number){
  const slot=frame%3,target=Math.max(0,frame-2),wait=!reached(completed,target)
  // After the wait, five last references are retired in this example.
  const retired=backlog+5,freed=Math.min(8,retired)
  return {slot,target,wait,freed,remaining:retired-freed}
}

export function batchState(n:number,complete:boolean){
  // At entry 14 jobs have been collected and 16 submitted. One fence per batch.
  const collected=14,submitted=16,recorded=Math.min(n,16-(submitted-collected))
  const last=submitted+recorded,done=complete?last:submitted
  const ready=done-collected
  return {recorded,last,done,ready,deferred:n-recorded,slots:Array.from({length:recorded},(_,i)=>(submitted+i)%16),
    first:collected%16,remaining:last-done}
}

export function waterReadback(cells:number,count:number,capacity:number,other:number,attempted:number,overflow:boolean){
  const limit=Math.min(capacity,cells*6),total=count+other
  const valid=count<=limit&&total<=3*17*16**2&&total===(overflow?0:attempted)
  return {limit,valid,copied:64+4*limit,read:64+(valid?4*count:0),publish:valid&&!overflow}
}

export function publishBatch(done:number,revision:number,current:boolean){
  const jobs=[{fence:7,revision:1},{fence:7,revision:2},{fence:9,revision:3}]
  return jobs.map(j=>!reached(done,j.fence)?'pending':j.revision!==revision||!current?'stale':'publish')
}

export function readTicks(completed:number,readyAt:number,delta:number,hz:number,resolved:boolean){
  if(!reached(completed,readyAt))return {status:'pending'} as const
  if(!resolved)return {status:'unresolved'} as const
  return {status:'ready',us:Math.floor(delta*1e6/hz)} as const
}

export function openShared(failAt:number){
  const created=failAt!==1,handle=created&&failAt!==2,opened=handle&&failAt!==3
  return {created,handle,opened,closed:handle,installed:opened}
}

export function splitCopy(percent:number,full:boolean){
  const w=1920,h=1080,columns=full?w:Math.floor(w*percent/100)
  const bytes=columns*h*4
  return {columns,bytes,operations:2,localTraffic:bytes*2}
}

export function simpleSample(primary:number,secondary:number,copyTime:number){
  const shared=primary+copyTime,start=Math.max(shared,secondary)
  return {shared,start,finish:start+copyTime,cpuUntil:secondary,stall:start-secondary}
}

export function independent(copyMs:number,directMs:number){
  return {elapsed:Math.max(copyMs,directMs),serial:copyMs+directMs}
}

export function grassPoll(completed:number,hasLocal:boolean){
  const submit=reached(completed,9)
  return {submit,version:submit?9:hasLocal?8:null}
}

export function animationSlot(dispatch:number,completed:number){
  const slot=dispatch%3,fence=dispatch+1
  return {slot,next:(slot+1)%3,fence,ready:reached(completed,fence)}
}

export function ssrTransfer(pixels:number,presentOnSecond:boolean,busy:boolean){
  return {inputs:busy?0:3,outputs:busy||presentOnSecond?0:1,submitted:!busy,
    // This compares texels, not bytes. Formats may have different sizes.
    texels:busy?0:pixels*(presentOnSecond?3:4)}
}

// Compare real call sequences with explicit alternatives. Values model possible
// schedules, not observed timings or guarantees about any particular adapter.
export function particleSignal(finish:number,queued:boolean){
  const signal=queued?finish:1,start=Math.max(3,signal)
  return {signal,start,early:Math.max(0,finish-start)}
}

export function dofReturn(finish:number,separate:boolean,first:boolean){
  const read=first?null:Math.max(5,separate?finish:2)
  return {read,early:read===null?0:Math.max(0,finish-read)}
}

export function fluidTransfer(completeAt:number,policy:number){
  const previousReady=completeAt<=4
  const submit=previousReady?4:policy===1?completeAt:null
  if(submit===null)return {submit,start:null,finish:null,early:0,dt:0,carry:32}
  const finish=submit+5,start=policy===2?finish:submit+1
  return {submit,start,finish,early:Math.max(0,finish-start),dt:32,carry:0}
}

export function wrongFence(done:number,correct:boolean){
  const required=9,requested=correct?required:6
  const after=Math.max(done,requested)
  return {required,requested,after,safe:reached(after,required)}
}

export function reuseShared(period:number,slots:number,protect:boolean){
  const writeEnd=3,readEnd=writeEnd+6,raw=period*slots
  const overwrite=protect?Math.max(readEnd,raw):raw
  return {writeEnd,readEnd,raw,overwrite,early:Math.max(0,readEnd-overwrite),wait:overwrite-raw}
}
