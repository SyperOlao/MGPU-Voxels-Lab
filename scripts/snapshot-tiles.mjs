// Produce the offline texture array from the same Git revision as the C++ viewer.
// Windows decodes the three PNG atlases. Match BlockTiles.cpp::Join and Extract
// at native resolution before reducing each repeat for the Canvas renderer.
import {execFileSync} from 'node:child_process'
import {readFile,writeFile} from 'node:fs/promises'
const {sha}=JSON.parse(await readFile('src/worldSources.json','utf8'))
const repo=process.argv[2]??'../Multi-GPU-Render-DX12'
const side=512,overlap=96,pitch=side+overlap,size=32
const map={terrain:[3,2,1,0],forest:[5,12,6,7],surface:[4,8,9,11]}
const atlas=Buffer.alloc(13*size*size*4)
const decode=String.raw`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$stream=[Console]::OpenStandardInput()
$memory=[IO.MemoryStream]::new()
$stream.CopyTo($memory)
$memory.Position=0
$bmp=[Drawing.Bitmap]::new($memory)
$rect=[Drawing.Rectangle]::new(0,0,$bmp.Width,$bmp.Height)
$data=$bmp.LockBits($rect,'ReadOnly','Format32bppArgb')
$bytes=[byte[]]::new($data.Stride*$data.Height)
[Runtime.InteropServices.Marshal]::Copy($data.Scan0,$bytes,0,$bytes.Length)
$bmp.UnlockBits($data)
[Console]::OpenStandardOutput().Write($bytes,0,$bytes.Length)
`
function join(tile,vertical){
  const at=(y,x)=>vertical?x*pitch+y:y*pitch+x
  const rows=vertical?side:pitch,prev=new Uint8Array(rows*overlap)
  const cost=new Int32Array(overlap),next=new Int32Array(overlap)
  for(let y=0;y<rows;y++){
    for(let x=0;x<overlap;x++){
      let best=Math.max(x-1,0)
      for(let k=x;k<=Math.min(x+1,overlap-1);k++)if(cost[k]<cost[best])best=k
      prev[y*overlap+x]=best
      const a=tile[at(y,x)],b=tile[at(y,x+side)]
      next[x]=cost[best]+((a&255)-(b&255))**2+((a>>8&255)-(b>>8&255))**2+((a>>16&255)-(b>>16&255))**2
    }
    cost.set(next)
  }
  let cut=cost.indexOf(Math.min(...cost))
  for(let y=rows-1;y>=0;y--){
    for(let x=0;x<cut;x++)tile[at(y,x)]=tile[at(y,x+side)]
    cut=prev[y*overlap+cut]
  }
}
function extract(pixels,quadrant,layer){
  const width=Math.sqrt(pixels.length),cell=width/2,margin=Math.floor((cell-pitch)/2)
  if(!Number.isInteger(cell)||margin<0)throw Error('Invalid 2×2 atlas')
  const offset=(Math.floor(quadrant/2)*cell+margin)*width+(quadrant%2)*cell+margin
  const tile=new Uint32Array(pitch*pitch)
  for(let y=0;y<pitch;y++){
    const start=offset+y*width
    tile.set(pixels.subarray(start,start+pitch),y*pitch)
  }
  const cap=layer===9||layer===11,rings=layer===12
  if(!rings)join(tile,false)
  if(!rings&&!cap)join(tile,true)
  const scale=side/size
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    let red=0,green=0,blue=0,count=0
    for(let i=0;i<scale;i++)for(let j=0;j<scale;j++){
      const u=(x*scale+i+overlap/2)%(rings?pitch:side)
      const v=cap?y*scale+j:(y*scale+j+overlap/2)%(rings?pitch:side)
      const p=tile[v*pitch+u]
      if(layer===6&&(p>>8&255)<32)continue
      red+=p>>16&255;green+=p>>8&255;blue+=p&255;count++
    }
    const idx=4*((layer*size+y)*size+x)
    atlas[idx]=Math.round(red/count)
    atlas[idx+1]=Math.round(green/count)
    atlas[idx+2]=Math.round(blue/count)
    atlas[idx+3]=layer===8?116:count*2<scale*scale?0:255
  }
}
for(const [name,layers] of Object.entries(map)){
  const maxBuffer=32*1024*1024
  const input=execFileSync('git',['-C',repo,'show',sha+':MGPU-Voxels/Data/Textures/Blocks/'+name+'.png'],{maxBuffer})
  const bytes=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',decode],{input,maxBuffer,windowsHide:true})
  const pixels=new Uint32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
  layers.forEach((layer,q)=>extract(pixels,q,layer))
}
// GrassBase repeats the dirt tile.
const stride=4*size*size
atlas.copy(atlas,10*stride,stride,2*stride)
await writeFile('src/tiles.json',JSON.stringify({sha,size,rgba:atlas.toString('base64')})+'\n')
