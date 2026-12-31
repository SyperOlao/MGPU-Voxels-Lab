import {useLayoutEffect,useRef,useState} from 'react'
import {AppWindow,ArrowRight,Check,ClipboardList,Eye,Gpu,ListOrdered,Maximize2,RotateCcw} from 'lucide-react'
import {MapWalk,type WalkPlayer} from './mapWalk'
import {bufferExample,dx12Moments,materials,queueSteps,windowSizes} from './dx12Model'
import {atlas,tileSize} from './stageRunner'
import {textureLayers} from './world'
import './dx12Walk.css'

function Options({names,index,select,label}:{names:string[],index:number,select:(i:number)=>void,label:string}){
  return <div className="ww-buttons" role="group" aria-label={label}>
    {names.map((name,i)=><button key={i} aria-pressed={i===index} onClick={()=>select(i)}>{name}</button>)}
  </div>
}

function ExampleFrame({frame}:{frame:number}){
  const t=(frame-1)%12
  const sunX=22+t*18,sunY=49-Math.round(31*Math.sin(t*Math.PI/11))
  return <svg className="dx-land" viewBox="0 0 240 135" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <path fill="#94d5ff" d="M0 0h240v135H0z"/>
    <path fill="#b9e5ff" d="M0 52h240v40H0z"/>
    <g transform={'translate('+sunX+' '+sunY+')'}>
      <rect x="-16" y="-16" width="32" height="32" fill="#fff5be" opacity=".4"/>
      <rect x="-11" y="-11" width="22" height="22" fill="#ffdf70"/>
      <rect x="-8" y="-8" width="16" height="16" fill="#fff6bb"/>
    </g>
    <path transform={'translate('+(-2*t)+' 0)'} fill="white" opacity=".9" d="M30 33h12v-6h16v6h12v5H30zM172 23h10v-6h22v6h10v6h-42z"/>
    <path fill="#709bc8" d="M0 66h42v-9h16v-8h14v8h12v8h10v9h21v6h10v-7h14v-9h10v-7h15v-7h13v-9h14v9h10v9h22v7h17v30H0z"/>
    <path fill="#478c9c" d="M0 70h52v5h17v5h18v6h45v-5h22v-6h17v-6h18v-5h51v32H0z"/>
    <path fill="#3998d9" d="M0 90h240v45H0z"/>
    <path fill="#7bd3ff" d="M0 90h240v3H0zM103 99h32v3h-32zM77 115h30v3H77zM130 125h34v3h-34z"/>
    <path fill="#946036" d="M0 86h70v9h27v11H70v8H50v9H0zM240 82h-40v9h-18v10h-23v10h-15v11h38v13h58z"/>
    <path fill="#83c751" d="M0 82h70v10h27v8H70v6H50v8H0zM240 78h-40v9h-18v10h-23v9h-15v8h38v8h58z"/>
    {[[26,82],[53,96],[209,89],[188,108],[225,115]].map(([x,y],i)=><g key={i} transform={'translate('+x+' '+y+')'}>
      <path fill="#814831" d="M-3 -18h6V0h-6z"/>
      <path fill="#1e7250" d="M-14 -12v-10h5v-9h5v-9h8v9h5v9h5v10z"/>
      <path fill="#3ba956" d="M-14 -12v-10h5v-9h5v-9h5v28z"/>
    </g>)}
  </svg>
}

function Preview({size,phase,frame}:{size:number,phase:number,frame?:number}){
  const [width,height]=windowSizes[size]
  const buffers=frame!==undefined
  return <div className="dx-screen" data-buffers={buffers} data-phase={phase}>
    <div className="dx-area" style={{width:(width/1920*100)+'%',aspectRatio:width+'/'+height}}>
      {phase>0&&<div className="dx-bar"><img src="./favicon.svg" alt=""/>MGPU-Voxels<Maximize2 size={12}/></div>}
      {frame?<><ExampleFrame frame={frame}/><span className="dx-count">Кадр {frame}</span></>:<>
        {phase===0&&<><span className="dx-measure"/><span className="dx-measure dx-vertical"/></>}
        <b>{width} × {height}</b>
        <span className="dx-caption">{buffers?'Нет кадра':['Область игры','Окно скрыто','Окно открыто'][phase]}</span>
      </>}
    </div>
  </div>
}

