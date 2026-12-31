import {useState} from 'react'
import {ArrowRight,Clock3} from 'lucide-react'
import {Choices,Diagram,LessonView,type LessonProps,type LessonFrame} from './lessonView'
import {excerpt} from './traceSteps'
import {viewExample} from './lessonModels'
import {frameReadings} from './architectureScene'
import {snippet} from './renderSnippet'

export const frameTitles=['Публикация','Границы','Видимость','Проходы','Present']
export const passes=['Тени','Нормали','SSAO','Основной проход','Вывод']

function Fence({done}:{done:boolean}){
  return <Diagram label="Очередь GPU">
    <path d="M25 67H185" stroke="#c0d4ef" strokeWidth="6"/>
    {[40,41,42].map((n,i)=><g key={n} transform={'translate('+(37+i*68)+' 67)'}>
      <circle r="20" fill={i<2||done?'#2371d8':'var(--diagram-cell)'}/>
      <text y="6" className={i<2||done?'lightLabel':'tileLabel'}>{n}</text>
    </g>)}
    <text x="105" y="23">Ждём fence 42</text>
    <text x="105" y="127">{done?'Готово · 42':'Готово · 41'}</text>
  </Diagram>
}

function Camera({cx}:{cx:number}){
  // Plan view: one world unit is 2.2 pixels and the camera is at (80, 119).
  const {visible}=viewExample(cx,false)
  return <Diagram label="Вид сверху · XZ">
    <path d="M80 119L1 40H159Z" fill="#d0e3ff" stroke="#618ed1" strokeDasharray="4 3"/>
    <path d="M80 119V28" stroke="#82a8dc" strokeDasharray="3 4"/>
    <path d="M72 118L80 106L88 118Z" fill="#184eaa"/>
    <rect x={80+(cx*16-8)*2.2} y={119-32*2.2} width="35.2" height="35.2" fill={visible?'#4bba9d99':'#ffb873aa'} stroke={visible?'#157659':'#bb6619'} strokeWidth="1.8"/>
    <text x="105" y="20">Поле зрения 90°</text>
    <text x="80" y="142">Камера</text>
  </Diagram>
}

function PreviewBlock({pass,occlusion=pass===2}:{pass:number,occlusion?:boolean}){
  const [top,left,right]=[
    ['#e1e9f3','#9eb1c8','#6f86a1'],['#80ef80','#f88080','#8480ff'],
    ['#fafcff','#e3e7ed','#c5ceda'],['#83d8a2','#cc946d','#96654a'],['#83d8a2','#cc946d','#96654a']
  ][pass]
  return <>
    <path d="M54 46L102 25L150 46L102 68Z" fill={top}/>
    <path d="M54 46L102 68V116L54 93Z" fill={left}/>
    <path d="M102 68L150 46V93L102 116Z" fill={right}/>
    {occlusion&&<path d="M54 93L102 116L150 93" fill="none" stroke="#142438" strokeWidth="12" opacity=".8" style={{filter:'blur(5px)'}}/>}
  </>
}

function BlockImage({occlusion}:{occlusion:boolean}){
  return <svg className="passImage" viewBox="22 10 160 130" aria-hidden="true">
    <path fill="#a0cfad" d="M22 84L102 64L182 84V140H22Z"/>
    <PreviewBlock pass={3} occlusion={occlusion}/>
  </svg>
}

