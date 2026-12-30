import {useLayoutEffect,useRef} from 'react'
import {columns,minY,maxY,tileSize as px,Section} from './stageRunner'
import {blocks} from './world'

// Show the exposed -Z faces of an X/Y cut. The background separates open
// sky from air beneath rock, without replacing any blocks in the section.
function paint(canvas:HTMLCanvasElement,s:Section,top:number,rows:number,pass:number) {
  const ctx=canvas.getContext('2d')!
  const tiles=document.createElement('canvas')
  tiles.width=px
  tiles.height=s.atlas.length/(4*px)
  tiles.getContext('2d')!.putImageData(new ImageData(s.atlas,px),0,0)
  const sky=ctx.createLinearGradient(0,0,0,canvas.height)
  sky.addColorStop(0,'#89c8fc')
  sky.addColorStop(.55,'#e1f4ff')
  sky.addColorStop(1,'#a4d6fa')
  ctx.fillStyle=sky
  ctx.fillRect(0,0,canvas.width,canvas.height)
  function draw(i:number,id:number) {
    const row=top-minY-Math.floor(i/columns)
    if(row>=0&&row<rows)ctx.drawImage(tiles,0,s.layers[id]*px,px,px,(i%columns)*px,row*px,px,px)
  }
  for(let col=0;col<columns;col++){
    const x=s.left+col
    if(!s.present(x)){
      ctx.fillStyle='#d5dfed'
      ctx.fillRect(col*px,0,px,canvas.height)
      continue
    }
    let roof=maxY
    while(roof>minY&&!isGround(s.block(x,roof)!))roof--
    ctx.fillStyle='#203551'
    const start=Math.max(0,top-roof)*px
    ctx.fillRect(col*px,start,px,canvas.height-start)
  }
  function isGround(id:number){return id>0&&id!==6&&id!==7&&id!==9}
  const start=(top-rows+1-minY)*columns, end=start+rows*columns
  for(let i=start;i<end;i++){
    const id=s.cells[i]
    if(id&&id!==7&&id!==9)draw(i,id)
  }
  if(pass>=1)for(let i=start;i<end;i++)if(s.cells[i]===7)draw(i,7)
  if(pass>=2)for(const i of s.order)draw(i,9)
  ctx.beginPath()
  for(let x=16;x<columns;x+=16){ctx.moveTo(x*px,0);ctx.lineTo(x*px,canvas.height)}
  for(let i=1;i<rows;i++)if((top+1-i)%16===0){ctx.moveTo(0,i*px);ctx.lineTo(canvas.width,i*px)}
  ctx.lineWidth=3
  ctx.setLineDash([12,9])
  ctx.strokeStyle='#ffffffc9'
  ctx.stroke()
}

type Props={
  section:Section,x:number,y:number,low:number,rows:number,pass:number,ray:boolean,
  pick:(x:number,y:number,ctrl:boolean)=>void
}
function Tile({s,id}:{s:Section,id:number}) {
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const start=s.layers[id]*px*px*4
    const rgba=s.atlas.subarray(start,start+px*px*4)
    ref.current!.getContext('2d')!.putImageData(new ImageData(rgba,px),0,0)
  },[s,id])
  return <canvas aria-hidden ref={ref} width={px} height={px} title={'Слой текстуры '+s.layers[id]}/>
}

export function BlockReadout({s,x,y}:{s:Section,x:number,y:number}) {
  const id=s.block(x,y)
  return <h3 className="cutSelection" aria-live="polite">
    {!!id&&<Tile s={s} id={id}/>}{id===undefined?'Чанк не загружен':blocks[id]} · ({x}, {y}, {s.z})
  </h3>
}

export function StageSlice({section:s,x,y,low,rows,pass,ray,pick}:Props) {
  const ref=useRef<HTMLCanvasElement>(null)
  const top=low+rows-1
  useLayoutEffect(()=>paint(ref.current!,s,top,rows,pass),[s,top,rows,pass])
  const id=s.block(x,y)
  const label=(id===undefined?'Чанк не загружен':blocks[id])+' · ('+[x,y,s.z].join(', ')+')'
  const select=(a:number,b:number,ctrl:boolean)=>pick(Math.max(s.left,Math.min(s.left+columns-1,a)),
    Math.max(low,Math.min(top,b)),ctrl)
  const left=(x-s.left+.5)*100/columns+'%',marker=(top-y+.5)*100/rows+'%'
  return <>
    <div className="cutFrame">
      <canvas ref={ref} width={columns*px} height={rows*px} tabIndex={0}
        aria-label={'Срез X/Y. '+label+'. Выбор мышью или стрелками.'}
        onKeyDown={e=>{
          if(!e.key.startsWith('Arrow'))return
          e.preventDefault()
          select(x+Number(e.key==='ArrowRight')-Number(e.key==='ArrowLeft'),
            y+Number(e.key==='ArrowUp')-Number(e.key==='ArrowDown'),e.ctrlKey)
        }}
        onClick={e=>{
          const r=e.currentTarget.getBoundingClientRect()
          select(s.left+Math.floor((e.clientX-r.left)*columns/r.width),
            top-Math.floor((e.clientY-r.top)*rows/r.height),e.ctrlKey)
        }}/>
      {ray&&<i className="cutRay" style={{left,height:marker}}/>}
      <i className="cutMarker" style={{left,top:marker,width:100/columns+'%'}}/>
    </div>
    <BlockReadout s={s} x={x} y={y}/>
    <small>Срез X/Y · Пунктир по границам чанков<br/>
      {ray?'Щёлкни по срезу, чтобы направить луч.':'Выбери блок мышью или стрелками.'}</small>
  </>
}