function Buffers({frame,setFrame}:{frame:number,setFrame:(n:number)=>void}){
  const {shown,next}=bufferExample(frame)
  return <>
    <div className="dx-buffers" role="status" aria-label="Буферы окна">
      {[1,2,3].map(n=><div key={n} data-state={n===shown?'shown':n===next?'next':'idle'}>
        <b>Буфер {n}</b>
        <span>{n===shown?<><Eye size={14}/>Кадр {frame}</>:n===next?'Следующий':'Ожидает'}</span>
      </div>)}
    </div>
    <div className="dx-actions">
      <button className="secondary" disabled={!frame} onClick={()=>setFrame(0)} aria-label="Сбросить показ кадров"><RotateCcw size={16}/></button>
      <button className="primary" onClick={()=>setFrame(frame+1)}>{frame?'Следующий кадр':'Показать первый кадр'}<ArrowRight size={16}/></button>
    </div>
  </>
}

function Coverage({four}:{four:boolean}){
  const points=four?[[.375,.125],[.875,.375],[.125,.625],[.625,.875]]:[[.5,.5]]
  const insideAt=(x:number,y:number)=>points.map(([a,b])=>y+b>4.9-(x+a)*.48)
  const hits=insideAt(4,2).filter(Boolean).length
  return <>
    <svg className="dx-samples" viewBox="0 0 320 160" role="img" aria-label={'Граница фигуры при числе проб на пиксель '+points.length}>
    {Array.from({length:50},(_,i)=>{
      const x=i%10,y=Math.floor(i/10)
      const inside=insideAt(x,y)
      const amount=inside.filter(Boolean).length/points.length
      return <g key={i} transform={'translate('+x*32+' '+y*32+')'}>
        <rect width="32" height="32" fill="#2871d9" fillOpacity={amount} stroke="#b3c9e6" strokeWidth=".8"/>
        {points.map(([a,b],n)=><circle key={n} cx={a*32} cy={b*32} r="1.8" fill={inside[n]?'white':'#7392ba'}/>)}
      </g>
    })}
    <path d="M0 156.8L320 3.2" stroke="#f5912d" strokeWidth="2.5" strokeDasharray="5 3"/>
    <rect x="128" y="64" width="32" height="32" stroke="#153969" strokeWidth="3" rx="3" fill="none"/>
    </svg>
    <span role="status">Внутри фигуры в выделенном пикселе<br/><b>{hits} из {points.length} · {100*hits/points.length}% синего</b></span>
  </>
}

function Queue({step,select}:{step:number,select:(i:number)=>void}){
  return <>
    <div className="dx-queue">
      {[ClipboardList,ListOrdered,Gpu].map((Icon,i)=><div key={i} data-active={step===i} data-done={step>i}>
        <span><Icon size={34}/>{step>i&&<Check size={17}/>}</span>
        <b>{['Список','Очередь','Видеокарта'][i]}</b>
        {i<2&&<ArrowRight size={20}/>}
      </div>)}
    </div>
    <Options names={queueSteps} label="Действия с командами" index={step} select={select}/>
    <span role="status">{['Команды записаны','Команды переданы','Получена отметка готовности'][step]}</span>
  </>
}

