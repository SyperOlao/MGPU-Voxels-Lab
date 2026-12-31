import {range} from './model'

// Coordinates in metres, Y up. The same triangles feed all four views.
export type Point=[number,number,number]
type Face={a:Point,b:Point,c:Point,normal:Point,color:number}
const faces:Face[]=[]
const up:Point=[0,1,0],front:Point=[0,0,1]

function triangle(a:Point,b:Point,c:Point,out:Point,color:number){
  const [x,y,z]=b.map((v,i)=>v-a[i]),[u,v,w]=c.map((v,i)=>v-a[i])
  const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
  const length=Math.hypot(nx,ny,nz)
  if(!length)return
  const sign=nx*out[0]+ny*out[1]+nz*out[2]<0?-1:1
  const normal:Point=[sign*nx/length,sign*ny/length,sign*nz/length]
  faces.push({a,b,c,normal,color})
}
function quad(a:Point,b:Point,c:Point,d:Point,out:Point,color:number){
  triangle(a,b,c,out,color)
  triangle(a,c,d,out,color)
}

function ring(x:number,y:number,z:number,rx:number,rz:number,sides:number,rough=false):Point[]{
  return range(sides).map(i=>{
    const angle=(i+.5)*2*Math.PI/sides
    const k=rough?1+.08*Math.sin(i*9)+.055*Math.cos(i*5):1
    return [x+rx*k*Math.sin(angle),y,z+rz*k*Math.cos(angle)]
  })
}
function join(bottom:Point[],top:Point[],colors:number[]){
  bottom.forEach((a,i)=>{
    const j=(i+1)%bottom.length,t=(i+1)*2*Math.PI/bottom.length
    quad(a,bottom[j],top[j],top[i],[Math.sin(t),0,Math.cos(t)],colors[i%colors.length])
  })
}
function cap(points:Point[],color:number){
  const centre:Point=[0,points[0][1],0]
  for(const p of points){
    centre[0]+=p[0]/points.length
    centre[2]+=p[2]/points.length
  }
  points.forEach((p,i)=>triangle(centre,p,points[(i+1)%points.length],up,color))
}
function post(x:number,z:number,y:number,h:number,r:number,top:number,color:number,sides=10){
  const rim=ring(x,y+h,z,top,top,sides)
  join(ring(x,y,z,r,r,sides),rim,[color])
  if(top)cap(rim,color)
}
function box(x:number,y:number,z:number,w:number,h:number,d:number,color:number){
  const corners=(level:number):Point[]=>[[x+w/2,level,z+d/2],[x+w/2,level,z-d/2],[x-w/2,level,z-d/2],[x-w/2,level,z+d/2]]
  join(corners(y),corners(y+h),[color])
  cap(corners(y+h),color)
}

// Water, foam, a rocky shoreline and a grassy plateau.
const water=ring(0,-.55,0,4.35,3.55,24)
join(ring(0,-.78,0,4.26,3.47,24),water,[0x178ed0,0x20a6d9,0x199bd0])
cap(water,0x40cef0)
const shore=(y:number,r:number)=>ring(-.15,y,-.18,r,r*.79,18,true)
cap(shore(-.54,3.42),0x92eef6)
cap(shore(-.53,3.23),0xe0fffa)
const cliff=shore(-.12,2.77)
cliff.forEach((p,i)=>{p[1]+=.08*Math.sin(i*4)})
join(shore(-.56,3.04),cliff,[0x79849b,0x9295a2,0xa9a5a2,0x687b91])
join(cliff,shore(0,2.67),[0x93bf44,0x7ab942,0x92ca51])
cap(shore(0,2.67),0xa7d958)
for(const [x,z,r] of [[-2.85,1.3,.32],[-2.45,1.57,.14],[.16,2.66,.25],[.5,2.76,.14],[3.32,-.4,.33],[-3.4,-1,.27]]){
  post(x,z,-.56,r*.85,r,r*.53,0x8394a5,6)
}
for(const i of range(42)){
  const t=i*2.4,r=.83+.11*Math.abs(Math.sin(i*11))
  const x=4.23*r*Math.sin(t),z=3.47*r*Math.cos(t),w=.06+.1*(i%3)
  quad([x,-.525,z],[x+w,-.525,z+.02],[x+.04,-.525,z+.045],[x-w/2,-.525,z+.027],up,0xc0fbff)
}

