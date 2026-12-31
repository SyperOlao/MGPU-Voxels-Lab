import binary from './world.wasm?url&inline'

type Generator = {
  memory:WebAssembly.Memory
  sample:(x:number,z:number,seed:number,version:number,step:number,amplitude:number)=>number
  visible:(a:number,b:number)=>number
  layer:(id:number,normalY:number)=>number
}
let engine:Generator | undefined
function generator() {
  if (!engine) {
    const bytes=Uint8Array.from(atob(binary.split(',')[1]), c=>c.charCodeAt(0))
    engine=new WebAssembly.Instance(new WebAssembly.Module(bytes)).exports as Generator
  }
  return engine
}

export const blocks=['Воздух','Трава','Земля','Камень','Песок','Снег','Древесина','Листва','Руда','Вода']
export const blockColors=['#e0efff','#80b544','#a6724c','#788496','#e5bd75','#eff9ff','#956333','#36774a','#e58845','#3497dc']
export const biomes=['Равнина','Лес','Пустыня','Заснеженные горы']
export const biomeColors=['#9cce63','#287559','#f2ad50','#82c7ef']
export const mapSide=96
export const defaults={version:2,step:10,amplitude:28}

export function column(x:number,z:number,seed:number,settings=defaults) {
  const {sample,memory}=generator()
  const ptr=sample(x,z,seed,settings.version,settings.step,settings.amplitude)
  // SurfaceColumn is reused by C++. Copy the values before the next sample.
  const data=new DataView(memory.buffer,ptr,18)
  return {
    y:data.getInt16(0,true),temperature:data.getUint8(2),humidity:data.getUint8(3),
    slope:data.getUint8(4),depth:data.getUint8(5),biome:data.getUint8(6),top:data.getUint8(7),
    subsoil:data.getUint8(8),weights:[9,10,11,12].map(i=>data.getUint8(i)),elevation:data.getUint8(13),
    baseY:data.getInt16(14,true),displacement:data.getUint8(16),cover:data.getUint8(17)
  }
}

export function interfaceOwner(a:number,b:number) {
  const {visible}=generator()
  return visible(a,b)?a:visible(b,a)?b:0
}
export const textureLayers=(block:number)=>[1,0,-1].map(y=>generator().layer(block,y))
export const paletteBits=(states:number)=>states===1?0:states<=2?1:states<=4?2:states<=16?4:8

// TerrainStream::Window, in chunk coordinates, for the default Y bounds [-64,79].
export function chunkWindow(cameraY:number,xz:number,y:number,follow=false) {
  const margin=follow?y:0
  const center=Math.max(-4+margin,Math.min(4-margin,Math.floor(cameraY/16)))
  const bounds=(padding:number)=>{
    const side=2*(xz+padding)+1
    const bottom=Math.max(center-y-padding,-4),top=Math.min(center+y+padding,4)
    return {side,bottom,top,count:side*side*(top-bottom+1)}
  }
  const active=bounds(0),outer=bounds(1)
  return {center,active,outer,reserve:outer.count-active.count,requested:(2*xz+1)**2*(2*y+1)}
}

// TerrainStream::Follow, waiting generation requests in submission order.
// Positions are offsets from the current streaming center in chunks.
type PendingChunk={x:number,y:number,z:number,background:boolean,edit:boolean,visible:boolean}
export function loadOrder(chunks:PendingChunk[],movement:[number,number,number]){
  return chunks.map(chunk=>{
    const {x,y,z,background,edit,visible}=chunk
    const distance=x*x+y*y+z*z
    const ahead=x*movement[0]+y*movement[1]+z*movement[2]
    // lodOnly is always false for new loads.
    const key=[+background,+!edit,Math.min(distance,2),+!visible,+(ahead<=0),distance,-ahead,x,y,z]
    return {chunk,key}
  }).sort((a,b)=>{
    for(let i=0;i<a.key.length;i++)if(a.key[i]!==b.key[i])return a.key[i]-b.key[i]
    return 0
  }).map(item=>item.chunk)
}

export const skies=['Ясно','Дождь','Снег','Авто']
export function precipitation(mode:number,{temperature,humidity}:{temperature:number,humidity:number}){
  const clamp=(n:number)=>Math.max(0,Math.min(1,n))
  return {
    density:mode===3?clamp((humidity-36)/170):Number(mode!==0),
    snow:mode===3?clamp((111-temperature)/54):Number(mode===2)
  }
}

// Weather::Splash for a single impact. A drop of zero denotes a raindrop.
export function splash(drop:number,water:boolean){
  const fall=drop>0
  const strength=Math.sqrt(Math.min(drop,32))
  return {spray:fall?3+Math.floor(2*strength):water?0:1,ring:water,foam:fall&&water}
}

export const requests=['Без изменений','Правка блока','Выгрузка и возврат','Другой мир']
export function tickets(scenario:number) {
  const sent=[1,8,1]
  const current=[[1,8,1],[1,8,2],[1,9,1],[2,9,1]][scenario]
  return {sent,current,stale:sent.some((n,i)=>n!==current[i])}
}
