import {height,range} from './model'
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
export type SliceDrawing={
 bounds:Point
 draw:(ctx:CanvasRenderingContext2D,project:(p:Point)=>[number,number])=>void
}
export type ScreenFace={f:Face,x:number,y:number,ux:number,uy:number,vx:number,vy:number,depth:number}
type DrawOptions={
 world?:boolean, gap?:number, mode?:number, done?:number, dirty?:number[], focus?:number,
 selected?:Point, only?:boolean, cut?:SliceDrawing, assembly?:boolean, triangles?:boolean
}
export function pick(list:ScreenFace[],px:number,py:number){
 for(let k=list.length-1;k>=0;k--){
  const {f,x,y,ux,uy,vx,vy}=list[k],det=ux*vy-uy*vx,dx=px-x,dy=py-y
  if(Math.abs(det)>.0001&&Math.abs((dx*vy-dy*vx)/det)<=1.0001&&Math.abs((ux*dy-uy*dx)/det)<=1.0001)return f
 }
}
export function paintVolume(canvas:HTMLCanvasElement,model:Volume,cam:Camera,options:DrawOptions={}){
 const {world=false,gap=0,mode=0,done=0,dirty=[],focus=-1,selected,only,cut,assembly,triangles}=options
 const w=canvas.clientWidth,h=canvas.clientHeight,r=Math.min(2,Math.max(1.5,devicePixelRatio))
 if(!w||!h)return []
 if(canvas.width!==Math.round(w*r)||canvas.height!==Math.round(h*r)){canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)}
 const ctx=canvas.getContext('2d')!
 ctx.setTransform(r,0,0,r,0,0);ctx.clearRect(0,0,w,h)
 const co=Math.cos(cam.a),si=Math.sin(cam.a),p=Math.cos(cam.b),up=Math.sin(cam.b),n=world?32+gap:Math.max(...model.extent)
 const X=[co,0,-si],Y=[si*up,-p,co*up],D=[si*p,up,co*p],offset=world?15.5:7.5
 const mult=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 const active=model.quads[focus]
 const screen:ScreenFace[]=[]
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
  screen.push({f,x,y,depth,ux:X[u]*.5,uy:Y[u]*.5,vx:X[v]*.5,vy:Y[v]*.5})
 }
 if(!screen.length&&!cut){ctx.textAlign='center';ctx.fillStyle='#455a78';ctx.font='15px Arial';ctx.fillText('Нет видимых граней',w/2,h/2);return []}
 if(cut){
  const [a,b,c]=cut.bounds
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
  cut?Math.min((w-42)/(maxX-minX),(h-54)/(maxY-minY)):
  Math.min((w-32)/(Math.max(maxX-minX,n*.9)+1.8),(h-55)/(Math.max(maxY-minY,n*.5)+1.8)))*cam.z
 const cx=w/2-(minX+maxX)*scale/2,cy=h/2+(cut?-5:assembly?-3:5)-(minY+maxY)*scale/2
 if(!cut&&!only){
  ctx.save();ctx.translate(w/2,assembly?h*.90:h-30);ctx.scale(1,.17)
  const shade=ctx.createRadialGradient(0,0,0,0,0,scale*n*.76)
  shade.addColorStop(0,'#28487538');shade.addColorStop(1,'#28487500');ctx.fillStyle=shade;ctx.fillRect(-w,-h,2*w,2*h);ctx.restore()
 }
 screen.sort((a,b)=>a.depth-b.depth)
 ctx.lineJoin='round'
 let mark:ScreenFace|undefined
 const regions=['#5598ef','#8c82ef','#34bea8','#f1b055'],greens=['#79d452','#63c852','#8ed551','#6bce51']
 for(const t of screen){
  t.x=cx+t.x*scale;t.y=cy+t.y*scale;t.ux*=scale;t.vx*=scale;t.uy*=scale;t.vy*=scale
  const {x,y,ux,uy,vx,vy,f}=t
  const xx=[x-ux-vx,x+ux-vx,x+ux+vx,x-ux+vx],yy=[y-uy-vy,y+uy-vy,y+uy+vy,y-uy+vy]
  const completed=f.q>=0&&f.q<done,hot=f.q===focus&&focus>=0
  let base=world&&mode===2?regions[f.chunk]:palette[f.mat]
  if(world&&mode!==2&&f.mat===1)base=greens[(f.p[0]*19+f.p[2]*7+f.p[1])%4]
  if(world&&dirty.includes(f.chunk))base=dirty[0]===f.chunk?'#4398ff':'#ffb341'
  if(f.hidden)base='#91a5bd'
  if(assembly)base=completed?'#76d6c3':'#c8d8f1'
  if(hot)base=assembly&&completed?'#32c5a5':'#ffbf56'
  const color=assembly&&hot?base:cut?tint(['','#c6d6fb','#f1c79d','#acb9d1'][f.mat],f.axis===1?(f.sign>0?1:.73):f.axis===0?.79:.9):tint(base,f.axis===1?(f.sign>0?1.06:.58):f.axis===0?.73:.89)
  ctx.beginPath();ctx.moveTo(xx[0],yy[0]);for(let k=1;k<4;k++)ctx.lineTo(xx[k],yy[k]);ctx.closePath()
  ctx.fillStyle=ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();ctx.fill()
  // Split each unit square before merging and the entire rectangle afterwards.
  // Clip each segment so that nearer voxels still occlude the triangle edges.
  if(triangles){
   const q=model.quads[f.q], [U,V]=uvAxes[f.axis]
   const i=completed?f.p[U]-q.u:0,j=completed?f.p[V]-q.v:0
   const width=completed?q.w:1,height=completed?q.h:1
   const flip=f.axis===0&&f.sign<0
   const a=flip?width:0,b=flip?0:width
   ctx.save();ctx.clip();ctx.beginPath()
   ctx.moveTo(xx[0]+2*((a-i)*ux-j*vx),yy[0]+2*((a-i)*uy-j*vy))
   ctx.lineTo(xx[0]+2*((b-i)*ux+(height-j)*vx),yy[0]+2*((b-i)*uy+(height-j)*vy))
   ctx.strokeStyle=hot?'#17324cb3':'#2b476580';ctx.lineWidth=1;ctx.stroke();ctx.restore()
  }
  const edges=world?(mode===1?15:0):(completed?f.edges:15)
  if(edges){
   ctx.strokeStyle=hot?(assembly&&completed?'#006453':'#94410c'):world?'#19346155':completed?'#1a375ecc':'#1c406b73';ctx.lineWidth=hot?2:world?.7:completed?1.4:.75
   ctx.beginPath()
   for(let j=0;j<4;j++)if(edges&(1<<j)){ctx.moveTo(xx[j],yy[j]);ctx.lineTo(xx[(j+1)%4],yy[(j+1)%4])}
   ctx.stroke()
  }
  if(selected&&selected.every((a,k)=>a===f.p[k]))mark=t
 }
 // A checkerboard or a bridge can hide an entire selected region. Trace its
 // projected boundary through the foreground without changing picking order.
 if(assembly&&active&&!only){
  const {axis,sign,layer,u,v,w:width,h:height}=active
  const [U,V]=uvAxes[axis]
  const project=(du:number,dv:number):[number,number]=>{
   const point=[0,0,0]
   point[axis]=layer+sign*.5
   point[U]=u+du-.5
   point[V]=v+dv-.5
   point[0]-=offset;point[2]-=offset
   return [cx+scale*mult(X,point),cy+scale*mult(Y,point)]
  }
  if(pick(screen,...project(width/2,height/2))?.q!==focus){
   ctx.save();ctx.beginPath()
   ctx.moveTo(...project(0,0));ctx.lineTo(...project(width,0))
   ctx.lineTo(...project(width,height));ctx.lineTo(...project(0,height));ctx.closePath()
   ctx.lineWidth=2;ctx.strokeStyle=focus<done?'#006453':'#94410c'
   ctx.fillStyle=focus<done?'#32c5a577':'#ffbf5677'
   ctx.setLineDash([4,3]);ctx.fill();ctx.stroke();ctx.restore()
  }
 }
 if(cut)cut.draw(ctx,([x,y,z])=>{
  const pt=[x-offset,y,z-offset]
  return [cx+scale*mult(X,pt),cy+scale*mult(Y,pt)]
 })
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