// Lighthouse with a tapered tower, gallery, lantern and weather vane.
const red=0xf24439,white=0xfff9e9,iron=0x203e5a
post(0,0,0,.15,.68,.62,0x65768a)
for(const i of range(5))post(0,0,.15+i*.48,.48,.56-i*.046,.514-i*.046,i%2?red:white)
box(0,.15,.492,.28,.48,.07,iron)
box(0,.15,.536,.19,.4,.03,0x9d522d)
for(const i of [1,2,3,4])box(0,.28+i*.48,.52-i*.046,.105,.18,.036,iron)
post(0,0,2.55,.13,.36,.56,iron)
post(0,0,2.68,.07,.56,.56,iron)
for(const [x,y,z] of ring(0,2.75,0,.54,.54,10))post(x,z,y,.16,.012,.012,iron,4)
join(ring(0,2.9,0,.55,.55,10),ring(0,2.925,0,.55,.55,10),[iron])
post(0,0,2.75,.42,.31,.31,0xffc239)
for(const [x,y,z] of ring(0,2.75,0,.32,.32,8))post(x,z,y,.44,.024,.024,iron,4)
post(0,0,3.17,.06,.42,.43,iron)
post(0,0,3.23,.31,.46,.045,red)
post(0,0,3.54,.18,.028,.028,iron,5)
triangle([0,3.72,0],[.38,3.65,0],[0,3.57,0],front,red)
triangle([0,3.72,0],[.38,3.65,0],[0,3.57,0],[0,0,-1],red)
for(const i of range(5))box(.12*i,.005,.79+i*.21,.44,.02,.15,0xffe6a8)

// Keeper's cottage.
cap(ring(-1.39,.003,.36,.91,.73,9),0x7fbb44)
box(-1.39,0,.36,1.05,.64,.85,white)
for(const s of [-1,1]){
  const z=.36+s*.425
  triangle([-1.915,.64,z],[-.865,.64,z],[-1.39,1.05,z],[0,0,s],white)
  const x=-1.39+s*.64
  quad([-1.39,1.09,-.17],[-1.39,1.09,.89],[x,.59,.89],[x,.59,-.17],[s,1,0],0xea5630)
  box(x,.545,.36,.04,.055,1.06,0xb34029)
}
box(-1.73,.78,.26,.15,.34,.15,0x635463)
box(-1.54,0,.8,.23,.44,.044,iron)
box(-1.15,.25,.8,.19,.19,.044,0x2685b9)
box(-.86,.24,.31,.04,.22,.21,iron)
for(const [x,z,h] of [[1.25,-.53,1.55],[1.97,-.14,1.12],[1.48,.57,.83],[-1.85,-.59,1.3],[-.96,-1.06,1.54],[-2.15,.1,.76],[.54,-1.35,1.05]]){
  cap(ring(x,.006,z,h*.32,h*.27,7),0x75b545)
  post(x,z,0,h*.4,.062,.062,0x884530,5)
  for(const i of range(3))post(x,z,h*(.18+i*.18),h*.46,h*(.28-i*.046),0,[0x118869,0x10ac76,0x46c86d][i],7)
}

// A small boat helps compare the near and far sides when rotating the camera.
cap(ring(2.42,-.52,1.65,.53,.49,9),0x209acb)
post(2.42,1.65,-.55,.16,.29,.42,0xc74328,8)
post(2.42,1.65,-.39,.06,.43,.43,white,8)
post(2.42,1.65,-.33,1.14,.026,.026,iron,4)
for(const s of [-1,1]){
  triangle([2.37,.78,1.65],[1.88,-.2,1.65],[2.37,-.2,1.65],[0,0,s],white)
  triangle([2.47,.56,1.65],[2.88,-.2,1.65],[2.47,-.2,1.65],[0,0,s],0xffb52b)
}
export const island=faces
