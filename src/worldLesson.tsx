import {useState} from 'react'
import {useRouteTab} from './useRouteTab'
import {RotateCcw} from 'lucide-react'
import {JobWalk,MaterialWalk,WindowWalk} from './worldWalks'
import {range} from './model'
import {blocks,blockColors,chunkWindow,interfaceOwner,paletteBits,textureLayers} from './world'
import {Choice,Slider,WorldMap} from './worldMap'
import {StageLesson} from './stageLesson'
import {worldStage} from './worldStages'

import {atlas,tileSize} from './stageRunner'
import {SaveLesson} from './saveLesson'
import {WeatherLesson} from './weatherLesson'
import {FlowLesson} from './flowLesson'
import {LodLesson} from './lodLesson'
import {GenerationLesson} from './generationLesson'
import {SnowLesson,SurfaceLesson} from './surfaceLesson'

const images=new Map<number,string>()
function texture(layer:number){
  if(!images.has(layer)){
    const c=document.createElement('canvas'),stride=tileSize*tileSize*4
    c.width=c.height=tileSize
    c.getContext('2d')!.putImageData(new ImageData(atlas.slice(layer*stride,(layer+1)*stride),tileSize),0,0)
    images.set(layer,c.toDataURL())
  }
  return images.get(layer)
}

function Block({id,x,y}:{id:number,x:number,y:number}) {
  if(!id)return null
  const [top,side]=textureLayers(id)
  return <g transform={'translate('+x+' '+y+')'}>
    <image width="80" height="80" href={texture(side)} transform="matrix(1 .5 0 1.125 0 0)"/>
    <image width="80" height="80" href={texture(side)} transform="matrix(1 -.5 0 1.125 80 40)"/>
    <path d="M0 0 80 40 80 130 0 90Z" fill="#10284e" opacity=".10"/>
    <path d="M80 40 160 0 160 90 80 130Z" fill="#10284e" opacity=".28"/>
    <image width="80" height="80" href={texture(top)} transform="matrix(1 .5 -1 .5 80 -40)"/>
  </g>
}

function Materials() {
  const [a,select]=useState(1),[b,neighbor]=useState(7),[states,count]=useState(5)
  const owner=interfaceOwner(a,b),bits=paletteBits(states)
  return <><div className="worldGrid">
    <div className="worldFigure">
      <svg viewBox="0 0 400 240" role="img" aria-label={blocks[a]+' и '+blocks[b]}>
        <Block id={b} x={183} y={45}/><Block id={a} x={57} y={108}/>
        <path d="M160 95 240 135 240 225 160 185Z" fill={owner?'#3dcfa7':'#f86a5a'}
          fillOpacity=".45" stroke={owner?'#086c59':'#bb4430'} strokeWidth="3" strokeDasharray={owner?'':'6 5'}/>
      </svg>
      <h3 aria-live="polite">{owner?'Видимая грань · '+blocks[owner]:'Стык скрыт'}</h3>
      <small>Непрозрачный блок → листва → вода → воздух</small>
    </div>
    <div className="worldControls">
      <div className="blockMenu">{blocks.slice(1).map((name,i)=><button key={name} onClick={()=>select(i+1)} aria-pressed={a===i+1}>
        <i style={{background:blockColors[i+1]}}/>{i+1} · {name}</button>)}</div>
      <label>Сосед<select value={b} onChange={e=>neighbor(+e.target.value)}>{blocks.map((name,i)=><option key={name} value={i}>{name}</option>)}</select></label>
      <div className="field">Слои · верх / бок / низ<b>{textureLayers(a).join(' / ')}</b></div>
      <div>
        <Slider label="Состояний в чанке" min={1} max={17} value={states} set={count}/>
        <div className="field">Индексы · {bits} бит/ячейку<b>{bits*512} Б</b></div>
        <small>{states>10?'Свыше 10 состояний используются тестовые ID.':'В число состояний входит воздух, если он есть в чанке.'}</small>
      </div>
    </div>
  </div>
  <MaterialWalk {...{a,b,select,neighbor,states,count}}/></>
}

