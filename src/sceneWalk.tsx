import {useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {Box,Boxes,Camera,Check,Cloud,FolderOpen,FolderPlus,Layers,Mountain,RotateCcw,Save,Sun} from 'lucide-react'
import {MapWalk,type WalkPlayer} from './mapWalk'
import {worldPatch} from './worldPatchModel'
import {keepWorld,openWorld,unchanged,type Changes,type WalkSaves} from './worldWalkModel'
import {BuildControls} from './worldWalk'
import {cameraAngle,sceneMoments,sceneParts} from './sceneWalkModel'
import {renderStage} from './stageRender'
import './sceneWalk.css'

type PatchView={seed:number,blocks:number,angle:number,onBlock?:(place:boolean)=>void,
  outline?:{dx:number,dz:number,width:number,depth:number}}

function Diorama({seed,blocks,angle,onBlock,outline}:PatchView){
  const ref=useRef<HTMLCanvasElement>(null)
  const marker=useRef<HTMLButtonElement>(null)
  const patch=useMemo(()=>worldPatch(seed),[seed])
  const mesh=useMemo(()=>patch.mesh(blocks),[patch,blocks])
  const buffers=useMemo(()=>({
    image:new ImageData(760,466),depth:new Float32Array(760*466),owner:new Int32Array(760*466)
  }),[])
  useLayoutEffect(()=>{
    const canvas=ref.current!,ctx=canvas.getContext('2d')!
    const {width,height}=canvas
    const {image,depth,owner}=buffers
    const camera={a:(45-angle)*Math.PI/180,b:.49,z:1.04,panX:0,panY:.01}
    const view=renderStage(mesh,camera,0,width,height,image.data,depth,owner,true)
    ctx.putImageData(image,0,0)
    if(outline){
      const {dx,dz,width,depth}=outline
      const x=patch.towerX+dx-.5,z=patch.towerZ+dz-.5
      ctx.beginPath()
      for(const [u,v] of [[0,0],[width,0],[width,depth],[0,depth]]){
        const [px,py]=view.project([x+u,patch.base+.5,z+v])
        ctx.lineTo(px,py)
      }
      ctx.closePath()
      ctx.lineJoin='round'
      ctx.strokeStyle='#124689'
      ctx.lineWidth=9
      ctx.stroke()
      ctx.strokeStyle='#fff'
      ctx.lineWidth=4
      ctx.stroke()
    }
    if(marker.current){
      const [x,y]=view.project([patch.towerX,patch.base+blocks+.5,patch.towerZ])
      marker.current.style.left=x/width*100+'%'
      marker.current.style.top=y/height*100+'%'
    }
  },[mesh,angle,buffers,blocks,patch,outline])
  return <>
    <canvas ref={ref} width={buffers.image.width} height={buffers.image.height} role="img"
      aria-label={'Участок мира, seed '+seed+'. Блоков игрока — '+blocks+'. Поворот камеры — '+angle+'°.'}/>
    {onBlock&&<button className="iw-target" ref={marker} aria-label="Прицел на верхней грани"
      title="Левая кнопка убирает блок, средняя ставит"
      onMouseDown={e=>{if(e.button===1)e.preventDefault()}}
      onAuxClick={e=>{if(e.button===1){e.preventDefault();onBlock(true)}}}
      onClick={()=>onBlock(false)}/>}
  </>
}

export function ScenePreview({grid=false,light=false,sky=true,children,...view}:PatchView & {
  grid?:boolean,light?:boolean,sky?:boolean,children?:ReactNode
}){
  return <div className="scw-view" data-sky={sky}>
    {sky&&<svg className="scw-sky" viewBox="0 0 380 233" aria-hidden="true">
      <path fill="#fff5c3" d="M305 29h29v29h-29z" stroke="#fff9cd" strokeOpacity=".38" strokeWidth="12"/>
      <path fill="white" opacity=".8" d="M0 64h21V52h17V41h31v12h17v11h16v9H0zM249 76h20V65h18V54h29v11h26v11h22v8H249zM105 34h13V24h26v10h21v7h-60z"/>
      <path fill="#8bbfe1" opacity=".47" d="M0 105h31v8h14v11h17v11h61v10h120v-20h40v-13h26v-8h14V94h26v12h31v53H0z"/>
      <path fill="#68abbc" opacity=".35" d="M0 128h17v-8h18v12h27v11h21v9h190v-14h26v-10h18v-9h19v12h44v30H0z"/>
    </svg>}
    {grid?<SetupGrid light={light}/>:<Diorama {...view}/>}
    {children}
  </div>
}

function SetupGrid({light}:{light:boolean}){
  return <svg className="scw-grid" viewBox="0 0 380 233" role="img" aria-label={light?'Участок освещают три источника света':'Сетка будущего участка в поле зрения камеры'}>
    <path d="M190 87L333 141L190 195L47 141Z" fill={light?'#fff2cd':'#e0efff'}/>
    {Array.from({length:12},(_,i)=><g key={i} stroke={light?'#dca95a':'#77a4dc'} strokeWidth=".85">
      <path d={'M'+(47+13*i)+' '+(141-54*i/11)+'l143 54'}/>
      <path d={'M'+(47+13*i)+' '+(141+54*i/11)+'l143 -54'}/>
    </g>)}
    {light&&[73,190,307].map((x,i)=><g key={x} transform={'translate('+x+' '+(i===1?34:54)+')'}>
      <circle r="13" fill="#ffb936" stroke="#fff4c6" strokeWidth="6"/>
      <g transform={'rotate('+[-37,0,37][i]+')'} stroke="#d08a1b" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M0 24V100M-7 93L0 100L7 93"/>
      </g>
    </g>)}
  </svg>
}

export function SceneWalk({library,update,...player}:WalkPlayer & WalkSaves){
  const [resume,setResume]=useState<boolean>()
  const [part,setPart]=useState(0),[layer,setLayer]=useState(0)
  const [pose,turn]=useState<number>()
  const [edit,change]=useState<Changes>()
  const [reopened,confirm]=useState(false)
  const world=openWorld(library,resume?'last':'first')
  const {seed,slot,save}=world
  const saved=save??unchanged,draft=edit??saved
  const angle=cameraAngle(saved)
  function reset(){
    setPart(0)
    setLayer(0)
    turn(undefined)
    change(undefined)
    confirm(false)
  }
  function choose(last:boolean){
    if(last===resume)return
    setResume(last)
    turn(undefined)
    change(undefined)
    confirm(false)
  }
  function reopen(){
    update(keepWorld(library,world,draft))
    reset()
    setResume(true)
    confirm(true)
  }
  const moments=sceneMoments(world,part,layer,pose,draft,reopened)
  function playback({id}:typeof moments[number]){
    switch(id){
      case 'input':return {part:resume?1:0,ms:6000,next:resume===undefined?()=>choose(true):undefined}
      case 'parts':return {part,ms:3300,next:part<3?()=>setPart(part+1):undefined}
      case 'terrain':return {part:layer,ms:3400,next:layer<2?()=>setLayer(layer+1):undefined}
      case 'camera':return {part:pose??-1,ms:3400,next:pose===undefined?()=>turn(angle===90?0:90):pose!==angle?()=>turn(angle):undefined}
    }
  }
  return <MapWalk {...player} kind="scene" number="04" title="Как игра собирает сцену?"
    moments={moments} playback={playback} onRestart={reset}>
    {({id},pick)=>{
      const modules=id==='parts',terrain=id==='terrain',camera=id==='camera',result=id==='result'
      const grid=modules?part<3:terrain&&layer===0
      const blocks=result?draft.blocks:modules||terrain&&layer<2?0:saved.blocks
      const view=result?cameraAngle(draft):modules||terrain?0:camera?pose??0:angle
      return <div className="scw-visual" onClick={()=>player.play(false)}>
        <div className="ww-buttons" role="group" aria-label="Как открыть мир">
          <button aria-pressed={!resume} onClick={()=>choose(false)}><FolderPlus size={16}/>Новый мир</button>
          <button aria-pressed={!!resume} onClick={()=>choose(true)}><FolderOpen size={16}/>Из сохранения</button>
        </div>
        <ScenePreview seed={seed} blocks={blocks} angle={view} sky={!modules||part>=2} grid={grid} light={modules&&part===1}>
          {(modules||camera)&&<div className="scw-finder" aria-hidden="true"><i/><i/><i/><i/></div>}
          {terrain&&<span className="scw-label" role="status">{['Запрос участка','Исходный рельеф','Применено правок · '+blocks][layer]}</span>}
          {camera&&<span className="scw-label"><Camera size={14}/>{view}°</span>}
        </ScenePreview>
        {id==='input'&&<div className="scw-stats" role="status">
          <span><Mountain/>Seed {seed} · Слот {slot}</span><span><Box/>Правок · {blocks}</span><span><Camera/>{angle}°</span>
        </div>}
        {modules&&<div className="ww-buttons scw-parts" role="group" aria-label="Порядок подключения модулей">
          {[Camera,Sun,Cloud,Boxes].map((Icon,i)=><button key={i} aria-pressed={i===part} onClick={()=>setPart(i)}>
            <Icon size={15}/>{sceneParts[i]}</button>)}
        </div>}
        {terrain&&<div className="scw-actions">
          <button className="secondary" disabled={!layer} onClick={()=>setLayer(0)} aria-label="Сбросить сборку участка"><RotateCcw size={16}/></button>
          <button className="primary" onClick={()=>layer<2?setLayer(layer+1):pick(3)}>
            {layer===0?<><Mountain size={16}/>Построить рельеф</>:layer===1?<><Layers size={16}/>Применить правки</>:<><Camera size={16}/>К камере</>}
          </button>
        </div>}
        {camera&&<div className="scw-camera">
          <input type="range" min="0" max="180" step="5" aria-label="Повернуть вид участка" aria-valuetext={view+'°'}
            value={view} onChange={e=>{player.play(false);turn(Number(e.target.value))}}/>
          <button className="secondary" onClick={()=>turn(angle)}><RotateCcw size={15}/>Вернуть камеру</button>
        </div>}
        {result&&<>
          <BuildControls draft={draft} modify={value=>{change(value);confirm(false)}}/>
          {reopened?<div className="scw-actions"><span role="status"><Check size={16}/>Загружено</span>
            <button className="secondary" onClick={()=>pick(2)}>Повторить сборку</button></div>:
            <button className="primary" onClick={reopen}><Save size={16}/>Сохранить и открыть</button>}
        </>}
      </div>
    }}
  </MapWalk>
}
