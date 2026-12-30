import {useLayoutEffect,useRef,type KeyboardEvent} from 'react'
import {columns,rows,type Surface} from './bufferModel'

export const depthLabel=(n:number)=>String(n).replace('.',',')
export const blue=(d:number)=>'hsl(215 64% '+(16+d*80)+'%)'
type ImageProps={frame:{visible:Surface|null}[],depth?:boolean}

export function Picture({frame,depth=false}:ImageProps){
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const ctx=ref.current!.getContext('2d')!
    ctx.clearRect(0,0,columns,rows)
    frame.forEach(({visible},i)=>{
      if(!visible)return
      ctx.fillStyle=depth?blue(visible.depth):visible.color
      ctx.fillRect(i%columns,Math.floor(i/columns),1,1)
    })
  },[frame,depth])
  return <canvas ref={ref} width={columns} height={rows} aria-hidden="true"/>
}

type PickerProps=ImageProps&{label:string,pixel:number,pick:(index:number)=>void}
export function PixelPicker({frame,depth=false,label,pixel,pick}:PickerProps){
  const x=pixel%columns,y=Math.floor(pixel/columns),point=frame[pixel].visible
  const value=!point?'пусто':depth?depthLabel(point.depth):point.name+' '+point.color
  function move(e:KeyboardEvent<HTMLButtonElement>){
    const step={ArrowLeft:x>0?-1:0,ArrowRight:x<columns-1?1:0,ArrowUp:y>0?-columns:0,ArrowDown:y<rows-1?columns:0}
    if(!Object.hasOwn(step,e.key))return
    e.preventDefault()
    pick(pixel+step[e.key as keyof typeof step])
  }
  return <button className="buf-picture"
    aria-label={label+'. Выбери точку мышью или стрелками. Сейчас ('+x+', '+y+'), '+value}
    onKeyDown={move}
    onClick={e=>{
      if(!e.detail)return
      const r=e.currentTarget.getBoundingClientRect()
      const column=Math.floor((e.clientX-r.left)/r.width*columns)
      const row=Math.floor((e.clientY-r.top)/r.height*rows)
      if(column>=0&&column<columns&&row>=0&&row<rows)pick(row*columns+column)
    }}>
    <Picture frame={frame} depth={depth}/>
    <span className="buf-aim" style={{left:(x+.5)/columns*100+'%',top:(y+.5)/rows*100+'%'}}/>
  </button>
}
