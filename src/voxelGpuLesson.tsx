import {useMemo,useRef,useState,useLayoutEffect} from 'react'
import {ArrowLeft,ArrowRight,Boxes,Check,Code2,ExternalLink,Layers,Scan,Monitor,RefreshCcw} from 'lucide-react'
import {FramePlayer} from './framePlayer'
import {HighlightedCode} from './codeHighlight'
import {landscape} from './landscape'
import {worldSha} from './worldStages'
import {repo} from './content'
import type {StageMesh} from './stageMesh'
import {chunkGroups,distribute,renderPair,referenceFrame,differentPixels,viewWidth as W,viewHeight as H,depthImage,displayZ,payload,type Group,type Pair,type Plan} from './voxelGpuModel'

const count=(n:number)=>n.toLocaleString('ru-RU')
const coords=(c:Group)=>`(${c.x}, ${c.y}, ${c.z})`
const zLabel=(raw:number)=>Number.isFinite(raw)?displayZ(raw).toLocaleString('ru-RU',{minimumFractionDigits:4,maximumFractionDigits:4}):'1,0'
const labelAt=(i:number)=>`(${i%W}, ${Math.floor(i/W)})`

// React's development profiler enumerates typed arrays passed as props on
// updates. Keep the megapixel buffers behind readers, including the scene.
function ImagePlane({read,label,point,pick}:{read:()=>Uint8ClampedArray,label:string,point?:number,pick?:(i:number)=>void}){
  const pixels=read()
  const ref=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const ctx=ref.current!.getContext('2d')!
    const bitmap=ctx.createImageData(W,H)
    bitmap.data.set(pixels)
    ctx.putImageData(bitmap,0,0)
  },[pixels])
  return <div className="vg-plane">
    <canvas width={W} height={H} ref={ref} aria-label={label}
      tabIndex={pick?0:undefined} onClick={pick?e=>{
        const box=e.currentTarget.getBoundingClientRect()
        const x=Math.floor((e.clientX-box.left)*W/box.width),y=Math.floor((e.clientY-box.top)*H/box.height)
        if(x>=0&&x<W&&y>=0&&y<H)pick(y*W+x)
      }:undefined}
      onKeyDown={pick?e=>{
        const i=point??0,x=i%W
        const n={ArrowLeft:x?i-1:i,ArrowRight:x<W-1?i+1:i,ArrowUp:i-W,ArrowDown:i+W}[e.key]
        if(n===undefined)return
        e.preventDefault()
        if(n>=0&&n<W*H)pick(n)
      }:undefined}/>
    {point!==undefined&&<i style={{left:(point%W+.5)/W*100+'%',top:(Math.floor(point/W)+.5)/H*100+'%'}}/>}
  </div>
}

