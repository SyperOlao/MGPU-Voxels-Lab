export type Vec=[number,number]
export const size=32
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const smooth=(a:number,b:number,x:number)=>{
  const t=clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
export const magnitude=([x,y]:Vec)=>Math.hypot(x,y)
export const mixVec=(a:Vec,b:Vec,t:number):Vec=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const zero:Vec=[0,0]
const index=(x:number,y:number)=>y*size+x
function grid<T>(fn:(x:number,y:number,i:number)=>T){
  return Array.from({length:size*size},(_,i)=>fn(i%size,Math.floor(i/size),i))
}
export function sampleWind(field:Vec[],x:number,y:number){
  const u=Math.floor(x),v=Math.floor(y)
  const at=(a:number,b:number)=>field[index(Math.max(0,Math.min(size-1,a)),Math.max(0,Math.min(size-1,b)))]
  const row=(j:number)=>mixVec(at(u,j),at(u+1,j),x-u)
  return mixVec(row(v),row(v+1),y-v)
}

// One horizontal inlet, optional circular impulse and a rectangular obstacle.
// Y points up in the velocity vector and down in texture coordinates.
export function windStep(iterations:number,wall:boolean,strength:number,impulse:boolean){
  const dt=1/30
  const edge=(x:number,y:number)=>Math.min(x,y,size-1-x,size-1-y)
  const solid=grid((x,y)=>edge(x,y)===0||(wall&&x>=16&&x<=17&&y>=9&&y<=22))
  const previous=grid<Vec>((x,y,i)=>solid[i]?zero:[4*Math.exp(-((y-15)**2)/55),1.2*Math.sin(x/5)])
  const velocity=grid<Vec>((x,y,i)=>{
    if(solid[i])return zero
    const [vx,vy]=previous[i],u=(x+.5)/size,v=(y+.5)/size
    const back=sampleWind(previous,x-vx*dt,y+vy*dt)
    const average=mixVec(mixVec(previous[i-1],previous[i+1],.5),mixVec(previous[i-size],previous[i+size],.5),.5)
    const inlet=(1-smooth(0,.08,u))*(1-smooth(.328,.4,Math.abs(v-.5)))
    const speed=mixVec(back,average,.1)
    speed[0]+=100*strength*dt*inlet
    speed[0]*=.98
    speed[1]*=.98
    const dx=u-.36,dy=v-.5,r=Math.hypot(dx,dy)
    if(impulse&&r<.13){
      speed[0]+=dx/r*strength*36*dt
      speed[1]+=dy/r*strength*36*dt
    }
    return speed
  })
  const divergence=(v:Vec[])=>grid((x,y,i)=>solid[i]?0:
    (v[i+1][0]-v[i-1][0]+v[i-size][1]-v[i+size][1])*.5)
  const div=divergence(velocity)
  let pressure=Array<number>(size*size).fill(0)
  const read=(x:number,y:number)=>edge(x,y)<=1||solid[index(x,y)]?0:pressure[index(x,y)]
  for(let k=0;k<iterations;k++)
    pressure=grid((x,y,i)=>solid[i]?0:
      (read(x-1,y)+read(x+1,y)+read(x,y-1)+read(x,y+1)-div[i])*.25)
  const projected=grid<Vec>((x,y,i)=>solid[i]?zero:[
    velocity[i][0]-(read(x+1,y)-read(x-1,y))*.5,
    velocity[i][1]-(read(x,y-1)-read(x,y+1))*.5])
  return {previous,velocity,div,pressure,projected,after:divergence(projected),solid}
}

export function grassPoint(id:number){
  const rand=(n:number)=>{
    const v=Math.sin((id*.123+n)*12.9898+(id*.456+n)*78.233)*43758.5453
    return v-Math.floor(v)
  }
  const position=(cell:number,n:number)=>id<16?cell-1.5+(rand(n)-.5)*.8:4*rand(n)-2
  return {x:position(id%4,0),z:position(Math.floor(id/4),1),scale:.8+.7*rand(2),rotation:6.28318*rand(3),phase:6.28318*rand(4)}
}

export function grassWind(speed:number,level:number){
  const extra=Math.floor(clamp(speed/6)*2)
  const blades=[4,2,1][level],segments=level===0?4+extra:1
  return {blades,segments,vertices:6*blades*segments}
}

// MiniEngine's first comparison of each merge uses mirrored indices.
export function grassSort(eye:number,hide:boolean){
  const items=Array.from({length:8},(_,id)=>{
    const {x,z}=grassPoint(id)
    return {id,key:id===7||hide&&id===2?Infinity:Math.fround((x-eye)**2+z*z)}
  })
  const stages=[items.slice()]
  for(let k=2;k<=items.length;k*=2)for(let j=k/2;j>=1;j/=2){
    for(let b=0;b<items.length;b++)if(b&j){
      const a=b^(2*j===k?k-1:j)
      if(items[a].key>items[b].key)[items[a],items[b]]=[items[b],items[a]]
    }
    stages.push(items.slice())
  }
  return stages
}