function ShadowRay({blocked}:{blocked:boolean}){
  return <figure>
    <svg className="passImage" viewBox="0 0 160 130" aria-hidden="true">
      <path d="M0 100H160V130H0Z" fill="#87c998"/>
      <circle cx="23" cy="22" r="13" fill="#ffbe40" stroke="#dc8214" strokeWidth="2"/>
      <path d="M40 36L80 70" stroke="#ee9414" strokeWidth="4" strokeLinecap="round"/>
      {blocked&&<>
        <path d="M60 100V70H96V100" fill="#ba825e"/>
        <path d="M60 70H96" stroke="#419f68" strokeWidth="6"/>
        <path d="M96 100H131L138 108H96Z" fill="#36586b" opacity=".8"/>
        <circle cx="80" cy="70" r="4" fill="#ffbd34" stroke="#774403" strokeWidth="1.5"/>
      </>}
      <path d="M80 70L116 100" stroke={blocked?'#334761':'#ee9414'} strokeWidth="3" strokeDasharray={blocked?'5 4':undefined}/>
      <circle cx="116" cy="100" r="5" fill={blocked?'#172943':'#ffb616'} stroke="white" strokeWidth="2"/>
    </svg>
    <figcaption>{blocked?'Точка в тени':'Точка на свету'}<small>{blocked?'0,7 > 0,4':'0,7 = 0,7'}</small></figcaption>
  </figure>
}

function ShadowExplanation(){
  return <section className="passIntro" aria-label="Как возникает тень">
    <div>
      <h3>Доходит ли солнечный свет до земли?</h3>
      <p><strong>RecordShadow</strong> рисует сцену со стороны света. Карта теней хранит глубину первой поверхности на пути каждого луча. Чем меньше число, тем ближе поверхность к источнику.</p>
      <p>У точки на земле глубина 0,7. Поставим на пути луча блок с глубиной 0,4. В основном проходе шейдер сравнит эти числа и определит, что точка в тени.</p>
    </div>
    <div className="passComparison"><ShadowRay blocked={false}/><ShadowRay blocked/></div>
  </section>
}

function NormalExplanation(){
  return <section className="passIntro" aria-label="Что такое нормаль">
    <div>
      <h3>Куда смотрит грань блока?</h3>
      <p><strong>Нормаль</strong> — вектор, перпендикулярный поверхности. На рисунке это стрелка. Если солнце прямо над кубом, лучи падают на верхнюю грань и скользят вдоль стенок.</p>
      <p><strong>RecordNormals</strong> записывает направления граней и глубину со стороны камеры. На схеме зелёный обозначает верх, красный и синий — две боковые грани. Даже у блока из одного материала грани смотрят в разные стороны.</p>
    </div>
    <div className="passComparison">
      <figure><BlockImage occlusion={false}/><figcaption>Цвет блока</figcaption></figure>
      <figure>
        <svg className="passImage" viewBox="22 0 160 130" aria-hidden="true">
          <PreviewBlock pass={1}/>
          <g stroke="#102848" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none">
            <path d="M102 46V7M95 15L102 7L109 15"/>
            <path d="M78 80L35 100M39 89L35 100L47 103"/>
            <path d="M126 80L169 100M165 89L169 100L157 103"/>
          </g>
        </svg>
        <figcaption>Нормали граней</figcaption>
      </figure>
    </div>
  </section>
}

function SsaoExplanation(){
  return <section className="passIntro" aria-label="Что такое SSAO">
    <div>
      <h3>Почему у основания блока темнее?</h3>
      <p><strong>SSAO (Screen Space Ambient Occlusion)</strong> — способ имитировать мягкое затенение в углах и на стыках. Стенка блока закрывает часть неба, поэтому на землю рядом с ней попадает меньше рассеянного света.</p>
      <p>Чем темнее участок на карте SSAO, тем меньше фонового света он получает. Тени от солнца движок рассчитывает отдельно.</p>
    </div>
    <div className="passComparison">
      {['Без SSAO','С SSAO'].map((label,i)=><figure key={label}>
        <BlockImage occlusion={i===1}/>
        <figcaption>{label}</figcaption>
      </figure>)}
    </div>
  </section>
}

