import {ReactNode,useMemo,useState} from 'react'
import {Code} from './codeblock'
import {assemblyCamera,faces} from './assembly'
import {runBinary,runCulling} from './greedyTrace'
import {binarySteps,cullingStep,Neighbour,neighbours} from './meshSteps'
import {range} from './model'
import {overlay,SceneCanvas} from './sliceScene'
import {Result,RunnerProps,SceneSelect,TraceButtons,TraceHeader,TraceSource,usePlayback} from './traceUI'
import {axes,Face,lookup,maskString,materials,Point,Quad,SliceDrawing,uvAxes,Volume} from './volume'

type Props=RunnerProps & {
  model:Volume,cells:Uint8Array,editor:ReactNode,initial:Face|null,
  select:(f:Face|null)=>void,editFace:(f:Face)=>void,editing:boolean,openAssembly:(index:number)=>void
}

function Controls({settings,index,total,choose,label}:{settings:Props,index:number,total:number,choose:(i:number)=>void,label:string}){
  return <div className="card sliceControls walkControls">
    <SceneSelect {...settings}/>
    {total>0&&<label className="sliceSlider">{label}
      <input type="range" min={1} max={total} value={index+1} disabled={total===1} aria-label={label} onChange={e=>choose(+e.target.value-1)}/>
      <code>{index+1} / {total}</code>
    </label>}
    {settings.editor}
  </div>
}

function cellOverlay(extent:Point,p:Point,n?:Neighbour):SliceDrawing {
  return {bounds:extent,draw(ctx,project){
    const square=(axis:number,sign:number,fill:string,stroke:string)=>{
      const [u,v]=uvAxes[axis]
      const corner:Point=[...p]
      corner[axis]+=sign*.5
      ctx.beginPath()
      for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
        corner[u]=p[u]+x*.5;corner[v]=p[v]+y*.5
        ctx.lineTo(...project(corner))
      }
      ctx.closePath()
      ctx.fillStyle=fill;ctx.fill()
      ctx.lineWidth=1.6;ctx.strokeStyle=stroke;ctx.stroke()
    }
    ctx.save()
    for(let axis=0;axis<3;axis++)for(const d of [-1,1])square(axis,d,'#ffb33c20','#ba720a')
    if(n)square(n.axis,n.sign,n.visible?'#26d2adaf':'#ff7777c9',n.visible?'#007968':'#bb232e')
    ctx.restore()
  }}
}

function Empty({settings}:{settings:Props}){
  return <>
    <Controls settings={settings} index={0} label="" total={0} choose={()=>{}}/>
    <div className="card panel"><h2>Чанк пуст</h2><p>Отмени удаление, сбрось изменения или выбери другую сцену.</p></div>
  </>
}

export function CullingWalk(props:Props){
  const {model,cells,initial}=props
  const {blocks,quads,total}=useMemo(()=>runCulling(cells),[cells])
  const [index,setIndex]=useState(()=>initial?Math.max(0,blocks.findIndex(b=>b.point.every((v,i)=>v===initial.p[i]))):0)
  const player=usePlayback(7)
  const {idx,jump}=player
  const header=<TraceHeader {...props} from={model.solid*6} to={total} unit="граней после Culling"/>
  if(!blocks.length)return <div className="greedyRunner">{header}<Empty settings={props}/></div>
  const {point,first}=blocks[index]
  const end=blocks[index+1]?.first??total
  const sides=neighbours(cells,point,quads.slice(first,end))
  const current=sides[idx-1]
  const kept=sides.slice(0,idx).filter(n=>n.visible).length
  const count=first+kept
  const step=cullingStep(point,sides,idx,count)
  const choose=(i:number)=>{
    jump(0);setIndex(i)
    props.select(model.faces.find(f=>f.p.every((v,k)=>v===blocks[i].point[k]))??null)
  }
  const pick=(f:Face)=>{
    player.play(false)
    if(!props.editing){
      setIndex(blocks.findIndex(b=>b.point.every((v,i)=>v===f.p[i])))
      jump(sides.findIndex(s=>s.axis===f.axis&&s.sign===f.sign)+1)
    }
    if(props.editing)props.editFace(f)
    else props.select(f)
  }
  return <div className="greedyRunner">{header}
    <Controls settings={props} label="Блок" index={index} total={blocks.length} choose={choose}/>
    <div className="slicePanels walkPanels">
      <section className="card slicePane">
        <div className="sliceHeading"><h2>Чанк в 3D</h2><code>{model.solid} / 4096 вокселей</code></div>
        <SceneCanvas model={model} cut={cellOverlay(model.extent,point,current)} selectFace={pick}/>
        <div className="sliceLegend"><span><i className="selectedSwatch"/>Блок</span><span><i className="plusSwatch"/>Открыта</span><span><i className="minusSwatch"/>Скрыта</span></div>
        <div className="sliceReadout"><code>({point.join(', ')}) · {materials[lookup(cells,...point)]}</code>
          <span>{props.editing?'Нажми на грань, чтобы изменить блок':'Вращай модель или нажми на грань для проверки'}</span>
        </div>
      </section>
      <section className="card slicePane">
        <div className="sliceHeading"><h2>Шесть соседей</h2><code>{Math.min(6,idx)} / 6</code></div>
        <div className="neighbours">{sides.map((s,i)=>
          <button key={i} onClick={()=>jump(i+1)} aria-pressed={i===idx-1} aria-label={'Сторона '+s.name}>
            <b>{s.name}</b><code>({s.point.join(', ')})</code><span>{materials[s.mat]}</span>
            {i<idx?<strong className={s.visible?'kept':'hiddenSide'}>{s.visible?'Открыта':'Скрыта'}</strong>:<span>—</span>}
          </button>)}</div>
        <div className="sliceLegend">Нажми на сторону, чтобы проверить соседа</div>
        <div className="sliceReadout"><code>Открытые грани — {kept} · скрытые — {Math.min(idx,6)-kept}</code>
          <span>До этого блока в result было {faces(first)}</span></div>
      </section>
      <Code s={step} follow="BuildCulling"/>
    </div>
    <section className="card tracePlayer">
      <TraceButtons player={player} finish="Итог блока"/>
      <div className="stepSummary" aria-live="polite"><h3>{step.title}</h3><p>{step.text}</p></div>
    </section>
    <Result count={count} last={quads[count-1]}/>
    <TraceSource lines="120-L154">Разбор одного блока. В result включены ранее обработанные блоки по X, Y, Z.</TraceSource>
  </div>
}

