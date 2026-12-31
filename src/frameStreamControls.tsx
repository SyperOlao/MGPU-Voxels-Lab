import {useLayoutEffect,useMemo,useRef,useState,type RefObject} from 'react'
import {ArrowUp,RotateCw} from 'lucide-react'
import {surfaceHeight,surfaceWidth} from './frameRaster'
import type {Camera} from './frameScene'
import {previewVoxels,side} from './frameVoxels'
import {chunkAt,chunkKey,drawWindow,planeNames,streamWindow,type ChunkWindow,type StreamSettings} from './frameStream'

type Props={
  stage:number,line:number,canvas:RefObject<HTMLCanvasElement|null>,camera:Camera,move:(camera:Camera)=>void,
  settings:StreamSettings,update:(s:Partial<StreamSettings>)=>void,jump:(n:number)=>void
}
const format=(n:number)=>n.toLocaleString('ru-RU')
const area=(q:{width:number,height:number})=>q.width*q.height
const material=['','Камень','Земля','Трава','Песок']

export function StreamControls({stage,line,canvas,camera,move,settings,update,jump}:Props){
  const stream=stage===9,merge=stage===10,frustum=stage===11
  const {radius,seed}=settings
  const greedy=!stream&&settings.greedy,outline=merge&&settings.outline,culling=frustum&&settings.culling
  const cx=chunkAt(camera.x),cz=chunkAt(camera.z)
  const previous=useRef<ChunkWindow>(undefined)
  const cache=useMemo(()=>streamWindow(previous.current,cx,cz,radius,seed,greedy),[cx,cz,radius,seed,greedy])
  useLayoutEffect(()=>{previous.current=cache},[cache])
  const frame=useMemo(()=>drawWindow(cache,camera,culling,frustum),[cache,camera,culling,frustum])
  const [offset,choose]=useState([0,0])
  const target=frame.meshes.find(({key})=>key===chunkKey(cx+offset[0],cz+offset[1]))??frame.meshes.find(m=>m.key===chunkKey(cx,cz))!
  const plane=target.outside.indexOf(8)
  const [level,setLevel]=useState<number>()
  const [point,pick]=useState<number[]>()
  const top=useMemo(()=>merge?cache.meshes.get(chunkKey(cx,cz))!.quads.filter(q=>q.face===2):[],[cache,cx,cz,merge])
  const slice=level??(top.length?Math.floor(top.reduce((a,b)=>area(a)>=area(b)?a:b).y):0)
  const rects=top.filter(q=>Math.floor(q.y)===slice)
  const left=(q:typeof top[number])=>q.x-q.width/2-cx*side
  const row=(q:typeof top[number])=>q.z-q.height/2-cz*side
  const focus=rects.find(q=>point&&left(q)===point[0]&&row(q)===point[1])??
    (rects.length?rects.reduce((a,b)=>area(a)>=area(b)?a:b):undefined)
  // The mesher scans rows toward +Z. The map shows +Z upward, like the streaming view.
  const trace=greedy&&line>=285&&line<=296
  const scan=(q:typeof top[number])=>row(q)*side+left(q)
  useLayoutEffect(()=>{
    const pixels=previewVoxels(frame,camera,-1,outline,focus)
    canvas.current!.getContext('2d')!.putImageData(new ImageData(pixels,surfaceWidth,surfaceHeight),0,0)
  },[canvas,frame,camera,outline,focus])
  const size=radius*2+1
  const stats:[string,number,number][]=stream?[
    ['В памяти',cache.meshes.size,193],['Новые',cache.added.size,300],['Сохранены',cache.meshes.size-cache.added.size,294],['Ушли',cache.removed.length,293]
  ]:merge?[
    ['Квадраты',cache.area,280],['Грани',cache.count,300],['Треугольники',cache.count*2,259],['Draw',frame.draws,611]
  ]:[
    ['В памяти',cache.meshes.size,616],['Отсечено',cache.meshes.size-frame.draws,630],['Треугольники',frame.quads.length*2,636],['Draw',frame.draws,636]
  ]
  function step(x:number,z:number){
    move({...camera,x:camera.x+x*side,z:camera.z+z*side})
    jump(x<0?37:111)
  }
  return <>
    <div className="ff-stats">{stats.map(([label,value,n])=>
      <button key={label} onClick={()=>jump(n)}>{label}<b>{format(value)}</b></button>)}</div>
    {merge?<div className="ff-inspect">
      <div className="ff-mask" role="group" aria-label="Маска верхних граней центрального чанка">
        {rects.map(q=><button key={left(q)+','+row(q)} data-material={q.material} aria-pressed={q===focus}
          data-used={trace&&focus&&(scan(q)<scan(focus)||(q===focus&&line===296))}
          title={material[q.material]+' · '+q.width+' × '+q.height}
          aria-label={material[q.material]+' X '+left(q)+' Z '+row(q)+' · '+q.width+' × '+q.height}
          style={{gridColumn:(left(q)+1)+' / span '+q.width,gridRow:(side-row(q)-q.height+1)+' / span '+q.height}}
          onClick={()=>{pick([left(q),row(q)]);jump(300)}}/>)}
        {trace&&focus&&line<=288&&<span className="ff-run" style={{
          gridColumn:(left(focus)+1)+' / span '+(line===288?focus.width:1),gridRow:side-row(focus)}}/>}
      </div>
      <div className="ff-grid-settings">
        <label className="eng-slider">Верх · слой Y<b>{slice}</b>
          <input type="range" min="0" max="7" aria-label="Срез маски по Y" value={slice}
            onChange={e=>{setLevel(+e.target.value);pick(undefined);jump(271)}}/>
        </label>
        {focus?<button className="ff-rect" onClick={()=>jump(288)}>
          {material[focus.material]} · X {left(focus)} · Z {row(focus)}
          <b>{focus.width} × {focus.height} → 1 грань</b>
          <span>{area(focus)*2} → 2 треуг.</span>
        </button>:<span>На слое нет верхних граней. Измени Y.</span>}
        <button className="textlink" onClick={()=>{
          setLevel(undefined);pick(undefined);move({...camera,x:cx*side+4,z:cz*side+3.4,yaw:0,pitch:-85});jump(291)
        }}>Смотреть сверху</button>
      </div>
    </div>:<div className="ff-inspect">
      <div className="ff-stream-map" role="group" aria-label={stream?'Перейти в чанк':'Проверить видимость чанка'}
        style={{gridTemplateColumns:'repeat('+size+',1fr)',gridTemplateRows:'repeat('+size+',1fr)'}}>
        {frame.meshes.map(({key,mesh,draw,outside})=>{
          const x=mesh.cx-cx,z=mesh.cz-cz
          const status=stream?(cache.added.has(key)?'новый':'сохранён'):draw?'рисуем':'отсечён'
          const label='Чанк ('+mesh.cx+', '+mesh.cz+') · '+status
          return <button key={key} style={{gridColumn:x+radius+1,gridRow:radius-z+1}}
            data-state={status} aria-label={label} title={label} aria-pressed={frustum?target.key===key:!x&&!z}
            onClick={()=>{
              if(stream)step(x,z)
              else{choose([x,z]);jump(outside.includes(8)?576+outside.indexOf(8):583)}
            }}>
            {stream&&cache.added.has(key)?'+':!draw?'×':''}
          </button>
        })}
        <ArrowUp className="ff-eye" aria-hidden="true" size={18} strokeWidth={3}
          style={{left:100*(radius+camera.x/side-cx)/size+'%',top:100*(radius+1-camera.z/side+cz)/size+'%',
            transform:'translate(-50%, -50%) rotate('+camera.yaw+'deg)'}}/>
      </div>
      <div className="ff-grid-settings">
        {stream?<><button className="ff-rect" onClick={()=>jump(111)}>Чанк ({cx}, {cz})
          <b>X {camera.x.toFixed(1)} · Z {camera.z.toFixed(1)}</b></button>
          <span>+ новые при последнем обновлении. Нажми на соседний чанк.</span>
          <div className="eng-options">
            <button onClick={()=>step(-1,0)}>−8 X</button><button onClick={()=>step(1,0)}>+8 X</button>
          </div></>:<>
          <button className="ff-rect" onClick={()=>jump(630)}>Чанк ({target.mesh.cx}, {target.mesh.cz})
            <b>{target.draw?'Рисуем':'Пропускаем'}</b></button>
          <span>{plane===-1?'Ни одна плоскость не исключила коробку.':'Все 8 углов снаружи. Плоскость — '+planeNames[plane]+'.'}</span>
          <div className="eng-options">
            <button onClick={()=>{move({...camera,yaw:camera.yaw+45});jump(619)}}><RotateCw size={14}/>Поворот 45°</button>
          </div>
        </>}
      </div>
    </div>}
    {merge&&<div className="ff-scan eng-options" role="group" aria-label="Шаги объединения граней">
      {(['Ячейка','Ряд','Высота','Стереть','Грань'] as const).map((label,i)=>{
        const n=[285,288,291,296,300][i]
        return <button key={n} disabled={!greedy||!focus} aria-pressed={line===n} onClick={()=>jump(n)}>{label}</button>
      })}
    </div>}
    {frustum&&<div className="ff-planes" role="group" aria-label="Сколько углов за каждой плоскостью">
      {target.outside.map((n,i)=><button key={i} data-reject={n===8} onClick={()=>jump(576+i)} aria-pressed={line===576+i}>
        {planeNames[i]}<b>{n}/8</b></button>)}
    </div>}
    {stream?<div className="ff-window-settings">
      <label className="eng-slider">Радиус<b>{radius} · {size} × {size}</b>
        <input type="range" min="1" max="3" aria-label="Радиус подгрузки" value={radius}
          onChange={e=>{update({radius:+e.target.value});jump(32)}}/>
      </label>
      <label className="eng-slider">Seed<b>{seed}</b>
        <input type="range" min="0" max="99" aria-label="Seed подгружаемого мира" value={seed}
          onChange={e=>{update({seed:+e.target.value});jump(288)}}/>
      </label>
    </div>:<div className="ff-switches">
      <label className="ff-check"><input type="checkbox" checked={greedy}
        onChange={()=>{if(merge)setLevel(slice);update({greedy:!greedy});jump(merge?288:290)}}/>Greedy</label>
      {merge?<label className="ff-check"><input type="checkbox" checked={outline}
        onChange={()=>{update({outline:!outline});jump(253)}}/>Контуры</label>:
        <label className="ff-check"><input type="checkbox" checked={culling}
          onChange={()=>{update({culling:!culling});jump(630)}}/>Отсечение</label>}
    </div>}
  </>
}
