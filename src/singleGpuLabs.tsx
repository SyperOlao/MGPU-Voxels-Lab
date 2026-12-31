import {useLayoutEffect,useMemo,useRef,useState,type KeyboardEvent} from 'react'
import {Camera,Check,ChevronRight,Clock3,Grid2X2,Layers,Leaf,MoveHorizontal,Palette,RotateCcw,Sun,Triangle,View,Waves} from 'lucide-react'
import {channels,glassLayers,initialView,mosaic,renderIsland,sampleColor,schedule,screenSize,textureSize,type View as Mode} from './singleGpuExperiments'
import {Landscape} from './singleGpuArt'
import {range} from './model'

const number=(n:number)=>n.toLocaleString('ru-RU')
const views=[
  {id:'camera',name:'Камера',Icon:Camera},
  {id:'mesh',name:'Треугольники',Icon:Triangle},
  {id:'raster',name:'Пиксели',Icon:Grid2X2},
  {id:'light',name:'Свет',Icon:Sun}
] as const

function Slider({label,unit,min,max,value,change}:{label:string,unit:string,min:number,max:number,value:number,change:(n:number)=>void}){
  return <label className="sg-range">
    <span>{label}</span><b>{value}{unit}</b>
    <input type="range" min={min} max={max} value={value} aria-label={label} aria-valuetext={value+unit} onChange={e=>change(+e.target.value)}/>
  </label>
}
function Reset({reset}:{reset:()=>void}){
  return <button className="textlink" onClick={reset}><RotateCcw size={15}/>Сбросить</button>
}

function SceneDetails({mode}:{mode:Mode}){
  return <details key={mode}>
    {mode==='camera'&&<>
      <summary>Как вершина попадает на экран? Модель, вид и проекция</summary>
      <p><b>Вершина</b> — точка модели с данными о ней. Например, у верхушки маяка есть три координаты. X задаёт смещение вбок, Y — высоту, Z — положение вдоль третьей оси. Начало координат можно выбрать у основания башни.</p>
      <p><b>Вершинный шейдер</b> — программа на GPU, которая вычисляет положение вершины. Обычно она применяет три преобразования. Первое ставит модель на нужное место в мире. Второе описывает ту же точку относительно камеры. Третье готовит координаты для проекции. Для этих расчётов удобно использовать матрицы — таблицы чисел, которые задают поворот, перенос или масштаб.</p>
      <p>Перед выводом GPU отсекает части треугольников за границами видимой области. При перспективе он делит координаты на величину, которая в обычной камере равна расстоянию вдоль направления взгляда. Если отодвинуть плоскую вывеску с 5 до 10 м, её ширина на экране уменьшится вдвое. Затем GPU переводит результат в координаты прямоугольника кадра.</p>
    </>}
    {mode==='mesh'&&<>
      <summary>Зачем GPU знать, какой стороной повёрнут треугольник?</summary>
      <p>Три вершины задают плоскость. Соедини их по порядку. С одной стороны обход выглядит направленным по часовой стрелке, с другой — против. Программа задаёт, какой порядок считать лицевым.</p>
      <p><b>Отбрасывание обратных граней</b> (back-face culling) позволяет пропустить треугольники, которые смотрят от камеры. У закрытого непрозрачного маяка заднюю стенку изнутри всё равно не видно. Тонкий парус можно увидеть с обеих сторон, поэтому здесь у него есть треугольники для каждой стороны.</p>
      <p>Лицевой треугольник всё ещё может скрываться за домом. Это выяснится при сравнении глубины в отдельных пикселях.</p>
    </>}
    {mode==='raster'&&<>
      <summary>Почему фрагментов больше, чем видимых пикселей?</summary>
      <p>Проведи мысленную линию через клетку, где видно окно маяка. Под окном есть стена, а за ней может быть дерево. Каждый треугольник, который накрыл центр клетки в этой модели, даёт <b>фрагмент</b> — кандидата на запись цвета со своим значением глубины.</p>
      <p><b>Повторная отрисовка</b> (overdraw) означает, что одна область кадра обрабатывается несколько раз. Счётчик фрагментов учитывает все попадания до проверки глубины. Счётчик пикселей учитывает каждую занятую клетку один раз, без пустого фона. Реальный GPU может исключить часть скрытых поверхностей ещё до вычисления цвета.</p>
      <p>Здесь проверяется одна точка в центре клетки. При <b>мультисэмплинге</b> (MSAA) видеокарта проверяет покрытие в нескольких местах пикселя. На краю часть точек попадает в парус, часть — в воду. При сведении результатов пиксель получает промежуточный цвет и ступеньки становятся менее заметны.</p>
    </>}
    {mode==='light'&&<>
      <summary>Как угол падения света превращается в яркость?</summary>
      <p><b>Нормаль</b> — стрелка, перпендикулярная поверхности. Для стены она направлена вбок, для плоской крыши — вверх. В этой сцене одна нормаль общая для всего треугольника, поэтому на башне видны отдельные грани.</p>
      <p>Пусть N — нормаль, L — направление к солнцу, обе стрелки единичной длины. Их <b>скалярное произведение</b> N · L равно косинусу угла между ними. При 0° получаем 1, при 60° — 0,5, при 90° — 0. Отрицательный результат заменяем нулём. Это простая модель рассеянного отражения света.</p>
      <p>К прямому свету здесь добавлен постоянный голубоватый свет окружения. Поэтому тёмная сторона остаётся видимой. Чтобы получить ещё и тень от маяка на траве, нужно отдельно проверить, закрывает ли башня путь к солнцу.</p>
    </>}
    <p>Это программная модель на TypeScript. Браузер вычисляет проекцию, покрытие треугольников, глубину и цвет, затем выводит изображение на холст. Числа описывают эту сцену, их нельзя использовать для оценки мощности видеокарты.</p>
  </details>
}