function PixelLight(){
  const [side,setSide]=useState(false),[shadow,setShadow]=useState(false),[corner,setCorner]=useState(false)
  const sun=side||shadow?0:80,ambient=corner?10:20
  const directReason=side?'Свет идёт вдоль стенки, поэтому даже без тени прямой вклад равен нулю.':shadow?'Блок заслоняет солнце.':'Солнце светит прямо на верхнюю грань.'
  return <div className="passPixel">
    <b>Пример одного пикселя</b>
    <p>Пусть солнце прямо сверху даёт 80 единиц света, а фон — 20. Для простоты у стыка SSAO оставляет половину фона.</p>
    <div role="group" aria-label="Условия освещения пикселя">
      <label><input type="checkbox" checked={side} onChange={e=>setSide(e.target.checked)}/>Боковая грань</label>
      <label><input type="checkbox" checked={shadow} onChange={e=>setShadow(e.target.checked)}/>В тени</label>
      <label><input type="checkbox" checked={corner} onChange={e=>setCorner(e.target.checked)}/>У стыка</label>
    </div>
    <div role="status">
      <span aria-hidden="true" style={{filter:'brightness('+(sun+ambient)+'%)'}}/>
      <div><b>Солнце {sun} + фон {ambient} = {sun+ambient}</b><br/>{directReason} {corner?'У стыка фон слабее.':''}</div>
    </div>
  </div>
}

function ColorPassExplanation({pass}:{pass:3|4}){
  const output=pass===4
  return <section className="passIntro" aria-label="Основной проход и вывод">
    <div>
      {output?<><h3>Вывод переносит кадр в буфер окна</h3>
        <p><strong>RecordOutput</strong> берёт из текстуры готовую картинку, которую нарисовал <strong>RecordMain</strong>. Поэтому при переключении цвета остаются прежними.</p>
        <p>Буфер окна хранит следующий кадр для показа. После отправки команд на GPU движок вызывает <strong>Present</strong>, чтобы показать этот кадр на экране.</p>
      </>:<><h3>Основной проход рисует мир в текстуру</h3>
        <p><strong>RecordMain</strong> рассчитывает цвет поверхности. По нормали шейдер определяет угол падения света, по карте теней проверяет, закрыта ли точка от солнца. SSAO ослабляет фоновый свет. Итоговый цвет попадает в текстуру сцены.</p>
        <p>В буфере окна нового кадра ещё нет. На следующем шаге <strong>RecordOutput</strong> перенесёт туда готовую картинку.</p>
      </>}
    </div>
    <div className="passComparison">
      <figure data-writing={!output}>
        <BlockImage occlusion/>
        <figcaption>Текстура сцены<small>{output?'Чтение':'Запись'}</small></figcaption>
      </figure>
      <ArrowRight className="passTransfer" size={20} aria-hidden="true" visibility={output?'visible':'hidden'}/>
      <figure data-writing={output}>
        {output?<BlockImage occlusion/>:<div className="passWaiting"><Clock3 aria-hidden="true"/></div>}
        <figcaption>Буфер окна<small>{output?'Запись':'Без изменений'}</small></figcaption>
      </figure>
    </div>
    {!output&&<PixelLight/>}
  </section>
}

export function PassExplanation({pass}:{pass:number}){
  if(pass===0)return <ShadowExplanation/>
  if(pass===1)return <NormalExplanation/>
  if(pass===2)return <SsaoExplanation/>
  if(pass===3||pass===4)return <ColorPassExplanation pass={pass}/>
}

export function FramePipeline(){
  return <details className="framePipeline">
    <summary>Весь кадр от подготовки сцены до Present</summary>
    <ol>
      <li><b>Подготовка на CPU</b><p>Движок обновляет мир и камеру, делает снимок сцены и выбирает набор ресурсов кадра. Если GPU ещё использует его, CPU ждёт отметку fence. Затем PrepareFrame отбирает объекты и готовит материалы, свет и параметры SSAO.</p></li>
      <li><b>Загрузка мешей</b><p>CollectMeshes собирает готовые меши. RecordUploads записывает команды загрузки, если есть новые данные. Движок публикует завершённые загрузки при обновлении сцены.</p></li>
      <li><b>Пять проходов RecordFrame</b><p>Карта теней идёт прямо в основной проход. Нормали и глубина с камеры идут в SSAO. Основной проход объединяет оба результата с материалами сцены, а вывод переносит изображение в буфер окна.</p></li>
      <li><b>Отправка и показ</b><p>В конце RecordFrame барьер переводит буфер в состояние PRESENT. CPU отправляет команды в очередь GPU, сохраняет отметку fence и вызывает Present. При повторном использовании ресурсов движок проверит эту отметку.</p></li>
    </ol>
  </details>
}