type Scene={readScene:()=>{pair:Pair,groups:Group[],mesh:StageMesh}}
function Allocation({readScene,plan,update}:Scene&{plan:Plan,update:(value:Plan)=>void}){
  const {pair,mesh,groups}=readScene()
  const [last,select]=useState<Group>(),[finished,show]=useState(false)
  const [strategy,choose]=useState(0)
  const reference=useMemo(()=>referenceFrame(mesh),[mesh])
  const differences=useMemo(()=>differentPixels(reference,pair.complete),[reference,pair])
  const total=groups.reduce((sum,c)=>sum+c.faces,0)
  const toggle=(group:Group)=>{
    update(new Map(plan).set(group.id,plan.get(group.id)===1?2:1))
    select(group)
    choose(-1)
    show(false)
  }
  const assign=(i:number)=>{
    choose(i)
    update(distribute(groups,i===1))
    select(undefined)
  }
  return <section className="card">
    <div className="sg-bar">
      <h2><Boxes/>Кто рисует каждый чанк?</h2>
      <div className="sg-choices" role="group" aria-label="Распределение чанков">
        {['По очереди','По числу граней'].map((title,i)=><button key={title} aria-pressed={i===strategy} onClick={()=>assign(i)}>{title}</button>)}
      </div>
    </div>
    <div className="vg-split">
      <div className="vg-world">
        <div className="vg-switch" role="group" aria-label="Вид сцены">
          <button aria-pressed={!finished} onClick={()=>show(false)}>Цвета GPU</button>
          <button aria-pressed={finished} onClick={()=>show(true)}>Итог с водой</button>
        </div>
        <ImagePlane read={()=>finished?pair.complete:pair.ownership} label={finished?'Готовый берег с водой':'Чанки GPU 1 выделены синим, GPU 2 — зелёным'}/>
        <small aria-live="polite">{!finished?<>Берег · seed 17 · {groups.length} чанков</>:
          differences?<>Различий с 1 GPU в пикселях — {count(differences)}</>:<><Check size={16}/>Все {count(W*H)} пикселей совпали с кадром на 1 GPU</>}</small>
      </div>
      <div className="vg-map">
        <h3>Чанки по высоте</h3>
        <p>Нажми на ячейку, чтобы передать чанк другой карте.</p>
        {[0,1].map(y=><div key={y} className="vg-level">
          <strong>Y = {y}</strong>
          <div className="vg-cells">
            {[0,1,2,3,4,5].map(i=>{
              const x=(mesh.world.left>>4)+i%3,z=(mesh.world.back>>4)+Math.floor(i/3)
              const c=groups.find(g=>g.x===x&&g.y===y&&g.z===z)
              if(!c)return <span key={i} aria-label="Пусто">—</span>
              const gpu=plan.get(c.id)
              return <button key={i} className={gpu===1?'dg-one':'dg-two'} title={coords(c)}
                aria-label={`Чанк ${coords(c)}, GPU ${gpu}, граней ${c.faces}. Перенести на другую карту`}
                data-last={last?.id===c.id} onClick={()=>toggle(c)}>
                <span>GPU {gpu}</span><b>{count(c.faces)}</b>
              </button>
            })}
          </div>
        </div>)}
        <small>Числа в ячейках — грани без воды. Прочерк — пусто.</small>
      </div>
    </div>
    <div className="vg-totals">
      {([1,2] as const).map(gpu=>{
        const assigned=groups.filter(c=>plan.get(c.id)===gpu)
        const sum=assigned.reduce((n,c)=>n+c.faces,0)
        return <div key={gpu} className={gpu===1?'dg-one':'dg-two'}>
          <div><strong>GPU {gpu}</strong><span>Чанков {assigned.length} · граней {count(sum)}</span><b>{Math.round(sum/total*100)}%</b></div>
          <div className="vg-bar"><i style={{width:sum/total*100+'%'}}/></div>
        </div>
      })}
    </div>
    <div className="vg-explain" aria-live="polite">
      <p>{last?<><b>Чанк {coords(last)} теперь на GPU {plan.get(last.id)}.</b> Переключись на «Итог с водой». Вид берега останется прежним, хотя работа переместилась.</>:
        strategy===0?<>Здесь каждый чанк вмещает <b>16 × 16 × 16 блоков</b>. На картах по пять чанков, но в одном всего 11 открытых граней, а в другом 1510. Попробуй распределение «По числу граней».</>:
        <>Берём самый тяжёлый из оставшихся чанков и отдаём его менее загруженной карте. Считаем открытые грани до объединения. В движке для оценки можно взять <b>ModelVersion::quads</b> и уточнить её замерами времени GPU.</>}</p>
    </div>
  </section>
}