export function IslandLab(){
  const [settings,set]=useState(initialView)
  const update=(patch:Partial<typeof settings>)=>set(prev=>({...prev,...patch}))
  const {mode,angle,distance,ortho,lit,sun,edges,resolution}=settings
  const canvas=useRef<HTMLCanvasElement>(null)
  const drag=useRef<{x:number,angle:number}|null>(null)
  const frame=useMemo(()=>renderIsland(settings),[settings])
  useLayoutEffect(()=>{
    const ctx=canvas.current!.getContext('2d')
    if(ctx)ctx.putImageData(new ImageData(frame.rgba,frame.width,frame.height),0,0)
  },[frame])
  const next=views[(views.findIndex(v=>v.id===mode)+1)%views.length]
  return <section className="card sg-part sg-island">
    <div className="sg-row">
      <h2><View/>Как из 3D-сцены получается кадр?</h2>
      <Reset reset={()=>set(initialView)}/>
    </div>
    <div className="sg-demo">
      <div className="sg-stage">
        <div className="sg-sea">
          <canvas width={frame.width} height={frame.height} ref={canvas} className={mode==='raster'?'sg-coarse':''}
            role="img" aria-label={'Остров с маяком, домом и лодкой. '+views.find(v=>v.id===mode)!.name+'. Угол обзора вокруг острова '+angle+'°.'}
            onPointerDown={e=>{
              if(e.button!==0||!e.isPrimary)return
              e.currentTarget.setPointerCapture(e.pointerId)
              drag.current={x:e.clientX,angle}
            }}
            onPointerMove={e=>{
              if(!drag.current||!e.currentTarget.hasPointerCapture(e.pointerId))return
              const degrees=drag.current.angle+Math.round(270*(drag.current.x-e.clientX)/e.currentTarget.clientWidth)
              update({angle:((degrees%360)+360)%360})
            }}
            onLostPointerCapture={()=>{drag.current=null}}/>
          <span><MoveHorizontal size={16}/>Потяни, чтобы повернуть</span>
        </div>
        <div className="sg-sceneControls">
          <Slider label="Поворот камеры" unit="°" min={0} max={360} value={angle} change={angle=>update({angle})}/>
          <Slider label="Расстояние" unit=" м" min={12} max={24} value={distance} change={distance=>update({distance})}/>
        </div>
      </div>
      <div className="sg-explain">
        <div className="sg-modes" role="group" aria-label="Что изучить на острове">
          {views.map(({id,name,Icon})=><button key={id} aria-pressed={mode===id} onClick={()=>update({mode:id})}><Icon size={17}/>{name}</button>)}
        </div>
        {mode==='camera'&&<>
          <h3>Почему дальние предметы меньше?</h3>
          <p>При <b>рендеринге</b> видеокарта превращает 3D-сцену в плоскую картинку — кадр. Камера задаёт точку наблюдения, а <b>проекция</b> определяет, где на экране окажется каждая точка сцены.</p>
          <div className="sg-choices" role="group" aria-label="Проекция">
            {['Перспектива','Ортографическая'].map((name,i)=><button key={i} aria-pressed={ortho===!!i} onClick={()=>update({ortho:!!i})}>{name}</button>)}
          </div>
          <p>{ortho?'При ортографической проекции масштаб фиксирован. Подвигай камеру ближе и дальше. Маяк сохранит высоту, как на чертеже.':'В перспективе близкие объекты кажутся крупнее. Увеличь расстояние с 12 до 24 м, затем сравни с ортографической проекцией.'}</p>
        </>}
        {mode==='mesh'&&<>
          <h3>Из чего состоит маяк?</h3>
          <p><b>Меш</b> — сетка из вершин и соединяющих их рёбер. В этой сцене каждый участок поверхности задан треугольником. Даже круглая башня собрана из плоских граней.</p>
          <label className="sg-check"><input type="checkbox" checked={edges} onChange={e=>update({edges:e.target.checked})}/>Показать рёбра</label>
          <p>Всего <b>{number(frame.total)}</b> треугольников. К камере лицевой стороной развёрнуто <b>{number(frame.triangles)}</b>. Поверни остров и последи за вторым числом.</p>
        </>}
        {mode==='raster'&&<>
          <h3>Какие клетки займёт парус?</h3>
          <p><b>Растеризация</b> определяет, какие клетки экрана покрывает треугольник. Здесь достаточно, чтобы внутрь попал центр клетки. Уменьши разрешение и посмотри на край паруса.</p>
          <div className="sg-choices" role="group" aria-label="Разрешение кадра">
            {[64,112,320].map(n=><button key={n} onClick={()=>update({resolution:n})} aria-pressed={resolution===n}>{n} × {n*5/8}</button>)}
          </div>
          <p>Каждое попадание в клетку даёт <b>фрагмент</b>. Всего фрагментов — <b>{number(frame.fragments)}</b>. Несколько из них могут попасть в одну клетку. Видимых пикселей сцены после проверки глубины — <b>{number(frame.pixels)}</b>.</p>
        </>}
        {mode==='light'&&<>
          <h3>Почему у стены два оттенка?</h3>
          <p><b>Шейдер</b> — программа для GPU. Пиксельный шейдер может взять исходный цвет стены и изменить его в зависимости от того, как стена повёрнута к солнцу.</p>
          <label className="sg-check"><input type="checkbox" checked={lit} onChange={e=>update({lit:e.target.checked})}/>Учитывать освещение</label>
          {lit?<Slider label="Направление на солнце" min={-180} max={180} value={sun} unit="°" change={sun=>update({sun})}/>:
            <p>Остались исходные цвета материалов. Белые грани слились, хотя форма башни и число треугольников не изменились.</p>}
        </>}
        <button className="textlink" onClick={()=>update({mode:next.id})}>{next.id==='camera'?'К началу':'Дальше · '+next.name}<ChevronRight size={16}/></button>
      </div>
    </div>
    <SceneDetails mode={mode}/>
  </section>
}

