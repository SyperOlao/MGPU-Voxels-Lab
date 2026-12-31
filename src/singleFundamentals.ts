// View-space metres, looking along +Z. The sign is parallel to the image plane.
export const camera={width:800,height:450,near:1,far:10,signWidth:2}
export function projectSign(x:number,z:number,fov:number){
  const {width,near,far,signWidth}=camera
  const slope=Math.tan(fov*Math.PI/360)
  const half=z*slope
  const scale=width/(2*half)
  const center=width/2+x*scale
  const projected=signWidth*scale
  const left=center-projected/2,right=center+projected/2
  // At 90 degrees tan(pi/4) can be just below 1. Ignore sub-pixel rounding at exact contacts.
  const epsilon=1e-8
  const insideDepth=z>=near&&z<=far
  const visible=insideDepth?Math.max(0,Math.min(width,right)-Math.max(0,left)):0
  const cutLeft=visible>epsilon&&left < -epsilon
  const cutRight=visible>epsilon&&right>width+epsilon
  const state=!insideDepth?'depth':visible<=epsilon?'outside':cutLeft||cutRight?'partial':'full'
  return {slope,half,center,projected,left,visible,state,cutLeft,cutRight}
}

export const vertexColors=[[244,88,70],[45,101,237],[20,192,132]] as const
export const divisions=12

// i, j, k are barycentric coordinates on a triangular grid before perspective correction.
// In this model clip W equals the forward distance. A and B have W=1.
export function vertexSample(i:number,j:number,distance:number){
  const k=divisions-i-j
  const unnormalized=[i,j,k/distance]
  const sum=unnormalized.reduce((a,b)=>a+b,0)
  const weights=unnormalized.map(value=>value/sum)
  const rgb=[0,1,2].map(channel=>Math.round(weights.reduce((value,w,n)=>value+w*vertexColors[n][channel],0)))
  return {i,j,k,weights,rgb,x:100*(i/2+k)/divisions,y:100*(j+k)/divisions}
}

export const gridWidth=12,gridHeight=8
export const samplePatterns={
  1:[[.5,.5]],
  4:[[3/8,1/8],[7/8,3/8],[1/8,5/8],[5/8,7/8]]
} as const
export type Samples=keyof typeof samplePatterns
export const skyColor=[42,122,215],sailColor=[255,243,202]
export const sailEdge=(y:number,shift:number)=>6+(y-4)*.625+shift

// A flat, opaque sail to the left of the edge. Numbers model linear RGB.
export function sailPixel(x:number,y:number,shift:number,count:Samples){
  const points=samplePatterns[count].map(([u,v])=>({u,v,hit:x+u<sailEdge(y+v,shift)}))
  const covered=points.filter(p=>p.hit).length
  const fraction=covered/count
  const rgb=skyColor.map((c,i)=>Math.round(c+(sailColor[i]-c)*fraction))
  return {points,covered,fraction,rgb}
}