function BitMask({q,extent,idx,mask,width,height,inspect,selected}:{
  q:Quad,extent:Point,idx:number,mask:Uint16Array,width:number,height:number,inspect:(i:number)=>void,selected:number
}){
  const [all,setAll]=useState(false)
  const [U,V]=uvAxes[q.axis]
  const compact=Math.min(16,Math.max(4,extent[U]+1,extent[V]+1))
  const n=all?16:compact
  const u=selected%16,v=selected>>4
  const label=['Материал','Соседний слой','Видимые грани','Начало','Ширина','Высота','Остаток','Результат'][idx]
  return <section className="card slicePane">
    <div className="sliceHeading"><h2>{label}</h2><label><input type="checkbox" checked={all||n===16} disabled={compact===16}
      onChange={e=>{setAll(e.target.checked);if(u>=compact||v>=compact)inspect(q.v*16+q.u)}}/>Все 16 × 16</label></div>
    <div className="maskStage">
      <div className={'maskSquare '+(n>10?'dense':'')} style={{maxWidth:n<=5?252:346}}>
        <div className="maskAxes"><span>v · {axes[V]}</span><span>u · {axes[U]}</span></div>
        <div className="maskColumns">{range(n).map(i=><span key={i}>{i}</span>)}</div>
        <div className="maskRows">{range(n).map(i=><span key={i}>{i}</span>)}</div>
        <div className="maskMatrix" style={{gridTemplateColumns:'repeat('+n+',1fr)'}}>
          {range(n*n).map(i=>{
            const x=i%n,y=Math.floor(i/n),value=mask[y]>>x&1
            return <button key={i} aria-label={'Бит ['+y+']['+x+'] = '+value} aria-pressed={selected===y*16+x}
              className={value?idx===1?'negative':'positive':''} onClick={()=>inspect(y*16+x)}>{value}</button>
          })}
        </div>
        {width>0&&<i className="maskOutline" style={{left:q.u*100/n+'%',top:q.v*100/n+'%',width:width*100/n+'%',height:height*100/n+'%',borderColor:idx>=6?'#365ce7':'#087b70'}}/>}
      </div>
    </div>
    <div className="sliceLegend"><span><i className={idx===1?'minusSwatch':'plusSwatch'}>1</i>{idx===0?'Блок материала':idx===1?'Закрыто соседом':'Свободная грань'}</span>
      {width>0&&<span><i className="quadSwatch"/>{width} × {height}</span>}
    </div>
    <div className="sliceReadout"><code>v = {v} · {maskString(mask[v])}</code><span>Бит {u} равен {mask[v]>>u&1}. В двоичной записи бит 0 справа.</span></div>
  </section>
}

