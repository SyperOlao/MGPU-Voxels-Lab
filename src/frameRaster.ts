export const surfaceWidth=512,surfaceHeight=320

export function createSurface(warm:boolean,background=[.06,.35,.86]){
  const rgba=new Uint8ClampedArray(surfaceWidth*surfaceHeight*4)
  const pixels=new Uint32Array(rgba.buffer)
  const colors=warm?[.98,.48,.16]:background
  rgba.set([...colors.map(v=>255*v),255])
  pixels.fill(pixels[0])
  return {rgba,zbuffer:new Float32Array(surfaceWidth*surfaceHeight).fill(Infinity)}
}

// Attributes are RGB (0…1) for the first examples, or UV for a textured face.
type Vertex={x:number,y:number,w:number,attr:number[]}
export type Sampler=(u:number,v:number)=>number[]
export function rasterize({rgba,zbuffer}:ReturnType<typeof createSurface>,a:Vertex,b:Vertex,c:Vertex,
  shade:number,depth=true,wire=false,sample?:Sampler){
  const width=surfaceWidth,height=surfaceHeight
  const area=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
  if(Math.abs(area)<1e-8)return
  const xmin=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),xmax=Math.min(width,Math.ceil(Math.max(a.x,b.x,c.x)))
  const ymin=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),ymax=Math.min(height,Math.ceil(Math.max(a.y,b.y,c.y)))
  for(let py=ymin;py<ymax;py++)for(let px=xmin;px<xmax;px++){
    const x=px+.5,y=py+.5
    let u=((b.x-x)*(c.y-y)-(b.y-y)*(c.x-x))/area
    let v=((c.x-x)*(a.y-y)-(c.y-y)*(a.x-x))/area
    let t=1-u-v
    if(Math.min(u,v,t)<-1e-7)continue
    const edge=wire&&Math.min(u,v,t)<.017
    u/=a.w;v/=b.w;t/=c.w
    const i=py*width+px,z=1/(u+v+t)
    if(depth&&z>=zbuffer[i])continue
    zbuffer[i]=z
    // Perspective-correct interpolation of the attributes across the triangle.
    const first=z*(u*a.attr[0]+v*b.attr[0]+t*c.attr[0])
    const second=z*(u*a.attr[1]+v*b.attr[1]+t*c.attr[1])
    const texel=sample?.(first,second)
    const k=shade*255
    rgba[i*4]=edge?255:k*(texel?texel[0]:first)
    rgba[i*4+1]=edge?255:k*(texel?texel[1]:second)
    rgba[i*4+2]=edge?255:k*(texel?texel[2]:z*(u*a.attr[2]+v*b.attr[2]+t*c.attr[2]))
  }
}
