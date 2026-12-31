import {between,ease,type Cue} from './stepTiming'

type Paint=(time:number,cue?:Cue)=>void
type CanvasTrack={time:number,cue?:Cue,draw?:Paint}
const tracks=new WeakMap<HTMLCanvasElement,CanvasTrack>()
function track(el:HTMLCanvasElement){
  let entry=tracks.get(el)
  if(!entry){entry={time:1};tracks.set(el,entry)}
  return entry
}

// A renderer can mount before or after its code panel. Always sample the
// current playhead, also when a canvas was resized or its camera moved.
export function bindCanvas(canvas:HTMLCanvasElement,draw:Paint){
  const entry=track(canvas)
  entry.draw=draw
  draw(entry.time,entry.cue)
  return ()=>{if(entry.draw===draw)entry.draw=undefined}
}

// Geometry is reprojected only when the camera or the animation frame changes.
// Large checkerboards can have over 12,000 faces.
export function animateVolume(canvas:HTMLCanvasElement,faces:number,draw:Paint){
  let last=-1,position=1
  const count=faces>5000?7:faces>1000?18:40
  const unregister=bindCanvas(canvas,time=>{
    position=ease(time)
    const frame=Math.floor(position*count)
    if(frame!==last){last=frame;draw(position)}
  })
  const observer=new ResizeObserver(()=>draw(position))
  observer.observe(canvas)
  return ()=>{unregister();observer.disconnect()}
}

// Keep two rendered buffers for the expensive terrain passes. The separating
// line moves over actual frames, so a seek doesn't rerun the software renderer.
type Buffers={id:unknown,source?:HTMLCanvasElement,target:HTMLCanvasElement}
const buffers=new WeakMap<HTMLCanvasElement,Buffers>()
export function revealBuffer(canvas:HTMLCanvasElement,id:unknown,overlay?:Paint){
  const {width:w,height:h}=canvas
  const old=buffers.get(canvas)
  const same=old?.id===id
  const source=same?old?.source:old?.target
  const target=(same?old?.target:old?.source)??document.createElement('canvas')
  target.width=w;target.height=h
  target.getContext('2d')!.drawImage(canvas,0,0)
  buffers.set(canvas,{id,source,target})
  return revealFrames(canvas,target,()=>source,overlay)
}

// A pass always follows its pipeline predecessor, even after a jump or replay.
// Reuse the two surfaces, but invalidate both views on every camera/seed change.
export function revealPass(canvas:HTMLCanvasElement,pass:number,draw:(surface:HTMLCanvasElement,stage:number|'geometry')=>void){
  const old=buffers.get(canvas)
  const target=old?.target??canvas.ownerDocument.createElement('canvas')
  const pair={id:pass,target,source:old?.source}
  buffers.set(canvas,pair)
  draw(target,pass)
  if(canvas.width!==target.width)canvas.width=target.width
  if(canvas.height!==target.height)canvas.height=target.height
  let ready=false
  return revealFrames(canvas,target,()=>{
    // Output copies the main pass without changing the pixels.
    if(pass===4)return target
    // At the end of the animation, orbiting needs just the current pass.
    if(!ready){
      pair.source??=canvas.ownerDocument.createElement('canvas')
      draw(pair.source,pass===0?'geometry':pass-1)
      ready=true
    }
    return pair.source
  })
}

function revealFrames(canvas:HTMLCanvasElement,target:HTMLCanvasElement,before:()=>HTMLCanvasElement|undefined,overlay?:Paint){
  const ctx=canvas.getContext('2d')!
  const {width:w,height:h}=canvas
  let last=-1
  return bindCanvas(canvas,time=>{
    if(time===last)return
    last=time
    const p=ease(between(time,.08,.91))
    ctx.save()
    ctx.resetTransform()
    ctx.clearRect(0,0,w,h)
    if(p<1){
      const source=before()
      if(!source)ctx.globalAlpha=.4
      ctx.drawImage(source??target,0,0,w,h)
      ctx.globalAlpha=1
    }
    if(p===1)ctx.drawImage(target,0,0)
    else if(p>0){
      const width=Math.round(w*p)
      ctx.clearRect(0,0,width,h)
      ctx.drawImage(target,0,0,width,h,0,0,width,h)
      ctx.fillStyle='#36d6ce'
      ctx.fillRect(width-1,0,2,h)
    }
    overlay?.(time)
    ctx.restore()
  })
}

