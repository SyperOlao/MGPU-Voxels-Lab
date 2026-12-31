import {useState} from 'react'
import {Choices,Diagram,LessonSteps,Slider,worldExcerpt as source,type LessonFrame} from './lessonView'
import {Stack} from './lessonFigures'
import {biomes,biomeColors,blocks,blockColors,column,defaults} from './world'
import {range} from './model'

type Cell=ReturnType<typeof column>
type Props={cell:Cell,x:number,z:number,seed:number,settings:boolean,config:typeof defaults,
  configure:(c:typeof defaults)=>void,mode:number,show:(i:number)=>void,
  points:number[][],pick:(p:number[])=>void}

function Column({cell}:{cell:Cell}){
  return <Diagram label="Профиль грунта">
    {range(6).map(i=>{
      const id=!i?0:i===1?cell.top:i<=1+cell.depth?cell.subsoil:3
      return <g key={i} transform={'translate(0 '+(6+24*i)+')'}>
        <text x="24" y="16" className="smallLabel">{cell.y+1-i}</text>
        <rect x="50" width="51" height="22" rx="3" fill={blockColors[id]} stroke="#98acc3"/>
        <text x="155" y="16" className="smallLabel">{cell.y+1-i< -64||cell.y+1-i>79?'Вне мира':blocks[id]}</text>
      </g>
    })}
  </Diagram>
}

function Weights({cell}:{cell:Cell}){
  return <Diagram label="Доли биомов">
    {cell.weights.map((v,i)=><g key={i} transform={'translate(9 '+(2+i*38)+')'}>
      <text x="74" y="14" className="smallLabel">{i===3?'Горы':biomes[i]}</text>
      <text x="173" y="14" className="smallLabel">{v}</text>
      <rect y="20" width="192" height="11" rx="4" fill="var(--track)"/>
      <rect y="20" width={192*v/255} height="11" rx="4" fill={biomeColors[i]}/>
    </g>)}
  </Diagram>
}

function Climate({cell,i}:{cell:Cell,i:number}){
  return <Diagram label="Значения на карте">
    {[cell.temperature,cell.humidity,cell.slope].map((v,n)=><g key={n} transform={'translate(12 '+(6+n*49)+')'}>
      <text x="70" y="15" className={i===n+1?'gpuBlue':''}>{['Температура','Влажность','Уклон'][n]}</text>
      <text x="169" y="15">{v}</text>
      <rect width="186" height="13" y="23" rx="3" fill="var(--track)"/>
      <rect width={186*v/255} height="13" y="23" rx="3" fill={['#e68636','#2b92db','#58aa82'][n]}/>
    </g>)}
  </Diagram>
}

function Band({amplitude}:{amplitude:number}){
  const half=amplitude*62/72
  return <Diagram label="Высота мира">
    <rect x="26" y="12" width="76" height="124" fill="var(--track)" rx="5"/>
    <rect x="26" y={74-half} width="76" height={Math.max(1,2*half)} fill="#64c8a9"/>
    <path d="M15 74H113" stroke="#2464d9" strokeWidth="2"/>
    <text x="151" y="22">Y = 79</text>
    <text x="151" y="79" className="gpuBlue">Море · 7</text>
    <text x="151" y="137">Y = −64</text>
  </Diagram>
}

