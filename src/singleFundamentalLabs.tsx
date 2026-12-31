import {useState,type KeyboardEvent} from 'react'
import {ArrowRight,Camera,Grid2x2,Palette,RotateCcw} from 'lucide-react'
import {camera,divisions,gridHeight,gridWidth,projectSign,sailEdge,sailPixel,skyColor,sailColor,vertexColors,vertexSample,type Samples} from './singleFundamentals'
import './singleFundamentalLabs.css'

const fmt=(n:number,digits=1)=>n.toLocaleString('ru-RU',{maximumFractionDigits:digits})
const color=(values:readonly number[])=>'rgb('+values.join(',')+')'
const indices=(n:number)=>Array.from({length:n},(_,i)=>i)
function Reset({reset}:{reset:()=>void}){
  return <button className="textlink" onClick={reset}><RotateCcw size={15}/>Сбросить</button>
}

const firstView={x:1,z:4,fov:90}
export function CameraLab(){
  const [{x,z,fov},set]=useState(firstView)
  const {slope,half,center,projected,left,visible,state,cutLeft,cutRight}=projectSign(x,z,fov)
  const {near,far,width,height}=camera
  const sx=180+16*x,sy=201-16*z
  const off=state==='depth'||state==='outside'
  return <section className="card sg-part sf-lab">
    <div className="sg-row"><h2><Camera/>Как камера видит мир?</h2><Reset reset={()=>set(firstView)}/></div>
    <p>Перед камерой стоит указатель шириной 2 м. Сравни вид сверху с кадром камеры. Подвинь указатель к краю и проверь, что останется на экране, когда его центр выйдет за границу.</p>
    <div className="sf-pair">
      <div>
        <h3>Вид сверху</h3>
        <svg viewBox="0 0 360 218" role="img" aria-label={'Указатель на расстоянии '+fmt(z)+' м по оси Z. Горизонтальный угол обзора '+fov+'°.'}>
          <path d={'M'+(180-16*slope)+' 185L'+(180-160*slope)+' 41h'+320*slope+'L'+(180+16*slope)+' 185Z'} fill="var(--soft)"/>
          <g stroke="var(--edge)" opacity=".55">
            {indices(21).map(i=><path key={i} d={'M'+(20+16*i)+' 9v192'}/>)}
            {indices(13).map(i=><path key={i} d={'M20 '+(9+16*i)+'h320'}/>)}
          </g>
          <path d={'M'+(180-160*slope)+' 41L180 201L'+(180+160*slope)+' 41Z'} stroke="var(--blue)" fill="none"/>
          <path d={'M'+(180-16*slope)+' 185h'+32*slope} stroke="var(--blue)"/>
          <path d="M180 41V201" stroke="var(--blue)" strokeDasharray="4 4"/>
          <path d={'M180 201L'+sx+' '+sy} stroke="#e88a17" strokeDasharray="4 3"/>
          <path d={'M'+(sx-16)+' '+sy+'h32'} stroke="#ed8522" strokeLinecap="round" style={{strokeWidth:6}}/>
          <circle cx={sx} cy={sy} r="3.3" fill="white" stroke="#984a0b"/>
          <g fill="var(--body)" fontSize="14">
            <text x="20" y="34">10 м</text><text x="20" y="202">0 м</text><text x="198" y="209">Камера</text>
          </g>
          <path d="M180 192l-9 12h18Z" fill="var(--blue)"/>
          <rect x="171" y="202" width="18" height="9" rx="3" fill="var(--blue)"/>
        </svg>
        <span>{state==='depth'?'За дальней границей обзора':'Ширина поля зрения на этой глубине · '+fmt(2*half,2)+' м'}</span>
      </div>
      <ArrowRight aria-hidden="true"/>
      <div>
        <h3>Экран · {width} × {height}</h3>
        <svg viewBox="0 0 800 450" role="img" aria-label={'В кадре видно '+fmt(visible)+' пикс. по ширине указателя'}>
          <rect width="800" height="450" fill="#9ad9ff"/>
          <path d="M0 225V160L95 92L219 202L296 140L384 213L527 111L587 169L720 86L800 168V225Z" fill="#5792c8"/>
          <path d="M0 214L118 179L269 223L455 186L555 215L676 168L800 196V260H0Z" fill="#298e80"/>
          <rect y="225" width="800" height="225" fill="#86cf79"/>
          <path d="M0 307L289 225H335L160 450H0ZM800 319L500 225H471L607 450H800Z" fill="#71bc70"/>
          <g stroke="#ffffff85">
            {indices(9).map(i=><path key={i} d={'M'+(i*100)+' 0v450'}/>)}
            <path d="M0 225H800M400 0V450" strokeDasharray="7 7" style={{strokeWidth:3}}/>
          </g>
          {!off&&<g transform={'translate('+left+' 225) scale('+projected/200+')'}>
            <rect x="94" width="12" height="175" fill="#795131"/>
            <rect y="-40" width="200" height="80" rx="9" fill="#af5610"/>
            <rect x="3" y="-37" width="194" height="73" rx="7" fill="#ff951e" stroke="#fff4c4" style={{strokeWidth:3}}/>
            <path d="M46 -8H128V-25L163 0L128 25V8H46Z" fill="#fff9de"/>
          </g>}
          <g stroke="#ffb430" style={{strokeWidth:8}}>
            {cutLeft&&<path d="M4 0v450"/>}
            {cutRight&&<path d="M796 0v450"/>}
          </g>
        </svg>
        <span>{off?'Указатель вне кадра':'Видимая ширина · '+fmt(visible)+' пикс.'}</span>
      </div>
    </div>
    <div className="sf-controls">
      <label>Смещение X <b>{fmt(x)} м</b><input type="range" min={-5} max={5} step={.5} value={x} onChange={e=>set({x:+e.target.value,z,fov})}/></label>
      <label>Расстояние Z <b>{fmt(z)} м</b><input type="range" min={2} max={12} step={.5} value={z} onChange={e=>set({x,z:+e.target.value,fov})}/></label>
      <label>Угол обзора <b>{fov}°</b><input type="range" min={45} max={90} step={5} value={fov} onChange={e=>set({x,z,fov:+e.target.value})}/></label>
    </div>
    <div className="sg-hint"><p aria-live="polite">
      {state==='depth'?<><b>Дальше {far} м.</b> В этом опыте мы ограничили дальность. Даже предмет прямо по центру не попадёт в кадр.</>:
        state==='outside'?<><b>За боковой границей.</b> Вся табличка вышла из поля зрения. Расширь угол обзора или сдвинь её к центру.</>:
        state==='partial'?<><b>{cutLeft&&cutRight?'Оба края обрезаны.':cutLeft?'Левый край обрезан.':'Правый край обрезан.'}</b> Из {fmt(projected)} пикс. ширины видны {fmt(visible)}. Графический конвейер отсекает часть геометрии за границей кадра.</>:
        <><b>Табличка видна целиком.</b> Её центр находится в {fmt(center)} пикс. от левого края. Поставь X = 0 и сравни ширину при Z = 4 м и Z = 8 м. При удвоении расстояния ширина на экране уменьшится вдвое.</>}
    </p></div>
    <details>
      <summary>Как перейти от метров к пикселям?</summary>
      <p>Камера в начале координат смотрит вдоль оси Z. X растёт вправо. Между ближней ({near} м) и дальней ({far} м) границами находится видимая часть сектора. Для наглядности показано только горизонтальное сечение.</p>
      <p>Половина ширины обзора на расстоянии Z равна Z × tan(угол / 2). Сейчас это {fmt(z)} × tan({fmt(fov/2)}°) ≈ {fmt(half,2)} м. Делим X на эту величину. В нормализованных координатах −1 означает левую границу, 0 — центр, +1 — правую.</p>
      <p>Область вывода (viewport) переводит эти координаты в экранные. Центр таблички проецируется в X = (1 + {fmt(x)} / {fmt(half,2)}) × 400 ≈ {fmt(center)} пикс. Это непрерывная координата до округления и отсечения. Ширина в пикселях равна 800 × 2 / {fmt(2*half,2)} ≈ {fmt(projected)}.</p>
    </details>
  </section>
}