function Inspect({readScene}:Scene){
  const {pair,groups,mesh}=readScene()
  const [selected,pick]=useState<number>()
  const [test,enable]=useState(true),[depth,show]=useState(false)
  const pixel=selected??pair.example
  const {first,second,opaque}=pair
  const flatDepth=useMemo(()=>second.depth.map((z,i)=>second.owner[i]>=0?z:first.depth[i]),[pair])
  const winner=test?opaque.depth:flatDepth
  const colors=[first.pixels,second.pixels,test?opaque.pixels:pair.flat]
  const depths=useMemo(()=>depth?[first.depth,second.depth,winner].map(depthImage):null,[pair,depth,winner])
  const planes=depths??colors
  const a=first.owner[pixel]>=0,b=second.owner[pixel]>=0
  const gpu=a&&(!b||test&&first.depth[pixel]>second.depth[pixel])?1:b?2:0
  const owner=gpu===1?first.owner[pixel]:second.owner[pixel]
  const chunk=owner>=0?groups.find(c=>c.id===mesh.faces[owner].chunk):undefined
  return <section className="card sg-part">
    <h2><Scan/>Какой чанк видно в этом пикселе?</h2>
    <p>Обе карты смотрят из одной камеры и рисуют на всю ширину кадра. Каждый пиксель хранит цвет и глубину Z. Чем меньше Z, тем ближе поверхность. Значение 1 здесь означает пустое место.</p>
    <div className="vg-row">
      <div className="sg-choices" role="group" aria-label="Показать буферы">
        <button aria-pressed={!depth} onClick={()=>show(false)}>Цвет</button>
        <button aria-pressed={depth} onClick={()=>show(true)}>Глубина</button>
      </div>
      <label className="sg-check"><input type="checkbox" checked={test} onChange={e=>enable(e.target.checked)}/>Сравнивать глубину</label>
      <button className="textlink" onClick={()=>pick(undefined)} disabled={!pair.overlap}><RefreshCcw size={15}/>Найти перекрытие</button>
    </div>
    <div className="vg-images">
      {['GPU 1','GPU 2','После сборки'].map((title,i)=><div key={title} className={['dg-one','dg-two',''][i]}>
        <h3>{title}</h3>
        <ImagePlane read={()=>planes[i]} label={title+'. Выбери пиксель мышью или стрелками'} point={pixel} pick={pick}/>
        <span>
          {colors[i][pixel*4+3]>0&&<i aria-hidden="true" style={{backgroundColor:'rgb('+colors[i].subarray(pixel*4,pixel*4+3).join(',')+')'}}/>}
          Z = {zLabel([first.depth,second.depth,winner][i][pixel])}
        </span>
      </div>)}
    </div>
    <div className="sg-hint" aria-live="polite"><p><b>Пиксель {labelAt(pixel)}.</b> {a&&b?
      test?'Обе карты попали в эту точку. Выбираем меньшую глубину.':'Без сравнения кладём изображение GPU 2 поверх GPU 1.':
      gpu?'В эту точку попала только одна карта.':'Здесь пока пусто. При выводе будет виден фон.'}
      {chunk&&<> Цвет даёт GPU {gpu}, чанк <b>{coords(chunk)}</b>.</>}</p></div>
    <p>{pair.overlap?<>Нажми на картинку или двигай метку стрелками. {depth&&'Тёмные участки ближе, светлые дальше. '}Пикселей, которые закрасили обе карты, — <b>{count(pair.overlap)}</b>. {pair.wrong===0?'При таком распределении везде впереди GPU 2. Чтобы увидеть ошибку, вернись к режиму «По очереди».':test?'Отключи сравнение, чтобы увидеть ошибку.':<>Если всегда брать GPU 2 сверху, у <b>{count(pair.wrong)}</b> пикселей будет выбрана дальняя поверхность.</>}</>:
      'Сейчас части не перекрываются. Выбери «По очереди» вверху, чтобы вернуться к примеру с перекрытием.'}</p>
  </section>
}

const transferSteps=[
  ['Рисование','Обе карты одновременно рисуют свои чанки в отдельные буферы цвета и глубины. Камера, проекция, размер и положение начала координат у них совпадают. Воду пока пропускаем.'],
  ['Копирование','GPU 1 копирует цвет и глубину в два общих ресурса. На видимой части чанка может оказаться любой пиксель экрана, поэтому для первой версии копируем всю сетку. Готовые меши остаются в памяти карт.'],
  ['Сигнал','После записи обеих сеток GPU 1 ставит метку готовности (fence). GPU 2 может рисовать свои чанки параллельно. Перед чтением ей нужно дождаться метки именно этого кадра.'],
  ['Сборка','GPU 2 читает обе пары буферов и для каждого пикселя выбирает ближайшую поверхность. В новый буфер цвета записывает её цвет, а в новый буфер глубины — её Z. Так вода за скалой останется скрытой.'],
  ['Показ','GPU 2 заполняет фон, затем рисует воду и эффекты один раз поверх общей сцены с проверкой глубины. RecordOutput переносит кадр в буфер окна. После отправки команд приложение вызывает Present.']
]