export function PassPreview({pass}:{pass:number}){
  return <Diagram label={['Карта глубины','Направления граней','Затенение у стыка','Текстура сцены','Буфер окна'][pass]}>
    <rect x="7" y="11" width="196" height="123" rx="8" fill={pass===2?'#fff':pass===0?'#577088':'#dcecff'} stroke={pass===4?'#234b84':'#adc7e9'} strokeWidth={pass===4?5:1}/>
    {pass>=2&&<path d="M11 92L111 66L199 85V129H11Z" fill={pass===2?'#edf1f8':'#a0cfad'}/>}
    {pass>=3&&<path d="M52 91L104 121L181 95L131 77Z" fill="#659e80"/>}
    <PreviewBlock pass={pass}/>
    {pass===4&&<path d="M105 136V145M76 146H134" stroke="#234b84" strokeWidth="5"/>}
  </Diagram>
}

const passNotes=[
  {
    title:'Что записывается в карту теней?',
    body:'Представь, что за спиной игрока стоит башня. Камера её не видит, а солнце освещает. Если отбросить башню при построении карты теней, на земле перед игроком пропадёт её тень.',
    result:'В примере показано одно сравнение глубин. Чтобы смягчить край тени, шейдер усредняет девять выборок вокруг точки.',
    code:[
      snippet('passes','Порядок вызовов',[410],'RecordShadow готовит карту для RecordMain. Следующий проход нормалей использует свою глубину, снятую с камеры игрока.','Pass::Shadows'),
      snippet('shadowPass','Карта теней',[307,308,309,310,312],'Если есть источник теней, рисуем непрозрачные объекты и поверхности с вырезами, например листву. Затем разрешаем шейдеру читать карту.'),
      snippet('pcf','Край тени',[130,138,140,141,144],'В основном проходе CalcShadowFactor берёт девять проб по сетке 3 × 3. Если шесть проб полностью освещены, а три полностью в тени, остаётся две трети прямого света этого источника.'),
      snippet('prepareFrame','До проходов',[255,260,263,265],'CPU делает снимок сцены, получает набор ресурсов, публикует готовые загрузки и подготавливает данные кадра.'),
      snippet('uploads','Загрузка',[277,286],'До RecordFrame движок собирает результаты построения мешей и записывает команды загрузки.')
    ]
  },{
    title:'Зачем нужны две карты с камеры?',
    body:'Глубина показывает, где находится видимая точка, а нормаль — куда обращена поверхность в этой точке. Для SSAO шейдер ищет препятствия со стороны, куда указывает нормаль. Так на ровной стенке соседние пиксели не затеняют друг друга.',
    result:'В основном проходе шейдер берёт нормаль блока из его геометрии. Отдельная карта нормалей влияет на цвет через SSAO.',
    code:[
      snippet('passes','Порядок вызовов',[412],'RecordNormals записывает две карты для ComputeSsao. Карта теней для этого не нужна.','Pass::Normals'),
      snippet('normalPass','Нормали и глубина',[330,331,336,341,342],'NormalMap хранит направления, NormalDepthMap — глубину со стороны камеры. Перед SSAO обе карты переходят в режим чтения.'),
      snippet('viewNormal','Направление',[65,70,71],'Шейдер приводит нормаль к единичной длине и переводит её в координаты камеры. Цвета на учебной схеме условные.')
    ]
  },{
    title:'Как ComputeSsao строит карту затенения?',
    body:'SSAO работает в экранном пространстве (Screen Space), поэтому учитывает только видимые в кадре поверхности. По глубине шейдер восстанавливает положение точки, а по нормали определяет, куда обращена поверхность. Затем он берёт 14 проб глубины вокруг точки, чтобы оценить, сколько света перекрывают соседние блоки.',
    result:'В основном проходе шейдер умножает фоновое освещение на значение из AmbientMap. Например, 1 сохраняет весь фоновый свет, а 0,5 оставляет половину.',
    code:[
      snippet('passes','Порядок вызовов',[414],'Число 3 в вызове ComputeSsao задаёт три пары проходов размытия, которые сглаживают шум на карте.','Pass::Ssao'),
      snippet('normalPass','Вход SSAO',[341,342],'SSAO читает нормали и глубину из предыдущего прохода.'),
      snippet('ssao','Доступ света',[182,184,189,191,194],'Чем сильнее соседние поверхности перекрывают свет, тем меньше итоговое значение.'),
      snippet('filtering','Размытие',[323,325,326],'В каждой паре один проход идёт по горизонтали, другой по вертикали.')
    ]
  },{
    title:'Как из геометрии получается цвет сцены?',
    body:'Сначала движок рисует небо, непрозрачные блоки и листву с вырезами. Затем добавляет снег, прозрачные поверхности, воду и осадки, если они есть в сцене. Все эти слои входят в RecordMain.',
    result:'В обычном режиме готовый цвет хранится в текстуре сцены. В режиме отладки движок может вывести вместо него карту теней или SSAO.',
    code:[
      snippet('passes','Порядок вызовов',[416],'RecordMain рисует мир в текстуру сцены. Буфер окна понадобится на следующем шаге.','Pass::Main'),
      snippet('sceneColor','Текстура сцены',[348,353,358],'Переменная color ссылается на targets_.ssaa. SetRenderTargets выбирает текстуру для записи и отдельный буфер глубины.'),
      snippet('sceneMaps','Карты света',[361,362,364,365],'ShadowMap и AmbientMap приходят из разных проходов. Одна карта нужна для прямого света, другая для фонового.'),
      snippet('layers','Слои',[366,367,368,369,370,371,376],'Небо и непрозрачные объекты рисуют до прозрачных. Снег и вода добавляются при наличии соответствующих данных.'),
      snippet('color','Освещение',[176,179,184,188,189,191],'Для блока SSAO ослабляет фон, а карта теней влияет на первый источник прямого света. В конце шейдер складывает оба вклада.'),
      snippet('finishColor','Конец прохода',[380,384,386],'После необязательного отладочного вида движок переводит текстуру цвета в режим чтения для RecordOutput.')
    ]
  },{
    title:'Как готовая картинка попадает в окно?',
    body:'RecordOutput выбирает текущий буфер окна (back buffer). GPU рисует один прямоугольник размером с окно и берёт цвета из текстуры сцены. Повторно рисовать каждый блок не нужно.',
    result:'PRESENT обозначает готовность буфера к показу. Вызов Present запрашивает показ этого буфера.',
    code:[
      snippet('passes','Порядок вызовов',[418,420,421],'После RecordOutput движок записывает переход буфера в состояние PRESENT. Сам вызов Present можно увидеть на вкладке «Показ кадра».','Pass::Output'),
      snippet('outputPass','Буфер окна',[392,399,402,403],'SetRenderTargets выбирает буфер окна для записи. В слот AmbientMap здесь передают текстуру сцены targets_.ssaa. Вызов quad_->Draw рисует прямоугольник с этой текстурой.'),
      snippet('submitFrame','Показ кадра',[292,294,295,297,300],'После RecordFrame движок отправляет команды в очередь GPU, сохраняет отметку fence для кадра и загрузок и запрашивает показ через Present.')
    ]
  }
]

