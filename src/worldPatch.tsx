import {useLayoutEffect,useMemo,useRef} from 'react'
import {side,worldPatch} from './worldPatchModel'
import type {Changes} from './worldWalkModel'

const colors=[
  [],['#9bce51','#70ab43','#538a3a'],['#c68f5b','#ab7148','#895738'],
  ['#acb8c6','#8293a5','#657389'],['#fbe2a0','#e8bf79','#c89957'],
  ['#ffffff','#d6e5f7','#b8cde1'],['#e4ad64','#ad6b35','#814724'],
  ['#55b863','#319261','#247555'],['#feb346','#b9733a','#995026'],
  ['#5fbcfb','#329be5','#217dcc'],['#ffdf85','#ffab36','#db681e']
]

export function WorldPatch({seed,blocks,turned,ground=false}:Changes & {seed:number,ground?:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const {added,block}=useMemo(()=>worldPatch(seed),[seed])
  useLayoutEffect(()=>{
    const ctx=canvas.current!.getContext('2d')!
    const cell=(i:number,y:number,k:number)=>{
      if(i<0||k<0||i>=side||k>=side)return 0
      const x=turned?side-1-k:i,z=turned?i:k
      if(added(x,y,z,blocks))return 10
      const id=block(x,y,z)
      return ground&&(id===6||id===7||id===9)?0:id
    }
    const poly=(fill:string,points:number[])=>{
      ctx.beginPath()
      ctx.moveTo(points[0],points[1])
      for(let i=2;i<points.length;i+=2)ctx.lineTo(points[i],points[i+1])
      ctx.closePath()
      ctx.fillStyle=fill
      ctx.fill()
      ctx.strokeStyle=fill
      ctx.lineWidth=.5
      ctx.stroke()
    }
    ctx.setTransform(2,0,0,2,0,0)
    ctx.clearRect(0,0,400,300)
    // Fit tall trees without cutting off the tops of the foreground blocks.
    let top=0
    for(let i=0;i<side;i++)for(let k=0;k<side;k++)for(let y=21;y>=5;y--){
      if(cell(i,y,k)){top=Math.min(top,(i+k)*8-(y-5)*15);break}
    }
    const scale=Math.min(1,282/(191-top))
    ctx.translate(200,150-(191+top)*scale/2)
    ctx.scale(scale,scale)
    for(let i=0;i<side;i++)for(let k=0;k<side;k++)for(let y=5;y<=21;y++){
      const id=cell(i,y,k)
      if(!id)continue
      const x=(i-k)*17,h=(i+k)*8-(y-5)*15
      const [up,left,right]=colors[id]
      if(!cell(i,y,k+1)){
        poly(id===1?colors[2][1]:left,[x-17,h+8,x,h+16,x,h+31,x-17,h+23])
        if(id===1)poly(left,[x-17,h+8,x,h+16,x,h+21,x-17,h+13])
      }
      if(!cell(i+1,y,k)){
        poly(id===1?colors[2][2]:right,[x,h+16,x+17,h+8,x+17,h+23,x,h+31])
        if(id===1)poly(right,[x,h+16,x+17,h+8,x+17,h+13,x,h+21])
      }
      if(!cell(i,y+1,k)){
        poly(up,[x,h,x+17,h+8,x,h+16,x-17,h+8])
        if((i*3+k*7+y)%5<2)poly('#ffffff30',[x-9,h+8,x-3,h+5,x+3,h+8,x-3,h+11])
      }
      if(id===10){
        ctx.strokeStyle='#ffedb9'
        ctx.lineWidth=1.5
        ctx.beginPath()
        ctx.moveTo(x-17,h+8);ctx.lineTo(x,h+16);ctx.lineTo(x+17,h+8)
        ctx.stroke()
      }
    }
  },[added,block,blocks,ground,turned])
  return <canvas ref={canvas} className="ww-patch" width="800" height="600" role="img"
    aria-label={'Участок мира, seed '+seed+'. '+(ground?'Только земля.':'Добавлено блоков — '+blocks+'.')+(turned?' Камера повёрнута.':'')}/>
}