type GridProps={x:number,y:number,shift:number,pick:(xy:[number,number])=>void,count:Samples}
function EdgeGrid({x,y,shift,pick,count}:GridProps){
  const [w,h]=[gridWidth,gridHeight]
  const pixel=sailPixel(x,y,shift,count)
  const top=sailEdge(y,shift)-x,bottom=sailEdge(y+1,shift)-x
  const label=count===1?'Без сглаживания':'MSAA 4×'
  return <div className="sf-grid">
    <h3>{label}</h3>
    <button aria-label={label+'. Выбери пиксель мышью или стрелками. Сейчас ('+x+', '+y+'). Попаданий '+pixel.covered+' из '+count}
      onClick={e=>{
        if(!e.detail)return
        const rect=e.currentTarget.getBoundingClientRect()
        const col=Math.floor((e.clientX-rect.left)*w/rect.width),row=Math.floor((e.clientY-rect.top)*h/rect.height)
        if(col>=0&&col<w&&row>=0&&row<h)pick([col,row])
      }} onKeyDown={e=>{
        const target=({ArrowUp:[x,y-1],ArrowDown:[x,y+1],ArrowLeft:[x-1,y],ArrowRight:[x+1,y]} as Record<string,[number,number]>)[e.key]
        if(!target)return
        e.preventDefault()
        if(target[0]>=0&&target[0]<w&&target[1]>=0&&target[1]<h)pick(target)
      }}>
      <svg viewBox={'0 0 '+w+' '+h} aria-hidden="true">
        <g shapeRendering="crispEdges">
          {indices(w*h).map(n=><rect key={n} x={n%w} y={Math.floor(n/w)} width="1" height="1" fill={color(sailPixel(n%w,Math.floor(n/w),shift,count).rgb)}/>)}
        </g>
        <g stroke="#143154" opacity=".19" style={{strokeWidth:.025}}>
          {indices(w).map(n=><path key={n} d={'M'+n+' 0v'+h}/>)}
          {indices(h).map(n=><path key={n} d={'M0 '+n+'h'+w}/>)}
        </g>
        <rect x={x+.05} y={y+.05} width=".9" height=".9" fill="none" stroke="#142c4d" style={{strokeWidth:.12}}/>
        <rect x={x+.14} y={y+.14} width=".72" height=".72" fill="none" stroke="#fff" style={{strokeWidth:.07}}/>
      </svg>
    </button>
    <div className="sf-zoom">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <rect width="100" height="100" fill={color(skyColor)}/>
        <polygon points={'0,0 '+top*100+',0 '+bottom*100+',100 0,100'} fill={color(sailColor)}/>
        {pixel.points.map(({u,v,hit},n)=><circle key={n} cx={100*u} cy={100*v} r="6" fill={hit?'#173051':'white'} stroke="#173051"/>)}
      </svg>
      <ArrowRight size={20}/><i style={{background:color(pixel.rgb)}}/>
      <span>{pixel.covered} из {count} · <b>{100*pixel.fraction}% паруса</b> R = {pixel.rgb[0]}</span>
    </div>
  </div>
}

