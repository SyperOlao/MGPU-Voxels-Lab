import {height,range} from './model'
type Cell={x:number,y:number,z:number,mat:string}
const colors:Record<string,string[]>={grass:['9ada57','83cb4c','92d450','a5dd5a','76c647'],soil:['b27a4d','a8714b','bd8254','976746','c48858'],stone:['8492a2','98a4af','768799','909bab','a4acb5'],base:['536478','647287','627081','526174'],sand:['ffdf96','f5d894','ffe7ab'],water:['36c9f7','37bff8','24b7f4','32c4fc','57d7ff'],deep:['258fed','309ffb','2299f2'],bark:['865333','734932'],pine:['168358','118253','248f4c','1e9d53'],leaf:['4fb939','58ba38','76c93d','62c636'],snow:['ffffff','eef5ff','f9fbff'],flower:['ffbd30','fff7ce','fb735c'],rock:['b1b8c2','c8cdd1','a3b1b9']}
function random(x:number,y:number,z:number){let k=Math.imul(x+141,246127)+Math.imul(z+49,2521)+Math.imul(y+735,16367);k=Math.imul(k^(k>>>14),0x7feb352d);return ((k^(k>>>16))>>>0)/4294967296}
export function generate(seed:number,decor:boolean) {
 const N=32,key=(x:number,y:number,z:number)=>x+z*64+y*4096
 const cells=new Map<number,Cell>(),tops=range(N).map(()=>range(N).fill(0))
 function add(x:number,y:number,z:number,mat:string){
  if(x<0||x>=N||z<0||z>=N||y<0)return
  cells.set(key(x,y,z),{x,y,z,mat})
  tops[x][z]=Math.max(tops[x][z],y+1)
 }
 let river=(x:number)=>14+3.4*Math.sin(x*.275-.9)+x*.19
 for(let x=0;x<N;x++)for(let z=0;z<N;z++){
  let h=height(x-16,z-16,seed),d=Math.abs(z-river(x)),r=random(x,1,z),water=false,sand=false
  if(decor){
   const mound=(cx:number,cz:number,radius:number)=>Math.max(0,1-Math.hypot(x-cx,z-cz)/radius)
   h=Math.max(6,Math.round(h+5*mound(7,5,10)+4*mound(14,3,7)+2.5*mound(26,7,9)+r*.45))
   water=d<2.35+r*.65;sand=d<3.45+r*.95
   h=water?5:sand?6:Math.min(Math.max(6,h),Math.floor(6+(d-3)*1.12))
  }
  for(let y=0;y<h;y++){
   let k=h-1-y
   let mat=y===0?'base':k===0?sand?'sand':h>=15&&decor?'snow':h>=13&&decor?'rock':'grass':k<=2&&sand?'sand':k<=2+random(x,2,z)*1.6&&h<13?'soil':'stone'
   add(x,y,z,water&&y>=3?(y===4?'water':'deep'):mat)
  }
 }
 if(decor){
  const trees=[[3,3,7],[8,7,9],[12,3,6],[17,7,7],[22,4,10],[28,4,7],[25,10,6],[30,12,5],[5,11,5],[2,22,6],[7,24,9],[10,29,6],[4,29,5],[14,21,5],[19,22,7],[22,27,5],[29,27,7],[26,30,4]]
  for(const [x,z,n] of trees){
   const h=tops[x][z],pine=(x+z)%4!==0
   if(h<6||Math.abs(z-river(x))<4)continue
   for(let j=0;j<n-1;j++)add(x,h+j,z,'bark')
   for(let j=2;j<=n;j++){
    const a=n-j,r=pine?(a===0?0:a<4?1:(a===4&&n>=7?1:2)):(a===0?1:2)
    for(let i=-r;i<=r;i++)for(let l=-r;l<=r;l++){
     if(Math.abs(i)+Math.abs(l)>r+(a===1||a===4?0:1))continue
     add(x+i,h+j,z+l,pine?'pine':'leaf')
    }
   }
  }
  for(let x=0;x<N;x++)for(let z=0;z<N;z++){
   const h=tops[x][z],q=random(x,10,z),g=cells.get(key(x,h-1,z))?.mat
   if(g==='grass'&&q<.056)add(x,h,z,q<.015?'rock':'leaf')
   if(g==='sand'&&q<.055)add(x,h,z,'rock')
  }
 }
 const has=(x:number,y:number,z:number)=>x>=0&&x<N&&z>=0&&z<N&&cells.has(key(x,y,z))
 const dirs=[[0,1,0],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1],[0,-1,0]]
 let faces:{x:number,y:number,z:number,i:number,color:number,light:number,occlusion:number,mat:string}[]=[]
 let count=0
 for(const {x,y,z,mat} of cells.values()){
  const palette=colors[mat],v=random(x,y,z)
  for(let i=0;i<6;i++){
   let [dx,dy,dz]=dirs[i]
   if(has(x+dx,y+dy,z+dz))continue
   count++;if(i===5)continue
   let light=1,occlusion=0
   if(i===0){
    for(let d=1;d<9;d++)if((tops[x-d]?.[z-Math.round(d*.46)]||0)>y+1+d*.92){light=.72;break}
    occlusion=dirs.slice(1,5).filter(([a,,b])=>has(x+a,y+1,z+b)).length
    if(occlusion)light*=.9
   }else if(has(x+dx,y+1,z+dz)){light=.77;occlusion=2}
   let pal=mat==='grass'&&i!==0?['75b83d','71aa33','77b033']:palette
   faces.push({x:x-15.5+dx*.5,y:y+.5+dy*.5,z:z-15.5+dz*.5,i,color:parseInt(pal[Math.floor(v*pal.length)],16),light,occlusion,mat})
  }
 }
 return {faces,count,blocks:cells.size}
}
function tone(rgb:number,m:number){
 let t=(c:number)=>Math.min(255,Math.round(c*m+Math.max(0,1-m)*22))
 return 'rgb('+t(rgb>>16)+','+t(rgb>>8&255)+','+Math.min(255,t(rgb&255)+Math.max(0,1-m)*26)+')'
}
export function paint(canvas:HTMLCanvasElement,map:ReturnType<typeof generate>,angle:number,pitch:number,zoom:number,mode:number,pass:number|'geometry'=3,viewport=canvas){
 const W=viewport.clientWidth,H=viewport.clientHeight,ratio=Math.min(2.5,Math.max(1.5,window.devicePixelRatio))
 if(!W||!H)return
 canvas.width=W*ratio;canvas.height=H*ratio
 const c=canvas.getContext('2d')!
 c.scale(ratio,ratio)
 let co=Math.cos(angle),si=Math.sin(angle),up=Math.sin(pitch),p=Math.cos(pitch)
 const normal=[up,si*p,co*p,-si*p,-co*p]
 const faces=map.faces.filter(f=>normal[f.i]>.0001).map(f=>({...f,X:f.x*co-f.z*si,Y:(f.x*si+f.z*co)*up-f.y*p,D:(f.x*si+f.z*co)*p+f.y*up})).sort((a,b)=>a.D-b.D)
 let lo=Infinity,hi=-Infinity
 for(let f of faces){lo=Math.min(lo,f.Y);hi=Math.max(hi,f.Y)}
 const s=zoom*Math.min((W-32)/46,(H-36)/(hi-lo+1.6)),ox=W/2,oy=H/2-(hi+lo)*s/2
 c.save();c.translate(ox,oy);c.scale(s,s)
 c.lineJoin='round'
 let X=[co*.5,si*up*.5],Z=[-si*.5,co*up*.5],Y=[0,p*.5]
 c.save();c.translate(0,.7);c.filter='blur('+Math.round(s*ratio*1.17)+'px)';c.fillStyle='#374d6f4a'
 c.beginPath();for(let [x,z] of [[-16,-16],[16,-16],[16,16],[-16,16]])c.lineTo(x*co-z*si,(x*si+z*co)*up);c.fill();c.restore()
 for(const f of faces){
  const a=f.i===1||f.i===3?Z:X,b=f.i===0?Z:Y
  c.beginPath();c.moveTo(f.X-a[0]-b[0],f.Y-a[1]-b[1]);c.lineTo(f.X+a[0]-b[0],f.Y+a[1]-b[1]);c.lineTo(f.X+a[0]+b[0],f.Y+a[1]+b[1]);c.lineTo(f.X-a[0]+b[0],f.Y-a[1]+b[1]);c.closePath()
  const faceLight=f.i===0?1.045:f.i===1||f.i===3?.67:.86
  let color=mode===2?[0x65b3ff,0xa18afa,0x55dfbf,0xffbb60][+(f.x>0)+2*+(f.z>0)]:f.color
  let fill=pass==='geometry'?tone(0xa6afba,faceLight):tone(color,faceLight*f.light)
  if(pass===0)fill=tone(0xb5c6e1,.86+f.D*.017)
  if(pass===1)fill=tone([0x83ff89,0xff8282,0x8181ff,0x008080,0x808000][f.i],1)
  if(pass===2)fill=tone(0xf6f8ff,1-f.occlusion*.18)
  c.fillStyle=fill;c.strokeStyle=fill;c.lineWidth=.85/s;c.stroke();c.fill()
  if(mode===1){c.strokeStyle='rgba(15,35,58,.65)';c.lineWidth=.85/s;c.stroke()}
  if(mode===0&&f.i===0&&f.mat==='water'&&random(f.x,13,f.z)<.25){c.strokeStyle='#dcffffa9';c.lineWidth=.09;c.beginPath();c.moveTo(f.X-a[0]*.7,f.Y-a[1]*.7);c.lineTo(f.X+a[0]*.7,f.Y+a[1]*.7);c.stroke()}
 }
 c.restore()
 if(W>430){
  const x=46,y=H-42
  c.lineWidth=1.8;c.font='bold 12px monospace';c.textAlign='center';c.textBaseline='middle'
  for(const [a,b,color,name] of [[co,si*up,'#dc555a','X'],[-si,co*up,'#2c78ed','Z'],[0,-p,'#1da579','Y']] as const){
   c.strokeStyle=c.fillStyle=color;c.beginPath();c.moveTo(x,y);c.lineTo(x+a*27,y+b*27);c.stroke();c.fillText(name,x+a*38,y+b*38)
  }
  c.fillStyle='#687791';c.beginPath();c.arc(x,y,3,0,Math.PI*2);c.fill()
 }
}
