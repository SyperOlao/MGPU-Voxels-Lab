// Reader for MGPU-Voxels WorldSave.cpp, formats 1–3. Never opens a file for writing.
export const maxSaveBytes=64*1024*1024
export type Identity={
  slot:number,seed:number,version:number,minY:number,maxY:number,sea:number,step:number,
  amplitude:number,depth:number,width:number,entrances:number
}
export function worldId(w:Identity){
  const values=[w.slot,w.seed,w.version,w.minY,w.maxY,w.sea,w.step,w.amplitude]
  if(w.version>=3)values.push(w.depth,w.width,w.entrances)
  return values.join('-')
}

export function previewId(seed:number,slot:number){
  return worldId({seed,slot,version:5,minY:-64,maxY:79,sea:7,step:10,amplitude:28,depth:7,width:4,entrances:20})
}

const lookup=Uint32Array.from({length:256},(_,n)=>{
  for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0)
  return n
})
export function checksum(bytes:Uint8Array){
  let crc=0xffffffff
  for(const byte of bytes)crc=(crc>>>8)^lookup[(crc^byte)&255]
  return ~crc>>>0
}

export function readSave(buffer:ArrayBuffer){
  const end=buffer.byteLength-4
  function require(ok:boolean,message='Некорректные данные мира.'){
    if(!ok)throw Error(message)
  }
  require(end>=8&&buffer.byteLength<=maxSaveBytes,'Ожидается world.vxl размером до 64 МиБ.')
  const data=new DataView(buffer)
  require(data.getUint32(0)===0x4d475657,'Файл не содержит сигнатуру MGVW.')
  const format=data.getUint32(4,true)
  require(format>=1&&format<=3,'Поддерживаются версии 1–3 формата world.vxl.')
  const crc=data.getUint32(end,true)
  require(checksum(new Uint8Array(buffer,0,end))===crc,'Контрольная сумма CRC-32 не совпала. Возможно, файл повреждён.')
  let cursor=8
  function word(){
    require(cursor+4<=end,'Не хватает данных в файле.')
    cursor+=4
    return data.getUint32(cursor-4,true)
  }
  const int=()=>word()|0
  function flag(){const n=word();require(n<=1);return !!n}
  function float(){
    word()
    const value=data.getFloat32(cursor-4,true)
    require(Number.isFinite(value))
    return value
  }
  const len=word()
  require(len>=1&&len<=128&&cursor+len<=end)
  const id=String.fromCharCode(...new Uint8Array(buffer,cursor,len))
  cursor+=len
  const w={slot:word(),seed:word(),version:word(),minY:int(),maxY:int(),sea:int(),step:int(),
    amplitude:int(),depth:int(),width:int(),entrances:int()}
  const xz=int(),y=int(),lod=int(),fps=int(),gpu=int()
  const sky={mode:int(),intensity:int(),angle:int(),speed:int(),falls:flag()}
  const between=(v:number,lo:number,hi:number)=>v>=lo&&v<=hi
  require(between(w.slot,1,999999)&&between(w.version,1,5)&&w.minY>=-2048&&w.maxY<=2047&&
    between(w.sea,w.minY,w.maxY)&&between(w.step,2,256)&&between(w.amplitude,0,Math.min(w.sea-w.minY,w.maxY-w.sea)))
  if(w.version>=3)require(between(w.depth,1,64)&&between(w.width,1,8)&&between(w.entrances,0,100))
  require(worldId(w)===id,'Параметры мира не совпадают с его идентификатором.')
  require(between(xz,0,128)&&between(y,0,4)&&between(lod,0,2)&&fps>=0&&between(gpu,-1,100))
  require(between(sky.mode,0,3)&&between(sky.intensity,0,100)&&between(sky.angle,0,359)&&between(sky.speed,0,12))
  const streaming=flag(),origin=[int(),int(),int()],position=[float(),float(),float()],angles=[float(),float(),float()]
  require(origin.every(p=>p%16===0&&Math.abs(p)<=2147483647-512)&&position.every(p=>Math.abs(p)<=4096))
  const chunks=word(),coords=new Set<string>(),materials=Array<number>(10).fill(0)
  require(chunks<=1048576&&chunks*20<=end-cursor)
  let edits=0,partial=0,waterUnits=0
  const seen=new Uint32Array(4096)
  for(let i=1;i<=chunks;i++){
    const cx=int(),cy=int(),cz=int(),n=word(),key=[cx,cy,cz].join(',')
    require(Math.abs(cx)<=134217725&&Math.abs(cz)<=134217725&&between(cy,w.minY>>4,w.maxY>>4)&&!coords.has(key))
    coords.add(key)
    edits+=n
    require(between(n,1,4096)&&edits<=1048576)
    for(let j=0;j<n;j++){
      const packed=word(),index=packed&65535,material=(packed>>>16)&255,level=packed>>>24
      const height=cy*16+((index>>4)&15)
      require(index<4096&&material<10&&seen[index]!==i&&between(height,w.minY,w.maxY)&&
        !(w.version>=3&&height===w.minY&&material===0),'Недопустимая правка блока.')
      require(!level||(format>=2&&material===9&&level<32),'Недопустимый уровень воды.')
      if(level)partial++
      if(material===9)waterUnits+=level||32
      seen[index]=i
      materials[material]++
    }
  }
  let snowDepth=0,snowColumns=0
  if(format===3){
    snowDepth=float()
    require(snowDepth>0&&snowDepth<=.25,'Недопустимая толщина снега.')
    snowColumns=word()
    require(snowColumns<=1048576&&end-cursor===12*snowColumns,'Некорректное число столбцов со снегом.')
    const limit=134217725*16
    coords.clear()
    for(let i=0;i<snowColumns;i++){
      const x=int(),z=int(),depth=float(),key=x+','+z
      require(between(x,-limit,limit+15)&&between(z,-limit,limit+15)&&depth>=0&&depth<snowDepth,
        'Недопустимые координаты или толщина снега в столбце.')
      require(!coords.has(key),'Повтор координат снега.')
      coords.add(key)
    }
  }
  require(cursor===end,'После данных мира остались лишние байты.')
  return {id,w,xz,y,lod,sky,streaming,origin,position,angles,chunks,edits,materials,crc,format,partial,waterUnits,snowDepth,snowColumns}
}
