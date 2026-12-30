import {generateVolume} from './stageRunner'
import {motionDelta} from './motionSpeed'
import {buildStageMesh} from './stageMesh'
import {column,defaults,precipitation} from './world'
import type {renderStage} from './stageRender'
import type {Point} from './volume'

// Camera anchors refer to the same global grid as the slices in 6.5.6–8.
export const landscapes=[
  {name:'Берег',left:-48,z:32,x:-16,cz:28},
  {name:'Горы',left:0,z:16,x:32,cz:24},
  {name:'Лес',left:-32,z:48,x:-12,cz:45}
]
export function landscape(seed:number,index:number){
  const {left,z,x,cz}=landscapes[index]
  const volume=generateVolume(8,{firstX:left/16,z,seed})
  const right=left+47,front=volume.front-1
  const world={...volume,right,front,block:(i:number,j:number,k:number)=>i>right||k>front?0:volume.block(i,j,k)}
  const mesh=buildStageMesh(world,0,79,front,2)
  const climate=column(x,cz,seed,{...defaults,version:5})
  return {mesh,climate,count:mesh.faces.length,blocks:mesh.solid,chunks:mesh.chunks}
}

export type Sky={mode:number,intensity:number,angle:number,speed:number,falls:boolean,paused:boolean}
export const clearSky:Sky={mode:0,intensity:70,angle:25,speed:2,falls:false,paused:false}

// Canvas preview. Use the same climate targets, wind axes and fall speeds as
// Weather::Tick. Track the first occupied cell in each column for collisions.
export function drawWeather(canvas:HTMLCanvasElement,frame:Pick<ReturnType<typeof renderStage>,'project'|'scale'|'exposed'>,
  scene:ReturnType<typeof landscape>,sky:Sky,seed:number,time:{value:number,last?:number}){
  const ctx=canvas.getContext('2d')!,{width,height}=canvas
  const {mesh,climate}=scene,{left,right,front,back,block}=mesh.world
  const {project,scale,exposed}=frame
  const {density,snow}=precipitation(sky.mode,climate)
  const angle=sky.angle*Math.PI/180,wx=Math.cos(angle)*sky.speed,wz=Math.sin(angle)*sky.speed
  const roof=new Int16Array(48*32)
  const top=(x:number,z:number)=>roof[(z-back)*48+x-left]
  for(let z=back;z<=front;z++)for(let x=left;x<=right;x++){
    let y=mesh.top
    while(y>0&&!block(x,y,z))y--
    roof[(z-back)*48+x-left]=y
  }
  // Choose one tall ledge for a visible demonstration of the stream and spray.
  let fall:Point|undefined,drop=3
  if(sky.falls)for(let z=back;z<front;z++)for(let x=left;x<right;x++){
    const y=top(x,z)
    if([6,7,9].includes(block(x,y,z)))continue
    for(const [a,b] of [[x+1,z],[x,z+1],[x-1,z],[x,z-1]]){
      if(a<left||b<back)continue
      const d=y-top(a,b)
      if(d<=drop)continue
      const middle:Point=[a,y-d/2,b]
      if(exposed(middle,...project(middle))){drop=d;fall=[a,y+.45,b]}
    }
  }
  let state=seed
  function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
  const particles=Array.from({length:Math.round(9*density*sky.intensity)},()=>{
    const flake=random()<snow
    return {x:left+random()*47,z:back+random()*31,phase:random(),flake,
      speed:flake?1.7+1.6*random():23+11*random()}
  })
  let animation=0,t=time.value,first=true
  const moving=!sky.paused&&(particles.length>0||!!fall)
  function paint(now:number){
    if(moving)animation=requestAnimationFrame(paint)
    if(moving&&time.last!==undefined){
      // Reproject immediately on a camera change, otherwise keep the 30 Hz cap.
      if(!first&&now-time.last<32)return
      t+=motionDelta(now,time.last)/1000
      time.value=t
    }
    first=false
    time.last=moving?now:undefined
    ctx.clearRect(0,0,width,height)
    function stroke(p:Point,q:Point,color:string,r:number){
      const [x,y]=project(p)
      if(!exposed(p,x,y))return
      ctx.strokeStyle=color;ctx.lineWidth=r;ctx.lineCap='round'
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(...project(q));ctx.stroke()
    }
    for(const p of particles){
      const flutter=p.flake?Math.sin(2.7*t+p.phase*6.28)*.24:0
      const x=left+((p.x-left+wx*t+flutter)%47+47)%47
      const z=back+((p.z-back+wz*t)%31+31)%31
      const y=top(Math.round(x),Math.round(z))+.55+18*(1-(p.phase+t*p.speed/18)%1)
      if(p.flake){
        stroke([x,y,z],[x,y+.05,z],'#52719066',scale*.24)
        stroke([x,y,z],[x,y+.05,z],'#ffffff',scale*.18)
      }else stroke([x,y,z],[x-wx*.035,y+p.speed*.035,z-wz*.035],'#498ae6b8',Math.max(1,scale*.075))
    }
    if(fall){
      const [x,y,z]=fall
      for(let i=0;i<36;i++){
        const a=x+.38*Math.cos(i*2.4),b=z+.38*Math.sin(i*2.4)
        const phase=(t*1.25+i/36)%1
        stroke([a,y-drop*phase,b],[a,y-drop*Math.max(0,phase-.33),b],i%4?'#4bbaffb0':'#eefcffc9',scale*.14)
        const impact:Point=[x+(a-x)*phase*2,y-drop+phase*(1-phase)*3,z+(b-z)*phase*2]
        stroke(impact,[impact[0],impact[1]+.06,impact[2]],'#ffffffce',scale*.12)
      }
    }
  }
  paint(performance.now())
  return ()=>cancelAnimationFrame(animation)
}