function Streaming() {
  const [height,move]=useState(0),[xz,across]=useState(3),[y,vertical]=useState(2)
  const [follow,setFollow]=useState(1)
  const {active,outer,reserve,requested,center}=chunkWindow(height,xz,y,!!follow)
  const width=Math.max(11,Math.min(25,outer.side)),middle=Math.floor(width/2)
  const horizontal=(radius:number)=>Math.round(radius*Math.min(1,middle/(xz+1)))
  return <><div className="worldGrid">
    <div className="worldFigure">
      <svg viewBox={`-1.7 -0.5 ${width+2.4} 10`} role="img" aria-label="Вертикальный разрез окна подгрузки">
        {range(9).map(i=><g key={i}>
          <text x="-0.55" y={i+.65} fontSize=".38" fill="#556983" textAnchor="end">{4-i}</text>
          {range(width).map(j=>{
            const dx=Math.abs(j-middle),cy=4-i
            const inWindow=dx<=Math.min(middle-1,horizontal(xz))&&cy<=active.top&&cy>=active.bottom
            const cached=dx<=horizontal(xz+1)&&cy<=outer.top&&cy>=outer.bottom
            return <rect key={j} x={j} y={i} width=".94" height=".94" rx=".11"
              fill={cy===center&&!dx?'#1246aa':inWindow?'#6599ec':cached?'#78d2b6':'#dce6f4'}/>
          })}
        </g>)}
        <circle cx={middle+.47} cy={4-center+.47} r=".18" fill="white"/>
      </svg>
      <div className="worldLegend">{['Центр окна','Окно','Запас'].map((name,i)=><span key={name}>
        <i style={{background:['#1246aa','#6599ec','#78d2b6'][i]}}/>{name}</span>)}</div>
      <small>Разрез X/Y · Слева номер слоя{outer.side>width?' · Масштаб по X сжат':''}</small>
    </div>
    <div className="worldControls">
      <div>
        <Choice names={['Только Window','Камера F9']} value={follow} set={setFollow}/>
        <Slider label="Высота камеры" min={-80} max={95} value={height} set={move}/>
        <Slider label="Радиус X/Z" min={0} max={128} value={xz} set={across}/>
        <Slider label="Радиус Y" min={0} max={4} value={y} set={vertical}/>
      </div>
      <div aria-live="polite">
        <h3>{active.side} × {active.top-active.bottom+1} × {active.side} чанков</h3>
        <div className="field">Слой камеры<b>{Math.floor(height/16)}</b></div>
        <div className="field">Центральный слой<b>{center}</b></div>
        <div className="field">В окне<b>{active.count}</b></div>
        <div className="field">Мест в запасе<b>{reserve}</b></div>
      </div>
      <p>Полное окно содержит {requested.toLocaleString('ru-RU')} чанков. По Y мир ограничен блоками от −64 до 79. {follow?'В режиме F9 движок сдвигает центр внутрь мира и сохраняет все запрошенные слои.':'Функция Window обрезает слои за границами мира.'}</p>
      <button className="textlink" onClick={()=>{move(0);across(3);vertical(2);setFollow(1)}}><RotateCcw size={14}/>Исходное окно</button>
    </div>
  </div>
  <WindowWalk {...{height,xz,y,move,across,vertical}} follow={!!follow}/></>
}

function Jobs() {
  const [scenario,change]=useState(1),[step,seek]=useState(0)
  return <JobWalk {...{step,seek,scenario,change}}/>
}

const modes=['','/weather','/flow','/surface','/snow']
type Props={stage:NonNullable<ReturnType<typeof worldStage>>,seed:number,setSeed:(n:number)=>void}
export function WorldLesson({stage,seed,setSeed}:Props) {
  const {number,intro,code}=stage
  const [view,setView]=useRouteTab(number==='6.5.8'?'#roadmap/world-8':'',modes)
  return <div className="worldLesson" data-step-view={code?"":undefined}>
    <p>{intro}</p>
    {number==='6.5.8'&&<Choice names={['Вода и листва','Погода и ветер','Течение воды','Водопад и луч','Снежный покров']} value={view}
      set={setView}/>}
    {number==='6.5.11'?<GenerationLesson seed={seed} setSeed={setSeed}/>:
      number==='6.5.10'?<LodLesson seed={seed} setSeed={setSeed}/>:
      number==='6.5.9'?<SaveLesson seed={seed} setSeed={setSeed}/>:
      number==='6.5.8'&&view===4?<SnowLesson/>:
      number==='6.5.8'&&view===3?<SurfaceLesson/>:
      number==='6.5.8'&&view===2?<FlowLesson/>:
      number==='6.5.8'&&view===1?<WeatherLesson seed={seed} setSeed={setSeed}/>:
      !code?<StageLesson stage={stage.build} seed={seed} setSeed={setSeed}/>:
      number==='6.5.1'||number==='6.5.5'?<WorldMap seed={seed} setSeed={setSeed} settings={number==='6.5.1'}/>:
      number==='6.5.2'?<Materials/>:number==='6.5.3'?<Streaming/>:<Jobs/>}
  </div>
}
