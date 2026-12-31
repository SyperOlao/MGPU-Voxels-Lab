import {useState} from 'react'
import {Pause,Play} from 'lucide-react'
import {clearSky,landscapes,type Sky} from './landscape'
import {Scene} from './scene'
import {biomes,column,defaults,precipitation,skies,splash} from './world'
import {Choice,Slider} from './worldMap'
import {Choices,Diagram,LessonSteps,Slider as ExampleSlider,worldExcerpt as source,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {range} from './model'
import {SpeedSelect} from './stepMotion'

function RainTrace({water}:{water:boolean}){
  return <Diagram label="Путь за шаг">
    <rect x="7" y="80" width="196" height="37" rx="5" fill={water?'#489ee6':'#9a7359'}/>
    <path d="M109 80L117 104" stroke="white" strokeWidth="3" strokeDasharray="4 3"/>
    <circle cx="85" cy="8" r="5" fill="#1464c6"/>
    <path data-draw="" d="M85 8L109 80" stroke="#1464c6" strokeWidth="4"/>
    <circle cx="109" cy="80" r="6" fill="#ec6511" stroke="white" strokeWidth="2"/>
    <text x="105" y="144" className="gpuBlue">Удар на 75 % пути</text>
  </Diagram>
}

function Impact({spray,ring,foam}:ReturnType<typeof splash>){
  return <Diagram label={ring?'На воде':'На грунте'}>
    <rect x="7" y="90" width="196" height="28" rx="5" fill={ring?'#489ee6':'#9a7359'}/>
    {ring&&<ellipse cx="105" cy="99" rx="73" ry="12" fill="none" stroke="#1b65ac" strokeWidth="3"/>}
    {foam&&range(9).map(i=><circle key={i} cx={65+i*10} cy={95+i%2*4} r={8+i%3} fill="#e1faff"/>)}
    {range(spray).map(i=>{
      const x=spray===1?138:105+(i-(spray-1)/2)*12
      const y=65-spray*3+i%3*9+Math.abs(x-105)*.22
      return <g key={i}>
        <path data-draw="" d={`M105 94 Q${(105+x)/2} ${y-15} ${x} ${y}`} fill="none" stroke="#85bbf2" strokeWidth="2"/>
        <circle cx={x} cy={y} r="4.5" fill="#1464c6"/>
      </g>
    })}
    <text x="105" y="144" className="gpuBlue">{foam?'Пена и круг':ring?'Круг · 0,52 с':'Брызги · '+spray}</text>
  </Diagram>
}

function Stream({enabled}:{enabled:boolean}){
  return <Diagram label="Край уступа">
    <path d="M12 32H89V115H12Z" fill="#8498b2"/>
    <path d="M12 32H89V115M12 73H89M50 32V115" fill="none" stroke="#596f8b" strokeWidth="2"/>
    <rect x="9" y="113" width="192" height="10" rx="3" fill="#489ee6"/>
    {enabled&&<>
      {['#2183ba','#68cff1','#2183ba'].map((color,i)=>
        <path key={i} data-draw="" d={`M42 ${27-i*10} H83 Q${103+i*10} ${27-i*10} ${103+i*10} 47 V116`}
          fill="none" stroke={color} strokeWidth="10"/>)}
      <ellipse cx="113" cy="114" rx="25" ry="5" fill="#e1faff"/>
    </>}
    <text x="105" y="145" className="gpuBlue">{enabled?'Три полосы':'Струя выключена'}</text>
  </Diagram>
}

function Snowflake({stage}:{stage:number}){
  return <Diagram label={['В воздухе','На поверхности','Через 0,3 с'][stage]}>
    <rect x="6" y="5" width="198" height="114" rx="6" fill="#376395"/>
    {!stage&&<path data-draw="" d="M75 5 Q136 17 105 53" fill="none" stroke="#a9d8ff" strokeWidth="2"/>}
    {stage<2&&<g transform={stage?'translate(105 82)':'translate(105 53) rotate(18)'} stroke="white" strokeWidth="5" strokeLinecap="round">
      {[0,60,120].map(a=><path key={a} transform={'rotate('+a+')'} d="M-31 0H31"/>)}
      <circle r="10" fill="#edfaff"/>
    </g>}
    <rect x="6" y="113" width="198" height="9" rx="3" fill="#879bb8"/>
    <text x="105" y="145" className="gpuBlue">{['Snow','Melt','След исчез'][stage]}</text>
  </Diagram>
}

export function WeatherLesson({seed,setSeed}:{seed:number,setSeed:(seed:number)=>void}){
  const [index,choose]=useState(1),[step,seek]=useState(0)
  const [surface,setSurface]=useState(1),[drop,setDrop]=useState(9),[flake,setFlake]=useState(0)
  const [sky,set]=useState<Sky>(()=>({...clearSky,mode:3,falls:true,paused:matchMedia('(prefers-reduced-motion: reduce)').matches}))
  const update=(patch:Partial<Sky>)=>set({...sky,...patch})
  const {x,cz:z}=landscapes[index]
  const c=column(x,z,seed,{...defaults,version:5})
  const {density,snow}=precipitation(sky.mode,c)
  const pct=(n:number)=>Math.round(n*100)+' %'
  const modes=<Choice names={skies} value={sky.mode} set={mode=>update({mode})}/>
  const wind=<><Slider label="Скорость, блок/с" min={0} max={12} value={sky.speed} set={speed=>update({speed})}/>
    <Slider label="Угол, °" min={0} max={359} value={sky.angle} set={angle=>update({angle})}/></>
  const falls=<label className="gridOpt"><input type="checkbox" checked={sky.falls} onChange={e=>update({falls:e.target.checked})}/>Водопады и брызги</label>
  const water=surface===1
  const target=<Choices label="Поверхность в примере" options={['Грунт','Вода']} value={surface} set={setSurface}/>
  const impact=splash(drop,water)
  const shader='Shaders/Weather.hlsli'
  const climate=<Stack label="Под камерой" rows={[biomes[c.biome],'Тепло · '+c.temperature,'Влажность · '+c.humidity]}/>
  const angle=sky.angle*Math.PI/180
  const steps:LessonFrame[]=[
    {
      title:'Дождь или снег?',
      body:'В режиме «Авто» движок берёт климат из столбца под камерой. Влажность задаёт вероятность появления частицы. При температуре до 57 включительно выпадает снег, от 111 идёт дождь. Между этими значениями возможна смесь.',
      figures:<>{climate}<Stack label="Целевые доли" rows={['Осадки · '+pct(density),'Снег · '+pct(snow)]}/></>,
      controls:modes,result:'Интенсивность с учётом режима · '+pct(density*sky.intensity/100)+'. При смене биома плотность осадков и доля снега меняются плавно. За каждый шаг разница с целевыми значениями сокращается на 2,5 %.',
      code:[
        source('Климат','Weather.cpp',183,196,[191,192,194,195],'При первом расчёте движок сразу принимает целевые значения. Затем плавно приближается к новым.','temperature = '+c.temperature,'humidity = '+c.humidity),
        source('Появление частиц','Weather.cpp',202,217,[203,206,207,209,210,212,214,217],'Движок выбирает точку в радиусе 23 блоков от камеры. Если верхний блок столбца ещё неизвестен или над ним нет места, частицу пропускаем.')
      ]
    },{
      title:'Как ветер сносит капли?',
      body:'Угол 0° направляет ветер по X, 90° — по Z. Капля летит по ветру. Снежинка ещё и покачивается из стороны в сторону. С той же высоты она падает дольше, поэтому ветер успевает унести её дальше.',
      figures:<><Stack label="Ветер" rows={[sky.angle+'°',sky.speed+' блок/с']}/><Stack label="Скорость" rows={['X · '+(Math.cos(angle)*sky.speed).toFixed(2),'Z · '+(Math.sin(angle)*sky.speed).toFixed(2)]}/></>,
      controls:wind,result:'В движке частицы обновляются с шагом 1/60 секунды. За один шаг ветер смещает каплю на '+(sky.speed/60).toFixed(2)+' блока.',
      code:[
        source('Направление','Weather.cpp',197,199,[197,198],'Переводим угол в радианы. Косинус и синус задают две горизонтальные составляющие скорости.'),
        source('Снос','Weather.cpp',238,246,[240,241,242,243,245],'У капли flutter равен нулю. У каждой снежинки своя начальная фаза, поэтому соседние снежинки отклоняются в разные стороны.')
      ]
    },{
      title:'Почему дождь не проходит сквозь крышу?',
      body:'Капля падает со скоростью 23–34 блока в секунду. На каждом шаге TraceMotion проверяет весь отрезок от прежней позиции до новой. При первом пересечении с блоком движок убирает каплю и вызывает Splash в точке удара.',
      figures:<><RainTrace water={water}/><Impact {...splash(0,water)}/></>,
      controls:target,
      result:water?'При ударе сверху о воду расходится один круг. Он расширяется и исчезает за 0,52 с.':'От грунта отскакивает одна брызга. Она летит по дуге до следующего столкновения или до истечения 0,24 с.',
      code:[
        source('Столкновение','Weather.cpp',245,254,[245,246,248,249,250,253],'На схеме капля встречает поверхность на трёх четвертях пути. Умножаем смещение за шаг на 0,75 и получаем смещение до точки удара. Пунктиром показан остаток пути, который капля уже не пройдёт.','hit->fraction = 0.75'),
        source('След капли',shader,16,28,[24,26,27,28],'Вершинный шейдер вытягивает прямоугольник вдоль скорости и сдвигает его назад. Передний край остаётся в точке капли, поэтому след не заходит под крышу.'),
        source('После удара','Weather.cpp',167,180,water?[168,170,171,174]:[168,174,177,178,179],'Для дождя drop равен нулю. На верхней грани воды создаём Ring, на других поверхностях — Spray.','drop = 0','water = '+water)
      ]
    },{
      title:'Как снежинка кружится и тает?',
      body:'Снежинка падает со скоростью 1,7–3,3 блока в секунду. Она проводит в воздухе больше времени, чем капля, поэтому движок создаёт снежинки реже. Шейдер рисует шесть лучей на вращающемся квадрате, обращённом к камере.',
      figures:<><Stack label="Жизнь снежинки" rows={['Падение','Касание','Исчезновение']} active={flake}/><Snowflake stage={flake}/></>,
      controls:<Choices label="Момент на схеме" options={['Падение','Касание','Через 0,3 с']} value={flake} set={setFlake}/>,
      result:[
        'У каждой снежинки свой размер и угол поворота. К сносу ветром добавляется плавное покачивание.',
        'В точке контакта движок заменяет Snow на неподвижную частицу Melt. Она постепенно становится прозрачной.',
        'Через 0,3 с движок удаляет Melt. Снежные блоки в горах создаёт генератор. Слой от осадков считается отдельно во вкладке «Снежный покров».'
      ][flake],
      code:[
        source('Скорость и размер','Weather.cpp',207,217,[207,208,215,216,217],'Из 100 попыток создать снежинку в среднем 18 проходят проверку в строке 208. Размер и скорость выбираются для каждой отдельно.'),
        source('Вращение',shader,35,40,[37,38,39],'Векторы right и up задают плоскость экрана. По углу phase шейдер поворачивает в ней стороны квадрата.'),
        source('Шесть лучей',shader,69,75,[71,72,73,74,75],'Симметрия по обеим осям даёт три пары лучей. Маска плавно смягчает их края. Один рисунок подходит и для Snow, и для Melt.'),
        source('Таяние','Weather.cpp',245,254,[246,250,251,252],'Вместо брызг создаём неподвижный след с тем же размером и временем жизни 0,30 с.')
      ]
    },{
      title:'Где появляется водопад?',
      body:'Движок сравнивает каждый столбец с четырьмя соседями и выбирает не более одного источника на чанк. Для природного уступа нужен перепад от четырёх блоков, для блока воды над уровнем моря — от двух. Струя огибает край уступа и спускается до первого препятствия.',
      figures:<><Stack label="Перепад в блоках" rows={['Уступ ≥ 4','Блок воды ≥ 2']}/><Stream enabled={sky.falls}/></>,
      controls:falls,result:sky.falls?'В версии 4e16faf шейдер прокручивает текстуру по трём полосам. Во вкладке «Водопад и луч» можно проверить, как более новая версия рассчитывает путь струи по блокам.':'Водопады выключены. Дождь и снег работают независимо от струи.',
      code:[
        source('Источник','Weather.cpp',140,156,[140,146,147,148,150,151,152,156],'Приоритет у воды, поставленной над уровнем моря, затем у уступов над водоёмом. Выбор на сухих склонах зависит от seed и координат.'),
        source('Изгиб','Weather.cpp',284,294,[286,287,290,291,292,293],'Сначала струя отходит от скалы. Когда t достигает единицы, горизонтальное смещение перестаёт расти и вода падает вертикально.'),
        source('Три полосы','Weather.cpp',297,311,[301,304,305,306,308,309,310],'Каждый отрезок струи состоит из трёх прямоугольников с общими краями. Боковые полосы загнуты к скале.'),
        source('Текстура',shader,87,99,[88,90,91,94,95,98],'Из расстояния от края вычитаем время, умноженное на 4,5. Рисунок движется вниз. У истока и внизу шейдер осветляет воду.')
      ]
    },{
      title:'Как высота водопада влияет на брызги?',
      body:'Каждый третий шаг движок немного смещает точку удара и вызывает Splash. Чем выше водопад, тем больше капель разлетается за один удар и тем выше они поднимаются. На воде к брызгам добавляются круг и пятно пены.',
      figures:<><Stack label="Пример удара" rows={['Высота · '+drop,'Брызги · '+impact.spray,water?'Круг и пена':'Без пены']}/><Impact {...impact}/></>,
      controls:<><ExampleSlider label="Перепад в примере" min={2} max={40} value={drop} set={setDrop}/>{target}</>,
      result:'Число брызг за один удар — '+impact.spray+'. '+(drop>=32?'После 32 блоков сила удара больше не растёт.':'Увеличь перепад до 32 блоков и сравни разлёт капель.'),
      code:[
        source('Сила удара','Weather.cpp',167,180,[169,171,172,174,176,177,178,179],'Берём квадратный корень из перепада, ограниченного 32 блоками. Число брызг равно трём плюс целая часть удвоенного корня.','drop = '+drop,'count = '+impact.spray),
        source('Частота','Weather.cpp',220,227,[223,224,225,226],'Шаг симуляции равен 1/60 с. Для активного водопада получаем 20 всплесков в секунду.'),
        source('Прозрачность','src/Rendering/VoxelRenderer.cpp',122,135,[129,130,131,132,134],'Струи, капли и пену сортируем вместе с гранями воды от дальних к ближним. Так видно, какие брызги находятся перед струёй, а какие за ней.')
      ]
    }
  ]
  return <>
    <Scene seed={seed} setSeed={setSeed} weather={{sky,index,choose}}/>
    <div className="weatherControls worldControls">
      <div className="split">{modes}<button className="secondary" onClick={()=>update({paused:!sky.paused})}>
        {sky.paused?<Play size={15}/>:<Pause size={15}/>}{sky.paused?'Продолжить':'Пауза'}</button>
        <label className="weatherRate">Темп анимации <SpeedSelect label="Темп анимации погоды"/></label>{falls}</div>
      <div className="skySliders"><Slider label="Интенсивность, %" min={0} max={100} value={sky.intensity} set={intensity=>update({intensity})}/>{wind}</div>
      <small>{biomes[c.biome]} · X {x}, Z {z} · Температура {c.temperature} · Влажность {c.humidity} · Вероятность осадков {pct(density)} · Доля снега {pct(snow)}</small>
      <small>В движке процессор рассчитывает движение и столкновения частиц, а видеокарта рисует капли, снежинки и струи вместе с водой. В Canvas осадки упрощены и показан один водопад, если в кадре есть подходящий уступ. Попробуй «Горы» при seed 17.</small>
    </div>
    <LessonSteps names={['Осадки','Ветер','Дождь','Снег','Водопады','Брызги']} index={step} select={seek} step={steps[step]}/>
  </>
}
