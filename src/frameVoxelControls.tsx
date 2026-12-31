import {useLayoutEffect,useRef} from 'react'
import {ChevronRight} from 'lucide-react'
import {instancePosition,side,type VoxelSettings,type VoxelModel} from './frameVoxels'

type Props={
  stage:number,settings:VoxelSettings,model:VoxelModel,selected:number
  select:(id:number)=>void,update:(s:Partial<VoxelSettings>)=>void,jump:(n:number)=>void
}
const heightColors=['#be9353','#d6ae6e','#f3d599','#398765','#56a35e','#74bd5c','#9bd16a','#d2ec81']
function HeightTile({heights}:{heights:Uint8Array}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const ctx=canvas.current!.getContext('2d')!
    heights.forEach((h,i)=>{
      ctx.fillStyle=heightColors[h-1]
      ctx.fillRect(i%side,side-1-Math.floor(i/side),1,1)
    })
  },[heights])
  return <canvas width={side} height={side} aria-hidden="true" ref={canvas}/>
}

const number=(n:number)=>n.toLocaleString('ru-RU')
export function VoxelControls({stage,settings,model,selected,select,update,jump}:Props){
  const {grid,gap,layers,seed,hideInside,checkBorders,spread}=settings
  const {blocks,meshes,draws,quads,seams}=model
  const world=stage===8,instances=stage===6
  const sample=instancePosition(selected,grid,gap)
  const mesh=meshes[selected]
  const faces=quads.length
  const check=world?checkBorders:hideInside
  return <>
    <div className="ff-stats">
      <button onClick={()=>jump(instances?489:world?70:49)}>Блоки<b>{number(blocks)}</b></button>
      <button onClick={()=>jump(instances?153:world?272:226)}>Грани<b>{number(faces)}</b></button>
      <button onClick={()=>jump(instances?179:world?247:209)}>Треугольники<b>{number(faces*2)}</b></button>
      <button onClick={()=>jump(instances?490:world?569:519)}>Вызовы<b>{draws}</b></button>
    </div>
    {instances?<div className="ff-grid-settings">
      <label className="eng-slider">Сетка кубов<b>{grid} × {grid}</b>
        <input type="range" min="1" max="6" aria-label="Сторона сетки кубов" value={grid}
          onChange={e=>{const n=+e.target.value;update({grid:n});if(selected>=n*n)select(-1);jump(28)}}/>
      </label>
      <label className="eng-slider">Экземпляр<b>{selected<0?'Все':'ID '+selected}</b>
        <input type="range" min="-1" max={blocks-1} aria-label="Номер экземпляра" value={selected}
          onChange={e=>{select(+e.target.value);jump(280)}}/>
      </label>
      <div className="ff-metrics">
        <button className="textlink" onClick={()=>jump(selected<0?490:282)}>
          {selected<0?'36 индексов × '+blocks:'X · столбец '+sample.column+' / Z · ряд '+sample.row}
        </button>
        <label className="ff-check"><input type="checkbox" checked={gap}
          onChange={()=>{update({gap:!gap});jump(285)}}/>Зазор</label>
      </div>
    </div>:<>
      {world?<div className="ff-heightmap">
        <div className="ff-tiles" role="group" aria-label="Выбрать чанк на карте высот">
          {meshes.map(({cx,cz,heights},i)=><button key={i} style={{gridColumn:cx+1,gridRow:3-cz}}
            aria-label={'Чанк '+cx+', '+cz} title={'Чанк ('+cx+', '+cz+')'}
            aria-pressed={i===selected} onClick={()=>{select(i===selected?-1:i);jump(258)}}>
            <HeightTile heights={heights}/>
          </button>)}
        </div>
        <div className="ff-grid-settings">
          <label className="eng-slider">Seed<b>{seed}</b>
            <input type="range" min="0" max="99" aria-label="Seed мира" value={seed}
              onChange={e=>{update({seed:+e.target.value});jump(31)}}/>
          </label>
          <button className="textlink" onClick={()=>{update({seed:(seed+1)%100});jump(47)}}>Другой мир<ChevronRight size={14}/></button>
          <button className="ff-range-info" onClick={()=>jump(mesh?275:82)}>
            {mesh?'('+mesh.cx+', '+mesh.cz+') · Индексы '+mesh.first+'…'+(mesh.first+mesh.count-1):'Выбери чанк на карте'}
          </button>
        </div>
      </div>:<label className="eng-slider">Слои<b>8 × {layers} × 8</b>
        <input type="range" min="1" max="8" aria-label="Число слоёв в чанке" value={layers}
          onChange={e=>{update({layers:+e.target.value});jump(48)}}/>
      </label>}
      <div className="ff-switches">
        <label className="ff-check"><input type="checkbox" checked={check}
          onChange={()=>{
            update(world?{checkBorders:!checkBorders}:{hideInside:!hideInside})
            jump(world?(checkBorders?270:269):225)
          }}/>{world?'Проверять стыки':'Убрать внутренние'}</label>
        <label className="ff-check"><input type="checkbox" checked={spread}
          onChange={()=>{update({spread:!spread});jump(world?268:224)}}/>Раздвинуть</label>
      </div>
      <div className="ff-metrics">
        <span>{world?(check?'Убрано на стыках':'Лишних на стыках'):(check?'Убрано внутри':'Лишних внутри')}</span>
        <b>{number(world?seams:model.internal)} граней</b>
      </div>
    </>}
  </>
}