export function SampleLab(){
  const [[x,y],pick]=useState([6,4]),[offset,move]=useState(0)
  const shift=offset/100
  const single=sailPixel(x,y,shift,1),multi=sailPixel(x,y,shift,4)
  return <section className="card sg-part sf-lab">
    <div className="sg-row"><h2><Grid2x2/>Как сгладить край паруса?</h2><Reset reset={()=>{pick([6,4]);move(0)}}/></div>
    <p>Парус кремовый, небо синее. На обеих сетках одна и та же граница. Выбери клетку у края. Под каждой картинкой видно, где видеокарта проверяет покрытие и какой цвет в итоге получит пиксель.</p>
    <div className="sf-samples">
      {([1,4] as const).map(count=><EdgeGrid key={count} {...{count,x,y,shift,pick}}/>)}
    </div>
    <label className="sf-shift">Сдвиг края <b>{fmt(shift,2)} пикс.</b>
      <input type="range" min={-75} max={75} step={5} value={offset} onChange={e=>move(+e.target.value)} aria-valuetext={fmt(shift,2)+' пикселя'}/>
    </label>
    <div className="sg-hint"><p aria-live="polite">
      <b>Пиксель ({x}, {y}).</b> Центр попал {single.covered?'на парус':'на небо'}. {multi.covered===0||multi.covered===4?
        'Все четыре пробы дали один цвет. Выбери клетку ближе к границе.':
        'При четырёх пробах берём '+100*multi.fraction+'% цвета паруса и '+(100-100*multi.fraction)+'% цвета неба. Промежуточный оттенок смягчает ступеньку.'}
    </p></div>
    {multi.covered===3?<p><b>Получилось! Три пробы из четырёх попали на парус.</b> Для красного канала R берём три значения паруса и одно неба. После округления (3 × {sailColor[0]} + {skyColor[0]}) / 4 ≈ {multi.rgb[0]}.</p>:
      <p><b>Попробуй получить 75% паруса.</b> Нажми «Сбросить» и двигай край вправо. Тёмные точки лежат на парусе, белые — на небе. Сколько точек должно потемнеть?</p>}
    <details>
      <summary>Чем отличаются MSAA, SSAA и объединение проб?</summary>
      <p>При MSAA видеокарта проверяет покрытие и глубину в нескольких местах пикселя. В обычном режиме она может один раз вычислить цвет для треугольника в этом пикселе и использовать его для всех покрытых проб. Внутри сплошной поверхности мелкий узор текстуры при этом может по-прежнему мерцать.</p>
      <p>При SSAA сцену рисуют с повышенным разрешением и затем уменьшают. Если по каждой оси взять вдвое больше пикселей, цветов нужно вычислить вчетверо больше.</p>
      <p>В этом опыте мы усредняем четыре значения (resolve). Доли оценивают покрытие по точкам. Они могут отличаться от точной площади. Для ясности используем постоянные оттенки без преобразования цветового пространства. Реальное расположение проб зависит от режима и оборудования.</p>
    </details>
  </section>
}

