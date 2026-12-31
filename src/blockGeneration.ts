import {column,defaults} from './world'
import {generateVolume,minY,maxY} from './stageRunner'

// VoxelGeneration.hlsl, version 5 with the lab's default terrain parameters.
// The worker and the shader share only the input columns and plant sites.
// The C++ chunk is built separately for comparison after each experiment.
export type XYZ=[number,number,number]
export const cellIndex=(x:number,y:number,z:number)=>(x*16+y)*16+z
export const cellCoords=(index:number):XYZ=>[index>>8,(index>>4)&15,index&15]
const U=4096,sea=7
const options={...defaults,version:5}
const {trunc,floor,abs,imul}=Math
function sample(seed:number,domain:number,x:number,y:number,z:number){
  let h=seed^domain^imul(x,0x9e3779b9)^imul(y,0xc2b2ae35)^imul(z,0x85ebca6b)
  h=imul(h^(h>>>16),0x7feb352d)
  h=imul(h^(h>>>15),0x846ca68b)
  return (h^(h>>>16))>>>0
}
function axis(p:number,span:number,phase:number){
  const shifted=p+floor(span*phase/13),cell=floor(shifted/span)
  const t=floor((shifted-cell*span)*U/span)
  return [cell,floor(floor(t*t/U)*(3*U-2*t)/U)]
}
const mix=(a:number,b:number,t:number)=>a+trunc((b-a)*t/U)
function field(seed:number,domain:number,x:number,y:number,z:number,span:number,height:number){
  const [i,u]=axis(x,span,3),[j,v]=axis(y,height,5),[k,w]=axis(z,span,7)
  const node=(x:number,y:number,z:number)=>(sample(seed,domain,x,y,z)>>>19)-U
  const row=(y:number,z:number)=>mix(node(i,y,z),node(i+1,y,z),u)
  const plane=(y:number)=>mix(row(y,k),row(y,k+1),w)
  return mix(plane(j),plane(j+1),v)
}

type Column=ReturnType<typeof column>
function rock(seed:number,x:number,y:number,z:number,c:Column){
  if(y<=minY)return true
  if(y>sea+options.amplitude)return false
  const depth=c.baseY-y
  let density=depth*U
  if(c.displacement&&abs(depth)<=c.displacement)
    density+=c.displacement*field(seed,0x83274e91,x,y,z,12,5)
  if(density<c.cover*U)return density>=0
  return field(seed,0xf32e36ad,x,y,z,19,11)<=1950&&
    (abs(field(seed,0xb61af52d,x,y,z,14,12))>=620||abs(field(seed,0x39e705c3,x,y,z,14,12))>=620)
}

type Site={x:number,y:number,z:number,trunk:number,pine:boolean,extra:number}
function plantSites(seed:number,[ox,oy,oz]:XYZ){
  const sites:Site[]=[]
  if(oy+15<=sea||oy>sea+options.amplitude+10)return sites
  for(let i=floor((ox-3)/6);i<=floor((ox+18)/6);i++)for(let k=floor((oz-3)/6);k<=floor((oz+18)/6);k++){
    const hash=sample(seed,0x7d2c68b9,i,0,k),bits=hash>>>4
    const x=i*6+1+(hash&3),z=k*6+1+((hash>>>2)&3)
    if(x<ox-3||x>ox+18||z<oz-3||z>oz+18)continue
    const c=column(x,z,seed,options),y=c.y
    if(y<=sea||c.slope>80||(c.top!==1&&c.top!==5)||c.biome===2)continue
    const forest=c.biome===1,high=c.biome===3,roll=bits%100,chance=forest?72:high?23:10
    if(roll>=chance+(high?0:17))continue
    const pine=high||(forest&&!!(bits&256)),trunk=roll>=chance?0:(pine?6:4)+(bits>>>9)%3
    if(y+trunk+2>maxY||y+trunk+2<oy||y+1>=oy+16)continue
    sites.push({x,y,z,trunk,pine,extra:(bits>>>12)&1})
  }
  return sites
}
function plant(sites:Site[],x:number,y:number,z:number){
  let id=0
  for(const s of sites){
    const dy=y-s.y,h=dy-s.trunk,d=(x-s.x)**2+(z-s.z)**2
    if(dy<1||h>2)continue
    if(!d&&h<=0)return 6
    let reach=-1
    if(!s.trunk)reach=h===1?1+s.extra:0
    else if(s.pine&&h>=-4)reach=h===-4?9:h<=-2?4:h<=1?1:0
    else if(!s.pine&&h>=-1)reach=h===2?1:(2+s.extra-abs(h))**2+1
    if(d<=reach)id=7
  }
  return id
}

