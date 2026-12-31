import {useState} from 'react'
import {Choices,Diagram,LessonView,Slider,type LessonFrame,type LessonProps} from './lessonView'
import {paletteExample} from './lessonModels'
import {paletteReadings} from './architectureScene'
import {materials,palette as colors} from './volume'
import {range} from './model'
import {excerpt} from './traceSteps'
import {withUnit} from './assembly'

export const paletteTitles=['Упаковка','Размер','Чтение']
const color=(id:number)=>id?colors[id]:'#e4ecfa'

function Swatches({palette,selected}:{palette:number[],selected?:number}){
  return <Diagram label="Палитра чанка">
    {palette.map((id,i)=><g key={id} transform={'translate(23 '+(75-palette.length*17+i*34)+')'}>
      <rect width="164" height="30" rx="6" fill={i===selected?'var(--diagram-highlight)':'var(--surface)'} stroke={i===selected?'#2360ca':'var(--edge)'}/>
      <text x="19" y="21" className="tileLabel">{i}</text>
      <rect x="39" y="5" width="22" height="20" rx="3" fill={color(id)}/>
      <text x="110" y="20">{materials[id]}</text>
    </g>)}
  </Diagram>
}

export function PaletteLesson({index,go,extended}:LessonProps){
  const [size,resize]=useState(3),[cell,select]=useState(5)
  const packed=paletteExample(size,cell)
  const {palette,bits,slots,bytes,bit,byte,shift,value,slot,type}=packed
  const change=<><span>Типов в чанке</span><Choices label="Типов в палитре" options={['1','2','3','4']} value={size-1} set={i=>resize(i+1)}/></>
  const swatches=<Swatches palette={palette} selected={index===2?slot:undefined}/>
  const amount=withUnit(bits,'бит','бита','бит')
  const steps:LessonFrame[]=[
    {
      title:'Зачем заменять материал номером?',
      body:'У каждого блока есть тип. Внутри чанка типы часто повторяются. Pack один раз составляет список встреченных типов — палитру. В ячейках достаточно хранить позиции в этом списке.',
      figures:<><Diagram label="Первые 16 ячеек">
        {slots.map((s,i)=><g key={i} transform={'translate('+(25+i%4*41)+' '+(6+Math.floor(i/4)*36)+')'}>
          <rect width="37" height="32" fill={color(palette[s])} rx="4" stroke="#b3c9e6"/>
          <text x="18" y="22" className="tileLabel sampleLabel">{s}</text>
        </g>)}
      </Diagram>{swatches}</>,controls:change,link:6,
      result:size===1?'Весь чанк состоит из камня. Все блоки используют одну запись палитры.':
        'Камень имеет тип 3. В этой палитре его индекс равен '+palette.indexOf(3)+'. Воздух тоже занимает место в списке.',
      code:[
        excerpt('Упаковка',0,35,46,size===1?[35,36,46]:[35,40,41,44],
          'Repack строит палитру. slots переводит номер типа в индекс. Для однородного чанка цикл WriteIndex пропускается.',
          'Uniform() = '+(size===1),'palette = ['+palette.join(', ')+']'),
        excerpt('Порядок типов',0,60,68,[64,65,66,67],
          'Типы перебираются по возрастанию номера. Пропущенные типы не занимают места в палитре.',
          'size = '+size,'slot[3] = '+palette.indexOf(3))
      ]
    },
    {
      title:'Сколько памяти займут индексы?',
      body:'В чанке 16³ = 4 096 ячеек. Одному типу хватает общей записи. Для двух типов нужен один бит на ячейку, для трёх и четырёх — два. Восемь бит составляют один байт.',
      figures:<>{swatches}<Diagram label="Байты индексов">
        {[0,512,1024,1024].map((n,i)=><g key={i} transform={'translate(0 '+(9+i*35)+')'}>
          <text x="17" y="18">{i+1}</text>
          <rect x="33" width="110" height="23" rx="4" fill="var(--track)"/>
          <rect x="33" width={n/1024*110} height="23" rx="4" fill={i===size-1?'#2364da':'#b9d1f6'}/>
          <text x="175" y="18" className={i===size-1?'gpuBlue':''}>{n}</text>
          {i===size-1&&<path d="M3 26H198" stroke="#2364da" strokeWidth="2"/>}
        </g>)}
      </Diagram></>,controls:change,link:6,
      result:'4 096 × '+bits+' ÷ 8 = '+bytes+' Б. Здесь учитываем только массив индексов. Палитра и счётчики хранятся отдельно.',
      code:[
        excerpt('Расчёт размера',0,64,71,[65,67,70,71],'size считает разные типы. bits задаёт число бит на одну ячейку. Размер вектора packed измеряется в байтах.',
          'size = '+size,'bits = '+bits,'packed.size() = '+bytes),
        excerpt('Смена палитры',0,93,104,[95,96,97,100,103],
          'При редактировании палитру пересобирают, если материал появился впервые или последний блок старого типа исчез. Затем записывают новый индекс.',
          'bits_ = '+bits)
      ]
    },
    {
      title:'Как прочитать один блок?',
      body:bits?'Выбери ячейку первого ряда. Умножь её номер на число бит в индексе. Так получишь начало нужной группы битов. Синим выделены биты выбранной ячейки, младший бит справа.':
        'Если тип всего один, IndexAt сразу возвращает ноль. GetBlock берёт первый материал палитры. Отдельный массив индексов здесь не нужен.',
      figures:<><Diagram label={bits?'Байт № '+byte:'Общий индекс'}>
        {bits?<>{range(8).map(i=>{
          const j=7-i,hit=j>=shift&&j<shift+bits
          return <g key={i} transform={'translate('+(6+i*25)+' 53)'}>
            <text x="11" y="-10" className="smallLabel">{j}</text>
            <rect width="23" height="36" rx="4" fill={hit?'#2364da':'var(--diagram-cell)'}/>
            <text x="11" y="24" className={hit?'lightLabel':'tileLabel'}>{(value>>j)&1}</text>
          </g>
        })}<text x="105" y="122">Сдвиг · {shift}</text></>:<><text x="105" y="73" className="numberLabel">0</text><text x="105" y="111">Без чтения байта</text></>}
      </Diagram>{swatches}</>,
      controls:<>{change}<Slider label="Ячейка" value={cell} max={15} set={select}/></>,link:6,
      result:(bits?'Ячейка '+cell+' × '+amount+' → бит '+bit+'. ':'')+'Индекс '+slot+' в палитре означает «'+materials[type]+'».',
      code:[
        excerpt('Чтение индекса',0,49,58,bits?[51,52,57]:[50,57],bits?
          'Целая часть bit / 8 даёт номер байта. Сдвиг bit % 8 ставит нужные биты справа, маска отбрасывает остальные.':
          'Проверка bits_ == 0 защищает от обращения к пустому массиву. Индекс 0 указывает на камень.',
          'cell = '+cell,'bits_ = '+bits,'IndexAt = '+slot),
        excerpt('Координаты',0,13,15,[14],'В первом ряду X и Y равны нулю, поэтому номер ячейки совпадает с координатой Z.',
          'Offset(0, 0, '+cell+') = '+cell)
      ]
    }
  ]
  return <LessonView step={steps[index]} go={go} insight={extended?paletteReadings(packed,cell)[index]:undefined}/>
}
