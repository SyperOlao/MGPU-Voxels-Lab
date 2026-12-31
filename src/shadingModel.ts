// Small deterministic shader inputs in linear colour space, renderer at 603ceb9.
export const saturate=(x:number)=>Math.max(0,Math.min(x,1))
const frac=(x:number)=>x-Math.floor(x)
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
// MipMapCS at exact 2:1 scale. Sampling the centre gives four equal weights.
export function nextMip(input:number[],width:number){
  return Array.from({length:input.length/4},(_,i)=>{
    const j=Math.floor(i/(width/2))*2*width+i%(width/2)*2
    return (input[j]+input[j+1]+input[j+width]+input[j+width+1])/4
  })
}
// Flat surface with N = +Z and T rotated in the XY plane.
export function mappedNormal(sample:RGB,degrees:number):RGB{
  const [x,y,z]=sample.map(v=>2*v-1),a=degrees*Math.PI/180
  return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z]
}
export function treeBasis(degrees:number){
  const a=degrees*Math.PI/180,x=Math.cos(a),z=Math.sin(a)
  return {x,z,rightX:z,rightZ:-x}
}
export function smooth(a:number,b:number,x:number){
  const u=saturate((x-a)/(b-a))
  return u*u*(3-2*u)
}
export type RGB=[number,number,number]
export function tint(a:RGB,b:RGB,t:number):RGB{
  return [mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
}

// Symmetric 90° frustum looking down +Z. The chunk intersects the Y axis.
// Project a 16³ box onto the camera planes, including the half-cell offset.
export function visibility(originX:number,originZ:number,casts:boolean){
  const x=originX+7.5,z=originZ+7.5
  const inView=z+8>=1&&z-8<=80&&Math.abs(x)-8<=Math.min(80,z+8)
  return {x,z,inView,shadow:casts,keep:inView||casts}
}

// Comparison sampler at texel centres (no fractional footprint).
export const depths=[.28,.32,.54,.31,.52,.56,.47,.59,.63]
export function pcf(receiver:number){
  const tests=depths.map(depth=>+(receiver<=depth))
  return {tests,light:tests.reduce((a,b)=>a+b,0)/tests.length}
}
export function occlusion(delta:number,normalDot:number){
  return delta>.05?Math.max(0,normalDot)*saturate((1-delta)/.8):0
}
export function ambient(samples:number[]){
  return saturate((1-samples.reduce((a,b)=>a+b,0)/samples.length)**6)
}
// SsaoBlur, one separable pass with clamped borders. Depth is in view space.
export function blur(values:number[],depth:number[],angle:number[],width:number,vertical:boolean){
  const height=values.length/width
  return values.map((_,i)=>{
    const x=i%width,y=Math.floor(i/width)
    let sum=0,w=0
    for(let d=-5;d<=5;d++){
      const j=vertical?Math.max(0,Math.min(height-1,y+d))*width+x:y*width+Math.max(0,Math.min(width-1,x+d))
      if(Math.cos(angle[j]-angle[i])<.8||Math.abs(depth[j]-depth[i])>.2)continue
      const weight=Math.exp(-d*d/(2*2.5**2))
      w+=weight
      sum+=values[j]*weight
    }
    return sum/w
  })
}
export function filterAO(access:number,gap:number,bend:number,passes:number){
  const mask=Array.from({length:16*12},(_,i)=>i%16<8)
  const depth=mask.map(left=>left?0:gap),angle=mask.map(left=>left?0:bend*Math.PI/180)
  let pixels=mask.map((left,i)=>saturate((left?access:.94)+.06*Math.sin(i*7.7)))
  for(let pass=0;pass<passes;pass++)pixels=blur(pixels,depth,angle,16,pass%2===1)
  return pixels
}

// One white directional light. Angles relative to the normal in the same plane.
export function shade(lightDeg:number,viewDeg:number,shadow:number,ao:number){
  const L=lightDeg*Math.PI/180,V=viewDeg*Math.PI/180,H=(L+V)/2
  const fresnel=.04+.96*(1-saturate(Math.cos(H-L)))**5
  const m=.1*256,spec=fresnel*(m+8)*Math.max(0,Math.cos(H))**m/8
  const highlight=spec/(1+spec)
  const direct=Math.max(0,Math.cos(L))*shadow
  const color:RGB=[.28,.61,.18]
  return {highlight,direct,fresnel,color:color.map(c=>c*.32*ao+(c+highlight)*direct) as RGB}
}
export function terrainUV(x:number,y:number,z:number,u:number,v:number,layer:'side'|'stone'|'bark'){
  const shift=(n:number)=>.14*Math.sin(n*Math.PI/8)
  const du=layer==='bark'?0:shift(2*x+3*y-z)
  const dv=layer==='stone'?shift(3*x-y+2*z):0
  return [frac(u+du),frac(v+dv)]
}
export function outline(u:number,v:number,width:number,height:number){
  return 1-smooth(.65,1.35,Math.min(Math.min(u,1-u)*width,Math.min(v,1-v)*height))
}
export function coverage(x:number,y:number,alpha:number,fade:number){
  const noise=frac(52.9829189*frac(Math.floor(x)*.06711056+Math.floor(y)*.00583715))
  return alpha>=.5&&(fade>=255||fade>=255*noise+.001)
}
export function snowThreshold(x:number,z:number){
  function drift(f:number){
    const u=x*f,v=z*f
    const h=(dx:number,dz:number)=>frac(Math.sin(frac((Math.floor(u)+dx)/(16*f))*137.1+frac((Math.floor(v)+dz)/(16*f))*313.7)*4375.5)
    const row=(i:number)=>mix(h(0,i),h(1,i),smooth(0,1,frac(u)))
    return mix(row(0),row(1),smooth(0,1,frac(v)))
  }
  return .001+.095*(.65*drift(1)+.25*drift(4)+.10*drift(16))
}
export function waterPixel(ndotv:number,front:boolean,distance:number,light:number,clear:number){
  const sky:RGB=[.38,.67,.95],luma=.2126*sky[0]+.7152*sky[1]+.0722*sky[2]
  const clouds=[.51,.62,.75].map(x=>x*(.2+.58*luma)) as RGB
  const grazing=(1-saturate(ndotv))**5,haze=smooth(48,74,distance)
  const reflection=front?.10+.58*grazing:0
  const base=[.06,.5,.68].map(c=>c*(.62+.38*light)*(.58+.42*clear)) as RGB
  const water=tint(base,tint(clouds,sky,clear),reflection)
  const alpha=(1-haze)*saturate(.49+.35*grazing)
  return {alpha,reflection,haze,water,color:tint([.52,.38,.2],water,alpha)}
}
