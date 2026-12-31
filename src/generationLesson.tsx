import {useMemo,useState} from 'react'
import {Choices,LessonSteps,Slider,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {blocks,blockColors} from './world'
import {applyEdits,generateBlocks,packHalo,referenceChunk,cellCoords,cellIndex,type XYZ} from './blockGeneration'
import {ChunkChoice,origins,Slice,source,type SeedProps} from './scalingView'

const shader='Shaders/VoxelGeneration.hlsl',generator='src/Rendering/GpuGenerator.cpp'
const hex=(n:number)=>'0x'+n.toString(16).padStart(8,'0').toUpperCase()
export function GenerationLesson(props:SeedProps){
  const [step,seek]=useState(0),[place,choose]=useState(0),[edit,setEdit]=useState(0)
  const [point,pick]=useState<XYZ>([8,8,8]),[state,change]=useState(0)
  const [x,y,z]=point,at=cellIndex(x,y,z),origin=origins[place]
  const data=useMemo(()=>generateBlocks(props.seed,origin),[props.seed,origin])
  const cpu=useMemo(()=>referenceChunk(props.seed,origin),[props.seed,origin])
  const {terrain,cells,masks,columns,sites}=data
  const c=columns[x*16+z],ore=cells.filter(id=>id===8).length
  const replacement=[-1,0,9,3][edit]
  const edits=new Map<number,number>()
  if(edit)edits.set(at,replacement)
  const {words,packed,readback}=applyEdits(cells,edits)
  const halo=packHalo(packed,cpu.block)
  const expected=cpu.cells.slice()
  if(edit)expected[at]=replacement
  const matches=packed.reduce((n,id,i)=>n+Number(id===expected[i]),0)
  const start=at&~3,ids=Array.from(packed.slice(start,start+4))
  const coordinates=point.map((v,i)=>origin[i]+v).join(', ')
  const sliders=<>{['X','Y','Z'].map((axis,i)=><Slider key={axis} label={'Локальная '+axis}
    max={15} value={point[i]} set={v=>{const p:XYZ=[...point];p[i]=v;pick(p)}}/>)}</>
  const findOre=<button className="secondary" disabled={!ore} onClick={()=>pick(cellCoords(cells.indexOf(8)))}>Найти руду</button>
  const editing=<Choices label="Правка выбранного блока" options={['Без правки','Удалить','Вода','Камень']} value={edit} set={setEdit}/>
  const stages:LessonFrame[]=[
    {
      title:'Как один поток заполняет столбец?',
      body:'CPU готовит 256 столбцов и координаты растений. Четыре группы по 8 × 8 потоков получают по одному столбцу на поток. Маска из 16 бит показывает, где у породы есть опора. Над землёй могут появиться вода и деревья.',
      figures:<><Stack label="Столбец X/Z" rows={['Основа Y = '+c.baseY,'Верх Y = '+c.y,blocks[c.top],'Почва · '+c.depth]}/>
        <Slice label={'Generate · Z = '+z} cells={terrain} z={z} point={point}/></>,
      controls:sliders,
      result:'В точке ('+coordinates+') после Generate — '+blocks[terrain[at]].toLowerCase()+'. Входных точек растений для чанка — '+sites.length+'. Жёлтая рамка отмечает выбранный блок.',
      code:[
        source('Маска',shader,126,144,[126,131,140,141,142,143],'Два слоя сверху и снизу позволяют проверить вертикальные цепочки из трёх блоков на границах чанка.','mask = '+masks[x*16+z].toString(2).padStart(16,'0')),
        source('Материал',shader,145,160,[149,151,152,154,156,158],'Индекс растёт сначала по Z, затем по Y и X.','index = '+at,'ID = '+terrain[at]),
        source('Вход CPU',generator,154,170,[158,159,160,161,167],'Высота, слои почвы и параметры пещер занимают четыре целых числа.'),
        source('Плотность',shader,84,96,[85,86,89,91,92],'Поля залов и тоннелей проверяются только под защитным слоем.','cover = '+c.cover)
      ]
    },{
      title:'Почему жила не заполняет пещеру?',
      body:'Veins проверяет 4 × 4 × 4 области вокруг чанка. В каждой из них seed задаёт начало, наклон и изгиб жилы. Вдоль линии шейдер пробует заменить камень в центре и у шести соседей.',
      figures:<><Slice label="До Veins" cells={terrain} z={z} point={point}/><Slice label="После Veins" cells={cells} z={z} point={point}/></>,
      controls:<>{findOre}{sliders}</>,
      result:'Блоков руды во всём чанке — '+ore+'. В точке ('+coordinates+') '+blocks[terrain[at]]+' → '+blocks[cells[at]]+'. '+(ore?'Оранжевым выделена руда.':'Попробуй первый чанк с seed 17.'),
      code:[
        source('Замена',shader,162,170,[164,166,169],'Атомарная операция заменяет только камень минимум на четыре блока ниже поверхности и выше дна мира.','ore = '+ore),
        source('Жила',shader,173,192,[176,177,181,185,187,190],'Координаты жилы общие для соседних чанков. Каждый поток пишет только в свой чанк.'),
        source('Порядок',generator,197,208,[198,199,202,203,207],'Барьеры UAV разделяют запись рельефа, размещение руды и применение правок.')
      ]
    },{
      title:'Как четыре ID помещаются в одно слово?',
      body:'В ApplyEdits один поток обрабатывает четыре соседних блока по Z. Выбери правку для жёлтой ячейки. При смене координат пробная правка перемещается вместе с ней.',
      figures:<><Slice label="До правки" cells={cells} z={z} point={point}/>
        <Stack label={'Слово № '+(at>>2)} rows={ids.map((id,i)=>'Байт '+i+' · '+blocks[id])} colors={ids.map(id=>blockColors[id])} active={at&3}/></>,
      controls:<>{editing}{findOre}{sliders}</>,
      result:'Ячейка '+at+' · '+blocks[cells[at]]+' → '+blocks[packed[at]]+'. Слово '+hex(words[at>>2])+'. Первому байту соответствует крайняя правая пара цифр.',
      code:[source('Упаковка',shader,195,213,[198,200,204,208,209,212],'Сдвиг на 0, 8, 16 или 24 бита выбирает один байт. Нулевой код правки оставляет его без изменений.','edit = '+(replacement+1),'shift = '+8*(at&3),'word = '+hex(words[at>>2]))]
    },{
      title:'Когда можно принять результат?',
      body:'Копия нужна процессору для луча, физики и сохранения. Если есть правки, он получает и исходные ID. После сигнала fence движок сверяет билет с текущим запросом. Новая правка делает старый результат неактуальным.',
      figures:<><Slice label="C++ · Wasm" cells={expected} z={z} point={point}/><Slice label="Модель шейдера" cells={packed} z={z} point={point}/></>,
      controls:<>{editing}<Choices label="Состояние задания" options={['Готово','Ждём fence','Новая правка']} value={state} set={change}/></>,
      result:'Совпало '+matches+' из 4096 ID. Чтение — '+readback+' Б. '+['Билет актуален, чанк можно опубликовать.','GPU ещё пишет. Проверим в следующем кадре.','Ревизия сменилась. Отбрасываем старый результат.'][state],
      code:[
        source('Копирование',generator,210,219,[211,213,214,218],'При наличии правок второй участок буфера хранит исходный чанк.','readbackBytes = '+readback),
        source('Fence',generator,248,258,[250,252,257],'Если запись ещё идёт, Pop сразу возвращает пустой результат.'),
        source('Билет','src/Voxels/TerrainStream.cpp',375,385,[379,380,381,382,383],'Даже готовый чанк может относиться к другому миру или старой ревизии.')
      ]
    },{
      title:'Что получит GPU-мешер?',
      body:'Для свежего чанка GPU-мешер берёт центральные ID прямо из видеопамяти. PackHalo добавляет по слою соседей с шести сторон. Рёбра и углы остаются пустыми. Пунктир отделяет соседей от центра.',
      figures:<><Slice label="Центр · 16³" cells={packed} z={z}/><Slice label="PackHalo · 18³" cells={halo} z={z}/></>,
      controls:<Slider label="Срез Z" max={15} value={z} set={n=>pick([x,y,n])}/>,
      result:'На входе '+(6*16*16)+' Б соседей и 64 Б заголовка вместо '+(halo.length+64)+' Б полного снимка. После локального изменения ID движок снова передаёт полный снимок до новой генерации.',
      code:[source('Соседи','Shaders/VoxelMeshing.hlsl',82,97,[85,86,88,89,91,94],'Число выходов за пределы чанка определяет источник ID.','center = 4096','halo = 1536'),
        source('Запись','Shaders/VoxelMeshing.hlsl',99,107,[102,103,105,106],'На выходе 18³ ячеек, по четыре ID в слове.','bytes = '+halo.length)]
    }
  ]
  return <>
    <ChunkChoice {...props} place={place} change={choose}/>
    <LessonSteps names={['Generate','Veins','ApplyEdits','Сверка с CPU','PackHalo']} index={step} select={seek} step={stages[step]}/>
    <a className="textlink worldLink" href="#roadmap/step-9">Продолжить разбор в GPU Merge →</a>
    <a className="textlink worldLink" href="#compute/voxels/lod">Как GPU упрощает чанк и собирает три диапазона граней →</a>
  </>
}