type Shape=Record<string,string>
type Snapshot={
  shapes:Map<string,Shape>,cells:Map<string,string>,outlines:Map<string,[string,string]>,
  markers:Map<string,[string,string]>
}
const previous=new WeakMap<HTMLElement,Snapshot>()
const geometry=['x','y','cx','cy','r','height','width']
const color=['fill','stroke']
const isPaint=(value?:string)=>value?.startsWith('#')||value?.startsWith('var(')
const query=<T extends Element>(el:Element,sel:string)=>Array.from(el.querySelectorAll<T>(sel))
const attributes=[...geometry,...color,'d','transform','class']
function describe(el:SVGElement){
  const result:Shape={}
  for(const key of attributes)if(el.hasAttribute(key))result[key]=el.getAttribute(key)!
  return result
}
function movement(before:Shape,after:Shape){
  const start:Keyframe={},end:Keyframe={}
  for(const key of geometry){
    if(before[key]!==after[key]&&Number.isFinite(+before[key])&&Number.isFinite(+after[key])){
      start[key]=before[key]+'px'
      end[key]=after[key]+'px'
    }
  }
  for(const key of color){
    if(before[key]!==after[key]&&isPaint(before[key])&&isPaint(after[key])){
      start[key]=before[key]
      end[key]=after[key]
    }
  }
  const a=before.d,b=after.d
  if(a&&b&&a!==b&&a.replace(/[-.0-9]+/g,'')===b.replace(/[-.0-9]+/g,'')){
    start.d='path("'+a+'")'
    end.d='path("'+b+'")'
  }
  return Object.keys(start).length?[start,end]:null
}