export function passFrame(pass:number,pick:(i:number)=>void,link?:number):LessonFrame{
  return {
    ...passNotes[pass],
    figures:<><Diagram label="Порядок проходов">
      {passes.map((name,i)=><g key={name} transform={'translate(8 '+(4+i*30)+')'}>
        <rect width="194" height="26" rx="5" fill={i===pass?'#2364da':i<pass?'var(--diagram-highlight)':'var(--diagram-cell)'}/>
        <text x="97" y="19" className={i===pass?'lightLabel':''}>{i+1}. {name}</text>
      </g>)}
    </Diagram><PassPreview pass={pass}/></>,controls:<Choices label="Проход кадра" options={passes} value={pass} set={pick}/>,link
  }
}

export function FrameLesson({index,go,extended}:LessonProps){
  const [upload,setUpload]=useState(1),[position,move]=useState(1),[shadows,cast]=useState(true)
  const [pass,pick]=useState(2),[done,finish]=useState(false)
  const cx=[0,2,3][position],view=viewExample(cx,shadows)
  const {left,right,center,visible,inside,keep}=view
  const where=<Choices label="Положение чанка" options={['По центру','На краю','Снаружи']} value={position} set={move}/>
  const live=upload===1,ready=upload!==0
  const steps:LessonFrame[]=[
    {
      title:'Когда можно заменить старый меш?',
      body:'У чанка уже есть поверхность. Новая копия ждёт в очереди GPU. Номер fence отмечает, до какого задания дошла видеокарта. Когда копирование завершено, движок сверяет версию перед заменой.',
      figures:<><Fence done={ready}/><Diagram label="Поверхность чанка">
        {[0,1].map(i=><g key={i} transform={'translate('+(9+i*100)+' 0)'}>
          <rect y="34" width="91" height="64" rx="6" fill={i===+live?'var(--success-bg)':'var(--diagram-cell)'} stroke={i===+live?'#118263':'#93adca'}/>
          <path d="M10 80V52H30V66H50V41H80V80Z" fill={i===+live?'#239876':'#9db7d8'}/>
          {!i&&<rect x="49" y="40" width="32" height="18" fill={live?'var(--diagram-cell)':'var(--success-bg)'}/>}
          <text x="46" y="123">{i?'Новая':'Старая'}</text>
        </g>)}
      </Diagram></>,
      controls:<Choices label="Состояние загрузки" options={['Копирование','Готово','Устарело']} value={upload} set={setUpload}/>,
      result:['GPU ещё не дошёл до 42. Пока видна старая поверхность.','Копирование завершено и версия совпала. Новая поверхность заменяет старую.','После отправки блок изменился. Версия устарела, поэтому старая поверхность остаётся до следующей сборки.'][upload],
      code:[
        excerpt('Готовность и версия',19,317,325,!ready?[317]:live?[317,321,322]:[321,322,323,324],
          'IsFinish проверяет fence. Если слот исчез, его версия сменилась или stillCurrent вернула false, загрузку пропускают.',
          'IsFinish = '+ready,ready?'stillCurrent = '+live:'версия ещё не проверена'),
        excerpt('Замена',19,334,341,[335],'Только актуальная версия попадает в current. При пустом меше эта же операция убирает старую поверхность.',
          live?'current = новая':'строка 335 пропущена')
      ]
    },
    {
      title:'Зачем чанку ограничивающая коробка?',
      body:'Проверить весь чанк по одной коробке дешевле, чем проверять каждый блок. Центры 16 блоков идут от 0 до 15. До внешнего края с каждой стороны остаётся ещё половина блока.',
      figures:<><Diagram label="Границы по X">
        {Array.from({length:16},(_,i)=><rect key={i} x={17+i*11} y="55" width="10" height="37" fill="#abcdfb"/>)}
        <path d="M17 43V103M105 36V104M193 43V103" stroke="#155bbc" strokeWidth="2"/>
        <text x="105" y="25">Центр {center}</text>
        <text x="25" y="125">{left}</text><text x="183" y="125">{right}</text>
      </Diagram><Camera cx={cx}/></>,controls:where,link:6,
      result:'У чанка ('+cx+', 0, 1) центр по X равен 7,5 + '+16*cx+' = '+center+'. '+(inside?'Коробка внутри поля зрения.':visible?'Даже частичного пересечения достаточно.':'Коробка целиком за пределами обзора.'),
      code:[
        excerpt('Границы',12,13,20,[14,15,16,18,19],'Радиус равен половине стороны. Матрица world переносит коробку в мир. Intersects проверяет пересечение с объёмом обзора камеры.',
          'radius = 8','center = 7.5','Intersects = '+visible),
        excerpt('Камера',12,6,11,[8,9],'Объём обзора строится из матрицы проекции и переводится в мировые координаты. На схеме его горизонтальный срез.',
          'камера X = 7.5','камера Z = −0.5')
      ]
    },
    {
      title:'Почему объект вне кадра может остаться?',
      body:'Смотрим на чанк с уже готовым мешем. В основном проходе нужны объекты в поле зрения. Для карты теней могут понадобиться и другие объекты, если они отбрасывают тени и есть источник света.',
      figures:<><Camera cx={cx}/><Diagram label="Куда попадёт чанк">
        {['Основной','Тени'].map((name,i)=>{
          const on=i?shadows:visible
          return <g key={name} transform={'translate(10 '+(18+65*i)+')'}>
            <rect width="190" height="50" rx="7" fill={on?'var(--success-bg)':'var(--diagram-cell)'}/>
            <text x="78" y="31">{name}</text>
            <text x="160" y="31" className={on?'okLabel':'warnLabel'}>{on?'Да':'Нет'}</text>
          </g>
        })}
      </Diagram></>,
      controls:<>{where}<label className="gridOpt"><input type="checkbox" checked={shadows} onChange={ev=>cast(ev.target.checked)}/>Чанк отбрасывает тень</label></>,link:13,
      result:visible?(inside?'Чанк целиком в кадре. ':'Видна только часть чанка. ')+'Счётчик mainChunks увеличится на один.'+(shadows?' Чанк участвует и в проходе теней.':' В проход теней его не передадут.'):
        keep?'Чанк вне кадра. Сохраняем его для карты теней, mainChunks не меняется.':'Ни один проход не требует этот чанк. Движок пропускает его.',
      code:[
        excerpt('Отбор',7,62,69,!keep?[63,64]:visible?[63,65,67]:[63,64,65],'В примере есть источник теней. Только видимые чанки увеличивают mainChunks. Отдельно проверяется флаг castsShadow.',
          'inView = '+visible,'castsShadow = '+shadows,'mainChunks += '+Number(visible)),
        excerpt('Отрисовка',7,167,176,[172,173,174],'Вне прохода теней невидимые элементы пропускаются. Для карты теней требуется castsShadow.',
          keep?'добавлен в список':'отсеян до DrawLayer')
      ]
    },
    passFrame(pass,pick,9),
    {
      title:'Когда можно использовать буфер снова?',
      body:'После отправки команд приложение запоминает номер fence и вызывает Present для показа кадра. Когда очередь снова дойдёт до этого набора ресурсов, готовность проверят по номеру fence.',
      figures:<><Fence done={done}/><Diagram label="Повторное использование">
        <rect x="34" y="20" width="142" height="81" rx="7" fill={done?'var(--success-bg)':'var(--warning-bg)'} stroke={done?'#108260':'#d38427'}/>
        <text x="105" y="56">Кадр</text><text x="105" y="81" className="tileLabel">fence = 42</text>
        <text x="105" y="134" className={done?'okLabel':'warnLabel'}>{done?'Свободно':'Ожидание'}</text>
      </Diagram></>,
      controls:<Choices label="Момент проверки" options={['GPU занят','GPU завершил']} value={+done} set={n=>finish(!!n)}/>,link:13,
      result:done?'Номер 42 достигнут. Ожидание при повторном захвате этого набора не требуется.':'Для этого набора ещё выполняются команды. Acquire дождётся номера 42.',
      code:[
        excerpt('Отправка и показ',10,139,147,[140,141,143,146],'Один номер связывает ресурсы кадра и загрузки. Present вызывается после отправки команд.',
          'fence = 42'),
        excerpt('Повторный захват',21,13,24,done?[16,18,23]:[16,17,23],'MarkSubmitted сохраняет номер. Когда очередь снова дойдёт до этого слота, Acquire проверит IsFinish.',
          'IsFinish = '+done)
      ]
    }
  ]
  return <LessonView step={steps[index]} go={go} insight={extended?frameReadings(upload,view,shadows,pass,done)[index]:undefined}/>
}
