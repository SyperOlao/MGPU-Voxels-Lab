import {height,range} from './model'
import type {volumeGL} from './volumeGL'
export type Point=[number,number,number]
export type Quad={axis:number,sign:number,layer:number,mat:number,u:number,v:number,w:number,h:number,chunk:number,mask:number,blocked:number}
export type Face={p:Point,axis:number,sign:number,mat:number,q:number,edges:number,chunk:number,hidden:boolean}
export const axes=['X','Y','Z']
export const materials=['Воздух','Трава','Земля','Камень']
export const uvAxes=[[2,1],[0,2],[0,1]]
export function pack(x:number,y:number,z:number){return (x*16+y)*32+z}
export function lookup(cells:Uint8Array,x:number,y:number,z:number){
 return x<0||y<0||z<0||x>=32||y>=16||z>=32?0:cells[pack(x,y,z)]
}
export function generateCells(pattern:number,world:boolean,seed:number){
 const cells=new Uint8Array(32*16*32)
 if(!world&&pattern===5){
  for(let z=0;z<3;z++)for(let x=0;x<(z===2?1:3);x++)cells[pack(x,0,z)]=1
  return cells
 }
 if(!world&&pattern===6){
  for(let x=0;x<5;x++)for(let z=0;z<2;z++){
   cells[pack(x,2,z)]=1
   if(x===0||x===4)for(let y=0;y<2;y++)cells[pack(x,y,z)]=3
   if(x===2)cells[pack(x,0,z)]=2
  }
  return cells
 }
 const n=world?32:16
 for(let x=0;x<n;x++)for(let z=0;z<n;z++){
  let h=height(x-16,z-16,seed)
  if(!world&&pattern===0)h=3+Math.floor(x/5)+2*Math.floor(z/6)
  if(pattern===1)h=16
  if(pattern===2)h=5
  if(pattern===3)h=8
  if(!world&&pattern===4)h=height(x-8,z-8,seed)
  for(let y=0;y<h;y++){
   let type=y===h-1?1:y>=h-3?2:3
   if(pattern===1)type=1
   if(pattern===2)type=(x+y+z)%2?0:1
   if(pattern===3)type=x<8?1:z<8?2:3
   cells[pack(x,y,z)]=type
  }
 }
 return cells
}
export function chunkOf(p:Point){return (p[0]>>4)+2*(p[2]>>4)}
export function chunkLabel(id:number){return '('+((id%2)-1)+', 0, '+((id>>1)-1)+')'}
export function affected(p:Point,before:number,after:number){
 if(before===after)return []
 const c=chunkOf(p),list=[c]
 if(before&&after)return list
 if(p[0]===15||p[0]===16)list.push(c^1)
 if(p[2]===15||p[2]===16)list.push(c^2)
 return list
}
export function buildVolume(cells:Uint8Array,world:boolean){
 const quads:Quad[]=[],faces:Face[]=[],chunks=world?4:1
 const extent:Point=[1,1,1]
 const counts=range(chunks).map(()=>({solid:0,types:new Set<number>(),faces:0,quads:0}))
 const row=new Uint16Array(16),covered=new Uint16Array(16),original=new Uint16Array(16)
 for(let chunk=0;chunk<chunks;chunk++){
  const origin=[chunk%2*16,0,(chunk>>1)*16],cnt=counts[chunk]
  for(let x=0;x<16;x++)for(let y=0;y<16;y++)for(let z=0;z<16;z++){
   const m=cells[pack(origin[0]+x,y,origin[2]+z)]
   if(m){
    cnt.solid++
    extent[0]=Math.max(extent[0],origin[0]+x+1)
    extent[1]=Math.max(extent[1],y+1)
    extent[2]=Math.max(extent[2],origin[2]+z+1)
   }
   cnt.types.add(m)
  }
  for(const axis of [0,1,2]){
   const [U,V]=uvAxes[axis]
   for(const sign of [-1,1])for(let layer=0;layer<16;layer++){
    const masks=[new Uint16Array(16),new Uint16Array(16),new Uint16Array(16)]
    covered.fill(0)
    const p:Point=[0,0,0];p[axis]=origin[axis]+layer
    for(let v=0;v<16;v++)for(let u=0;u<16;u++){
     p[U]=origin[U]+u;p[V]=origin[V]+v
     const m=cells[pack(...p)]
     p[axis]+=sign
     const other=lookup(cells,...p)
     p[axis]-=sign
     if(other)covered[v]|=1<<u
     if(!m)continue
     masks[m-1][v]|=1<<u
     if(world&&other&&(layer+sign<0||layer+sign===16))faces.push({p:[...p],axis,sign,mat:m,q:-1,edges:15,chunk,hidden:true})
    }
    for(let mat=1;mat<=3;mat++){
     original.set(masks[mat-1])
     for(let v=0;v<16;v++)row[v]=original[v]&~covered[v]
     for(let v=0;v<16;v++)while(row[v]){
      const u=31-Math.clz32(row[v]&-row[v])
      let w=1
      while(u+w<16&&(row[v]&(1<<(u+w))))w++
      const run=((1<<w)-1)<<u
      let h=0
      while(v+h<16&&(row[v+h]&run)===run){row[v+h]&=~run;h++}
      const q=quads.length
      quads.push({axis,sign,layer,mat,u,v,w,h,chunk,mask:original[v],blocked:covered[v]})
      cnt.quads++;cnt.faces+=w*h
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
       p[U]=origin[U]+u+i;p[V]=origin[V]+v+j
       const edges=+(j===0)+2*+(i===w-1)+4*+(j===h-1)+8*+(i===0)
       faces.push({p:[...p],axis,sign,mat,q,chunk,edges,hidden:false})
      }
     }
    }
   }
  }
 }
 return {quads,faces,counts,extent,solid:counts.reduce((s,c)=>s+c.solid,0),culling:counts.reduce((s,c)=>s+c.faces,0)}
}
export type Volume=ReturnType<typeof buildVolume>
export function maskString(n:number){return (n&65535).toString(2).padStart(16,'0')}
export const palette=['#869bb7','#57c496','#cc915b','#899fbc']
export function tint(color:string,factor:number){
 const rgb=parseInt(color.slice(1),16)
 return 'rgb('+[16,8,0].map(n=>Math.round(Math.min(255,((rgb>>n)&255)*factor))).join(',')+')'
}
export type Camera={a:number,b:number,z:number}
export type CellHighlight=
 | {point:Point,side?:{axis:number,sign:number,visible:boolean}}
 | {quad:number,side?:never}