type Effect={animation:Animation,from:number,to:number}
export function prepareScene(scope:HTMLElement,panel:HTMLElement,cues:Cue[]){
  const middle=cues[1]?.start??.43,output=cues[2]?.start??middle
  const clearing=cues.find(c=>c.effect==='clear')
  const old=previous.get(scope)
  const snapshot:Snapshot={shapes:new Map(),cells:new Map(),outlines:new Map(),markers:new Map()}
  const effects:Effect[]=[]
  const cleanup:(()=>void)[]=[]
  const register=(node:Element,frames:Keyframe[],from:number,to:number)=>{
    const animation=node.animate(frames,{duration:1000,fill:'backwards',easing:'ease-in-out'})
    animation.pause()
    effects.push({animation,from,to})
  }
  const pulse=(el:Element,start:number,end:number)=>register(el,[
    {boxShadow:'inset 0 0 0 0 #f6a43700'},
    {boxShadow:'inset 0 0 0 3px #f6a437'},
    {boxShadow:'inset 0 0 0 0 #f6a43700'}
  ],start,end)
  const canvases=query<HTMLCanvasElement>(scope,'canvas').map(el=>({entry:track(el),volume:!!el.closest('.sliceCanvas,.assemblyPair')}))
  const growth=cues.find(c=>c.effect==='width'||c.effect==='height')
  const growthStart=growth?.start??.16
  const diagrams=query<SVGSVGElement>(scope,'.gpuFigures figure svg,.sceneSample svg,.assemblyDiagram svg,.lab .ray svg,.worldFigure>svg')
  for(const [which,svg] of diagrams.entries()){
    const figure=svg.closest('figure')
    const result=figure?figure.matches(':nth-child(2)'):!!svg.closest('.assemblyDiagram>div:last-child')
    const label=figure?.querySelector('figcaption')?.textContent??''
    const nodes=query<SVGElement>(svg,'rect,path,line,circle,polygon,polyline,ellipse,text')
    const begin=result?middle:0,finish=result?.95:figure?middle+.08:.91
    for(const [i,el] of nodes.entries()){
      const key=[which,label,el.tagName,i].join('/')
      const shape=describe(el)
      snapshot.shapes.set(key,shape)
      const prev=old?.shapes.get(key)
      const moved=prev&&movement(prev,shape)
      const timing=el.closest('[data-motion]')?.getAttribute('data-motion')?.split(' ').map(Number)
      const order=el.closest('[data-order]')?.getAttribute('data-order')
      const spread=order?Number(order):i/Math.max(1,nodes.length-1)
      const from=timing?.[0]??begin+spread*(finish-begin)*.57
      const to=timing?.[1]??from+(finish-begin)*.43
      if(el.hasAttribute('data-consume')){
        if(clearing)register(el,[{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.90},{opacity:0}],clearing.start,1)
      }else if(moved){
        register(el,moved,timing?from:begin,timing?to:finish)
      }else if(el.hasAttribute('data-grow')){
        const axis=el.getAttribute('data-grow')!
        register(el,[{[axis]:'0px'},{[axis]:shape[axis]+'px'}],from,to)
      }else if(el.hasAttribute('data-draw')&&el instanceof SVGGeometryElement){
        const length=el.getTotalLength()
        register(el,[{strokeDasharray:''+length,strokeDashoffset:''+length},{strokeDasharray:''+length,strokeDashoffset:'0'}],from,to)
      }else if(!prev||timing||result||prev.class!==shape.class||el.tagName==='text'||el.closest('.sampleSvg')){
        register(el,[{opacity:result||timing?.[0]?0:.28},{opacity:el.getAttribute('opacity')??1}],from,to)
      }
    }
    if(figure){
      const start=result?middle:0
      register(figure.querySelector('figcaption')!,[{color:'var(--link)'},{color:'var(--blue)',fontWeight:700},{color:'var(--heading)'}],start,result?.98:middle+.1)
    }
  }
  const arrow=scope.querySelector('.gpuFigures>svg,.assemblyDiagram>svg')
  if(arrow)register(arrow,[{opacity:.15,translate:'-7px'},{opacity:1,translate:'3px',color:'var(--blue)'},{translate:'0px'}],middle-.12,output+.16)
  const values=panel.querySelectorAll('.watch code')
  const statements=cues.map(c=>c.lines.map(n=>panel.querySelector('[data-line="'+n+'"]>span')?.textContent).join(' ').split(/\W+/))
  values.forEach(v=>{
    const name=v.textContent?.split('=')[0].trim()
    const i=name?statements.findIndex(tokens=>tokens.includes(name)):-1
    if(i===-1)register(v,[{opacity:.64},{opacity:1}],output,.96)
    else register(v,[{opacity:.6},{opacity:1,backgroundColor:'#225789'},{}],cues[i].start,cues[i+1]?.start??.98)
  })
  const result=scope.querySelector('.gpuResult')
  if(result)register(result,[{opacity:.68},{opacity:1}],output,.96)
  for(const selector of ['.mapMarker','.worldBoard>i']){
    const marker=scope.querySelector<HTMLElement>(selector)
    if(!marker)continue
    const {left,top}=marker.style
    snapshot.markers.set(selector,[left,top])
    const pos=old?.markers.get(selector)
    if(pos&&(left!==pos[0]||top!==pos[1]))register(marker,[{left:pos[0],top:pos[1]},{left,top}],.08,.72)
    else register(marker,[{scale:'.7'},{scale:'1.55'},{scale:'1'}],0,.73)
  }
  for(const node of query<HTMLElement>(scope,'.surface .picked,.chunkgrid .picked,.neighbours button[aria-pressed=true] strong')){
    register(node,[{scale:'.45',opacity:.25},{scale:'1.2',opacity:1},{scale:'1'}],.25,.84)
  }

  // A mask is a mutable grid. Preserve old cells until the scan reaches them
  // so clearing a run is distinguishable from adding a new one.
  for(const [j,grid] of query<HTMLElement>(scope,'.maskMatrix,.exampleBoard,.board.ray,.surface,.chunkgrid,.neighbours').entries()){
    const cells=query<HTMLElement>(grid,'.chunkgrid .zone,.maskMatrix>button,.exampleBoard>button,.board>button,.surface>button,.neighbours>button')
    const changes:HTMLElement[]=[]
    for(const [i,cell] of cells.entries()){
      const key=j+'/'+i
      const value=cell.className+'|'+cell.getAttribute('aria-pressed')+'|'+cell.textContent
      const prior=old?.cells.get(key)
      snapshot.cells.set(key,value)
      if(prior!==value&&(prior||cell.className||cell.getAttribute('aria-pressed')==='true')){
        changes.push(cell)
        if(grid.matches('.maskMatrix')&&prior&&prior.split('|')[2]!==cell.textContent){
          cell.dataset.was=prior.split('|')[2]
          cell.dataset.tone=prior.split('|')[0]
          cleanup.push(()=>{delete cell.dataset.was;delete cell.dataset.tone;cell.style.removeProperty('--old-cell')})
        }
      }
    }
    for(const [i,cell] of changes.entries()){
      const entry=clearing?.start??(grid.matches('.maskMatrix')?output:.2)
      const start=entry+(.74-entry)*i/changes.length
      pulse(cell,start,start+.24)
      if(cell.hasAttribute('data-was')){
        cell.style.setProperty('--old-cell','0')
        register(cell,[{'--old-cell':'1'},{'--old-cell':'0'}],start,start+.15)
      }else register(cell,[{opacity:.4},{opacity:1}],start,start+.22)
    }
  }
  for(const outline of query<HTMLElement>(scope,'.maskOutline,.marked')){
    const key=outline.style.left+'/'+outline.style.top
    const {width,height}=outline.style
    snapshot.outlines.set(key,[width,height])
    let [w,h]=old?.outlines.get(key)??['0%',height]
    if(growth&&outline.matches('.pending,.maskOutline:last-child,.marked.focus')){
      // Start from one cell even after a jump. Test the next candidates
      // while the comparison is highlighted, then extend the outline.
      const board=outline.parentElement!.querySelector('.maskMatrix')??outline.parentElement!
      const cells=board.querySelectorAll('button')
      const cols=board.matches('.signBoard')?8:Math.sqrt(cells.length)
      const rows=cells.length/cols
      const x=Math.round(parseFloat(outline.style.left)*cols/100)
      const y=Math.round(parseFloat(outline.style.top)*rows/100)
      const across=growth.effect==='width'
      const count=Math.round(parseFloat(across?width:height)*(across?cols:rows)/100)
      const span=across?1:Math.round(parseFloat(width)*cols/100)
      w=across?100/cols+'%':width
      h=across?height:100/rows+'%'
      const compare=cues[cues.indexOf(growth)-1]?.start??0
      const end=growthStart||middle
      for(let i=1;i<=count;i++){
        const col=x+(across?i:0),row=y+(across?0:i)
        if(col>=cols||row>=rows)break
        const start=compare+(end-compare)*.65*(i-1)/count
        for(let j=0;j<span;j++)pulse(cells[row*cols+col+j],start,start+(end-compare)*.35)
      }
    }
    if(w!==width||h!==height)register(outline,[{width:w,height:h},{width,height}],growthStart,.91)
    else if(outline.matches('.pending,.maskOutline:last-child,.marked:last-child'))pulse(outline,middle,.89)
  }
  for(const [i,zone] of query<HTMLElement>(scope,'.zone.target,.zone.dirty,.zone.clean,.neighbours button[aria-pressed=true]').entries()){
    pulse(zone,.18+i*.10,.73+i*.07)
  }
  previous.set(scope,snapshot)
  let last=-1
  const paint=(time:number,cue:Cue)=>{
    for(const {animation,from,to} of effects){
      const p=between(time,from,to)
      if(last<0||p!==between(last,from,to))animation.currentTime=p*1000
    }
    for(const {entry,volume} of canvases){
      entry.time=volume?between(time,growthStart,.91):time
      entry.cue=cue
      entry.draw?.(entry.time,cue)
    }
    last=time
  }
  return {paint,dispose(){
    for(const {animation} of effects)animation.cancel()
    for(const stop of cleanup)stop()
    for(const {entry} of canvases){entry.time=1;entry.cue=undefined}
  }}
}