export function BinaryWalk(props:Props){
  const {model,cells,initial}=props
  const [index,setIndex]=useState(()=>initial?.q??Math.max(0,model.quads.findIndex(q=>q.axis===1&&q.sign===1)))
  const {quads,total,rows}=useMemo(()=>runBinary(cells,index),[cells,index])
  const [selection,inspect]=useState<number|null>(null)
  const player=usePlayback(7,0,()=>inspect(null))
  const {idx,jump}=player
  const header=<TraceHeader {...props} from={model.culling} to={total} unit="квадов во всём меше"/>
  if(!total)return <div className="greedyRunner">{header}<Empty settings={props}/></div>
  const q=model.quads[index]
  const target={axis:q.axis,slice:q.layer+Number(q.sign>0)}
  const {step,w,h,mask}=binarySteps(q,index,rows)[idx]
  const selected=selection??q.v*16+q.u
  const choose=(i:number)=>{
    jump(0);setIndex(i)
    props.select(model.faces.find(f=>f.q===i)!)
  }
  const pick=(f:Face)=>{
    player.play(false)
    if(!props.editing){jump(0);setIndex(f.q)}
    if(props.editing)props.editFace(f)
    else props.select(f)
  }
  const frame={u:q.u,v:q.v,w,h,line:idx>=6?219:217,count:index,key:w?q.mat*q.sign:0,mask:new Int8Array(0)}
  const cut=overlay({model,extent:model.extent,target,frame,completed:idx>=6?[frame]:[],u:selected%16,v:selected>>4,selectFace:pick})
  const written=idx===7?index+1:0
  return <div className="greedyRunner">{header}
    <Controls settings={props} label="Прямоугольник" index={index} total={total} choose={choose}/>
    <div className="slicePanels walkPanels">
      <section className="card slicePane">
        <div className="sliceHeading"><h2>Чанк в 3D</h2><code>{materials[q.mat]} · {q.sign>0?'+':'−'}{axes[q.axis]}</code></div>
        <SceneCanvas key={q.axis+'-'+q.sign} initial={assemblyCamera(q)} model={model} cut={cut} done={idx===7?total:0} selectFace={pick}/>
        <div className="sliceLegend"><span><i className="voxelSwatch"/>Блок</span><span><i className="planeSwatch"/>Срез</span><span><i className="quadSwatch"/>Участок</span></div>
        <div className="sliceReadout"><code>Срез {target.slice} · {axes[q.axis]} = {target.slice-.5}</code>
          <span>{props.editing?'Нажми на грань, чтобы изменить блок':'Нажми на грань, чтобы разобрать её прямоугольник'}</span></div>
      </section>
      <BitMask q={q} extent={model.extent} idx={idx} mask={mask} width={w} height={h} selected={selected}
        inspect={i=>{player.play(false);inspect(i)}}/>
      <Code s={step} follow={idx>=3&&idx<=6?'MergeRows':'BuildBinaryGreedy'}/>
    </div>
    <section className="card tracePlayer">
      <TraceButtons player={player} finish="Итог"/>
      <div className="stepSummary" aria-live="polite"><h3>{step.title}</h3><p>{step.text}</p></div>
    </section>
    <section className="card meshResult">
      <div className="sliceHeading"><h2>Прямоугольник №{index+1}</h2>
        <button className="textlink" onClick={()=>props.openAssembly(index)}>Показать в сборке →</button></div>
      <div className="meshBuffers">
        <div><h3>Маски строки v = {q.v}</h3><div className="bits binaryValues">
          {['Материал','Сосед','Открыто','Перед поиском','После записи'].map((name,i)=>{
            const data=[rows[266][q.v],rows[277][q.v],rows[266][q.v]&~rows[277][q.v],rows[89][q.v],rows[95][q.v]]
            return <div key={name}><span>{name}</span><code>{idx>=[0,1,2,3,6][i]?maskString(data[i]):'—'}</code></div>
          })}
        </div></div>
        <div><h3>Что попало в rectangles</h3><p>Прямоугольников в списке — {index+Number(idx>=6)}.</p>
          <p>{idx<6?'Строим следующий участок. Вершины записываются после сбора всех прямоугольников.':
            'Начало ('+q.u+', '+q.v+'), размер '+q.w+' × '+q.h+', материал «'+materials[q.mat]+'».'}</p>
          {idx===7&&<p>Показаны буферы сразу после записи выбранного участка.</p>}
        </div>
      </div>
    </section>
    {written>0&&<Result count={written} last={quads[written-1]} label="mesh"/>}
    <TraceSource lines="229-L298">Binary Greedy проверяет одну сторону и один материал за проход. Шаги показаны для выбранного прямоугольника.</TraceSource>
  </div>
}
