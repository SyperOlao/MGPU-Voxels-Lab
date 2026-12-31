import {Diagram} from './lessonView'
import {range} from './model'

// A stack can represent ordered records, queue slots or an ordered list of calls.
export function Stack({label,rows,active=-1,colors}:{label:string,rows:string[],active?:number,colors?:string[]}){
  const h=Math.min(46,142/rows.length)
  return <Diagram label={label}>
    {rows.map((row,i)=><g key={i} data-order={i/Math.max(1,rows.length-1)} transform={'translate(6 '+(77+(i-rows.length/2)*h)+')'}>
      <rect width="198" height={h-4} rx="5" fill={i===active?'#225cca':'var(--diagram-cell)'}/>
      {colors&&<rect x="7" y={h/2-9} width="14" height="14" rx="3" fill={colors[i]} stroke="#476684"/>}
      <text x={colors?109:99} y={h/2+3} className={i===active?'lightLabel':row.length>17?'smallLabel':''}>{row}</text>
    </g>)}
  </Diagram>
}

export function Capacity({label,bits}:{label:string,bits:number}){
  return <Diagram label={label}>
    <text x="105" y="23" className="gpuBlue">{bits} бит на ячейку</text>
    {range(8).map(i=><rect key={i} x={10+i*24} y="40" width="21" height="34" rx="3"
      stroke={i<bits?'#1856bb':'#abc3e4'} fill={i<bits?'#4282e5':'var(--diagram-cell)'}/>)}
    <text x="105" y="101">4 096 × {bits} / 8</text>
    <text x="105" y="135" className="tileLabel">{bits*512} Б</text>
  </Diagram>
}

export function ChunkMap({label,x,z,marked,active}:{label:string,x:number,z:number,marked:number[],active?:number}){
  return <Diagram label={label}>
    {range(4).map(n=>{
      const a=n%2,b=n>>1,owner=marked[0]===n
      return <g key={n} transform={'translate('+(31+75*a)+' '+(3+75*b)+')'}>
        <rect width="72" height="72" rx="4" fill={owner?'#2263d8':marked.includes(n)?'var(--warning-bg)':'var(--diagram-cell)'}
          stroke={active===n?'#059266':'none'} strokeWidth="3"/>
        <text x="36" y={(x>>4)===a&&(z>>4)===b&&z%16>=5&&z%16<11?20:41} className={owner?'lightLabel':'tileLabel'}>{a-1}, {b-1}</text>
      </g>
    })}
    <circle cx={31+(x>>4)*75+(x%16+.5)*4.5} cy={3+(z>>4)*75+(z%16+.5)*4.5}
      r="4.3" stroke="#fff" strokeWidth="2" fill="#ec6511"/>
  </Diagram>
}

export function BlockAddress({label,x,y,z}:{label:string,x:number,y:number,z:number}){
  return <Diagram label={label}>
    <g transform="translate(40 3)">
      {range(17).map(i=><path key={i} d={'M0 '+i*8+'h128 M'+i*8+' 0v128'} stroke="#b5cdea"/>)}
      <rect x={x*8} y={z*8} width="8" height="8" fill="#1e5ab9" stroke="#164394"/>
      <path data-draw="" d={'M0 '+(z*8+4)+'H'+(x*8+4)+'V0'} stroke="#1e5ab9" fill="none" strokeDasharray="3 2" strokeWidth="1.5"/>
    </g>
    <text x="105" y="149" className="gpuBlue">({x}, {y}, {z})</text>
  </Diagram>
}