function Transfer({readScene}:Scene){
  const {pair}=readScene()
  const depth=useMemo(()=>depthImage(pair.first.depth),[pair])
  return <FramePlayer title="Как собрать кадр на GPU 2?" count={transferSteps.length}>
    {(step,jump)=><>
      <div className="dg-steps" role="group" aria-label="Этап сборки">
        {transferSteps.map(([name],i)=><button key={i} aria-pressed={i===step} onClick={()=>jump(i)}>
          <span>{i<step?<Check size={15}/>:i+1}</span>{name}
        </button>)}
      </div>
      <div className="dg-flow vg-flow">
        <div className="dg-one">
          <h3>GPU 1</h3>
          <ImagePlane read={()=>pair.first.pixels} label="Часть сцены от GPU 1"/>
          <span>Свои чанки</span>
        </div>
        <ArrowRight className={step>0?'dg-done':''}/>
        <div>
          <h3>Общая память</h3>
          <div className="vg-stack">{step>0?<><ImagePlane read={()=>depth} label="Копия глубины GPU 1"/><ImagePlane read={()=>pair.first.pixels} label="Копия цвета GPU 1"/></>:<Layers/>}</div>
          <span>{step===0?'Ждём данные':step===1?'Цвет и глубина':'Данные готовы'}</span>
        </div>
        <ArrowRight className={step>1?'dg-done':''}/>
        <div className="dg-two">
          <h3>GPU 2</h3>
          <ImagePlane read={()=>step>=3?pair.opaque.pixels:pair.second.pixels} label={step>=3?'Чанки обеих карт':'Часть сцены от GPU 2'}/>
          <span>{step>=3?'Общая глубина':'Свои чанки'}</span>
        </div>
        <ArrowRight className={step===4?'dg-done':''}/>
        <div>
          <h3>Монитор</h3>
          <div className="vg-screen">{step===4?<ImagePlane read={()=>pair.complete} label="Весь берег с водой"/>:<Monitor/>}</div>
          <span>{step===4?'Новый кадр':'Предыдущий кадр'}</span>
        </div>
      </div>
      <p className="sg-caption" aria-live="polite">{transferSteps[step][1]}</p>
    </>}
  </FramePlayer>
}

const sizes=[[1920,1080],[2560,1440],[3840,2160]]
const mb=(n:number)=>(n/1e6).toLocaleString('ru-RU',{maximumFractionDigits:2})+' МБ'
function Budget(){
  const [size,resize]=useState(0)
  const [w,h]=sizes[size],{plane,frame,second}=payload(w,h)
  return <section className="card sg-part">
    <h2><Layers/>Что передавать между видеокартами?</h2>
    <p>В первом варианте передаём две полноразмерные картинки с GPU 1 на GPU 2. Сравни объём данных для разных разрешений. Расчёт дан для одного отсчёта на пиксель без сжатия.</p>
    <div className="sg-choices" role="group" aria-label="Разрешение для расчёта">
      {sizes.map(([x,y],i)=><button key={x} aria-pressed={i===size} onClick={()=>resize(i)}>{x} × {y}</button>)}
    </div>
    <div className="vg-equation" aria-live="polite">
      <div><h3>Цвет</h3><span>RGBA8 · 4 байта</span><strong>{mb(plane)}</strong></div>
      <b>+</b>
      <div><h3>Глубина</h3><span>R32_FLOAT · 4 байта</span><strong>{mb(plane)}</strong></div>
      <b>=</b>
      <div><h3>За кадр</h3><span>{count(w*h)} пикселей</span><strong>{mb(frame)}</strong></div>
    </div>
    <p>При 60 кадрах в секунду это <b>{mb(second)}/с</b> полезных данных без учёта выравнивания и дополнительных копий. Если GPU 1 получила всего один чанк, объём всё равно тот же. Позже можно передавать только занятые прямоугольники.</p>
    <div className="sg-hint"><p><b>Что остаётся на месте?</b> На каждой карте свои текстуры, меши, константы камеры, карты теней и нормалей. Обновляем изменённые меши на обеих картах. Буферы окна, общий список воды и эффекты для показа нужны только на GPU 2.</p></div>
  </section>
}