export function ColumnWalk({cell,x,z,seed,config,settings,configure,mode,show,points,pick}:Props){
  const [step,seek]=useState(0)
  const {version,amplitude,step:noiseStep}=config
  const coord='X = '+x+', Z = '+z, location=coord+' · Y = '+cell.y
  const terrain='VoxelTerrain.cpp'
  const controls=<Choices label="Столбец" value={points.findIndex(([a,b])=>x===a&&z===b)}
    options={points.map(p=>p.join(', '))} set={i=>pick(points[i])}/>
  const profile=<Column cell={cell}/>
  const versions=<Choices label="Версия" value={version-1} options={['v1','v2','v3','v4','v5']} set={n=>configure({...config,version:n+1})}/>
  const weights=<Weights cell={cell}/>
  const climate=<Climate cell={cell} i={mode}/>
  const key='seed = '+seed
  const mix=source('Смесь высот',terrain,232,241,[237,238,239,241],
    'Каждый биом даёт свою высоту. Blend смешивает их с исходными весами и один раз округляет до блока. Для схемы веса переведены в байты.',coord,'y = '+cell.y)
  const shares=source('Доли',terrain,223,230,[223,224,225,226,227,228,229,230],
    'Сначала выделяется доля гор, затем пустыни и леса. Остаток достаётся равнине. Максимальный исходный вес определяет биом.',...cell.weights.map((v,i)=>biomes[i]+' = '+v))
  const bytes=source('Шкала карты',terrain,242,256,[242,243,244,245,248,251,256],
    'Шкала каждого поля идёт от 0 до 255. После перевода долей в байты остаток прибавляется к наибольшей доле.', 'сумма = '+cell.weights.reduce((a,b)=>a+b,0))
  const steps:LessonFrame[]=settings?[
    {
      title:'Когда движок считает мир другим?',
      body:'Версии 1 и 2 используют семь полей. С версии 3 к ним добавляются три параметра пещер. Слот позволяет сохранить несколько копий одного мира. Погода и радиусы не меняют ключ.',
      figures:<><Stack label="Настройки" rows={['Seed · '+seed,'Версия · '+version,'Y · −64…79','Море · 7','Шаг · '+noiseStep,'Амплитуда · '+amplitude]} active={1}/>{profile}</>,
      controls:versions,result:location+'. Поменяй версию и сравни столбец в той же точке карты.',
      code:[source('Ключ мира','WorldSettings.h',23,42,[38,39,40,41],'Key сравнивает значения всех полей. В объявлении видны значения по умолчанию. Лаборатория задаёт границы от −64 до 79.',key,'version = '+version),
        source('Обзор','WorldSettings.h',49,60,[50,51,52,53],'ViewSettings хранит радиусы отдельно от ключа мира.')]
    },{
      title:'Почему амплитуда ограничена?',
      body:'Зелёный диапазон идёт от уровня моря минус амплитуда до уровня моря плюс амплитуда. Он должен целиком помещаться в границах мира.',
      figures:<><Band amplitude={amplitude}/><Stack label="Проверка" rows={['Верх · '+(7+amplitude),'Море · 7','Низ · '+(7-amplitude)]} active={1}/></>,
      controls:<Slider label="Амплитуда" max={71} value={amplitude} set={n=>configure({...config,amplitude:n})}/>,
      result:'До нижней границы 71 блок, до верхней — 72. Допустимая амплитуда ограничена меньшим расстоянием. '+location+'.',
      code:[source('Проверка настроек','WorldSettings.cpp',8,18,[11,13,15,17],'Validate проверяет обе границы, положение моря, шаг и амплитуду до генерации.', 'amplitude = '+amplitude,'noiseStep = '+noiseStep)]
    },{
      title:'Как получается столбец?',
      body:version===1?'Генератор берёт высоты четырёх узлов и смешивает их по X и Z. Шаг задаёт расстояние между узлами.':'Генератор вычисляет рельеф, климат и доли четырёх биомов. От них зависят высота и материал поверхности.',
      figures:<>{version===1?<Stack label="Версия 1" rows={['Четыре узла','Два ряда по X','Высота по Z']} active={2}/>:weights}{profile}</>,
      controls:<>{versions}<Slider label="Шаг шума" min={2} max={256} value={noiseStep} set={n=>configure({...config,step:n})}/></>,
      result:location+'. Сверху — '+blocks[cell.top].toLowerCase()+'. Сравни этот столбец и общий рисунок карты.',
      code:[source('Выбор версии',terrain,288,295,version===1?[289,290]:[291,292,294],'Для версии 1 функция сразу возвращает LegacyColumn. Начиная с версии 2 передаёт рельеф и перепады высот в Blend.',key,'version = '+version),
        version===1?source('Узлы',terrain,29,43,[30,31,32,38,39,40,42],'Деление на квадрат шага откладывается до смешивания рядов. Верхний блок имеет координату Height − 1.','Height = '+(cell.y+1)):version>=3?source('Объём',terrain,253,261,[253,254,255,256],'ShapeVolume уточняет высоту по верхнему слою породы. Карта показывает грунт до размещения объектов и воды.',location):mix]
    }
  ]:[
    {
      title:'Откуда берётся высота точки?',
      body:'Каждая цветная полоса показывает вклад одного биома. Высота столбца зависит от всех ненулевых долей. Выбери координаты или нажми на карту.',
      figures:<>{weights}{profile}</>,controls,result:location+'. На этом уровне находится верхний блок — '+blocks[cell.top].toLowerCase()+'.',
      code:[mix,shares,bytes]
    },
    ...[1,2].map(n=>({
      title:n===1?'Почему на вершинах холоднее?':'Как влажность влияет на биом?',
      body:n===1?'Температура на карте учитывает высоту. Для положительной относительной высоты генератор уменьшает тепло. Ниже моря эта поправка равна нулю.':'В сухих жарких местах растёт доля пустыни. Влажность увеличивает долю леса, а крутые склоны уменьшают её. Сравни столбцы в разных частях карты.',
      figures:<>{climate}{weights}</>,controls,
      result:coord+'. Температура '+cell.temperature+', влажность '+cell.humidity+' по шкале от 0 до 255. Биом — '+biomes[cell.biome].toLowerCase()+'.',
      code:[source('Климат',terrain,218,229,n===1?[221,223,224]:[220,222,224,225,226,227],
        'Heat и rain рассчитываются по разным полям шума. При выборе биома используются исходные значения до перевода на шкалу карты.',coord),bytes,shares]
    })),
    {
      title:'Почему сверху именно этот материал?',
      body:'Сначала выбирается биом с наибольшим весом. Дальше генератор проверяет уровень моря, уклон и высоту. Песок, камень или снег могут заменить траву.',
      figures:<>{weights}{profile}</>,controls,
      result:location+'. Биом — '+biomes[cell.biome].toLowerCase()+'. Поверхность — '+blocks[cell.top].toLowerCase()+'.',
      code:[source('Материал',terrain,258,275,cell.top===4?[264,265,266]:cell.top===3?[267,268,269]:cell.top===5?[270,271,272,273]:[258,259,260],
        'Проверки идут по порядку. Первое подходящее условие задаёт верхний материал и толщину слоя под ним.', 'top = '+blocks[cell.top],'soilDepth = '+cell.depth),shares,mix]
    }
  ]
  return <LessonSteps names={settings?['Ключ мира','Границы','Генератор']:['Высота','Температура','Влажность','Биомы']}
    index={settings?step:mode} select={settings?seek:show} step={steps[settings?step:mode]}/>
}
