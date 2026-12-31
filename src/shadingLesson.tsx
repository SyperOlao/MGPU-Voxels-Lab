import {useState} from 'react'
import {Choices,Diagram,LessonSteps,Slider,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {range} from './model'
import {ambient,coverage,depths,filterAO,mappedNormal,nextMip,occlusion,outline,pcf,shade,snowThreshold,terrainUV,tint,treeBasis,visibility,waterPixel,type RGB} from './shadingModel'
import {Bars,grey,Matrix,num,pct,rgb,snippet,Swatch} from './renderView'

const blue='#bad9ff',green='#a0e7ce',sand='#ffd4a9'
const tiles=range(16*12)
const noise=tiles.map(i=>snowThreshold(i%16/4,Math.floor(i/16)/4))
const names=['Видимость','Тени','SSAO','Фильтр','Свет','UV и сетка','Листва','Снег','Вода и небо','Вывод','Mip-уровни','Карта нормалей','Спрайты']
const baseMip=range(16*16).map(i=>i%16<Math.floor(i/16)?1:(i+Math.floor(i/16))%2)
const mips=[baseMip]
for(let w=16;w>=2;w/=2)mips.push(nextMip(mips[mips.length-1],w))

export function ShadingLesson(){
  const [index,show]=useState(0),[x,move]=useState(24),[z,forward]=useState(18),[casts,cast]=useState(1)
  const [depth,receive]=useState(50),[count,block]=useState(4),[delta,raise]=useState(30)
  const [gap,separate]=useState(30),[tilt,bend]=useState(10),[passes,filter]=useState(6)
  const [sun,light]=useState(40),[eye,view]=useState(-40)
  const [tile,choose]=useState(0),[offset,shift]=useState(1),[grid,toggle]=useState(1)
  const [fade,reveal]=useState(170),[alpha,opacity]=useState(75),[cap,snow]=useState(45)
  const [distance,travel]=useState(50),[side,dive]=useState(0),[cosine,angle]=useState(10),[sky,clear]=useState(1)
  const [scale,resize]=useState(0)
  const [mip,selectMip]=useState(1),[rotation,rotate]=useState(0),[tilted,setTilt]=useState(1),[azimuth,orbit]=useState(40)
  const texel:RGB=tilted?[.8,.5,.9]:[.5,.5,1]
  const normal=mappedNormal(texel,rotation),lambert=Math.max(0,.8*normal[0]+.6*normal[2])
  const tree=treeBasis(azimuth)
  const chunk=visibility(x,z,!!casts),pc=pcf(depth/100)
  const samples=range(14).map(i=>i<count?occlusion(delta/100,.8):0)
  const access=ambient(samples)
  const before=filterAO(access,gap/100,tilt,0),after=filterAO(access,gap/100,tilt,passes)
  const ao=after[5*16+7],lit=shade(sun,eye,pc.light,ao)
  const material=(['side','stone','bark'] as const)[tile]
  const uv=terrainUV(offset,0,0,.92,.95,material)
  const wrap=tiles.map(i=>{
    const u=(i%16+.5)/16,v=(Math.floor(i/16)+.5)/12
    const [s,t]=terrainUV(offset+u*3,v*2,0,u*3,v*2,material)
    const line=grid?outline(u,v,16,12):0
    return rgb(tint([.28+.5*s,.32+.54*t,.27], [1,.12,.04],line))
  })
  const leaf=tiles.map(i=>((i%16-7.5)**2/56+(Math.floor(i/16)-5.5)**2/29<=1?alpha/100:.1))
  const kept=leaf.map((a,i)=>coverage(i%16,Math.floor(i/16),a,fade))
  const covered=noise.map(p=>cap/1000>=p)
  const water=waterPixel(cosine/100,!side,distance,pc.light,sky)
  const sampleCount=scale+1
  const steps:LessonFrame[]=[
    {
      title:'Невидимый чанк всё ещё отбрасывает тень?',
      body:'Вид сверху. Камера в начале координат смотрит вдоль +Z под углом обзора 90°. Проверяем пересечение объёма видимости с коробкой чанка. По Y чанк пересекает ось камеры. Позиция задаёт центр первой ячейки.',
      figures:<><Diagram label="Поле зрения">
        <path d="M104 146 L25 67 H183 L106 146Z" fill="#c6defc" stroke="#5489d7"/>
        <circle cx="105" cy="147" r="4" fill="#2050a6"/>
        <rect x={105+x-.5} y={147-z-15.5} width="16" height="16" rx="2" fill={chunk.inView?'#148566':'#ef9439'}/>
        <text x="105" y="46">Z = 80</text></Diagram>
        <Stack label="Проходы" rows={['Тень','Нормали','Цвет']} colors={[casts?green:sand,chunk.inView?green:sand,chunk.inView?green:sand]}/></>,
      controls:<><Slider label="Начало X" min={-80} max={76} value={x} set={move}/><Slider label="Начало Z" min={-8} max={100} value={z} set={forward}/>
        <Choices label="Тень чанка" options={['Без тени','Отбрасывает тень']} value={casts} set={cast}/></>,
      result:'Центр X/Z · '+num(chunk.x)+' / '+num(chunk.z)+'. '+(chunk.inView?'Чанк попал в кадр.':chunk.keep?'Остаётся только в проходе теней.':'Пропускаем чанк во всех проходах.')+' Зелёный означает, что чанк участвует в проходе.',
      code:[snippet('frustum','Коробка',[53,54,55,57,58],'Движок проверяет объём в трёх измерениях. Границы ячеек проходят на половине шага от центра.','inView = '+chunk.inView),
        snippet('caster','Тень вне кадра',[69,70],'В примере есть источник теней. Геометрия за краем экрана всё ещё может заслонять свет.')]
    },{
      title:'Как смягчить границу тени?',
      body:'Сначала рисуем глубину со стороны солнца. В PCF девять сравнений вокруг проекции точки дают долю света. Здесь выборки попадают точно в центры текселей. Между центрами сэмплер дополнительно интерполирует результаты сравнений.',
      figures:<><Matrix label="Карта глубины" width={3} colors={depths.map(v=>rgb([.5+v/2,.67+v/3,.96]))} values={depths.map(num)}/>
        <Matrix label="Сравнения ≤" width={3} colors={pc.tests.map(v=>v?green:sand)} values={pc.tests.map(String)}/></>,
      controls:<Slider label="Глубина × 100" max={100} value={depth} set={receive}/>,
      result:'Глубина '+num(depth/100)+'. Свет проходит в '+pc.tests.filter(Boolean).length+' из 9 точек. Первому источнику остаётся '+pct(pc.light)+' интенсивности.',
      code:[snippet('pcf','PCF 3 × 3',[127,138,140,144],'Сравниваем глубины до усреднения.','shadowFactor = '+num(pc.light)),
        snippet('lightView','Вид от солнца',[192,193,194,196,197],'Ортографическая проекция охватывает сферу видимой области мира.')]
    },{
      title:'Сколько рассеянного света попадает в угол?',
      body:'SSAO берёт 14 проб вокруг точки. В опыте у перекрытых проб одинаковое скалярное произведение 0,8. Остальные дают ноль. Слишком близкие точки отбрасываются, а вклад далёких плавно гаснет.',
      figures:<><Bars label="Вклад 14 проб" values={samples}/><Swatch label="Доступ света" color={[access,access,access]} text={pct(access)}/></>,
      controls:<><Slider label="Перекрыто проб" max={14} value={count} set={block}/><Slider label="Разность Z × 100" max={110} value={delta} set={raise}/></>,
      result:'Вклад одной пробы при ΔZ = '+num(delta/100)+' равен '+num(occlusion(delta/100,.8))+'. Из единицы вычитаем среднее перекрытие и возводим результат в шестую степень.',
      code:[snippet('ssao','Доступ света',[181,182,184,189,191,194],'Затенение влияет на фоновое освещение.','access = '+num(access)),snippet('fade','Затухание',[95,100],'Порог равен 0,05. Вес убывает от 1 до 0 между 0,2 и 1.'),snippet('aoParams','Параметры',[212,218,219,220,221],'Значения загружает PrepareSsao.')]
    },{
      title:'Почему тень не расплывается за угол?',
      body:'В левую половину подставлен результат SSAO, в правую — светлый участок. Добавлен небольшой шум. Фильтр Гаусса с σ = 2,5 берёт до 11 проб вдоль одной оси. Три пары проходов чередуют X и Y.',
      figures:<><Matrix label="До фильтра" width={16} colors={before.map(grey)}/><Matrix label="После" width={16} colors={after.map(grey)}/></>,
      controls:<><Slider label="Перепад Z × 100" max={50} value={gap} set={separate}/><Slider label="Угол нормалей, °" max={90} value={tilt} set={bend}/><Slider label="Число проходов" max={6} value={passes} set={filter}/></>,
      result:(gap>20||Math.cos(tilt*Math.PI/180)<.8?'Граница защищена.':'Соседи по обе стороны участвуют в фильтре.')+' Доступ света слева у стыка — '+pct(ao)+'.',
      code:[snippet('blur','Условия',[127,128,133,136,141],'Сохраняем соседей при N₁·N₂ ≥ 0,8 и |ΔZ| ≤ 0,2. Делим на сумму принятых весов.'),snippet('filtering','Две оси',[323,325,326],'На каждой итерации результат первого прохода поступает во второй.')]
    },{
      title:'Как блик и тень меняют цвет?',
      body:'Один белый направленный источник. Углы от нормали лежат в одной плоскости. Закон Ламберта задаёт яркость, модель Блинна — Фонга даёт блик, приближение Шлика учитывает угол отражения. Измени тень или SSAO на предыдущих шагах.',
      figures:<><Stack label="Коэффициенты" rows={['PCF · '+num(pc.light),'AO · '+num(ao),'Блик · '+num(lit.highlight)]}/>
        <Swatch label="Цвет блока" color={lit.color} text={rgb(lit.color)}/></>,
      controls:<><Slider label="Солнце, °" min={-85} max={85} value={sun} set={light}/><Slider label="Взгляд, °" min={-85} max={85} value={eye} set={view}/></>,
      result:'Прямой свет · '+num(lit.direct)+'. Фоновый · '+num(.32*ao)+'. Для примера взяли R₀ = 0,04 и фоновый свет 0,32. При противоположных углах блик направлен к камере.',
      code:[snippet('lighting','Блик',[40,41,43,44,50,52],'Блеск вокселя 0,1 даёт степень 25,6. Яркость блика ограничена дробью s / (1 + s).'),snippet('schlick','Шлик',[30,32,33],'Сравниваем свет с полувектором.','F = '+num(lit.fresnel)),snippet('color','Сумма',[176,179,184,191],'Тень ослабляет прямой свет первого источника. SSAO ослабляет фон.')]
    },{
      title:'Как повторить текстуру на объединённой грани?',
      body:'На кваде 3 × 2 блока координаты U и V показаны красным и зелёным. Шейдер слегка сдвигает узор в зависимости от позиции в мире. На боковой стенке травы он сохраняет высоту каймы. Производные для SampleGrad берутся до повтора.',
      figures:<><Stack label="Проба UV" rows={['U · 0,92 → '+num(uv[0]),'V · 0,95 → '+num(uv[1])]} /><Matrix label="Один квад" width={16} colors={wrap}/></>,
      controls:<><Choices label="Поверхность" options={['Бок травы','Камень','Кора']} value={tile} set={choose}/><Choices label="Контур" options={['Без сетки','Сетка F3']} value={grid} set={toggle}/><Slider label="X в мире" max={17} value={offset} set={shift}/></>,
      result:'Проба взята при Y = Z = 0. Сравни X = 1 и 17. Период равен 16 блокам. F3 обводит только край квада в экранных пикселях.',
      code:[snippet('terrain','SampleGrad',[111,112,114,115,119,121,122],'Для боков травы и снега применяются frac и Clamp, для остальных слоёв — Wrap.'),snippet('grid','Контур',[220,221,222,223,226],'fwidth переводит расстояние до края в пиксели.')]
    },{
      title:'Какие пиксели листа пройдут проверку?',
      body:'Контур листа задан примером альфа-канала. Одинаковый порог 0,5 применяется в проходах теней, нормалей и цвета. При появлении чанка в цветном проходе добавляется стабильная маска экранных координат.',
      figures:<><Matrix label="Альфа текстуры" width={16} colors={leaf.map(grey)}/><Matrix label="Цвет и фон" width={16} colors={kept.map(v=>v?'#268849':blue)}/></>,
      controls:<><Slider label="Альфа листа, %" max={100} value={alpha} set={opacity}/><Slider label="Появление" max={255} value={fade} set={reveal}/></>,
      result:'Сохранилось '+kept.filter(Boolean).length+' из '+tiles.length+' фрагментов. Каждый оставшийся пиксель записывает обычную непрозрачную глубину.',
      code:[snippet('dither','Появление',[136,137,138,146],'Шум зависит от целых координат пикселя. При 255 этот тест пропускается.'),snippet('leaves','Срез листвы',[4,6],'clip отбрасывает только отрицательный результат.')]
    },{
      title:'Почему тонкий снег ложится пятнами?',
      body:'На участке 4 × 3 блока три масштаба шума задают порог для каждой точки. При достаточной толщине снег записывает нормаль, глубину и цвет перед прозрачными поверхностями.',
      figures:<><Matrix label="Порог" width={16} colors={noise.map(n=>grey(n*10))}/><Matrix label="Снежный покров" width={16} colors={covered.map(v=>v?'#fff':'#84603e')}/></>,
      controls:<Slider label="Толщина × 1000" max={110} value={cap} set={snow}/>,
      result:'Слой в '+num(cap/1000)+' блока закрыл '+pct(covered.filter(Boolean).length/tiles.length)+' участка. Тёмные точки на карте порога покрываются первыми.',
      code:[snippet('snow','Пятна',[42,45,52,53],'Веса трёх частот равны 0,65, 0,25 и 0,10.'),snippet('layers','Порядок',[366,369,370,376],'Сначала небо, непрозрачные блоки, листва и снег. Затем прозрачные эффекты.')]
    },{
      title:'Как вода отражает небо у горизонта?',
      body:'Берём готовую нормаль с учётом ряби и один образец неба. При скользящем взгляде растут отражение и непрозрачность. Под водой видна обратная сторона. Песчаное дно служит фоном, радиус видимости равен 64.',
      figures:<><Swatch label="Вода" color={water.water} text={'Отражение '+pct(water.reflection)}/><Swatch label="Над дном" color={water.color} text={'Альфа '+pct(water.alpha)}/></>,
      controls:<><Choices label="Сторона" options={['Сверху','Под водой']} value={side} set={dive}/><Choices label="Небо" options={['Пасмурно','Ясно']} value={sky} set={clear}/><Slider label="N · V × 100" max={100} value={cosine} set={angle}/><Slider label="Дистанция X/Z" max={80} value={distance} set={travel}/></>,
      result:'Дымка · '+pct(water.haze)+'. На расстоянии 74 поверхность исчезает. Квадраты воды и частицы погоды сортируются вместе от дальних к ближним.',
      code:[snippet('water','Вода',[55,56,58,60,62,63],'Альфа исходной текстуры в опыте равна 0,49. Вес отражения зависит от пятой степени угла скольжения.'),snippet('sky','Небо',[4,5,6],'Пасмурный цвет сохраняет яркостные детали кубической карты.'),snippet('weather','Частицы',[161,162,163,167],'Старший бит отличает частицу от воды при общей сортировке.')]
    },{
      title:'Сколько пикселей нужно для вывода?',
      body:'Сравни размеры буфера сцены и окна. В MGPU-Voxels множитель SSAA равен 1. Значения 2 и 3 показывают, как масштабирует текстуры общий класс SSAA. В конце полноэкранный проход выводит цвет в буфер окна.',
      figures:<><Stack label="Цвет сцены" rows={[1920*sampleCount+' × '+1080*sampleCount,num(1920*1080*sampleCount**2)+' точек']} active={0}/><Stack label="Окно" rows={['1920 × 1080','Present']} active={1}/></>,
      controls:<Choices label="Масштаб SSAA" options={['1× в игре','2×','3×']} value={scale} set={resize}/>,
      result:'На один пиксель окна приходится '+sampleCount**2+' пикселей буфера. При 4 байтах на цвет и 4 на глубину это '+num(1920*1080*sampleCount**2*8/1e6)+' МБ. Остальные ресурсы считаются отдельно.',
      code:[snippet('targets','MGPU-Voxels',[15],'В конструктор SSAA передают единицу.'),snippet('scale','Масштаб',[60,61],'Ширина и высота растут независимо.'),snippet('single','SingleGPU',[500,504,505],'В отдельном примере после SSAO идут цвет сцены и вывод.'),snippet('passes','Кадр',[410,412,414,416,418,420],'Порядок основных проходов VoxelRenderer.')]
    },{
      title:'SingleGPU · как подготовить текстуру для дальнего объекта?',
      body:'При загрузке текстуры без готовых mip-уровней вычислительный шейдер создаёт уменьшенные копии. В примере обе стороны каждый раз делятся пополам. Центр выходного текселя приходится на стык четырёх исходных.',
      figures:<><Matrix label={'Уровень '+(mip-1)} width={16>>(mip-1)} colors={mips[mip-1].map(grey)}/>
        <Matrix label={'Уровень '+mip} width={16>>mip} colors={mips[mip].map(grey)}/></>,
      controls:<Slider label="Выходной уровень" min={1} max={4} value={mip} set={selectMip}/>,
      result:'Получили '+(16>>mip)+' × '+(16>>mip)+' текселей. Первая яркость · '+num(mips[mip][0])+'. Мелкая шахматная сетка превращается в серый цвет и меньше мерцает вдали.',
      code:[snippet('mip','Четыре текселя',[12,17,20,24],'Билинейная выборка между четырьмя значениями даёт их среднее.'),snippet('mipPass','Смена уровней',[203,204,207,209],'Исходный уровень читается как SRV, следующий записывается через UAV. Барьер разделяет соседние запуски.')]
    },{
      title:'SingleGPU · как текстура меняет направление нормали?',
      body:'В проекте SingleGPU RGB кодирует направление в базисе текстуры. Декодируем каналы из [0, 1] в [−1, 1]. Поворачиваем касательную и вторую ось вокруг нормали +Z. Направление к свету остаётся (0,8, 0, 0,6).',
      figures:<><Swatch label="Тексель" color={texel} text={texel.map(num).join(' · ')}/>
        <Swatch label="Яркость" color={[lambert,lambert,lambert]} text={'N · L = '+num(lambert)}/></>,
      controls:<><Choices label="Нормаль" options={['Плоская','Наклонная']} value={tilted} set={setTilt}/><Slider label="Поворот, °" max={360} value={rotation} set={rotate}/></>,
      result:'Мировая нормаль · '+normal.map(v=>num(Math.abs(v)<1e-8?0:v)).join(' / ')+'. Геометрия не изменилась. У обычных вокселей направление задаёт сама грань.',
      code:[snippet('normal','Базис TBN',[95,99,100,102,105],'Строим ортогональные оси T, B и N, затем переносим нормаль в мир.'),snippet('material','Материал',[68,69],'SingleGPU читает карту нормалей по индексу материала.')]
    },{
      title:'SingleGPU · почему дерево поворачивается к камере?',
      body:'Геометрический шейдер TreeSprite растягивает точку в прямоугольник. Проецируем направление к камере на X/Z. Векторное произведение с вертикалью даёт горизонтальную ось спрайта. Оранжевая точка — камера, зелёный отрезок — спрайт сверху.',
      figures:<><Diagram label="Вид сверху">
        <circle cx="105" cy="77" r="68" stroke="#709fd2" fill="none" strokeDasharray="4 4"/>
        <line x1="105" y1="77" x2={105+tree.x*68} y2={77-tree.z*68} stroke="#5182be" strokeWidth="2"/>
        <line x1={105-tree.rightX*36} y1={77+tree.rightZ*36} x2={105+tree.rightX*36} y2={77-tree.rightZ*36} stroke="#188363" strokeWidth="6"/>
        <circle cx={105+tree.x*68} cy={77-tree.z*68} r="6" fill="#ed8733"/>
      </Diagram><Stack label="Полоса" rows={['1 точка','4 вершины','2 треугольника']} active={1}/></>,
      controls:<Slider label="Азимут камеры, °" max={359} value={azimuth} set={orbit}/>,
      result:'Ось вправо по X/Z · '+num(tree.rightX)+' / '+num(tree.rightZ)+'. Высота камеры не наклоняет дерево. Воксельные деревья строятся отдельно из блоков.',
      code:[snippet('sprite','TreeSprite',[51,52,53,58,59,62,65],'Добавляем и вычитаем половины ширины и высоты по двум осям.')]
    }
  ]
  return <section className="card panel renderLab">
    <LessonSteps names={names} index={index} select={show} step={steps[index]} label={index<10?'От чанка до пикселя':'Дополнительно · SingleGPU'}/>
    <p className="renderNote">Модель отдельных вычислений на учебных данных по коду 603ceb9. Тень, SSAO и фильтр передают результат в шаг «Свет». <a className="textlink" href="#render">Обзор проходов кадра</a></p>
  </section>
}