const implementation=[
  {
    title:'Устройства',file:'SampleApp.cpp',
    text:'Сейчас SampleApp получает одно устройство. Создай два набора ресурсов, по одному для каждого адаптера. На GPU 1 нужны только внеэкранные цели. В RenderTargets отдели создание буферов сцены от создания представлений буферов окна. Окно и его цепочка показа остаются на GPU 2.',
    code:`worker  = InitDevice(adapter1, Offscreen);
display = InitDevice(adapter2, MainWindow);
// Для каждой карты свои VoxelAssets, FrameRing,
// VoxelRenderer, очередь, текстуры и дескрипторы.
if (!CanShare(worker, display))
    return DrawSingleGPU();`,
    note:'Проверь поддержку общих ресурсов и синхронизации при запуске. Перед изменением размера окна дождись обеих очередей и пересоздай цели и буферы обмена.'
  },
  {
    title:'Чанки',file:'src/Modules/Voxels/VoxelModule.cpp',
    text:'В VoxelModule при публикации чанка сохрани его глобальный ChunkCoord в RenderableDesc. Не вычисляй его заново из позиции относительно камеры. Построй меш с учётом соседних блоков, даже если сосед назначен другой карте.',
    code:`// Сначала проще использовать CPU-меши.
mesh = BuildMesh(chunk, neighbors);
for (gpu : {worker, display})
    UploadLocal(gpu, coord, ticket, mesh);
if (StillCurrent(ticket) && BothUploadsReady(ticket))
    PublishPair(coord, ticket);`,
    note:'Для одного логического меша храни два локальных MeshId. В VoxelAssets проверяй завершение загрузки и актуальность ChunkTicket. До готовности пары оставляй предыдущую согласованную версию. При правке на границе обнови также затронутого соседа.'
  },
  {
    title:'Отрисовка',file:'src/Rendering/VoxelRenderer.cpp',
    text:'Обе карты получают один снимок RenderScene. После ChunkVisible составь общий план и перенеси владельца в DrawItem. В PrepareObjects оставь сбор воды со всех чанков на GPU 2. Вынеси из RecordMain отдельный проход для непрозрачных блоков и листвы.',
    code:`for (chunk : ByDescendingQuads(visible)) {
    gpu = load[1] <= load[2] ? 1 : 2;
    owner[chunk.coord] = gpu;
    load[gpu] += chunk.quads;
}
// Фильтр только в основном проходе геометрии
if (draw.isChunk && draw.owner != gpu) continue;
DrawOpaqueOrCutout(draw);`,
    note:'RecordShadow, RecordNormals и ComputeSsao в первой версии работают с полной сценой на обеих картах. Не отбрасывай объекты, от которых в кадр падает тень. Это дороже, зато тени и затенение на границе совпадают.'
  },
  {
    title:'Передача',file:'../MGPU-SFR/SFRApp.cpp',
    text:'В MGPU-SFR посмотри на GCrossAdapterResource и SharedFence. Для каждого слота FrameRing выдели два общих ресурса с согласованным шагом строки. GPU 1 записывает в них цвет и глубину. GPU 2 забирает данные в локальные текстуры и сообщает, что слот снова свободен.',
    code:`// Слот i. ready и free — общие fence.
// Второй кадр может рисоваться в другом слоте.
gpu1.Wait(free, lastUse[i]);
gpu1.CopyToShared(i, color1, depth1);
gpu1.Signal(ready, n);
gpu2.Wait(ready, n);
gpu2.CopyFromShared(i, localColor1, localZ1);
gpu2.Signal(free, n);
lastUse[i] = n;`,
    note:'Начни с n = 1 и lastUse[i] = 0. Увеличивай n после каждой отправки. GPU 2 ставит Wait после своей отрисовки. Перед копиями и чтением выполни переходы состояний ресурсов. Локальные буферы кадров по-прежнему защищены собственными fence.'
  },
  {
    title:'Слияние',file:'src/Rendering/VoxelPipelines.cpp',hlsl:true,
    text:'Добавь полноэкранный проход на GPU 2. Подай четыре текстуры одинакового размера. Для локальной глубины в SSAA создай ресурс R32_TYPELESS, вид D32_FLOAT для записи (DSV) и R32_FLOAT для чтения (SRV). Перед передачей с GPU 1 выведи её глубину в R32_FLOAT. Результат слияния пиши в новую пару буферов.',
    code:`struct Result {
    float4 color : SV_Target0;
    float depth  : SV_Depth;
};
Result Merge(float4 pos : SV_Position) {
    int3 p = int3(pos.xy, 0);
    float a = Z1.Load(p);
    float b = Z2.Load(p);
    Result o;
    o.color = a < b ? Color1.Load(p) : Color2.Load(p);
    o.depth = min(a, b);
    return o;
}`,
    note:'Обе карты очищают глубину до 1 и одинаково кодируют цвет. При равной Z побеждает GPU 2. Для слияния включи запись глубины и сравнение ALWAYS, затем верни обычный тест глубины.'
  },
  {
    title:'Вывод',file:'src/Rendering/VoxelRenderer.cpp',
    text:'В RecordFrame на GPU 2 после слияния дорисуй небо на пустых пикселях. Верни Transparent, воду и осадки, сохрани общую сортировку от дальних к ближним. Не очищай объединённую глубину перед этим проходом.',
    code:`MergeOpaque(color1, z1, color2, z2, merged);
DrawSkyWhereDepthIsOne(merged);
DrawSortedWaterAndEffects(frame, merged);
RecordOutput(cmd, window);  // читает merged.color
Transition(backBuffer, PRESENT);
SubmitAndMarkFrame(cmd);
MainWindow->Present();`,
    note:'Подключи результат к targets_.ssaa, откуда читает RecordOutput. Показ вызывается только в SampleApp::Draw на стороне окна. Если смешать полупрозрачную воду отдельно на каждой карте, одной ближайшей глубины для восстановления цвета уже не хватит.'
  }
]