const lattice=indices(divisions+1).flatMap(i=>indices(divisions-i+1).map(j=>({i,j})))
const presets=[['Центр',4,4],['Середина AB',6,6],['Ближе к C',1,1]] as const

export function VertexLab(){
  const [[i,j],pick]=useState([4,4])
  const [distance,depth]=useState(1)
  const point=vertexSample(i,j,distance)
  const {k,rgb,weights}=point
  function move(e:KeyboardEvent<HTMLButtonElement>){
    const target=({ArrowUp:[i+1,j],ArrowDown:[i-1,j],ArrowLeft:[i,j+1],ArrowRight:[i,j-1]} as Record<string,[number,number]>)[e.key]
    if(!target)return
    e.preventDefault()
    if(e.key==='ArrowUp'&&!k)target[1]--
    if(e.key==='ArrowLeft'&&!k)target[0]--
    if(e.key==='ArrowRight'&&!j)target[0]--
    if(target.every(n=>n>=0)&&target[0]+target[1]<=divisions)pick(target)
  }
  return <section className="card sg-part sf-lab">
    <div className="sg-row"><h2><Palette/>Откуда берётся цвет внутри треугольника?</h2><Reset reset={()=>{pick([4,4]);depth(1)}}/></div>
    <p>Мы задали цвета только в трёх вершинах. Внутри треугольника видеокарта получает промежуточные значения. Это называется интерполяцией. Выбери точку мышью или стрелками и посмотри на вклад каждого угла.</p>
    <div className="sf-vertices">
      <div>
        <button className="sf-triangle" aria-label={'Точка в треугольнике. Доли A, B и C в процентах — '+weights.map(w=>fmt(w*100)).join(', ')+'. Перемещай стрелками.'}
          onKeyDown={move} onClick={e=>{
            if(!e.detail)return
            const r=e.currentTarget.getBoundingClientRect()
            const x=100*(e.clientX-r.left)/r.width,y=100*(e.clientY-r.top)/r.height
            const score=(p:typeof point)=>Math.hypot(p.x-x,(p.y-y)*r.height/r.width)
            const nearest=lattice.map(p=>vertexSample(p.i,p.j,distance)).reduce((a,b)=>score(a)<score(b)?a:b)
            pick([nearest.i,nearest.j])
          }}>
          {lattice.map(p=>{
            const sample=vertexSample(p.i,p.j,distance)
            return <i key={p.i+'-'+p.j} data-current={i===p.i&&j===p.j} style={{left:sample.x+'%',top:sample.y+'%',background:color(sample.rgb)}}/>
          })}
          <span>A</span><span>B</span><span>C</span>
        </button>
      </div>
      <div className="sf-values">
        <h3>Вклад вершин</h3>
        {weights.map((w,n)=><div className="sf-component" key={n}>
          <b>{'ABC'[n]}</b><span><i style={{width:100*w+'%',background:color(vertexColors[n])}}/></span>
          <strong>{fmt(w*100)}%</strong>
        </div>)}
        <div className="sf-rgb" aria-live="polite"><i style={{background:color(rgb)}}/><span>Цвет точки<b>RGB ({rgb.join(', ')})</b></span></div>
        <div className="sg-choices" role="group" aria-label="Глубина вершины C">
          <button aria-pressed={distance===1} onClick={()=>depth(1)}>Одна глубина</button>
          <button aria-pressed={distance===2} onClick={()=>depth(2)}>C вдвое дальше</button>
        </div>
      </div>
    </div>
    <div className="sf-presets" role="group" aria-label="Точки треугольника">
      {presets.map(([label,a,b])=><button key={label} className="secondary" aria-pressed={i===a&&j===b} onClick={()=>pick([a,b])}>{label}</button>)}
    </div>
    <div className="sg-hint"><p>{!k?<><b>На стороне AB вклад C равен нулю.</b> Измени расстояние до C и проверь, изменится ли цвет на этой стороне.</>:
      distance===1?<><b>Каждая точка — своя смесь.</b> Выбери центр. При одинаковой глубине трёх вершин на каждую приходится треть цвета. Теперь отодвинь C.</>:
      <><b>Поправка на перспективу.</b> Мы отодвинули C вдоль луча камеры. Её положение на экране сохранилось. В центре треугольника вклад C теперь 20%, а на A и B приходится по 40%.</>}</p></div>
    <details>
      <summary>Как посчитать оттенок вручную?</summary>
      <p>Положение точки на плоскости задают три доли, или барицентрические координаты. На этой сетке они равны {i}/12, {j}/12 и {k}/12. Сумма равна единице. У самой вершины её доля равна 1, а на противоположной стороне — 0.</p>
      <p>Для поправки на перспективу каждую долю делим на её координату W после проекции, а затем все три результата делим на их сумму. В этой модели W совпадает с расстоянием вдоль взгляда. У A и B оно равно 1, у C — {distance}.</p>
      <p>Для красного канала умножаем {vertexColors.map(c=>c[0]).join(', ')} на соответствующие доли и складываем. После округления получается {rgb[0]}. Так же вычисляем зелёный и синий каналы. Здесь используем условные числа от 0 до 255 без преобразования цветового пространства. Похожим способом можно получить координаты текстуры.</p>
    </details>
  </section>
}
