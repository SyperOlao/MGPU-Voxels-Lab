import {useState} from 'react'
import {Pause,Play} from 'lucide-react'
import {clearSky,landscapes,type Sky} from './landscape'
import {Scene} from './scene'
import {biomes,column,defaults,precipitation,skies} from './world'
import {Choice,Slider} from './worldMap'
import {LessonSteps,worldExcerpt as source,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {SpeedSelect} from './stepMotion'

export function WeatherLesson({seed,setSeed}:{seed:number,setSeed:(seed:number)=>void}){
  const [index,choose]=useState(1),[step,seek]=useState(0)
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
  const climate=<Stack label="Под камерой" rows={[biomes[c.biome],'Тепло · '+c.temperature,'Влажность · '+c.humidity]}/>
  const angle=sky.angle*Math.PI/180
  const steps:LessonFrame[]=[
    {
      title:'Дождь или снег?',
      body:'В режиме «Авто» влажность задаёт вероятность осадков. При температуре до 57 они выпадают снегом, от 111 идёт дождь. Между этими значениями возможна смесь.',
      figures:<>{climate}<Stack label="Целевые доли" rows={['Осадки · '+pct(density),'Снег · '+pct(snow)]}/></>,
      controls:modes,result:'Интенсивность с учётом климата · '+pct(density*sky.intensity/100)+'. В движке плотность и доля снега меняются плавно.',
      code:[source('Климат','Weather.cpp',183,196,[191,192,194,195],'Цели зависят от столбца под камерой. При смене климата за шаг проходит 2,5 % оставшейся разницы.','temperature = '+c.temperature,'humidity = '+c.humidity)]
    },{
      title:'Как ветер сносит капли?',
      body:'Угол 0° направляет ветер по X, 90° — по Z. Капля падает со скоростью 23–34 блока в секунду, снежинка — 1,7–3,3. Ветер дольше действует на снег.',
      figures:<><Stack label="Ветер" rows={[sky.angle+'°',sky.speed+' блок/с']}/><Stack label="Скорость" rows={['X · '+(Math.cos(angle)*sky.speed).toFixed(2),'Z · '+(Math.sin(angle)*sky.speed).toFixed(2)]}/></>,
      controls:wind,result:'В движке частицы обновляются с шагом 1/60 секунды. За один шаг ветер смещает каплю на '+(sky.speed/60).toFixed(2)+' блока.',
      code:[source('Направление','Weather.cpp',197,208,[197,198,203,207],'Угол в градусах переводится в радианы.'),source('Столкновение','Weather.cpp',240,254,[242,243,245,246,251,253],'Движок проверяет весь путь частицы за шаг. Капля даёт брызги, снежинка тает.')]
    },{
      title:'Где появляется водопад?',
      body:'Движок ищет по одному источнику на чанк. Для природного уступа нужен перепад хотя бы в четыре блока. Для поставленной игроком воды над уровнем моря хватит двух.',
      figures:<><Stack label="Источник" rows={['Уступ ≥ 4','Блок воды ≥ 2']}/><Stack label="Удар о воду" rows={['Круги','Пена','Брызги']}/></>,
      controls:falls,result:sky.falls?'Для обзора выбран один высокий уступ, если он есть в кадре. Перейди в «Горы» при seed 17.':'Водопады выключены. Выбор осадков остался прежним.',
      code:[source('Перепад','Weather.cpp',140,156,[141,142,147,148,150,151],'Приоритет получают ручные источники и уступы над водоёмами.'),source('Брызги','Weather.cpp',167,180,[171,172,174,178],'Чем выше падение, тем больше брызг при ударе.')]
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
      <small>В Canvas показана упрощённая модель частиц. Рельеф и климат рассчитывает генератор v5. Сравни ландшафты в режиме «Авто».</small>
    </div>
    <LessonSteps names={['Осадки','Ветер','Водопады']} index={step} select={seek} step={steps[step]}/>
  </>
}