export function WaveLab(){
  const [water,change]=useState(5)
  return <details>
    <summary>Как один GPU выполняет много вычислений одновременно?</summary>
    <p>Пусть шейдер обрабатывает участок берега. Для каждой точки он запускает отдельный <b>поток</b> — один экземпляр программы со своими данными. Для воды нужно рассчитать блик, для травы — оттенок зелени. Выбор, какой участок программы выполнить, называют <b>ветвлением</b>.</p>
    <p>GPU объединяет потоки в группы, которые выполняют общую инструкцию над разными данными. В Direct3D такую группу называют <b>волной</b> (wave). Её размер зависит от устройства и шейдера. Рассмотрим упрощённый пример с восемью потоками.</p>
    <div className="sg-wave">
      <Slider label="Точек воды в группе" unit=" из 8" min={0} max={8} value={water} change={change}/>
      {['Вода','Трава'].map((name,row)=>{
        const Icon=row?Leaf:Waves
        const count=row?8-water:water
        return <div key={name} className="sg-waveLine" aria-label={name+', активных потоков '+count+' из 8'}>
          <strong>{name}</strong>
          {range(8).map(i=><span key={i} data-active={row?i>=water:i<water} aria-hidden="true">{(row?i>=water:i<water)?<Icon size={16}/>:'–'}</span>)}
          <b>{count}/8</b>
        </div>
      })}
    </div>
    <p aria-live="polite">{water===8||!water?
      'Все восемь потоков выполняют одну ветку. Теперь сдвинь ползунок на одно деление. Даже для одной точки другого материала понадобится вторая ветка.':
      'Здесь нужны обе ветки. Пока волна считает блики, потоки для травы не участвуют. Затем работают они, а потоки для воды ждут. Прочерк обозначает неактивный поток. Поставь 0 или 8 и сравни.'}</p>
    <p>Такое расхождение путей внутри волны называют <b>дивергенцией</b>. На GPU одновременно могут выполняться и другие волны. По одной группе нельзя предсказать время всего кадра.</p>
  </details>
}

