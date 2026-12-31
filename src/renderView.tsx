import {Diagram} from './lessonView'
import {saturate,type RGB} from './shadingModel'
import './renderLabs.css'

export {snippet,type Part} from './renderSnippet'
export const num=(n:number)=>n.toLocaleString('ru-RU',{maximumFractionDigits:3})
export const pct=(n:number)=>num(n*100)+' %'
export const rgb=(c:RGB)=>'rgb('+c.map(v=>Math.round(saturate(v)*255)).join(',')+')'
export const grey=(n:number)=>rgb([n,n,n])
export function Matrix({label,width,colors,values}:{label:string,width:number,colors:string[],values?:string[]}){
  const height=colors.length/width,step=Math.min(202/width,148/height),pad=width>10?0:1.6
  return <Diagram label={label}>
    <g transform={'translate('+(105-width*step/2)+' '+(77-height*step/2)+')'}>
      {colors.map((fill,i)=><g key={i} transform={'translate('+(i%width*step)+' '+(Math.floor(i/width)*step)+')'}>
        <rect width={step-pad} height={step-pad} rx={pad*2} fill={fill}/>
        {values&&<text x={step/2} y={step/2+4} className="smallLabel sampleLabel">{values[i]}</text>}
      </g>)}
    </g>
  </Diagram>
}
export function Bars({label,values,color='#3578d7'}:{label:string,values:number[],color?:string}){
  const dx=192/values.length
  return <Diagram label={label}>
    <rect x="7" y="12" width="196" height="130" rx="6" fill="var(--diagram-cell)"/>
    {values.map((v,i)=><rect key={i} x={10+i*dx} y={140-126*saturate(v)} rx="2" width={dx-2} height={126*saturate(v)} fill={color}/>)}
  </Diagram>
}
export function Swatch({label,color,text}:{label:string,color:RGB,text:string}){
  return <Diagram label={label}>
    <rect x="12" y="6" width="186" height="106" rx="9" fill={rgb(color)}/>
    <text x="105" y="138" className="smallLabel">{text}</text>
  </Diagram>
}
