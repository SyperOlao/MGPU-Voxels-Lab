import wasm from './greedy.wasm?url&inline'
import {axes,lookup,materials,Point,uvAxes} from './volume'
import type {Step} from './traceSteps'

export type Region = {u:number, v:number, w:number, h:number, key:number}
export type Slice = {axis:number, slice:number}
export type OutputQuad = Slice & Region & {
  vertices: Float32Array
  indices: Uint32Array
}
export type Frame = Region & {line:number, count:number, mask:Int8Array}

let compiled:WebAssembly.Module | undefined

// C++ reuses the mask and vertex buffers. Copy each observation before
// returning control to Wasm so that playback can seek in either direction.
function execute(cells:Uint8Array, mode:'slice'|'culling'|'binary', a=0,b=0) {
  compiled ??= new WebAssembly.Module(Uint8Array.from(atob(wasm.split(',')[1]), c=>c.charCodeAt(0)))
  const frames:Frame[] = [], quads:OutputQuad[] = []
  const blocks:{point:Point,first:number}[]=[]
  const rows:Record<number,Uint16Array>={}
  const env = {
    block(x:number,y:number,z:number,first:number){blocks.push({point:[x,y,z],first})},
    bits(line:number,ptr:number){rows[line]=new Uint16Array(memory.buffer,ptr,16).slice()},
    frame(line:number,ptr:number,u:number,v:number,w:number,h:number,key:number,count:number) {
      const mask = Int8Array.from(new Int32Array(memory.buffer,ptr,256))
      frames.push({line,mask,u,v,w,h,key,count})
    },
    quad(axis:number,slice:number,u:number,v:number,w:number,h:number,key:number,verts:number,idx:number) {
      // Skip the normal used for neighbour checks. The output table retains
      // the original eight-float position, UV and tangent layout.
      const vertices=new Float32Array(32)
      for(let i=0;i<4;i++)vertices.set(new Float32Array(memory.buffer,verts+44*i,8),8*i)
      const indices = new Uint32Array(memory.buffer,idx,6).slice()
      quads.push({axis,slice,u,v,w,h,key,vertices,indices})
    }
  }
  const {memory,input,run,culling,binary} = new WebAssembly.Instance(compiled,{env}).exports as {
    memory:WebAssembly.Memory, input:()=>number, run:(axis:number,slice:number)=>number,
    culling:()=>number, binary:(index:number)=>number
  }
  new Uint8Array(memory.buffer,input(),32*16*32).set(cells)
  const total=mode==='culling'?culling():mode==='binary'?binary(a):run(a,b)
  return {frames,quads,total,blocks,rows}
}

export function runCulling(cells:Uint8Array){return execute(cells,'culling')}
export function runBinary(cells:Uint8Array,index:number){return execute(cells,'binary',index)}

export function runMesher(cells:Uint8Array, {axis,slice}:Slice) {
  const {total,quads,frames}=execute(cells,'slice',axis,slice)
  if (!frames.length) frames.push({line:166,mask:new Int8Array(256),u:0,v:0,w:0,h:0,key:0,count:0})
  const start = frames[0].count
  const visible = frames[0].mask.reduce((n,k)=>n+Number(k!==0),0)
  return {frames,quads,total,start,visible,added:frames[frames.length-1].count-start}
}

export function sample(cells:Uint8Array,{axis,slice}:Slice,u:number,v:number) {
  const [U,V]=uvAxes[axis]
  const at=(d:number)=>{
    const p:Point=[0,0,0]
    p[axis]=d;p[U]=u;p[V]=v
    return {p,material:materials[lookup(cells,...p)]}
  }
  return [at(slice-1),at(slice)]
}

export function describe(f:Frame, target:Slice, visible:number, added:number):Step {
  const {axis,slice}=target
  const {line,u,v,w,h,key,count}=f
  const [U,V]=uvAxes[axis].map(i=>axes[i])
  const vars=['plane = '+axes[axis], 'slice = '+slice]
  const origin=['u = '+u,'v = '+v, 'faceKey = '+key]
  const step=(first:number,last:number,title:string,text:string,values:string[]):Step=>({
    source:1,from:165,to:228,phase:line,active:Array.from({length:last-first+1},(_,i)=>i+first),
    title,text,values
  })
  switch(line) {
    case 166: return step(166,166,'Чанк пуст','Функция сразу возвращает пустой меш. Выбери другую сцену или добавь блок в редакторе.',['vertices = 0'])
    case 197: return step(175,195,'Заполняем маску среза',
      'Сравниваем слои '+(slice-1)+' и '+slice+'. Знак задаёт направление нормали, число по модулю — материал. Открытых граней '+visible+' из 256. Нажми на ячейку, чтобы проверить пару вокселей.',vars)
    case 202: return step(199,202,'Ищем начало прямоугольника',
      'Пропускаем нули. В ячейке ['+v+']['+u+'] нашли грань '+(key>0?'+':'−')+axes[axis]+' с материалом «'+materials[Math.abs(key)]+'». Объединим только грани с таким же ключом.',origin)
    case 207: return step(203,207,'Определяем ширину',
      'Двигаемся вправо по оси '+U+' до другого ключа или края строки. Начинаем с u = '+u+'. Ширина участка — '+w+'.',['u = '+u,'v = '+v,'width = '+w])
    case 217: return step(208,217,'Проверяем следующие строки',
      'По оси '+V+' добавляем строку, только если в каждой ячейке под прямоугольником стоит ключ '+key+'. Размер прямоугольника '+w+' × '+h+'.',['width = '+w,'height = '+h,'faceKey = '+key])
    case 219: return step(219,219,'Записываем квад в result',
      'AppendQuad заменяет участок '+w+' × '+h+' одним прямоугольником. Добавлены вершины '+(count*4-4)+'–'+(count*4-1)+' и шесть индексов для двух треугольников.',['base = '+(count*4-4),'vertices = '+count*4,'indices = '+count*6])
    case 222: return step(220,222,'Очищаем обработанные ячейки',
      'Зануляем область '+w+' × '+h+', чтобы не собрать её повторно. В маске осталось ненулевых ячеек — '+f.mask.filter(Boolean).length+'.',['row = '+(v+h),'width = '+w,'quads = '+count])
    default: return step(223,225,'Срез обработан',
      visible?'Открытых граней до объединения — '+visible+', собранных прямоугольников — '+added+'. Маска очищена. Перемести срез или выбери другую ось.':'Между этими слоями нет открытых граней. Меш не изменился. Передвинь срез или выбери другую ось.',
      [...vars,'quads = '+count])
  }
}