const rgbStyle=(rgb:number[])=>'rgb('+rgb.join(',')+')'
const address=(id:number,size:number)=>'('+(id%size)+', '+Math.floor(id/size)+')'
const initialPixel=screenSize*8+5

export function FilterLab(){
  const [linear,setLinear]=useState(true),[index,pick]=useState(initialPixel)
  const image=useMemo(()=>range(screenSize**2).map(i=>sampleColor(i,linear)),[linear])
  const {u,v,rgb,samples}=image[index]
  function move(e:KeyboardEvent<HTMLButtonElement>){
    const x=index%screenSize,y=Math.floor(index/screenSize)
    const dest={ArrowLeft:x>0?index-1:index,ArrowRight:x<screenSize-1?index+1:index,ArrowUp:y>0?index-screenSize:index,ArrowDown:y<screenSize-1?index+screenSize:index}
    if(!Object.hasOwn(dest,e.key))return
    e.preventDefault()
    const next=dest[e.key as keyof typeof dest]
    pick(next)
    const target=e.currentTarget.parentElement!.children[next] as HTMLButtonElement
    target.focus()
  }
  return <section className="card sg-part">
    <h2><Palette/>Как шейдер выбирает цвет пикселя?</h2>
    <p>Пусть на стене висит мозаика. Её рисунок хранится в памяти как <b>текстура</b> — таблица цветов. Одна ячейка текстуры называется <b>текселем</b>. На экране у нас 20 × 20 пикселей, а в рисунке всего 4 × 4 текселя. Как растянуть его на всю стену?</p>
    <div className="sg-row">
      <div className="sg-choices" role="group" aria-label="Фильтрация текстуры">
        {['Ближайший тексель','Билинейная'].map((name,i)=><button key={i} aria-pressed={linear===!!i} onClick={()=>setLinear(!!i)}>{name}</button>)}
      </div>
      <Reset reset={()=>{pick(initialPixel);setLinear(true)}}/>
    </div>
    <div className="sg-sampling">
      <div>
        <h3>Текстура · 4 × 4</h3>
        <div className="sg-texels" style={{gridTemplateColumns:'repeat('+textureSize+',1fr)'}} aria-hidden="true">
          {mosaic.map((color,id)=>{
            const s=samples.find(sample=>sample.id===id)
            return <div key={id} style={{background:rgbStyle(channels(color))}}>{s&&<span>{Math.round(s.weight*100)}%</span>}</div>
          })}
        </div>
        <p>Доля каждого текселя в цвете</p>
      </div>
      <div>
        <h3>На экране · 20 × 20</h3>
        <div className="sg-samples" role="group" aria-label="Выбери пиксель мозаики" style={{gridTemplateColumns:'repeat('+screenSize+',1fr)'}}>
          {image.map((sample,i)=><button key={i} tabIndex={i===index?0:-1} aria-pressed={i===index} aria-label={'Мозаика, пиксель '+address(i,screenSize)}
            style={{background:rgbStyle(sample.rgb)}} onClick={()=>pick(i)} onKeyDown={move}/>)}
        </div>
        <p>Выбери точку мышью или стрелками</p>
      </div>
      <div className="sg-recipe" aria-live="polite">
        <h3>Пиксель {address(index,screenSize)}</h3>
        <p><b>U = {number(u)} · V = {number(v)}</b></p>
        <p>{!linear?'Берём цвет текселя, центр которого ближе всего. В соседних пикселях это может быть один и тот же тексель. На границах видны резкие переходы.':
          samples.length===1?'Весь цвет даёт один тексель. Выбери точку ближе к границе цветов, чтобы увидеть смешивание.':
          'Смешиваем цвета соседних текселей. Чем ближе центр текселя к точке выборки по обеим осям, тем больше его вклад.'}</p>
        <strong><i style={{background:rgbStyle(rgb)}}/>RGB ({rgb.join(', ')})</strong>
        <span className="sg-contributions">Доли текселей по координатам (столбец, строка) с нуля. {samples.map(s=>address(s.id,textureSize)+' — '+Math.round(s.weight*100)+'%').join(' · ')}</span>
      </div>
    </div>
    <p><b>UV</b> — адрес точки на текстуре. Здесь U растёт от 0 слева до 1 справа, V — от 0 сверху до 1 снизу. Выделенный пиксель берёт цвет на {number(u*100)}% ширины и {number(v*100)}% высоты. Переключи фильтр, оставив точку на месте.</p>
    <details>
      <summary>Откуда взялись UV, проценты и три числа RGB?</summary>
      <p>Вершинам квадрата задают адреса углов рисунка. Внутри треугольника GPU вычисляет промежуточные значения по адресам вершин. Это <b>интерполяция</b>. Здесь стена параллельна экрану. Нумерация начинается с нуля, а цвет берём в центре клетки, поэтому прибавляем половину пикселя.</p>
      <p>U = ({index%screenSize} + 0,5) / 20 = {number(u)}. V = ({Math.floor(index/screenSize)} + 0,5) / 20 = {number(v)}.</p>
      <p><b>Сэмплер</b> задаёт правила чтения текстуры. При билинейной фильтрации берём до четырёх соседей, смешиваем левый и правый цвета в каждой строке, затем верхний и нижний результаты. Например, на полпути по обеим осям у каждого текселя будет по 25%. На краю здесь повторяется крайний тексель.</p>
      <p><b>RGB</b> — количество красного, зелёного и синего в цвете. В нашей модели каждый канал меняется от 0 до 255. Для выбранного пикселя берём красный канал каждого отмеченного текселя, умножаем на его долю и округляем сумму. С зелёным и синим поступаем так же.</p>
      <p><b>Красный канал</b> · {samples.map(s=>s.rgb[0]+' × '+number(s.weight)).join(' + ')} ≈ {rgb[0]}.</p>
    </details>
  </section>
}

