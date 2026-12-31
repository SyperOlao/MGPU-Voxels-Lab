import {useState} from 'react'
import {Choices,Diagram,LessonSteps,Slider,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {source} from './scalingView'
import {snowCover,waterfall,waterContact,waterDrop,waterHeight} from './weatherSurface'

const weather='src/Voxels/Weather.cpp',world='src/Voxels/VoxelWorld.cpp'
const fmt=(n:number)=>n.toLocaleString('ru-RU',{maximumFractionDigits:4})

function Cover({label,depth}:{label:string,depth:number}){
  const h=depth*240
  return <Diagram label={label}>
    <rect x="17" y="80" width="176" height="48" rx="3" fill="#986e51"/>
    <rect x="17" y="80" width="176" height="12" fill="#79ac4c"/>
    <path d="M17 20H193" stroke="#7097c8" strokeDasharray="4 4"/>
    {h>0&&<rect x="17" y={80-h} width="176" height={h} fill="#ffffff" stroke="#70a3da"/>}
    <text x="105" y="112" className="lightLabel">{fmt(depth)} блока</text>
    <text x="105" y="150" className="smallLabel">{fmt(depth*400)} % предела</text>
  </Diagram>
}

export function SnowLesson(){
  const [seconds,time]=useState(8),[intensity,set]=useState(100),[rain,melt]=useState(1)
  const [clear,edit]=useState(1),[step,seek]=useState(0)
  const {before,depth,local,columns}=snowCover(seconds,intensity,rain,!!clear)
  const controls=<>
    <Slider label="Снегопад, с" max={30} value={seconds} set={time}/>
    <Slider label="Затем дождь, с" max={10} value={rain} set={melt}/>
    <Slider label="Интенсивность, %" max={100} value={intensity} set={set}/>
    <Choices label="Второй столбец" value={clear} set={edit} options={['Без изменений','Сменить верхний блок']}/>
  </>
  const frames:LessonFrame[]=[
    {
      title:'Как растёт и тает снежный покров?',
      body:'Движок обновляет толщину 60 раз в секунду. При полной интенсивности снег прибавляет 0,025 блока в секунду, дождь снимает 0,055. Максимум — четверть блока. Измени длительность осадков и сравни два столбца.',
      figures:<><Cover label="Обычный столбец" depth={depth}/><Cover label={clear?'Новая поверхность':'Такой же столбец'} depth={local}/></>,
      controls,
      result:'После снегопада общий слой равен '+fmt(before)+', после дождя — '+fmt(depth)+'. '+(clear?'В середине снегопада мы заменили верхний блок справа. На нём снег начал копиться заново.':'Оба столбца собирали снег одинаковое время.'),
      code:[source('Толщина',weather,493,508,[496,498,500,502,503],'Скорость зависит от осадков. Число нарисованных снежинок на неё не влияет.','depth = '+fmt(depth),'local = '+fmt(local)),
        source('Климат',weather,514,525,[518,519,521,523,525],'В режиме «Авто» климат меняет долю снега и плотность. В опыте чистый снег сменяется дождём.')]
    },{
      title:'Что записывается в world.vxl?',
      body:'Открытые поверхности получают общую толщину. Для столбцов с более тонким покровом движок хранит пару координат X/Z и местную толщину. Когда она сравняется с общей, отдельная запись исчезнет. На воде снег не копится.',
      figures:<><Cover label="Новый слой" depth={local}/>
        <Stack label="Сохранение" rows={['Формат '+(depth?3:1),'Слой · '+fmt(depth),'Исключений · '+columns]}/></>,
      controls,
      result:depth?'Для снега нужно '+(8+12*columns)+' Б сверх блока правок. '+(columns?'Новая поверхность хранится отдельно.':'Отдельных записей нет.'):'Снега не осталось. В этом примере нет неполных блоков воды, поэтому достаточно формата 1.',
      code:[source('Поверхность',weather,476,491,[477,479,486,489],'Новая поверхность получает нулевую толщину до следующего такта.'),
        source('Чтение файла','src/Voxels/WorldSave.cpp',225,241,[227,228,230,237,238],'Считываем общую толщину и число исключений. Координаты не должны повторяться.','columns = '+columns)]
    }
  ]
  return <>
    <LessonSteps names={['Осадки','Сохранение']} index={step} select={seek} step={frames[step]}/>
    <a className="textlink worldLink" href="#roadmap/world-9">Проверить файл world.vxl в разделе сохранений →</a>
  </>
}

function Falls({rows,label}:{rows:number[][],label:string}){
  return <Diagram label={label}>
    {rows.map((row,y)=>row.map((level,x)=>{
      const h=18*Math.max(0,level)/32
      return <g key={x+10*y} transform={'translate('+(5+x*20)+' '+(5+(7-y)*18)+')'}>
        <rect width="20" height="18" fill={level<0?'#687c9b':'#e0eeff'} stroke="#cfdef0"/>
        {h>0&&<rect width="20" height={h} y={18-h} fill={level===32?'#228cdb':'#72c2ff'}/>}
      </g>
    }))}
  </Diagram>
}

export function SurfaceLesson(){
  const [step,seek]=useState(0),[width,resize]=useState(4),[wall,close]=useState(0)
  const [right,fill]=useState(28),[z,slice]=useState(40),[height,aim]=useState(50)
  const {rows,falls}=waterfall(width,!!wall)
  const dry=rows.map((row,y)=>row.map((n,x)=>n<0||x===0&&y===7?n:0))
  // Four wet cells in a two-by-two patch. Inspect the first cell.
  const drops=[[8],[8,16],[8,16,right,32],[8,right]].map(levels=>waterDrop(levels))
  const v=z/100,y=height/100,hit=waterContact(drops,v,y)
  const py=(u:number)=>133-116*waterHeight(drops,u,v)
  const diagonal=17+176*v
  const frames:LessonFrame[]=[
    {
      title:'Дойдёт ли поток до края уступа?',
      body:'В BuildWaterfalls источник питает отдельный слой воды. В узком канале струя падает до дна, затем теряет 4 единицы из 32 с каждым шагом по горизонтали. На следующем обрыве падение снова восстанавливает полный уровень.',
      figures:<><Falls label="Источник" rows={dry}/><Falls label="Путь воды" rows={rows}/></>,
      controls:<><Slider label="Длина уступа" min={1} max={8} value={width} set={resize}/>
        <Choices label="Край уступа" options={['Обрыв','Стенка']} value={wall} set={close}/></>,
      result:'На уступе слева направо — '+rows[4].slice(1,width+1).join(', ')+'. '+(falls.length===2?'Струя достигла края и падает второй раз.':wall?'Стена перекрыла выход.':'На краю осталось 4 из 32. Для следующего шага воды не хватает.'),
      code:[source('Падение',weather,363,383,[366,369,374,375,377,382,383],'Струя заполняет вертикаль до первой опоры. В воздухе она не растекается.','impacts = '+falls.length),
        source('Выходы',weather,386,400,[389,394,395,396,398],'Если есть свободный обрыв, приоритет получает выход вниз. В движке у блока четыре боковых соседа.')]
    },{
      title:'Попадёт ли луч в неполный блок?',
      body:'Слева показаны объёмы четырёх ячеек в виде сверху. Луч пересекает только выделенную ячейку с объёмом 8. Высота каждого угла зависит от соседних уровней. Диагональ делит поверхность на два треугольника.',
      figures:<>
        <Diagram label="Сверху · X/Z">
          {[8,right,16,32].map((n,i)=><g key={i} transform={'translate('+(37+i%2*68)+' '+(9+(i>>1)*68)+')'}>
            <rect width="68" height="68" fill="#318bdd" fillOpacity={.18+.65*n/32} stroke={i?'#5681a7':'#134a9c'} strokeWidth={i?1:3}/>
            <text x="34" y="41" className="tileLabel">{n}</text>
          </g>)}
          <path d="M37 9L105 77" stroke="#16468a" strokeDasharray="4 3"/>
          <path d={'M37 '+(9+68*v)+'h68'} stroke="#db5913" strokeWidth="2"/>
        </Diagram>
        <Diagram label="Сбоку · X/Y">
          <polygon points={'17,133 17,'+py(0)+' '+diagonal+','+py(v)+' 193,'+py(1)+' 193,133'} fill="#71c2ff" stroke="#2067b5" strokeWidth="2"/>
          <path d={'M'+diagonal+' 17V133'} strokeDasharray="4 3" stroke="#16468a"/>
          <path d={'M17 '+(133-y*116)+'h'+176*(hit??1)} stroke="#db5913" strokeWidth="2.5"/>
          {hit!==undefined&&<circle cx={17+hit*176} cy={133-y*116} r="5" fill="#cf4a0c" stroke="white"/>}
        </Diagram>
      </>,
      controls:<><Slider label="Вода справа" min={1} max={32} value={right} set={fill}/>
        <Slider label="Срез Z, %" max={100} value={z} set={slice}/>
        <Slider label="Высота луча, %" max={100} value={height} set={aim}/></>,
      result:hit===undefined?'Луч проходит над водой. Обход сетки продолжится.':'Первое касание на X = '+fmt(hit)+' от левой грани. '+(hit===0?'Луч уже вошёл в воду.':hit<=v?'До пересечения диагонали.':'После пересечения диагонали.'),
      code:[source('Контакт','src/Voxels/VoxelRaycast.cpp',13,31,[19,22,25,26],'Проверяем интервалы до и после диагонали. Внутри треугольника высота меняется линейно.','contact = '+(hit===undefined?'нет':fmt(hit))),
        source('Углы',world,239,250,[243,245,246,249],'Высота задаётся отступом от верха с шагом в 1/128 блока.','drops = '+drops.join(', ')),
        source('Высота',world,252,259,[255,256,257,258],'Расчёт использует ту же диагональ, что и при построении меша.')]
    }
  ]
  return <LessonSteps names={['Уступ','Луч и поверхность']} index={step} select={seek} step={frames[step]}/>
}
