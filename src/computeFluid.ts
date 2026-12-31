// The shader reads uints even for cells on the negative side of the origin.
export function cellHash(x:number,y:number,z:number){
  const [a,b,c]=[x,y,z].map(v=>(v+25)>>>0)
  return (a%50+50*(b%50+50*(c%50))+Math.imul(Math.floor(a/50),15823)
    +Math.imul(Math.floor(b/50),9737333)+Math.imul(Math.floor(c/50),440817757))>>>0
}

// Blelloch exclusive scan with zero padding and a recursive scan of block totals.
// Small power-of-two blocks let the lesson show BlockCombine with only eight keys.
export function blockScan(values:number[],size=4){
  const local:number[]=[],sums:number[]=[]
  for(let base=0;base<values.length;base+=size){
    const t=Array.from({length:size},(_,i)=>values[base+i]??0)
    for(let d=1;d<size;d*=2)
      for(let b=2*d-1;b<size;b+=2*d)t[b]+=t[b-d]
    sums.push(t[size-1])
    t[size-1]=0
    for(let d=size/2;d>=1;d/=2)
      for(let b=2*d-1;b<size;b+=2*d){
        const left=t[b-d]
        t[b-d]=t[b]
        t[b]+=left
      }
    local.push(...t)
  }
  local.length=values.length
  const carry:number[]=sums.length>1?blockScan(sums,size).starts:[0]
  const starts:number[]=local.map((x,i)=>x+carry[Math.floor(i/size)])
  return {local,sums,carry,starts}
}

export function spatialSort(keys:number[],reverse=false){
  const n=keys.length,counts=Array<number>(n).fill(0)
  for(const key of keys)counts[key]++
  const scan=blockScan(counts),cursor=scan.starts.slice()
  const indices=Array<number>(n),sorted=Array<number>(n)
  for(let t=0;t<n;t++){
    // One possible scheduling of the atomic increments. Equal keys can swap.
    const i=reverse?n-1-t:t,key=keys[i],slot=cursor[key]++
    indices[slot]=i
    sorted[slot]=key
  }
  const offsets=counts.map(()=>n)
  sorted.forEach((key,i)=>{if(!i||key!==sorted[i-1])offsets[key]=i})
  return {keys,counts,...scan,indices,sorted,offsets}
}

export function indexExample(x:number,reverse=false){
  const positions=[x,0,2,7,-1,3,6,2]
  const hashes=positions.map(px=>cellHash(px,0,0))
  return {positions,hashes,...spatialSort(hashes.map(h=>h%positions.length),reverse)}
}

type Point=[number,number,number]
const add=(a:Point,b:Point,k:number):Point=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k]
const scale=(a:Point,k:number):Point=>[a[0]*k,a[1]*k,a[2]*k]
const length=(p:Point)=>Math.hypot(...p)
export function resolveBox(pos:Point,vel:Point,damping:number){
  const p:Point=[...pos],v:Point=[...vel]
  for(let i=0;i<3;i++)if(Math.abs(p[i])>=.5){
    p[i]=.5*Math.sign(p[i])
    v[i]*=-damping
  }
  return {pos:p,vel:v}
}

export function fluidStep(h:number,dt:number,viscosity:number,damping:number){
  // A small 3D cluster in an identity box. Table length equals the particle count.
  const n=97,pi=Math.PI
  const points=Array.from({length:n},(_,id)=>{
    const a=2*pi*id/(n-1),r=.012+.0037*id
    const pos:Point=id===0?[0,-.469,0]:[r*Math.cos(a*17),-.46+.0016*id,r*Math.sin(a*17)]
    const vel:Point=[.2*Math.sin(a*3),id===0?-1.5:.2,-.12*Math.cos(a)]
    vel[1]-=9.81*dt
    const predicted=add(pos,vel,1/120)
    const cell=predicted.map(x=>Math.floor(x/h)) as Point
    return {id,pos,vel,predicted,cell,key:cellHash(...cell)%n}
  })
  const {indices,offsets}=spatialSort(points.map(p=>p.key))
  const particles=indices.map(i=>points[i])
  const neighbours=particles.map(({predicted,cell:[x,y,z]})=>{
    const hits:{j:number,d:number,dir:Point}[]=[]
    for(let u=x-1;u<=x+1;u++)for(let v=y-1;v<=y+1;v++)for(let w=z-1;w<=z+1;w++){
      const key=cellHash(u,v,w)%n
      for(let j=offsets[key];j<n&&particles[j].key===key;j++){
        const delta=add(particles[j].predicted,predicted,-1),d=length(delta)
        if(d<=h)hits.push({j,d,dir:d?scale(delta,1/d):[0,1,0]})
      }
    }
    return hits
  })
  const density=neighbours.map(hits=>{
    const rho=hits.reduce((s,{d})=>s+(h-d)**2,0)*15/(2*pi*h**5)
    const near=hits.reduce((s,{d})=>s+(h-d)**3,0)*15/(pi*h**6)
    return {rho,near,p:(rho-10000)*6,pNear:near*.2}
  })
  const pressure=particles.map(({vel},i)=>{
    const own=density[i]
    let force:Point=[0,0,0],count=0
    for(const {j,d,dir} of neighbours[i])if(j!==i){
      const other=density[j]
      const grad=-(h-d)*15/(pi*h**5),gradNear=-((h-d)**2)*45/(pi*h**6)
      const k=grad*(own.p+other.p)/(2*other.rho)+gradNear*(own.pNear+other.pNear)/(2*other.near)
      force=add(force,dir,k)
      count++
    }
    const acceleration=scale(force,1/own.rho)
    return {acceleration,count,velocity:scale(add(vel,acceleration,dt),count<8?1-.75*dt:1)}
  })
  // Take a snapshot before viscosity so the teaching example is reproducible.
  const i=indices.indexOf(0),v=pressure[i].velocity
  let visc:Point=[0,0,0]
  for(const {j,d} of neighbours[i])if(j!==i){
    const w=315*(h*h-d*d)**3/(64*pi*h**9)
    visc=add(visc,add(pressure[j].velocity,v,-1),w)
  }
  const updated=add(v,visc,viscosity*dt)
  const next=add(points[0].pos,updated,dt)
  return {...points[0],...density[i],...pressure[i],updated,next,resolved:resolveBox(next,updated,damping),
    points,ids:neighbours[i].map(({j})=>indices[j])}
}