export function BlendLab(){
  const [blue,setBlue]=useState(50),[orange,setOrange]=useState(50),[nearFirst,reverse]=useState(false)
  const {layers,background}=glassLayers(blue,orange,nearFirst)
  const [first,last]=layers
  const parts=[{name:'Фон',color:'#7295ae',share:background},...layers]
  return <section className="card sg-part">
    <div className="sg-row">
      <h2><Layers/>Что видно сквозь два цветных стекла?</h2>
      <Reset reset={()=>{setBlue(50);setOrange(50);reverse(false)}}/>
    </div>
    <p>Перед пейзажем стоят два стекла. Синее ближе к камере, оранжевое дальше. Белый кружок отмечает пиксель, где они перекрываются. Меняй непрозрачность каждого стекла и следи за долей каждого цвета.</p>
    <div className="sg-demo">
      <div className="sg-stage">
        <svg className="sg-glass" viewBox="0 0 160 90" role="img" aria-label={'Стёкла на фоне гор. '+first.name+' стекло нарисовано первым, '+last.name.toLowerCase()+' вторым.'}>
          <Landscape/>
          {layers.map(layer=><g key={layer.name} transform={`translate(${layer.x} ${layer.y})`}>
            <rect width="76" height="59" rx="1" fill={layer.color} fillOpacity={layer.opacity/100} stroke={layer.color} style={{strokeWidth:1}}/>
            <path d="M1 58V1H75M5 11L11 5M5 17L17 5" stroke="white" opacity=".8" fill="none" style={{strokeWidth:.65}}/>
          </g>)}
          <circle cx="80" cy="45" r="3" fill="none" stroke="#132446"/>
          <circle cx="80" cy="45" r="3" fill="none" stroke="white" style={{strokeWidth:1}}/>
        </svg>
        <div className="sg-sceneControls">
          <Slider label="Синее стекло" unit="%" min={0} max={100} value={blue} change={setBlue}/>
          <Slider label="Оранжевое стекло" unit="%" min={0} max={100} value={orange} change={setOrange}/>
        </div>
      </div>
      <div className="sg-explain">
        <h3>Порядок рисования</h3>
        <div className="sg-choices" role="group" aria-label="Порядок рисования стёкол">
          <button aria-pressed={!nearFirst} onClick={()=>reverse(false)}>Сначала дальнее</button>
          <button aria-pressed={nearFirst} onClick={()=>reverse(true)}>Сначала ближнее</button>
        </div>
        <div className="sg-recipe" aria-live="polite">
          <h3>Цвет в точке пересечения</h3>
          <div className="sg-mix" aria-hidden="true">
            {parts.map(p=><i key={p.name} style={{width:p.share+'%',background:p.color}}/>)}
          </div>
          {parts.map(p=><div className="sg-share" key={p.name}>
            <i style={{background:p.color}}/>{p.name}{p.name!=='Фон'&&' стекло'}<b>{number(p.share)}%</b>
          </div>)}
        </div>
        <p>{!blue||!orange?'Хотя бы одно стекло полностью прозрачно. Порядок больше не влияет на цвет. Рамки оставлены для ориентира.':
          nearFirst?'Оранжевое стекло нарисовано последним. Теперь оно выглядит ближе синего, хотя стёкла остались на месте.':
          'Синее стекло нарисовано последним и сохраняет всю свою долю. Поменяй порядок и сравни цвет в кружке.'}</p>
      </div>
    </div>
    <div className="sg-hint"><p><b>Альфа (α)</b> задаёт непрозрачность. Последнее стекло даёт {last.opacity}% итогового цвета. От прежней картинки остаётся {100-last.opacity}%. Поэтому доля первого стекла равна {first.opacity}% × {number((100-last.opacity)/100)} = <b>{number(first.share)}%</b>.</p></div>
    <details>
      <summary>Зачем при смешивании цветов нужна глубина?</summary>
      <p>Сначала GPU рисует непрозрачный пейзаж и записывает его глубину. Если поставить перед стеклом стену, проверка глубины не даст стеклу закрасить стену. Там, где обе поверхности стекла видны, их цвета нужно смешать с фоном.</p>
      <p>Для такого смешивания обычно рисуют прозрачные поверхности от дальних к ближним. Проверку глубины оставляют включённой, а запись глубины отключают. Если первым нарисовать ближнее стекло и записать его глубину, дальнее может совсем исчезнуть. В этом опыте запись отключена, поэтому при смене порядка можно увидеть вклад обоих слоёв.</p>
    </details>
  </section>
}

