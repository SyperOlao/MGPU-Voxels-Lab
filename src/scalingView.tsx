import {Diagram,Choices} from './lessonView'
import {Seed} from './scene'
import {range} from './model'
import {blockColors} from './world'
import {type XYZ,cellIndex} from './blockGeneration'
import {excerpt} from './traceSteps'
import snapshot from './scalingSources.json'

export function source(title:string,path:keyof typeof snapshot.sources,from:number,to:number,active:number[],hint:string,...values:string[]){
  const part=snapshot.sources[path].find(p=>from>=p.from&&to<p.from+p.lines.length)!
  const lines=part.lines.slice(from-part.from,to-part.from+1)
  return {...excerpt(title,0,from,to,active,hint,...values),local:{path,lines,revision:snapshot.sha}}
}
export type SeedProps={seed:number,setSeed:(n:number)=>void}
export const origins:XYZ[]=[[0,0,0],[32,16,16],[-32,0,32],[0,-16,0]]
export function ChunkChoice({seed,setSeed,place,change}:SeedProps&{place:number,change:(n:number)=>void}){
  return <div className="split scalingPick">
    <Choices label="Начало чанка в блоках" options={origins.map(p=>'('+p.join(', ')+')')} value={place} set={change}/>
    <Seed seed={seed} setSeed={setSeed}/>
  </div>
}

// X/Y sections. With a halo the center is still indexed by local Z in 0..15.
export function Slice({label,cells,z,point,frame,box=1}:{
  label:string,cells:Uint8Array,z:number,point?:XYZ,frame?:boolean,box?:number
}){
  const padded=cells.length===18**3,n=padded?18:16,scale=144/n
  return <Diagram label={label}>
    <g transform={'translate(33 5) scale('+scale+')'}>
      {range(n*n).map(i=>{
        const x=i%n,y=Math.floor(i/n)
        const id=cells[padded?(x*18+y)*18+z+1:cellIndex(x,y,z)]
        return <rect key={i} x={x} y={n-y-1} width="1" height="1" fill={blockColors[id]} stroke="#305581" strokeOpacity=".22" strokeWidth=".055"/>
      })}
      {(frame||padded)&&<rect x="1" y="1" width={n-2} height={n-2} fill="none" stroke="#154ca5" strokeWidth=".2" strokeDasharray=".6 .3"/>}
      {point&&<rect x={Math.floor(point[0]/box)*box} y={n-(Math.floor(point[1]/box)+1)*box}
        width={box} height={box} fill="none" stroke="#ffb400" strokeWidth=".3"/>}
    </g>
  </Diagram>
}