function Material({index}:{index:number}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const ctx=canvas.current!.getContext('2d')!
    const block=[1,3,6][index]
    const [top,side]=block?textureLayers(block):[0,0]
    const tile=document.createElement('canvas')
    tile.width=tile.height=tileSize
    const source=tile.getContext('2d')!
    ctx.clearRect(0,0,500,396)
    ctx.imageSmoothingEnabled=false
    function face(layer:number,matrix:[number,number,number,number,number,number],shade:number){
      ctx.save()
      ctx.setTransform(...matrix)
      if(block){
        const bytes=tileSize*tileSize*4
        source.putImageData(new ImageData(atlas.slice(layer*bytes,(layer+1)*bytes),tileSize,tileSize),0,0)
        ctx.drawImage(tile,0,0,100,100)
      }else{
        ctx.fillStyle='#e2e8f2'
        ctx.fillRect(0,0,100,100)
      }
      ctx.fillStyle='rgba(16, 28, 54, '+shade+')'
      ctx.fillRect(0,0,100,100)
      ctx.restore()
    }
    face(side,[1.72,.86,0,2,78,109],.09)
    face(side,[1.72,-.86,0,2,250,195],.29)
    face(top,[1.72,.86,-1.72,.86,250,23],0)
  },[index])
  return <canvas className="dx-cube" ref={canvas} width="500" height="396" role="img" aria-label={'Куб · '+materials[index]}/>
}

export function Dx12Walk(player:WalkPlayer){
  const [size,resize]=useState(0),[four,setFour]=useState(false)
  const [queue,send]=useState(0),[material,apply]=useState(0)
  const [phase,setPhase]=useState(0),[frame,setFrame]=useState(0)
  const moments=dx12Moments(size,four,queue,material,phase,frame)
  function reset(){
    setPhase(0)
    setFrame(0)
    setFour(false)
    send(0)
    apply(0)
  }
  function playback({id}:typeof moments[number]){
    switch(id){
      case 'window':return {part:phase,ms:4200,next:phase<2?()=>setPhase(phase+1):undefined}
      case 'buffers':return {part:frame,ms:frame?1700:4400,next:frame<4?()=>setFrame(frame+1):undefined}
      case 'check':return {part:Number(four),ms:4000,next:four?undefined:()=>setFour(true)}
      case 'queue':return {part:queue,ms:3200,next:queue<2?()=>send(queue+1):undefined}
    }
  }
  return <MapWalk {...player} kind="dx12" number="03" title="Как игра готовит окно и видеокарту?" moments={moments}
    onRestart={reset} playback={playback}>
    {({id},pick)=><div className="dx-visual" onClick={()=>player.play(false)}>
      {(id==='window'||id==='buffers')&&<>
        <Options label="Размер области для рисования" names={windowSizes.map(s=>s.join(' × '))} index={size}
          select={i=>{if(i!==size){resize(i);setFrame(0)}}}/>
        {id==='window'?<>
          <Preview size={size} phase={phase}/>
          <div className="dx-actions">
            <button className="secondary" disabled={!phase} aria-label="Создать окно заново"
              onClick={()=>{setPhase(0);setFrame(0)}}><RotateCcw size={16}/></button>
            <button className="primary" onClick={()=>phase===2?pick(1):setPhase(phase+1)}>
              {phase===0?<><AppWindow size={16}/>Создать окно</>:phase===1?<><Eye size={16}/>Показать окно</>:<>К буферам<ArrowRight size={16}/></>}
            </button>
          </div>
        </>:<>
          <Preview size={size} phase={2} frame={frame}/>
          <Buffers frame={frame} setFrame={setFrame}/>
        </>}
      </>}
      {id==='check'&&<>
        <Coverage four={four}/>
        <Options label="Пробы на пиксель" names={['1 точка','4 точки']} index={+four} select={n=>setFour(!!n)}/>
      </>}
      {id==='queue'&&<Queue step={queue} select={send}/>}
      {id==='assets'&&<>
        <Material index={material}/>
        <Options label="Материал блока" names={materials} index={material} select={apply}/>
      </>}
    </div>}
  </MapWalk>
}
