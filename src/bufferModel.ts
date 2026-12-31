import {range} from './model'

export const columns=96,rows=54
export const intersection=29*columns+48
export const paints=[
  {name:'Оранжевый',top:'#ffdb63',left:'#ff8a20',right:'#cd4616'},
  {name:'Фиолетовый',top:'#e1bcff',left:'#a051ed',right:'#6427b8'},
  {name:'Розовый',top:'#ffb2cd',left:'#fa4675',right:'#bb1f57'}
]
// Flat layers keep the depth comparison readable. The two views use the same samples.
export type Surface={name:string,color:string,depth:number}

export function rgba(point:Surface|null){
  if(!point)return [0,0,0,0]
  const rgb=parseInt(point.color.slice(1),16)
  return [rgb>>16,(rgb>>8)&255,rgb&255,255]
}

// Offset relative to the start of a linear RGBA8 copy, not a tiled GPU texture.
export function pixelAddress(pixel:number,aligned:boolean){
  const x=pixel%columns,y=Math.floor(pixel/columns)
  const rowBytes=columns*4
  const pitch=aligned?Math.ceil(rowBytes/256)*256:rowBytes
  return {x,y,rowBytes,pitch,padding:pitch-rowBytes,offset:y*pitch+x*4}
}
function landscape(){
  const scene:Surface[]=Array(columns*rows)
  function rect(x:number,y:number,w:number,h:number,name:string,depth:number,color:string){
    const surface={name,depth,color}
    for(let j=Math.max(0,y);j<Math.min(rows,y+h);j++){
      scene.fill(surface,j*columns+Math.max(0,x),j*columns+Math.min(columns,x+w))
    }
  }
  rect(0,0,96,54,'Небо',1,'#5bbdfc')
  rect(0,10,96,14,'Небо',1,'#87d8ff')
  rect(0,18,96,14,'Небо',1,'#baefff')
  for(const [x,y] of [[4,7],[32,3],[57,8],[87,12]]){
    rect(x,y+2,15,2,'Облако',1,'#f5fcff')
    rect(x+3,y,6,2,'Облако',1,'#f5fcff')
    rect(x+9,y+1,3,1,'Облако',1,'#f5fcff')
  }
  rect(76,5,8,6,'Солнце',1,'#fff5b0')
  rect(77,4,6,8,'Солнце',1,'#fff5b0')
  for(const [x,y] of [[7,16],[24,10],[45,18],[86,18],[67,13]]){
    for(let i=0;y+3*i<32;i++){
      const w=3+i*4
      rect(x-w,y+i*3,w+1,3,'Горы',.9,i<3?'#f2fcff':'#71a9dc')
      rect(x+1,y+i*3,w,3,'Горы',.9,i<2?'#c2eaff':'#5185c2')
    }
  }
  for(let i=0;i<24;i++){
    const y=25+Math.round(3*Math.sin(i*.68))
    rect(i*4,y,4,32-y,'Холмы',.8,'#2ba798')
  }
  rect(0,31,96,23,'Река',.75,'#0e95df')
  rect(0,31,96,4,'Река',.75,'#5adaff')
  for(const [x,y,w] of [[23,36,14],[58,37,8],[12,42,18],[46,44,9],[64,47,19],[32,50,12],[56,52,10]])
    rect(x,y,w,1,'Блик на воде',.75,'#67defb')
  function bank(x:number,y:number,w:number,d:number){
    rect(x,y,w,6,'Земля',d,'#995134')
    rect(x,y,w,2,'Трава',d,'#9dea44')
    rect(x,y+2,w,1,'Трава',d,'#4aa43c')
    for(let i=1;i<w-3;i+=7)rect(x+i,y+3+i%2,3,1,'Земля',d,'#c87946')
  }
  function fir(x:number,y:number,size:number,d:number){
    const tree=(x0:number,y0:number,w:number,h:number,c:string)=>rect(x+x0,y+y0,w,h,'Ёлка',d,c)
    tree(-1,-8,3,8,'#80402a')
    for(let i=0;i<size;i++){
      const w=2*(size-i)
      const top=-8-i*5
      tree(-w,top,w*2+1,5,'#106256')
      tree(-w,top,w+2,3,'#25ab5d')
      tree(-w+1,top,w-1,2,'#83de4a')
      tree(2,top,w-1,2,'#19885c')
    }
    tree(-1,-6-size*5,3,3,'#66c945')
  }
  bank(0,29,25,.7)
  bank(0,32,14,.7)
  bank(75,29,21,.7)
  bank(68,32,22,.7)
  bank(32,37,23,.7)
  fir(19,31,2,.5)
  fir(7,30,4,.5)
  fir(74,33,2,.5)
  fir(86,31,3,.5)
  fir(42,38,5,.4)
  for(let i=0;i<4;i++){
    bank(0,41+i*4,11+i*7,.1)
    bank(88-i*6,42+i*4,8+i*6,.1)
  }
  fir(4,45,2,.1)
  fir(93,47,3,.1)
  return scene
}

const world=landscape()
export function bufferFrame(behind:boolean,paint:number,center=50){
  const swatch=paints[paint]
  const depth=behind ? .6 : .2
  return world.map((base,i)=>{
    const x=i%columns-center,y=Math.floor(i/columns)-28
    const slope=Math.floor(Math.abs(x)/2)
    const inside=Math.abs(x)<=10&&y>=-10+slope&&y<=11-slope
    const color=y<-slope?swatch.top:x<0?swatch.left:swatch.right
    const cube=inside?{name:'Куб',color,depth}:null
    const visible=cube&&depth<base.depth?cube:base
    return {base,cube,visible}
  })
}

export type BufferCount=2|3

// One scene colour target, one depth target and a separate swap chain.
export function bufferMemory(width:number,height:number,count:BufferCount){
  const pixels=width*height
  const color=pixels*4,depth=pixels*4,window=pixels*4*count
  return {pixels,color,depth,window,total:color+depth+window}
}

// A frame keeps its slot until the next one is displayed.
export function windowBuffers(current=1,latest=current,count:BufferCount=3){
  const shown=(current-1)%count
  const slots=range(count).map(i=>{
    const frame=current+(i-shown+count)%count
    return {name:'ABC'[i],frame:frame<=latest?frame:null}
  })
  return {current,latest,shown,slots,count,full:latest-current===count-1,ready:latest>current}
}

export function advanceWindow(state:ReturnType<typeof windowBuffers>,action:'prepare'|'show'|'reset'){
  const {current,latest,full,ready,count}=state
  if(action==='reset')return windowBuffers(1,1,count)
  if(action==='prepare')return full?state:windowBuffers(current,latest+1,count)
  return ready?windowBuffers(current+1,latest,count):state
}