type Project=(p:Point)=>[number,number]
export type SliceDrawing={
 bounds:Point,axis:number,slice:number,sign?:number
 draw:(ctx:CanvasRenderingContext2D,project:Project,facing:number,progress:number)=>void
 drawAxes:(ctx:CanvasRenderingContext2D,project:Project)=>void
}
export type ScreenFace={f:Face,x:number,y:number,ux:number,uy:number,vx:number,vy:number,depth:number}
export type DrawOptions={
 progress?:number
 world?:boolean, gap?:number, mode?:number, done?:number, dirty?:number[], focus?:number,
 selected?:Point, only?:boolean, cut?:SliceDrawing, cell?:CellHighlight, assembly?:boolean, triangles?:boolean
}
export function pick(list:ScreenFace[],px:number,py:number){
 for(let k=list.length-1;k>=0;k--){
  const {f,x,y,ux,uy,vx,vy}=list[k],det=ux*vy-uy*vx,dx=px-x,dy=py-y
  if(Math.abs(det)>.0001&&Math.abs((dx*vy-dy*vx)/det)<=1.0001&&Math.abs((ux*dy-uy*dx)/det)<=1.0001)return f
 }
}
export function paintVolume(canvas:HTMLCanvasElement,model:Volume,cam:Camera,options:DrawOptions={},
                            renderer?:ReturnType<typeof volumeGL>){
 const {progress=1}=options
 const {world=false,gap=0,mode=0,done=0,dirty=[],focus=-1,selected,only,cut,cell,assembly,triangles}=options
 const bounds=cut?.bounds??(cell&&model.extent)
 const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(2,Math.max(1.5,devicePixelRatio))
 if(!w||!h)return []
 if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)}
 const ctx=canvas.getContext('2d')!
 ctx.setTransform(r,0,0,r,0,0);ctx.clearRect(0,0,w,h)
 const co=Math.cos(cam.a),si=Math.sin(cam.a),p=Math.cos(cam.b),up=Math.sin(cam.b),n=world?32+gap:Math.max(...model.extent)
 const X=[co,0,-si],Y=[si*up,-p,co*up],D=[si*p,up,co*p],offset=world?15.5:7.5
 const mult=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 const active=model.quads[focus]
 const screen:ScreenFace[]=[],foreground:ScreenFace[]=[]
 const facing=cut?D[cut.axis]:0
 const plane=cut&&Math.abs(facing)>=.002&&(!cut.sign||cut.sign*facing>0)?cut:undefined
 let minY=Infinity,maxY=-Infinity,minX=Infinity,maxX=-Infinity
 for(const f of model.faces){
  if(f.hidden&&!gap||(!only&&D[f.axis]*f.sign<.002))continue
  if(only&&active&&(f.axis!==active.axis||f.sign!==active.sign||f.p[f.axis]%16!==active.layer))continue
  const [u,v]=uvAxes[f.axis]
  const point=[f.p[0]-offset+((f.chunk%2)-.5)*gap,f.p[1],f.p[2]-offset+((f.chunk>>1)-.5)*gap]
  point[f.axis]+=f.sign*.5
  const x=mult(X,point),y=mult(Y,point),depth=mult(D,point)
  // Fit the projected corners in the paired views, including a single isolated face.
  const rx=assembly?(Math.abs(X[u])+Math.abs(X[v]))/2:0
  const ry=assembly?(Math.abs(Y[u])+Math.abs(Y[v]))/2:0
  minX=Math.min(minX,x-rx);maxX=Math.max(maxX,x+rx);minY=Math.min(minY,y-ry);maxY=Math.max(maxY,y+ry)
  // The slice lies between voxel layers. Draw it after the far layer's
  // exposed surface and before any geometry on the camera side.
  const near=plane&&(f.p[plane.axis]>=plane.slice)===(facing>0)
  const list=near?foreground:screen
  list.push({f,x,y,depth,ux:X[u]*.5,uy:Y[u]*.5,vx:X[v]*.5,vy:Y[v]*.5})
 }
 if(!screen.length&&!cut){ctx.textAlign='center';ctx.fillStyle='#455a78';ctx.font='15px Arial';ctx.fillText('Нет видимых граней',w/2,h/2);return []}
 if(bounds){
  const [a,b,c]=bounds
  for(const x of [0,a])for(const y of [0,b])for(const z of [0,c]){
   const point=[x-.5-offset,y-.5,z-.5-offset]
   const sx=mult(X,point),sy=mult(Y,point)
   minX=Math.min(minX,sx);maxX=Math.max(maxX,sx);minY=Math.min(minY,sy);maxY=Math.max(maxY,sy)
  }
 }
 if(world){
  for(const a of [-n/2,n/2])for(const b of [-n/2,n/2])for(const y of [-.5,15.5]){
   const wy=mult(Y,[a,y,b])
   minY=Math.min(minY,wy);maxY=Math.max(maxY,wy)
  }
 }
 const scale=(assembly?Math.min(.78*w/(maxX-minX),.81*h/(maxY-minY)):
  bounds?Math.min((w-42)/(maxX-minX),(h-54)/(maxY-minY)):
  Math.min((w-32)/(Math.max(maxX-minX,n*.9)+1.8),(h-55)/(Math.max(maxY-minY,n*.5)+1.8)))*cam.z
 const cx=w/2-(minX+maxX)*scale/2,cy=h/2+(bounds?-5:assembly?-3:5)-(minY+maxY)*scale/2
 if(!bounds&&!only){
  ctx.save();ctx.translate(w/2,assembly?h*.90:h-30);ctx.scale(1,.17)
  const shade=ctx.createRadialGradient(0,0,0,0,0,scale*n*.76)
  shade.addColorStop(0,'#28487538');shade.addColorStop(1,'#28487500');ctx.fillStyle=shade;ctx.fillRect(-w,-h,2*w,2*h);ctx.restore()
 }
 const byDepth=(a:ScreenFace,b:ScreenFace)=>a.depth-b.depth
 ctx.lineJoin='round'
 let mark:ScreenFace|undefined
 const regions=['#5598ef','#8c82ef','#34bea8','#f1b055'],greens=['#79d452','#63c852','#8ed551','#6bce51']
 const colors=new Map<string,string[]>()
 const batch=renderer?.available()?renderer:undefined
 const drawFace=(t:ScreenFace)=>{
  t.x=cx+t.x*scale;t.y=cy+t.y*scale;t.ux*=scale;t.vx*=scale;t.uy*=scale;t.vy*=scale
  const {x,y,ux,uy,vx,vy,f}=t
  if(!selected&&(Math.abs(x-w/2)>w/2+scale+4||Math.abs(y-h/2)>h/2+scale+4))return
  const hot=f.q===focus&&focus>=0
  let completed=f.q>=0&&f.q<done
  if(assembly&&completed&&progress<1){
   if(hot){
    const [u,v]=uvAxes[f.axis]
    const position=(f.p[v]-active.v)*active.w+f.p[u]-active.u
    completed=progress>=(position+.55)/(active.w*active.h)
   }else if(!active)completed=f.q<Math.floor(progress*done)
  }
  let base=world&&mode===2?regions[f.chunk]:palette[f.mat]
  if(world&&mode!==2&&f.mat===1)base=greens[(f.p[0]*19+f.p[2]*7+f.p[1])%4]
  if(world&&dirty.includes(f.chunk))base=dirty[0]===f.chunk?'#4398ff':'#ffb341'
  if(f.hidden)base='#91a5bd'
  if(assembly)base=completed?'#76d6c3':'#c8d8f1'
  if(hot)base=assembly&&completed?'#32c5a5':'#ffbf56'
  // Highlight the actual surface in depth order. A buried cell has no faces here.
  const inCell=cell&&('quad'in cell?f.q===cell.quad:cell.point.every((v,i)=>v===f.p[i]))
  const side=inCell?cell.side:undefined
  const checked=progress>=.43&&side?.visible&&side.axis===f.axis&&side.sign===f.sign
  if(bounds)base=checked?'#69dfc3':inCell?'#ffdf9a':['','#c6d6fb','#f1c79d','#acb9d1'][f.mat]
  const shade=bounds?(f.axis===1?(f.sign>0?1:.73):f.axis===0?.79:.9):(f.axis===1?(f.sign>0?1.06:.58):f.axis===0?.73:.89)
  const edges=world?(mode===1?15:0):(completed?f.edges:15)
  const q=triangles&&completed?model.quads[f.q]:undefined
  const [U,V]=uvAxes[f.axis]
  const i=q?f.p[U]-q.u:0,j=q?f.p[V]-q.v:0
  const width=q?.w??1,height=q?.h??1,flip=f.axis===0&&f.sign<0
  if(selected&&selected.every((a,k)=>a===f.p[k]))mark=t
  if(batch&&!inCell){
   // Equation of the whole quad's diagonal in this unit cell's coordinates.
   const du=triangles?(flip?-1:1)/width:0,dv=triangles?-1/height:0
   batch.face(t,base,assembly&&hot?1:shade,edges,hot,completed,world,du,dv,
     triangles?du*i+dv*j+Number(flip):1)
   return
  }
  // An animated cell border has to sit between the far and near faces.
  batch?.flush(ctx,r)
  const xx=[x-ux-vx,x+ux-vx,x+ux+vx,x-ux+vx],yy=[y-uy-vy,y+uy-vy,y+uy+vy,y-uy+vy]
  let tones=colors.get(base)
  if(!tones){tones=[];colors.set(base,tones)}
  const color=assembly&&hot?base:(tones[f.axis*2+Number(f.sign>0)]??=tint(base,shade))
  ctx.beginPath();ctx.moveTo(xx[0],yy[0]);for(let k=1;k<4;k++)ctx.lineTo(xx[k],yy[k]);ctx.closePath()
  ctx.fillStyle=ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();ctx.fill()
  // Split each unit square before merging and the entire rectangle afterwards.
  // Intersect the diagonal with this cell in UV space. Avoid a canvas clip
  // and a full graphics state save/restore for every visible voxel.
  if(triangles){
   const col=flip?width-1-i:i
   const start=Math.max(col/width,j/height),end=Math.min((col+1)/width,(j+1)/height)
   if(end>start){
    const u0=2*((flip?1-start:start)*width-i),v0=2*(start*height-j)
    const u1=2*((flip?1-end:end)*width-i),v1=2*(end*height-j)
    ctx.beginPath()
    ctx.moveTo(xx[0]+u0*ux+v0*vx,yy[0]+u0*uy+v0*vy)
    ctx.lineTo(xx[0]+u1*ux+v1*vx,yy[0]+u1*uy+v1*vy)
    ctx.strokeStyle=cell?'#fff':hot?'#17324cb3':'#2b476580';ctx.lineWidth=cell?1.5:1;ctx.stroke()
   }
  }
  if(edges){
   ctx.strokeStyle=hot?(assembly&&completed?'#006453':'#94410c'):world?'#19346155':completed?'#1a375ecc':'#1c406b73'
   ctx.lineWidth=hot?2:world?.7:completed?1.4:.75
   if(inCell){ctx.strokeStyle=checked?'#007968':'#ba720a';ctx.lineWidth=1.6}
   ctx.beginPath()
   for(let j=0;j<4;j++)if(edges&(1<<j)){ctx.moveTo(xx[j],yy[j]);ctx.lineTo(xx[(j+1)%4],yy[(j+1)%4])}
   ctx.stroke()
  }
  // Mark the shared edge on each exposed face, never a polygon through its neighbour.
  if(side&&side.axis!==f.axis){
   const [u]=uvAxes[f.axis]
   // Corners run from (−u,−v) to (+u,−v), (+u,+v), (−u,+v).
   const j=side.axis===u?(side.sign>0?1:3):(side.sign>0?2:0)
   const next=(j+1)%4
   ctx.beginPath();ctx.moveTo(xx[j],yy[j])
   ctx.lineTo(xx[j]+(xx[next]-xx[j])*progress,yy[j]+(yy[next]-yy[j])*progress)
   ctx.strokeStyle=side.visible?'#007968':'#d13b39';ctx.lineWidth=3;ctx.stroke()
  }
 }
 screen.sort(byDepth).forEach(drawFace)
 batch?.flush(ctx,r)
 if(cut){
  const project:Project=([x,y,z])=>{
   const pt=[x-offset,y,z-offset]
   return [cx+scale*mult(X,pt),cy+scale*mult(Y,pt)]
  }
  if(plane)plane.draw(ctx,project,Math.sign(facing),progress)
  for(const t of foreground.sort(byDepth)){
   drawFace(t)
   screen.push(t) // Picking follows the same back-to-front order.
  }
  batch?.flush(ctx,r)
  cut.drawAxes(ctx,project)
 }
 if(world){
  for(const c of range(4)){
   const a=(c%2-.5)*(16+gap),b=((c>>1)-.5)*(16+gap)
   const pos=(i:number,j:number,k:number)=>[cx+scale*mult(X,[a+i,j,b+k]),cy+scale*mult(Y,[a+i,j,b+k])]
   ctx.setLineDash([4,4]);ctx.strokeStyle=dirty.includes(c)?(c===dirty[0]?'#126bfd':'#d37d09'):'#31567d82';ctx.lineWidth=dirty.includes(c)?1.8:1
   for(const i of [-8,8])for(const k of [-8,8]){
    const [x,y]=pos(i,15.5,k);ctx.beginPath();ctx.moveTo(x,y)
    const [bx,by]=pos(i,-.5,k);ctx.lineTo(bx,by);ctx.moveTo(x,y)
    const [tx,ty]=pos(-i,15.5,k);ctx.lineTo(tx,ty)
    const [zx,zy]=pos(i,15.5,-k);ctx.moveTo(x,y);ctx.lineTo(zx,zy);ctx.stroke()
   }
   ctx.setLineDash([])
   let [x,y]=pos(0,13,0);y=Math.max(22,y)
   ctx.fillStyle=dirty.includes(c)?(c===dirty[0]?'#1e62d9':'#ac5b07'):'#ffffffed'
   ctx.beginPath();ctx.roundRect(x-31,y-11,62,22,6);ctx.fill()
   ctx.fillStyle=dirty.includes(c)?'#fff':'#254a78';ctx.font='600 12px monospace';ctx.textAlign='center';ctx.fillText(chunkLabel(c).replaceAll(' ',''),x,y+4)
  }
 }
 if(mark||selected&&world){
  const pos=selected?[selected[0]-offset+(selected[0]<16?-.5:.5)*gap,selected[1]+.5,selected[2]-offset+(selected[2]<16?-.5:.5)*gap]:[0,0,0]
  ctx.beginPath();ctx.arc(mark?.x??cx+mult(X,pos)*scale,mark?.y??cy+mult(Y,pos)*scale,5,0,Math.PI*2);ctx.strokeStyle='white';ctx.lineWidth=2;ctx.fillStyle='#ed4351';ctx.fill();ctx.stroke()
 }
 return screen
}