export function TimingLab(){
  const [cpu,setCpu]=useState(6),[gpu,setGpu]=useState(12),[overlap,allow]=useState(true)
  const {frames,interval,fps,total}=schedule(cpu,gpu,overlap)
  const percent=(ms:number)=>100*ms/total+'%'
  return <section className="card sg-part">
    <div className="sg-row">
      <h2><Clock3/>Сколько кадров успеет нарисовать одна видеокарта?</h2>
      <Reset reset={()=>{setCpu(6);setGpu(12);allow(true)}}/>
    </div>
    <p>Для каждого кадра CPU сначала готовит команды, затем GPU их выполняет. Переключи режим работы и посмотри на <b>кадр 2</b>. Процессор может начать его подготовку, пока видеокарта ещё рисует кадр 1.</p>
    <div className="sg-timing">
      <div className="sg-timeSettings">
        <Slider label="Подготовка на CPU" min={2} max={24} unit=" мс" value={cpu} change={setCpu}/>
        <Slider label="Рисование на GPU" min={2} max={24} unit=" мс" value={gpu} change={setGpu}/>
        <label className="sg-check"><input type="checkbox" checked={overlap} onChange={e=>allow(e.target.checked)}/>Параллельная работа</label>
      </div>
      <div className="sg-chart">
        <div className="sg-lanes">
          <span/><div className="sg-ticks">{range(5).map(i=><span key={i}>{number(i*total/4)}{i===4?' мс':''}</span>)}</div>
          {['CPU','GPU'].map((name,row)=><div className="sg-lane" key={name}>
            <b>{name}</b>
            <div>{frames.map(({start,draw},i)=>{
              const from=row?draw:start,ms=row?gpu:cpu
              const title=name+' · Кадр '+(i+1)+' · '+from+'–'+(from+ms)+' мс'
              return <span key={i} aria-label={title} title={title} style={{left:percent(from),width:percent(ms)}}>{i+1}</span>
            })}</div>
          </div>)}
        </div>
        <p>Цифра на полосе — номер кадра. Светлый промежуток означает ожидание. Шкала показывает время до готовности четырёх кадров.</p>
      </div>
    </div>
    <div className="sg-rate" aria-live="polite">
      <div><span>Первый кадр</span><strong>{cpu+gpu} мс</strong></div>
      <div><span>Между готовыми кадрами</span><strong>{interval} мс</strong></div>
      <div><span>Темп рендера</span><strong>≈ {number(Math.round(fps))} FPS</strong></div>
      <div className={fps>=60?'sg-ok':'sg-over'}>{fps>=60&&<Check size={17}/>}{fps>=60?'Успеваем к 60 FPS':'Медленнее 60 FPS'}</div>
    </div>
    <p><b>FPS</b> (frames per second) — число кадров за секунду. В секунде 1 000 миллисекунд, поэтому для 60 FPS нужно выдавать по кадру каждые 16,7 мс. Здесь <span className="sg-calculation">1 000 / {interval} ≈ {Math.round(fps)} FPS</span>. Это расчёт для выбранной длительности этапов без ограничений монитора.</p>
    <div className="sg-hint"><p>{!overlap?'Сейчас каждый кадр ждёт завершения предыдущего. Времена складываются. Включи параллельную работу и сравни первый кадр с интервалом между соседними.':
      cpu===gpu?'Времена равны. Попробуй ускорить только один этап. Пока второй занимает столько же времени, частота кадров не вырастет.':
      cpu>gpu?'Темп задаёт CPU. Посмотри на пробелы в строке GPU. Даже если снизить разрешение и ускорить видеокарту, она всё равно будет ждать команды.':
      'Темп задаёт GPU. Уменьши время подготовки на CPU и проверь, что изменится. Первый кадр будет готов раньше, а промежуток между готовыми кадрами останется прежним.'}</p></div>
    <details>
      <summary>Почему время первого кадра и интервал отличаются? При чём здесь fence?</summary>
      <p><b>Задержка</b> одного кадра здесь отсчитывается от начала его подготовки до конца рисования. Для первого кадра получаем {cpu} + {gpu} = {cpu+gpu} мс. Для следующих кадров к этому может прибавиться ожидание в очереди. Настоящая задержка от нажатия кнопки до картинки зависит ещё и от ввода и показа на мониторе.</p>
      <p>При одновременной работе над разными кадрами темп определяет более долгий этап. Его называют <b>узким местом</b>. В модели длительности постоянны. В игре время меняется, например когда в кадр попадает больше объектов или много прозрачных поверхностей.</p>
      <p>Здесь два набора данных для команд. Когда CPU собирается записать данные кадра 3 поверх кадра 1, ему нужно знать, что GPU закончил читать первый набор. <b>Fence</b> — счётчик завершения работы. Очередь GPU по команде выставляет нужную отметку после выполнения предыдущих команд. Если отметки ещё нет, процессор ждёт или занимается другой работой.</p>
    </details>
  </section>
}
