import {range} from './model'

export const width=10, height=8
export const overlap=3*width+4
const blocks=[
  {name:'Оранжевый',depth:.2,x:1,y:2,color:'#fa902f'},
  {name:'Синий',depth:.7,x:4,y:1,color:'#3182ec'}
]
const sky={name:'Фон',color:'#dceefe',depth:1}

// The first triangle owns the shared diagonal, so each of the 64 centres is covered once.
export const facePixels=range(64).map(i=>i%8>=Math.floor(i/8)?1:2)

export function drawPixels(test:boolean,farFirst:boolean){
  const order=farFirst?[blocks[1],blocks[0]]:blocks
  return range(width*height).map(i=>{
    const x=i%width,y=Math.floor(i/width)
    let visible=sky
    const writes=order.map(block=>{
      const covered=x>=block.x&&x<block.x+5&&y>=block.y&&y<block.y+5
      const previous=visible.depth
      const passed=covered&&(!test||block.depth<previous)
      if(passed)visible=block
      return {block,previous,covered,passed}
    })
    return {x,y,visible,depth:test?visible.depth:null,writes}
  })
}

// Each click either finishes drawing the next frame or presents it.
export function displayState(step:number){
  const current=Math.floor(step/2)+1
  const ready=step%2===1
  const index=(current-1)%2
  const buffers=['A','B'].map((name,i)=>{
    const shown=i===index
    return {name,shown,frame:shown?current:current+1,finished:shown||ready}
  })
  return {current,ready,buffers,screen:buffers[index],next:buffers[1-index]}
}