function Implementation(){
  const [step,choose]=useState(0)
  const {file,text,title,code,note,hlsl}=implementation[step]
  const path=file.startsWith('../')?file.slice(3):'MGPU-Voxels/'+file
  return <section className="card sg-part">
    <h2><Code2/>Что изменить в коде MGPU-Voxels?</h2>
    <p>Сейчас движок рисует на одной карте. Ниже — план изменений для двух GPU. Ссылки открывают исходники из снимка лаборатории. Новые вызовы показаны в псевдокоде, слияние — во фрагменте HLSL.</p>
    <div className="vg-tabs" role="group" aria-label="Этап реализации">
      {implementation.map((s,i)=><button key={s.title} aria-pressed={step===i} onClick={()=>choose(i)}>{i+1}. {s.title}</button>)}
    </div>
    <div className="vg-code">
      <div>
        <a className="textlink" target="_blank" rel="noreferrer" href={repo+'/blob/'+worldSha+'/'+path}>{file.split('/').pop()}<ExternalLink size={15}/></a>
        <p>{text}</p>
        <p>{note}</p>
      </div>
      <div className="vg-example">
        <strong>{title} · {hlsl?'HLSL':'псевдокод'}</strong>
        <pre>{hlsl?<HighlightedCode code={code} language="HLSL"/>:<code>{code}</code>}</pre>
      </div>
    </div>
  </section>
}

export function VoxelGpuLesson({go}:{go:(page:number)=>void}){
  const {mesh,groups}=useMemo(()=>{
    const {mesh}=landscape(17,0)
    return {mesh,groups:chunkGroups(mesh)}
  },[])
  const [plan,update]=useState(()=>distribute(groups,false))
  const pair=useMemo(()=>renderPair(mesh,plan),[mesh,plan])
  const readScene=()=>({mesh,groups,pair})
  return <div className="sg-lesson dg-lesson vg-lesson">
    <Allocation readScene={readScene} plan={plan} update={update}/>
    <Inspect key={groups.map(g=>plan.get(g.id)).join('')} readScene={readScene}/>
    <Transfer readScene={readScene}/>
    <button className="textlink sg-more" onClick={()=>go(18)}>Почему для сборки кадра иногда хватает одного цвета<ArrowRight size={17}/></button>
    <Budget/>
    <Implementation/>
    <a className="textlink sg-more" href="#dual-gpu/split"><ArrowLeft size={17}/>Как две карты делят экран на левую и правую части</a>
  </div>
}
