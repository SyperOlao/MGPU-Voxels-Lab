import {boneOffset,cloud,noise} from './effectModel'
import type {Vec} from './computeWind'

export function particlePool(request:number,dt:number){
  const dead=[4,5,6,7],alive=[0,1,2,3],spawned:number[]=[]
  const lifetime=[.1,.4,.7,1]
  for(let i=0;i<request&&dead.length;i++){
    const id=dead.pop()!
    alive.push(id)
    spawned.push(id)
    lifetime[id]=.8
  }
  const expired:number[]=[]
  const updated=alive.map(id=>{
    const life=lifetime[id]-dt
    if(life<=0){
      dead.push(id)
      expired.push(id)
      return null
    }
    const velocity=2-10*dt
    return {life,id,velocity,y:1+velocity*dt,frame:Math.floor((1-life)*8)}
  })
  // DecrementCounter adjusts the count only. Keep the actual stored IDs.
  return {alive,spawned,expired,dead,updated,count:alive.length-expired.length}
}

// Parallel Z axes and identity bone rotations in this planar example.
export function displacement(omega:number,first:number){
  const weights=[first,.2,.1,1-first-.2-.1]
  const angular:Vec=[0,0],linear:Vec=[0,0]
  weights.forEach((w,i)=>{
    const a=boneOffset(omega*[1,-.6,.4,-1][i],[1,.65,.25,1.3][i])
    angular[0]+=w*a.x
    angular[1]+=w*a.y
    linear[0]-=.05*w*[2,-1,.3,1][i]
    linear[1]-=.05*w*[.4,1,-1,.25][i]
  })
  return {weights,angular,linear,total:[angular[0]+linear[0],angular[1]+linear[1]] as Vec}
}

export function cloudLayers(u:number,v:number,t:number){
  const q=cloud(u*.5,v*.5,7)
  function layer(scale:number,octaves:number,w:number,decay:number,ridge:boolean){
    const shift=t*scale
    let x=u*scale-q+shift,y=v*scale-q+shift,sum=0
    for(let i=0;i<octaves;i++){
      const n=w*noise(x,y)
      sum+=ridge?Math.abs(n):n
      const old=x
      x=1.6*x+1.2*y+shift
      y=-1.2*old+1.6*y+shift
      w*=decay
    }
    return sum
  }
  const r=layer(1,8,.8,.7,true),f=layer(1,8,.7,.6,false)
  const c=layer(2,7,.4,.6,false)+layer(3,7,.4,.6,true)
  const shape=f*(r+f)
  return {q,r,shape,c,cover:Math.max(0,Math.min(1,.2+3*shape*r+c))}
}
