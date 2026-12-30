export const motionSpeeds:readonly number[]=[.1,.25,.5,.75,1,1.5,2,4]
const storageKey='mgpu-voxels-lab.motionSpeed.v1'
const initialSpeed=.5

function storedSpeed(){
  try{
    const value=Number(localStorage.getItem(storageKey))
    if(motionSpeeds.includes(value))return value
  }catch{ /* The standalone page can run with storage disabled. */ }
  return initialSpeed
}

let speed=storedSpeed()
const listeners=new Set<()=>void>()

export const getMotionSpeed=()=>speed
export function subscribeMotionSpeed(listener:()=>void){
  listeners.add(listener)
  return ()=>{listeners.delete(listener)}
}

function update(value:number){
  if(value===speed)return
  speed=value
  for(const listener of listeners)listener()
}

export function setMotionSpeed(value:number){
  if(!motionSpeeds.includes(value))return
  update(value)
  try{localStorage.setItem(storageKey,String(value))}catch{ /* Keep the setting for this session. */ }
}

if(typeof window!=='undefined'){
  window.addEventListener('storage',event=>{
    if(event.key===storageKey||event.key===null)update(storedSpeed())
  })
}

// Both clocks accumulate virtual milliseconds. A new speed changes only
// the next increment, preserving the current cue and the delay already spent.
export const motionDelta=(now:number,last:number)=>Math.max(0,now-last)*speed
