import {useState} from 'react'
import {Choices,LessonSteps,type LessonFrame} from './lessonView'
import {BlockAddress,Capacity,ChunkMap,Stack} from './lessonFigures'
import {excerpt} from './traceSteps'
import {affected,chunkOf,chunkLabel,materials,palette,type Point} from './volume'

type Props={
  index:number,select:(n:number)=>void,pos?:Point,types:Set<number>,bits:number,
  last?:{point:Point,before:number,after:number}
}

const points:Point[]=[[8,5,8],[15,5,8],[15,5,15],[15,5,15]]
export function ChunkLesson({index,select,pos,types,bits:actualBits,last:edit}:Props){
  const [example,preset]=useState(0),[size,setSize]=useState(0)
  const sample=example||3
  const last=example||!edit?{point:points[sample-1],before:1,after:sample===4?3:0}:edit
  const dirty=affected(last.point,last.before,last.after)
  const [x,y,z]=!example&&pos?pos:last.point
  const [a,b,c]=last.point
  const repaint=!!(last.before&&last.after)
  const highlighted=repaint?[114,116,117]:[114]
  if(!repaint)for(const [axis,n] of [a,b,c].entries()){
    if(n%16===0||n%16===15)highlighted.push(120+2*axis+(n%16===15?1:0))
  }
  const ids=size?[0,1,2,3].slice(0,size):Array.from(types).sort((a,b)=>a-b)
  const bits=size?(size===1?0:size===2?1:2):actualBits
  const offset=(index?pos:edit)?0:1
  const controls=<Choices label="Пример правки" options={['Из модели','В центре','На стыке','В углу','Перекрасить'].slice(offset)}
    value={(example||(offset?3:0))-offset} set={i=>preset(i+offset)}/>
  const steps:LessonFrame[]=[
    {
      title:'Какие чанки нужно перестроить?',
      body:'Синий квадрат содержит правку, оранжевые — соседи по грани. Точка отмечает изменённый блок. Сравни удаление и перекраску на углу. Примеры здесь не меняют 3D-модель.',
      figures:<><ChunkMap label="Мир из 4 чанков" x={a} z={c} marked={dirty}/>
        <Stack label="Пересборка" rows={dirty.map(chunkLabel)} active={0}/></>,controls,
      result:(!example&&edit?'Последняя правка. ':'Учебный пример. ')+materials[last.before]+' → '+materials[last.after]+'. В очереди '+dirty.length+' из 4. '+(repaint?
        'Оба материала непрозрачны, поэтому видимость граней соседей остаётся прежней.':
        dirty.length===3?'Чанк по диагонали пропускаем.':'Учитываем только существующие чанки по грани.'),
      code:[
        excerpt('Обновление мира',3,109,126,highlighted,'После изменения своего чанка SetBlock проверяет края по трём осям. При перекраске функция заканчивается раньше.',
          'local = ('+[a%16,b,c%16].join(', ')+')','dirty = '+dirty.length),
        excerpt('Очередь',3,88,96,[90,92,93,95,96],'MarkDirty пропускает отсутствующих соседей. Уже ожидающий чанк получает новую ревизию и сохраняет место в очереди.')
      ]
    },{
      title:'Как найти блок внутри чанка?',
      body:'Мир начинается с X = −16 и Z = −16. На схеме слева найдём чанк с выбранным блоком, справа увеличим его до сетки 16 × 16. Ось Z идёт вниз.',
      figures:<><ChunkMap label="Чанк · XZ" x={x} z={z} marked={[chunkOf([x,y,z])]}/>
        <BlockAddress label="Локальный адрес" x={x%16} y={y} z={z%16}/></>,controls,
      result:(!example&&pos?'Выбор в модели. ':'Учебный пример. ')+'Из ('+[x-16,y,z-16].join(', ')+') вычитаем начало чанка ('+[(x>>4)*16-16,0,(z>>4)*16-16].join(', ')+'). Получаем ('+[x%16,y,z%16].join(', ')+').',
      code:[excerpt('Адрес блока',2,29,45,[31,32,37,41,42,43,44],'В C++ деление целых округляет к нулю. При отрицательном остатке ChunkIndex дополнительно вычитает единицу.',
        'chunk = '+chunkLabel(chunkOf([x,y,z])),'local X = '+x%16)]
    },{
      title:'Сколько памяти занимают индексы?',
      body:'Палитра хранит по одному экземпляру каждого типа в выбранном чанке. В ячейках достаточно записать номера этих типов. На схеме подсвечены нужные биты одного индекса.',
      figures:<><Stack label="Палитра" rows={ids.map((n,i)=>i+' · '+materials[n])} colors={ids.map(n=>n?palette[n]:'#fff')}/>
        <Capacity label="Индексы" bits={bits}/></>,
      controls:<Choices label="Типов в палитре" options={['Из модели','1 тип','2 типа','3 типа','4 типа']} value={size} set={setSize}/>,
      result:(size?'Учебный пример':'Чанк '+chunkLabel(pos?chunkOf(pos):0))+'. Типов в палитре — '+ids.length+'. '+(bits?'Для всех индексов нужно '+bits*512+' Б без учёта самой палитры.':'Во всём чанке один тип. Для него массив индексов не нужен.'),
      code:[excerpt('Repack',0,60,71,[64,65,66,67,70,71],'Repack перебирает типы в порядке ID, пропускает нулевые счётчики и подбирает ширину индекса. Воздух тоже входит в палитру, если он есть в чанке.',
        'size = '+ids.length,'bits = '+bits,'bytes = '+bits*512),
        excerpt('Когда меняется палитра',0,89,98,[94,95,96,97],'Перепаковка нужна, если появился новый материал или исчезла последняя ячейка одного из старых типов.')]
    }
  ]
  return <LessonSteps names={['Соседи','Координаты','Палитра']} index={index} select={select} step={steps[index]}/>
}
