import {useMemo,useState} from 'react'
import {Choices,Diagram,LessonSteps,Slider,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {cellIndex,referenceChunk,type XYZ} from './blockGeneration'
import {filterReady,fitWindow,reduceChunk,selectLod,type Budget} from './chunkLod'
import {ChunkChoice,origins,Slice,source,type SeedProps} from './scalingView'
import {blocks} from './world'

const lod='src/Voxels/ChunkLod.h',reduce='src/Voxels/ChunkLod.cpp',budget='src/Voxels/StreamBudget.h'
const initial:Budget={xz:8,y:2,ram:512,vram:512,gpuMesh:true,gpuGeneration:false}
const format=(v:number)=>v.toLocaleString('ru-RU',{maximumFractionDigits:1})

function Memory({label,data,limits}:{label:string,data:ReturnType<typeof fitWindow>['plan'],limits:Budget}){
  return <Diagram label={label}>
    <text x="105" y="19" className="gpuBlue">Радиус {data.radius}</text>
    {(['ram','vram'] as const).map((key,i)=>{
      const ratio=data[key]/limits[key]
      return <g key={key} transform={'translate(0 '+(28+i*46)+')'}>
        <text x="105" y="16" className={ratio>1?'warnLabel':'okLabel'}>{key.toUpperCase()} · {format(data[key])} МиБ</text>
        <rect x="12" y="24" width="186" height="10" rx="4" fill="var(--track)"/>
        <rect x="12" y="24" width={186*Math.min(ratio,1)} height="10" rx="4" fill={ratio>1?'#e78239':'#219d8c'}/>
      </g>
    })}
    <text x="105" y="143">{data.ring?'С предзагрузкой':'Без предзагрузки'}</text>
  </Diagram>
}

function memoryStep(limits:Budget,set:(v:Budget)=>void):LessonFrame{
  const {requested,plan}=fitWindow(limits)
  const {gpuMesh,gpuGeneration}=limits
  return {
    title:'Сколько чанков поместится в память?',
    body:'Сначала движок резервирует место для окна и дополнительного кольца. Если хотя бы один лимит превышен, он снимает кольцо и затем уменьшает радиус X/Z по одному чанку. Здесь окно в середине мира, без старых мешей и правок.',
    figures:<><Memory label="Запрос" data={requested} limits={limits}/><Memory label="План" data={plan} limits={limits}/></>,
    controls:<>
      <Choices label="Мешер" options={['GPU Merge','CPU Greedy']} value={gpuMesh?0:1} set={i=>set({...limits,gpuMesh:!i})}/>
      <Choices label="Генератор" options={['Генератор CPU','Генератор GPU']} value={+gpuGeneration} set={i=>set({...limits,gpuGeneration:!!i})}/>
      <Slider label="Радиус X/Z" max={128} value={limits.xz} set={xz=>set({...limits,xz})}/>
      <Slider label="Радиус Y" max={4} value={limits.y} set={y=>set({...limits,y})}/>
      <Slider label="RAM, МиБ" min={128} max={1024} value={limits.ram} set={ram=>set({...limits,ram})}/>
      <Slider label="VRAM, МиБ" min={64} max={1024} value={limits.vram} set={vram=>set({...limits,vram})}/>
      <button className="secondary" onClick={()=>set({...initial,xz:128,ram:128,vram:64})}>Пример 128 / 64 МиБ</button>
      <button className="secondary" onClick={()=>set(initial)}>Сбросить</button>
    </>,
    result:'Активных чанков — '+format(plan.count)+' из '+format(requested.count)+'. '+(plan.ring?'Резерв помещается.':'Предзагрузка отключена.')+' Расчёт относится к подгрузке. Текстуры и буферы экрана учитываются отдельно.',
    code:[
      source('Лимиты',budget,46,67,[51,56,61,62,63,64,65],'Для каждого результата GPU-мешера выделяется одна страница VRAM по 64 КиБ. CPU-мешеру нужны две.','radius = '+plan.radius,'prefetch = '+plan.ring),
      source('Резерв',budget,33,44,[33,37,41,42,43],'В резерв входят палитры, таблицы столбцов, очередь и перекрытие двух окон.','count = '+plan.count)
    ]
  }
}

export function LodLesson(props:SeedProps){
  const [step,seek]=useState(0),[place,choose]=useState(0),[z,slice]=useState(8)
  const [mode,limit]=useState(0),[distance,move]=useState(7),[level,setLevel]=useState(2)
  const [edit,modify]=useState(0),[loaded,finish]=useState(2),[limits,set]=useState(initial)
  const raw=useMemo(()=>referenceChunk(props.seed,origins[place]).cells,[props.seed,place])
  const point:XYZ=[8,8,z],at=cellIndex(...point)
  const cells=raw.slice()
  if(edit)cells[at]=cells[at]?0:3
  const reduced=reduceChunk(cells,level,edit?[at]:[])
  const changes=reduced.reduce((sum,id,i)=>sum+Number(id!==cells[i]),0)
  const scale=1<<level
  function select(d:number,m:number){
    move(d);limit(m);setLevel(previous=>selectLod([d,0,0],previous,[2,0,1][m]))
  }
  const compare=<><Slice label={'Мир · Z = '+z} cells={cells} z={z} frame point={edit?point:undefined} box={4}/>
    <Slice label={'Рендер · шаг '+scale} cells={reduced} z={z} frame point={edit?point:undefined} box={4}/></>
  const settings=<>
    <Choices label="Максимальный шаг" options={['Авто','Полный','Шаг до 2']} value={mode} set={m=>select(distance,m)}/>
    <Slider label="Расстояние в чанках" max={10} value={distance} set={d=>select(d,mode)}/>
    <Slider label="Срез Z" max={15} value={z} set={slice}/>
  </>
  const target=[0,0,1],ready=target.map((_,i)=>i<loaded),visible=filterReady([2,2,2],target,ready)
  const frames:LessonFrame[]=[
    {
      title:'На каком расстоянии меняется шаг?',
      body:'Расстояние равно наибольшему смещению по X, Y или Z. При удалении от камеры шаг увеличивается на 4-м и 7-м чанках. На обратном пути он уменьшается на 5-м и 2-м. Проведи ползунок в обе стороны.',
      figures:compare,controls:settings,
      result:'LOD '+level+' · шаг '+scale+'. В копии для рендера изменено '+changes+' из 4096 ячеек. '+(mode===0&&(distance===3||distance===6)?'Здесь результат зависит от предыдущего уровня.':'Для выбора блока лучом движок использует исходный мир.'),
      code:[source('Выбор LOD',lod,23,29,[24,26,27,28],'Два порога для каждого перехода предотвращают постоянную смену меша при небольших движениях камеры.','d = '+distance,'level = '+level),
        source('Копия',reduce,5,14,[6,8,11,14],'Однородный или полностью непрозрачный чанк остаётся без изменений.','step = '+scale)]
    },{
      title:'Что сохраняется при упрощении?',
      body:'Если заполнено меньше половины куба, остаётся воздух. Иначе побеждает самый частый верхний материал непустых столбцов. При равенстве выбирается меньший ID. Пунктир показывает границу точного внешнего слоя.',
      figures:compare,controls:<>{settings}<Choices label="Изменить ячейку" value={edit}
        options={['Исходный мир',raw[at]?'Удалить блок':'Поставить камень']} set={modify}/></>,
      result:'В (8, 8, '+z+') '+blocks[cells[at]]+' → '+blocks[reduced[at]]+'. '+(edit?'Жёлтая рамка показывает срез защищённой области 4³ вокруг правки.':'Вода, стволы и опоры стволов защищены. Включи правку, чтобы сохранить ещё одну область 4³.'),
      code:[source('Голосование',reduce,17,34,[24,25,28,29,32,33,34],'Столбец даёт один голос независимо от его высоты.','changed = '+changes),
        source('Граница',reduce,38,51,[38,39,40,44,47,48],'Индексы 0 и 15 остаются точными по всем осям. Сухая сторона берега сохраняется.'),
        source('Правки',lod,14,18,[15,17],'В маске из 64 бит один бит отвечает за область 4 × 4 × 4. Даже удалённый блок защищён от заполнения.')]
    },{
      title:'Почему готовый меш иногда ждёт соседа?',
      body:'После телепортации три чанка ещё показывают LOD 2. Слева направо готовятся уровни 0, 0 и 1. Вне полосы соседи имеют уровень 1. Меняй число готовых замен и следи за экраном.',
      figures:<><Stack label="Новые меши" rows={target.map((v,i)=>'LOD '+v+(ready[i]?' · готов':' · ждём'))}/>
        <Stack label="На экране" rows={visible.map((v,i)=>'Чанк '+(i+1)+' · LOD '+v)} colors={visible.map(v=>v===2?'#8b9bb4':'#21ae97')}/></>,
      controls:<Slider label="Готово замен" max={3} value={loaded} set={finish}/>,
      result:['Пока все три старых меша остаются на экране.','Первый чанк ждёт второй. Нельзя поставить шаг 1 рядом с шагом 4.','Второй ждёт третий. Повторный проход откладывает и первый чанк.','Три замены публикуются вместе. Уровни соседей отличаются максимум на единицу.'][loaded],
      code:[source('FilterReady',lod,35,52,[37,43,46,48,51],'Удаляем из списка готовых несовместимые замены, пока список не перестанет меняться.','ready = '+loaded,'visible = '+visible.join(', '))]
    },memoryStep(limits,set)
  ]
  return <>
    {step<2&&<ChunkChoice {...props} place={place} change={choose}/>}
    <LessonSteps names={['Расстояние','Упрощение','Соседи','Память']} step={frames[step]} index={step} select={seek}/>
    <a className="textlink worldLink" href="#roadmap/world-11">6.5.11 · Генерация блоков на GPU →</a>
  </>
}