const neighbors:XYZ[]=[[0,0,0],[-1,0,0],[1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]]
function veins(seed:number,[ox,oy,oz]:XYZ,columns:Column[],cells:Uint8Array){
  if(oy+15<=minY||oy>sea+options.amplitude-4)return
  const first=(p:number)=>floor((p-6)/12)
  for(let i=0;i<64;i++){
    const rx=first(ox)+(i>>4),ry=first(oy)+((i>>2)&3),rz=first(oz)+(i&3)
    const b=sample(seed,0x692ce5b7,rx,ry,rz)
    if(!(b>>>30))continue
    const x0=rx*12-ox+b%12,y0=ry*12-oy+(b>>>5)%12,z0=rz*12-oz+(b>>>10)%12
    const extent=5-(b>>>15)%3,axis=(b>>>17)%3,slope=(b>>>20)%7-3,bend=b&(1<<24)?1:-1
    for(let t=-extent;t<=extent;t++){
      const d=[t,trunc(t*slope/4),trunc(bend*abs(t)/3)]
      for(const [a,b,c] of neighbors){
        const x=x0+d[axis]+a,y=y0+d[(axis+1)%3]+b,z=z0+d[(axis+2)%3]+c
        if(x<0||x>=16||y<0||y>=16||z<0||z>=16||oy+y<=minY||columns[x*16+z].y-oy-y<4)continue
        const at=cellIndex(x,y,z)
        if(cells[at]===3)cells[at]=8
      }
    }
  }
}

export function generateBlocks(seed:number,origin:XYZ){
  const [ox,oy,oz]=origin,sites=plantSites(seed,origin)
  const columns:Column[]=[],masks=new Uint16Array(256),terrain=new Uint8Array(4096)
  for(let i=0;i<256;i++){
    const x=ox+(i>>4),z=oz+(i&15),c=column(x,z,seed,options)
    columns.push(c)
    masks[i]=0xffff
    if(oy<=c.y&&oy+15>=minY){
      let raw=0
      for(let j=0;j<20;j++)if(rock(seed,x,oy+j-2,z,c))raw|=1<<j
      const runs=raw&(raw>>>1)&(raw>>>2)
      masks[i]=runs|(runs>>>1)|(runs>>>2)
    }
    for(let y=oy;y<oy+16;y++){
      let id=0
      if(y>c.y)id=y<=sea?9:plant(sites,x,y,z)
      else if(y>=minY&&(masks[i]&(1<<(y-oy))))id=y===c.y?c.top:c.y-y<=c.depth?c.subsoil:3
      terrain[cellIndex(x-ox,y-oy,z-oz)]=id
    }
  }
  const cells=terrain.slice()
  veins(seed,origin,columns,cells)
  return {terrain,cells,columns,masks,sites}
}

export function referenceChunk(seed:number,[ox,oy,oz]:XYZ){
  const volume=generateVolume(8,{seed,firstX:ox/16-1,z:oz+8})
  const block=(x:number,y:number,z:number)=>volume.block(ox+x,oy+y,oz+z)
  return {block,cells:Uint8Array.from({length:4096},(_,i)=>block(...cellCoords(i)))}
}

// The edit buffer uses ID + 1. Zero means no edit, one deletes a block.
export function applyEdits(cells:Uint8Array,edits:Map<number,number>){
  const words=new Uint32Array(1024),packed=new Uint8Array(4096)
  for(let w=0;w<words.length;w++){
    let word=0
    for(let j=0;j<4;j++){
      const i=w*4+j,e=edits.has(i)?edits.get(i)!+1:0
      word|=(e?e-1:cells[i])<<(8*j)
    }
    words[w]=word
    for(let j=0;j<4;j++)packed[w*4+j]=word>>>(8*j)
  }
  return {words,packed,readback:edits.size?8192:4096}
}

// PaddedBlock + PackHalo. Only face neighbors participate in meshing.
export function packHalo(cells:Uint8Array,block:(...p:XYZ)=>number){
  const padded=new Uint8Array(18**3)
  for(let x=-1;x<=16;x++)for(let y=-1;y<=16;y++)for(let z=-1;z<=16;z++){
    const edges=+(x<0||x>15)+ +(y<0||y>15)+ +(z<0||z>15)
    padded[((x+1)*18+y+1)*18+z+1]=edges===0?cells[cellIndex(x,y,z)]:edges===1?block(x,y,z):0
  }
  return padded
}
