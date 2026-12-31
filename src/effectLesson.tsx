import {useState} from 'react'
import {ArrowRight,Monitor,Cpu} from 'lucide-react'
import {Choices,Diagram,LessonView,Slider,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {range} from './model'
import {ambient,depths,occlusion,pcf,saturate,type RGB} from './shadingModel'
import {Bars,Matrix,num,pct,rgb,snippet,Swatch} from './renderView'
import {boneOffset,circleOfConfusion,cloud,densityAt,depthMip,effectFor,effects,grassLod,horizon,particleStep,routing,screenRay,tileMotion,variants,type Effect,type EffectId} from './effectModel'

const count=(n:number)=>n.toLocaleString('ru-RU')
const blue='#bad9ff',green='#a0e7ce',sand='#ffd4a9'
function Ray({label,x,y}:{label:string,x:number,y:number}){
  return <Diagram label={label}>
    <circle cx="105" cy="77" r="68" fill="#e1edff"/>
    <path d="M25 77H185M105 4V150" stroke="#90b2e0" strokeDasharray="4 3"/>
    <path d={'M105 77l'+x+' '+(-y)} stroke="#175cca" strokeWidth="4"/>
    <circle cx={105+x} cy={77-y} r="6" fill="#ef883d"/>
  </Diagram>
}

type Demo=Omit<LessonFrame,'controls'>
function experiment(id:EffectId,n:number,alt:boolean,dual:boolean):Demo{
  switch(id){
    case 'shadow':{
      const {light,tests}=pcf(n/100)
      return {title:'Кому нужна карта теней?',
        body:'Свету нужна своя камера. Глубина от этой камеры хранится в текстуре 2048 × 2048. В опыте показан участок из девяти текселей, выборки идут по их центрам.',
        figures:<><Matrix label="Глубина" width={3} colors={depths.map(()=>blue)} values={depths.map(num)}/>
          <Matrix label="Свет проходит" width={3} colors={tests.map(v=>v?green:sand)} values={tests.map(String)}/></>,
        result:'Прошло '+tests.filter(Boolean).length+' сравнений из 9. Доля света · '+pct(light)+'. Для теней достаточно одной текстуры глубины.',
        code:[snippet('shadow','Вторая карта',[1224,1225,1227,1228],'В проход входят непрозрачные объекты и геометрия с вырезами.'),
          snippet('gpu1Shadow','Первая карта',[1209],'Читаем карту в локальную копию.'),snippet('pcf','PCF',[138,140,144],'Сравниваем с глубиной приёмника и усредняем.','depth = '+num(n/100))]}
    }
    case 'ssao':{
      const samples=range(14).map(i=>i<n?occlusion(.3,.8):0),a=ambient(samples)
      return {title:'Что можно вынести из прохода SSAO?',
        body:'Восстанавливаем поверхность по глубине и нормали. Для 14 проб считаем перекрытие и фильтруем карту света. На диаграмме показан результат до фильтра при ΔZ = 0,3 и косинусе 0,8.',
        figures:<><Bars label="Перекрытие" values={samples}/><Swatch label="Карта AO" color={[a,a,a]} text={pct(a)}/></>,
        result:'Фоновому освещению осталось '+pct(a)+'. В показанной ветке HybridSSAOApp вторая карта выполняет одну пару проходов размытия.',
        code:[snippet('ssao','14 проб',[184,189,191,194],'Вклад нормали умножается на вес расстояния.'),
          snippet('aoSend','Обмен',[274,275,276],'Входят две карты, возвращается одна.'),snippet('aoBack','Вычисление',[291,292,294],'Последний аргумент ComputeSsao задаёт число пар проходов.')]}
    }
    case 'hbao':{
      const z=[.12,.8,n/10,2.7,.3,4,1],w=horizon(z,8)
      return {title:'Как новый уступ поднимает горизонт?',
        body:'В одном направлении отсчитываем угол от касательной с поправкой 30°. Точка в радиусе 8 даёт вклад, если поднимает прежний горизонт. Эффект уменьшается с расстоянием. Меняй высоту третьей точки.',
        figures:<><Bars label="Высота" values={z.map(v=>v/5)}/><Bars label="Прирост тени × 3" values={w.map(v=>v*3)} color="#7750b0"/></>,
        result:'Сумма по лучу · '+num(w.reduce((a,b)=>a+b,0))+'. Вклад дали точки '+w.flatMap((v,i)=>v?[i+1]:[]).join(', ')+'. Наклон поверхности HBAO восстанавливает из соседних глубин.',
        code:[snippet('horizon','Горизонт',[150,154,158,159,160],'Учитываем разницу синусов нового и прежнего горизонта.'),snippet('hbaoSend','Обмен',[214,215],'Для этого прохода хватает глубины.')]}
    }
    case 'gtao':{
      const z=[5,5.1,5,5.1+n/100],m=depthMip(z)
      return {title:'Как XeGTAO строит пирамиду глубины?',
        body:'Перед поиском горизонтов и удалением шума алгоритм собирает уровни глубины. Покажем один шаг 2 × 2. Чем сильнее точка отличается от самой дальней, тем меньше её вес. Эффективный радиус равен 1, диапазон спада — 0,5.',
        figures:<><Matrix label="Четыре глубины" width={2} colors={z.map(()=>blue)} values={z.map(num)}/><Matrix label="Веса" width={2} colors={m.weights.map(w=>w?green:sand)} values={m.weights.map(num)}/></>,
        result:'Следующий уровень · '+num(m.depth)+'. Простое среднее · '+num(z.reduce((a,b)=>a+b,0)/4)+'. Дальние выборки берутся из более грубых уровней.',
        code:[snippet('gtao','Подготовка Z',[323,327,328,329],'Первый Dispatch заполняет уровни глубины. Формула опыта взята из XeGTAO_DepthMIPFilter.'),snippet('gtaoSend','Обмен',[242,243,244],'Для основного прохода XeGTAO дополнительно нужны нормали.')]}
    }
    case 'cube':{
      const a=n*Math.PI/180,x=Math.cos(a),z=Math.sin(a)
      const face=Math.abs(x)>=Math.abs(z)?(x>0?0:1):(z>0?4:5)
      const labels=['+X','−X','+Y','−Y','+Z','−Z']
      return {title:'Как отражение выбирает грань куба?',
        body:'Камера в точке отражения смотрит в шести направлениях. Выбор грани определяется самой большой компонентой отражённого направления. Вращай горизонтальный луч в плоскости X/Z. При равенстве в опыте выбираем X.',
        figures:<><Ray label="Луч X / Z" x={x*66} y={z*66}/><Matrix label="Грани" width={3} colors={labels.map((_,i)=>i===face?green:blue)} values={labels}/></>,
        result:'Луч читает '+labels[face]+'. '+(alt?'В режиме MGPU-SSR одна проба обновляется за шесть успешных отправок по одной грани.':'MGPU-CubeMap передаёт шесть цветных граней. Для динамических объектов используется и запечённая глубина.'),
        code:[snippet('cube','Основа',[1924,1932,1936],'Цвет и глубина статической сцены служат основой для динамического прохода.'),snippet('cubeBack','Шесть граней',[1830,1832,1833],'Получатель заполняет каждый слой кубической текстуры.'),snippet('probes','Пробы SSR',[616,627,628,629,630],'После инициализации пробу можно обновлять по одной грани за раз.')]}
    }
    case 'ssr':{
      const {trace,hit}=screenRay(n/100)
      return {title:'Как SSR находит отражённый пиксель?',
        body:'Луч движется в пространстве камеры. После проекции сравниваем его Z с видимой поверхностью. Для простого среза Z луча растёт от 2 с шагом 1, стена лежит на 5,75. Допуск определяет, будет ли принято пересечение.',
        figures:<><Diagram label="Луч и стена">
          <rect x="10" y={140-5.75*12-n*.12} width="190" height={n*.12+1} fill="#ffcf96"/>
          <path d={'M10 116L'+(10+23*trace.length)+' '+(140-trace[trace.length-1]*12)} stroke="#336ecb" strokeWidth="2"/>
          {trace.map((v,i)=><circle key={i} cx={33+23*i} cy={140-v*12} r="4" fill="#1958ba"/>)}
        </Diagram><Stack label="Результат" rows={['Шагов · '+trace.length,'ΔZ · 0,25',hit===null?'Промах':'Попадание']} active={2}/></>,
        result:hit===null?'Луч вышел за экран. Пропущенная поверхность не даст отражения SSR.':'Пять делений интервала пополам уточнили дистанцию до '+num(hit)+'. '+(!dual?'Карта выводит локальный результат.':alt?'При выводе на второй карте итоговый цвет остаётся на ней.':'При выводе на первой карте нужен обратный перенос цвета.'),
        code:[snippet('hit','Пересечение',[118,119,125,127],'Первое попадание должно уложиться в толщину. Затем границу уточняют двоичным поиском.','thickness = '+num(n/100)),
          snippet('rayView','Границы',[98,99,104,105],'Выход за объём камеры или край экрана завершает поиск.'),
          snippet('ssrSend','Входы',[2469,2470,2471],'Второй адаптер получает цвет, глубину и нормали.'),snippet('ssrBack','Вывод',[566,567,568,570],'Возврат зависит от presentationOnSecondGpu.'),
          snippet('reflection','MGPU-Reflection',[1056,1057,1058,1063,1064],'В соседнем проекте второй адаптер может писать SSR сразу в буфер окна.')]}
    }
    case 'motion':{
      const v=tileMotion(n)
      return {title:'Как сжать поле скоростей?',
        body:'Повторная проекция по глубине даёт движение пикселя. TileMax выбирает самый длинный вектор плитки 8 × 8. NeighbourMax проверяет соседей и корректирует направление. В центре движение вверх, справа — на 16 пикселей вправо.',
        figures:<><Ray label="Центр" x={0} y={n*2.7}/><Ray label="После соседей" x={v.x*2.7} y={v.y*2.7}/></>,
        result:'Вектор размытия · ('+num(v.x)+', '+num(v.y)+'). Для 1920 × 1080 возвращается сетка 240 × 135. При RG16F это 129 600 байт.',
        code:[snippet('motion','NeighbourMax',[148,150,156,160,163],'Вес коррекции равен отношению квадратов длин, ограниченному единицей.'),snippet('motionLink','Передача',[219,221,224],'Включённая ветка возвращает NeighbourMax. Полное поле скоростей здесь не копируют.')]}
    }
    case 'dof':{
      const z=[2,5,8,12,16,20,24,28],r=z.map(d=>circleOfConfusion(d,n,8,12))
      return {title:'Что попадёт в фокус?',
        body:'Для каждой глубины считаем радиус кружка нерезкости. В опыте диапазон фокусировки равен 8 м, максимальный радиус — 12 пикселей. Для скрытых областей PatchMatch ищет подходящие фрагменты на нескольких масштабах.',
        figures:<><Bars label="Глубина до 30 м" values={z.map(v=>v/30)}/><Diagram label="Радиус в пикселях">
          {r.map((v,i)=><g key={i} transform={'translate('+(27+52*(i%4))+' '+(31+Math.floor(i/4)*75)+')'}>
            <circle r={1+1.6*v} fill="#99cafe" stroke="#275cb1"/><text y="36" className="smallLabel">{z[i]} м</text>
          </g>)}</Diagram></>,
        result:'У объекта на 12 м радиус '+num(r[3])+' пикс. В режиме с двумя картами Gather берёт готовые цвет и веса предыдущего кадра после сигнала fence. Пока их нет, этот шаг пропускается.',
        code:[snippet('focus','Радиус',[34,36,37,38],'Из глубины R16 восстанавливают расстояние и вычисляют модуль отклонения от фокуса.'),snippet('dofSend','Туда',[1046,1048],'Передаём цвет и линейную глубину.'),snippet('dofBack','Обратно',[1208,1210],'Возвращаем заполненный цвет и веса.'),snippet('gather','Сборка',[899,902,908,909,911],'Применяем результат, когда готов предыдущий кадр.')]}
    }
    case 'ui':{
      const bg:RGB=[.26,.45,.67],src:RGB=[.55,.19,.04]
      const out=src.map((v,i)=>saturate(v+bg[i]*n/100)) as RGB
      return {title:'Как текстура интерфейса ложится на кадр?',
        body:'В состоянии RenderMode::UI заданы множители ONE и SRC_ALPHA. После выборки текстуры её RGB берётся целиком, а цвет фона умножается на входную альфу. Здесь для пробы RGB фиксирован.',
        figures:<><Swatch label="Фон" color={bg} text={rgb(bg)}/><Swatch label="После UI" color={out} text={rgb(out)}/></>,
        result:'Красный канал · 0,55 + 0,26 × '+num(n/100)+' = '+num(out[0])+'. При нулевой входной альфе вклад фона исчезает.',
        code:[snippet('ui','Смешивание',[236,237,238,239,240],'Для выходной альфы установлены другие множители. Она равна альфе источника.'),snippet('uiLink','Слой UI',[267,271,275],'GPU 2 пишет слой интерфейса в общий ресурс.')]}
    }
    case 'noise':{
      const field=(octaves:number)=>range(24*18).map(i=>{
        const a=saturate(.5+cloud(i%24/6,Math.floor(i/24)/6,octaves)*4)
        return rgb([.14+.83*a,.42+.56*a,.7+.3*a])
      })
      const size=alt?512:4096
      return {title:'Как собрать облака из нескольких частот?',
        body:'В основе текстуры лежит двумерный симплексный шум. Каждая октава fBm поворачивает координаты, удваивает частоту и уменьшает амплитуду в 2,5 раза. Сравни базовый шум и сумму. Размер общей текстуры меняется отдельно.',
        figures:<><Matrix label="Первая октава" width={24} colors={field(1)}/><Matrix label="Сумма fBm" width={24} colors={field(n)}/></>,
        result:'Одна текстура RGBA8 занимает '+num(size*size*4/2**20)+' МиБ. Снижение стороны в 8 раз уменьшает число текселей в 64 раза. Для наглядности показан только базовый слой fBm.',
        code:[snippet('cloud','Октавы',[57,59,60,61,63],'В полной версии шейдера семь октав, затем добавляются полосы и окраска.'),snippet('noiseSize','Размеры',[944,945],'Два размера при создании генераторов.'),snippet('cloudLink','Выгрузка',[155,157],'Сначала Dispatch, затем копия полученной текстуры.')]}
    }
    case 'air':{
      const t=Math.exp(-n/10)
      return {title:'Сколько света проходит через атмосферу?',
        body:'При проходе вдоль луча суммируем оптическую толщину. Для каждого канала доля прошедшего света равна exp(−τ). Рассмотрим один канал и однородный слой. Таблица пропускания позволяет повторно использовать результат.',
        figures:<><Bars label="Свет вдоль луча" values={range(12).map(i=>Math.exp(-n*i/110))}/><Swatch label="Пропускание" color={[t,t,t]} text={pct(t)}/></>,
        result:'Дошло '+pct(t)+' исходного света. '+(alt?'Когда рельеф тоже строится на втором адаптере, передавать туда глубину и цвет земли не требуется.':'Таблицы и объёмная перспектива помогают рассчитать цвет неба и дальних объектов.'),
        code:[snippet('air','Свет',[597,600,604],'Пропускание сохраняется в LUT для высоты и угла наблюдения.'),snippet('airLink','Обмен',[258,259,261,262],'Первая карта передаёт рельеф и получает две текстуры.'),snippet('terrainLink','Общий проход',[304,308,312],'Рельеф и атмосфера вычисляются рядом.')]}
    }
    case 'particle':{
      const p=particleStep(n/1000)
      return {title:'Когда освободится ячейка частицы?',
        body:'Из 500 мс жизни осталось 350 мс. Сначала вычитаем шаг времени. Для живой частицы выбираем кадр атласа, прибавляем ускорение к скорости и обновляем положение с новой скоростью.',
        figures:<><Stack label="Перед шагом" rows={['Жизнь · 350 мс','Скорость · 2','Y · 1']}/><Stack label="После" rows={p?['Жизнь · '+num(p.life*1000)+' мс','Скорость · '+num(p.velocity),'Y · '+num(p.y)]:['Индекс свободен','Живых на 1 меньше']} active={0}/></>,
        result:p?'Кадр атласа · '+p.frame+' из 0…7. Ускорение равно −10. Состояние остаётся в пуле.':'Срок жизни истёк. Индекс уходит в список свободных, обновление позиции пропускается.',
        code:[snippet('particle','Симуляция',[59,62,64,65,71,73,74],'Движение рассчитывается только для живой частицы.'),snippet('particleLink','Публикация',[289,291,293],'Публикуются пул и оба списка индексов.'),snippet('readParticle','Рисование',[184,186,190],'Перед рисованием достаточно пула и живых индексов.')]}
    }
    case 'fluid':{
      const distances=[0,.45,.8,1.35,1.7,2.4],d=densityAt(distances,n/10)
      return {title:'Как соседние частицы создают давление?',
        body:'Пространственная сетка и сортировка сужают поиск соседей. Показан один шаг SPH. Включая саму точку, суммируем квадраты положительных разностей радиуса и расстояния. Для опыта коэффициент ядра равен 1, целевая плотность — 3.',
        figures:<><Diagram label="Соседи">
          <circle cx="105" cy="77" r={n*2.4} fill="#b9ddff" stroke="#3678cc"/>
          {distances.map((r,i)=><circle key={i} cx={105+r*24*Math.cos(i*2.4)} cy={77+r*24*Math.sin(i*2.4)} r="4" fill={d.weights[i]?'#2056b3':'#e28124'}/>)}
        </Diagram><Bars label="Относительный вес" values={d.weights.map(v=>v/d.weights[0])}/></>,
        result:'Плотность · '+num(d.density)+'. Давление · '+num(d.pressure)+' при множителе 2. Затем учитываются ближнее давление и вязкость, обновляются скорости и координаты.',
        code:[snippet('density','Ядро',[44,46,47,49],'Вдали вес равен нулю. Гистограмма нормирована на вклад центральной точки.'),snippet('pressure','Давление',[59,64],'Для ближней плотности используется отдельный коэффициент.'),snippet('fluidLink','Буферы',[310,313,314,321,322],'Визуализация читает позиции и скорости. Вспомогательные массивы остаются рядом с расчётом.')]}
    }
    case 'grass':{
      const g=grassLod(n,alt)
      return {title:'Сколько вершин у пучка травы?',
        body:'Для видимого пучка границы детализации заданы на 300 и 900. Вблизи четыре стебля по четыре сегмента, сильный ветер добавляет два сегмента. Дальше остаются два стебля, затем один. На каждый сегмент нужны два треугольника.',
        figures:<><Diagram label={'LOD '+g.level}>
          {range(g.blades).map(i=><g key={i}>
            {range(g.segments).map(j=>{
              const point=(k:number)=>[105+(i-(g.blades-1)/2)*(12+17*k/g.segments)+(alt?23:0)*(k/g.segments)**2,144-128*k/g.segments]
              const [x,y]=point(j),[u,v]=point(j+1)
              return <path key={j} d={'M'+x+' '+y+' L'+u+' '+v} stroke="#259369" strokeWidth="7" strokeDasharray={(Math.hypot(u-x,v-y)-1)+' 2'}/>
            })}</g>)}
        </Diagram><Stack label="Геометрия" rows={['Стеблей · '+g.blades,'Сегментов · '+g.segments,'Вершин · '+g.vertices]} active={2}/></>,
        result:g.blades+' × '+g.segments+' × 6 = '+g.vertices+' активных вершин. Место зарезервировано под 144. Копирование полного буфера сохраняет этот размер даже при меньшем числе активных вершин.',
        code:[snippet('grass','Детализация',[513,514,517,519,523,525],'Ветер меняет число сегментов на ближнем уровне.'),snippet('grassLink','Передача',[838,840],'Передаются буфер развёрнутых вершин и счётчик.'),snippet('grassDraw','Ограничение',[529,530,532],'Лишние вершины отсекаются по счётчику пучка.')]}
    }
    case 'bones':{
      const b=boneOffset(n,2)
      return {title:'Как вершина отстаёт при повороте кости?',
        body:'Одна кость с весом 1 вращается вокруг Z. Вершина находится в двух единицах от оси. Линейная скорость нулевая. Поворачиваем радиус на угол −0,05 × скорость × расстояние и вычитаем исходный радиус.',
        figures:<><Ray label="Исходный радиус" x={64} y={0}/><Ray label="С учётом сдвига" x={(2+b.x)*32} y={b.y*32}/></>,
        result:'Смещение вершины · ('+num(b.x)+', '+num(b.y)+', 0). Для нескольких костей суммируются взвешенные угловые и линейные вклады. Основная очередь ждёт готовности выбранного буфера.',
        code:[snippet('bones','Смещение',[59,61,62,67,72,73,75],'В полном расчёте для вершины проверяются четыре веса костей.'),snippet('bonesLink','Ожидание',[469,471,480],'Выбираем готовый слот с помощью межадаптерного fence.')]}
    }
    case 'split':{
      const left=alt?960:Math.floor(1920*n/100)
      return {title:'Как передать только левую область?',
        body:'В MGPU-SFR обе карты выполняют проходы сцены. Прямоугольник ограничивает вывод и копирование. MGPU-SimpleSample показывает обмен на двух одноцветных половинах без расчёта освещения.',
        figures:<><Diagram label="Области 1920 × 1080">
          <rect x="5" y="21" width="200" height="112" rx="4" fill={alt?'#e65347':'#66c5ab'}/>
          <rect x="5" y="21" width={200*left/1920} height="112" fill={alt?'#ffde44':'#639be8'}/>
        </Diagram><Stack label="Ширина" rows={['Слева · '+left,'Справа · '+(1920-left),'Итого · 1920']} active={0}/></>,
        result:'Для левой части при RGBA8 нужно '+count(left*1080*4)+' Б без выравнивания и отладочной полосы. В варианте с одной картой обе части остаются локальными.',
        code:[snippet('split','MGPU-SFR',[1402,1403,1404,1405,1409],'К моменту копирования уже готовы тени, нормали, AO и цвет.'),snippet('join','Сборка',[1436,1443,1444,1446],'Вывод ждёт завершения обеих частей.'),snippet('simple','SimpleSample',[120,127,128,129],'Левая половина занимает фиксированные 50 %.'),snippet('copy','GPU-CopyTest',[84,85,86],'Отдельный тест очереди Copy меняет местами локальные текстуры через временную.')]}
    }
  }
}

function Bench({effect,dual}:{effect:Effect,dual:boolean}){
  const [mode,setMode]=useState(+dual),[v,change]=useState<number>(effect.start),[variant,setVariant]=useState(0)
  const {id,project,slider,max}=effect
  const options=!mode&&(id==='ssr'||id==='air')?undefined:variants[id]
  const alt=!!options&&!!variant
  const route=routing(effect,!!mode,alt)
  const example=experiment(id,v,alt,!!mode)
  const primaryJob=id==='split'?'Левая часть кадра':route.send?'Подготовка входных текстур':'Основная сцена'
  const fixed=id==='split'&&!!variant
  const projectName=variant&&id==='cube'?'SSR':fixed?'SimpleSample':project
  return <>
    <div className="split renderChoice">
      <b>MGPU-{projectName}</b>
      <Choices label="Карты для расчёта" options={['1 GPU','2 GPU']} value={mode} set={setMode}/>
    </div>
    <div className="renderRoute" aria-live="polite">
      <div><b><Cpu size={16}/>GPU 1</b>{mode?primaryJob:route.job}
        {!!mode&&route.display===1&&<span>{route.finish}</span>}</div>
      <div className="renderTransfer">
        {route.send&&<span><b>1 → 2</b>{route.send}</span>}
        {route.back&&<span><b>2 → 1</b>{route.back}</span>}
        {!mode&&<span><ArrowRight size={17}/>Локальная память</span>}
      </div>
      <div><b>{route.display===route.processor?<Monitor size={16}/>:<Cpu size={16}/>}GPU {route.processor}</b>
        {mode?route.job:route.finish}{route.display===2&&<span>{route.finish}</span>}</div>
    </div>
    <LessonView step={{...example,controls:<>
      {options&&<Choices label="Вариант расчёта" options={options} value={variant} set={setVariant}/>}
      {!fixed&&<Slider label={slider} min={'min' in effect?effect.min:0} max={max} value={v} set={change}/>}
    </>}}/>
  </>
}

const computeLinks:Partial<Record<EffectId,[string,string][]>>={
  fluid:[['Поиск соседей','grid'],['Шаг симуляции SPH','fluid']],
  grass:[['Расчёт поля ветра','wind'],['Генерация и сортировка травы','grass']],
  particle:[['Пул частиц','motion/emit']],
  bones:[['Смещение от четырёх костей','motion/bones']],
  noise:[['Слои шума облаков','motion/noise']]
}

export function EffectLesson({dual,selected}:{dual:boolean,selected?:string}){
  const effect=effectFor(dual,selected)
  const prefix=dual?'dual-gpu':'single-gpu'
  return <section className="card panel renderLab">
    <h2>{dual?'Как карты обмениваются результатами?':'Как работают графические эффекты?'}</h2>
    <p className="renderNote">Выбери эффект и измени параметр под рисунком. Переключатель «1 GPU / 2 GPU» показывает, какие ресурсы пересекут границу между картами. Схема описывает зависимости данных, время выполнения не измеряется.</p>
    <nav className="renderPicks" aria-label="Графические эффекты">
      {effects.map(e=><a key={e.id} href={'#'+prefix+'/effects/'+e.id} aria-current={effect===e?'page':undefined}>{e.name}</a>)}
    </nav>
    <Bench key={effect.id} effect={effect} dual={dual}/>
    {computeLinks[effect.id]&&<nav className="renderPicks" aria-label="Вычисления на GPU">
      {computeLinks[effect.id]?.map(([title,path])=><a key={path} href={'#compute/'+path}>{title} →</a>)}
    </nav>}
    <p className="renderNote">Модели отдельных операций из примеров Multi-GPU-Render-DX12 в версии 603ceb9. Режим одной карты показывает тот же расчёт локально. В MGPU-Voxels распределение рендера между картами запланировано на этап 7. <a className="textlink" href="#single-gpu/shading">Шейдеры MGPU-Voxels</a></p>
  </section>
}
