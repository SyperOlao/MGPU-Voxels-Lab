import excerpts from './stageSnippets.json'
import {tileSize,maxY,minY,observeStage,Options,Position,Stage,StageVolume} from './stageRunner'
import {blocks} from './world'
import type {Point} from './volume'

type Capture=ReturnType<typeof observeStage>
type Read=StageVolume['block']
type Highlight=(x:number,y:number,z:number)=>boolean
type Bounds={left:number,right:number,back:number,front:number,low:number,high:number}
export type StageStep={
  title:string,text:string,values:string[],source:typeof excerpts[6][number],active:number[],
  world:StageVolume,point:Point,highlight:Highlight,ray:boolean,count:number,low:number,high:number
}
const none=-2147483647
// Coordinates in the lab presets and their neighbouring chunks fit in 9 bits.
const key=(x:number,y:number,z:number)=>((x+256)*144+y-minY)*512+z+256
const xyz=(e:Int32Array):Point=>[e[1],e[2],e[3]]
const binary=(n:number,width:number)=>n.toString(2).padStart(width,'0')
const chunk=(p:Point)=>p.map(n=>n>>4).join(', ')
const same=(e:Int32Array,p:Point)=>e[1]===p[0]&&e[2]===p[1]&&e[3]===p[2]

function clip(w:StageVolume,x:number,z:number,r:number,low:number,high:number,ahead=0):Bounds{
  return {left:Math.max(w.left,x-r),right:Math.min(w.right,x+r),
    back:Math.max(w.back,z-r),front:Math.min(w.front,z+ahead),
    low:Math.max(minY,low),high:Math.min(maxY,high)}
}

// Aggregate repeated calls by operation. Each frame has its own immutable
// block view. Stepping backwards never executes an edit in the actual lesson.
function sequence(stage:Stage,c:Capture,box:Bounds){
  const frames:StageStep[]=[]
  const {left,right,back,front,low,high}=box
  const w=right-left+1,h=high-low+1
  const offset=(x:number,y:number,z:number)=>((z-back)*h+y-low)*w+x-left
  const inside=(x:number,y:number,z:number)=>x>=left&&x<=right&&y>=low&&y<=high&&z>=back&&z<=front
  const {x,y,z}=c.target
  function add(file:number,active:number[],title:string,text:string,values:string[],
               read:Read,point:Point=[x,y,z],mark?:Highlight,ray=false){
    const data=new Uint8Array(w*h*(front-back+1))
    const previous=frames.at(-1)?.world
    const hot=new Uint8Array(data.length)
    let count=0
    for(let k=back;k<=front;k++)for(let j=low;j<=high;j++)for(let i=left;i<=right;i++){
      const n=offset(i,j,k)
      data[n]=read(i,j,k)
      if(mark?mark(i,j,k):previous&&previous.block(i,j,k)!==data[n]){hot[n]=1;count++}
    }
    const block:Read=(i,j,k)=>inside(i,j,k)?data[offset(i,j,k)]:0
    const highlight:Highlight=(i,j,k)=>inside(i,j,k)&&!!hot[offset(i,j,k)]
    const world={...c.world,left,right,back,front,block}
    frames.push({title,text,values,active,source:excerpts[stage][file],world,point,highlight,ray,count,low,high})
  }
  return {add,frames,box,inside}
}
function caves(c:Capture){
  const {target:{x,y,z},world:w,sample,options}=c
  const top=options.previous||y===minY?y+10:Math.max(y+10,Math.min(y+32,sample(x,y,z)[0]+3))
  const box=clip(w,x,z,12,y-11,top)
  const {add,frames}=sequence(6,c,box)
  const col:Highlight=(i,_j,k)=>i===x&&k===z
  const at:Point=[x,y,z]
  const first=(y>>4)*16,ly=y-first
  if(options.previous){
    const top=Array.from({length:144},(_,i)=>79-i).find(j=>w.block(x,j,z))??minY
    add(2,[327,328,334],'Получаем столбец','Генератор v2 читает высоту и материалы из карты поверхности.', ['column.y = '+top],(i,j,k)=>col(i,j,k)?w.block(i,j,k):0,at,col)
    add(2,[336,337,338],'Заполняем до высоты','Версия 2 пишет материал по высоте. В этом режиме поле плотности не вызывается.', ['generatorVersion = 2'],w.block)
    add(2,[339,364],'Возвращаем чанк','Для сравнения с пещерами включи v3. Координаты и seed останутся теми же.', ['ly = '+ly],w.block,at,col)
    return frames
  }
  const [base,cover,displacement,density,hall,a,b,raw,runs,mask]=sample(x,y,z)
  const unit=4096,threshold=(options.width??4)*155
  const field=(i:number,j:number,k:number)=>sample(i,j,k)
  const rock=(i:number,j:number,k:number)=>j===minY||field(i,j,k)[3]>=0
  const column:Read=(i,j,k)=>j<=field(i,j,k)[0]?3:0
  const relief:Read=(i,j,k)=>rock(i,j,k)?3:0
  const halls:Read=(i,j,k)=>rock(i,j,k)&&field(i,j,k)[4]<=1950?3:0
  const rawRock:Read=(i,j,k)=>field(i,j,k)[7]&(1<<((j&15)+2))?3:0
  const supported:Read=(i,j,k)=>field(i,j,k)[9]&(1<<(j&15))?3:0
  const value=(n:number)=>n===none?'пропуск':String(n)
  add(3,[181,183,184,185],'Исходный профиль','Сохраняем высоту до вырезания пещер. Золотой столбец проходит через выбранную точку. Серым показана порода до назначения материалов.',
    ['baseY = '+base,'displacement = '+displacement,'cover = '+cover],column,at,col)
  add(0,[150,151,152,153],'Глубина и плотность','Один блок глубины даёт 4096 единиц плотности. Для дна мира и ячеек выше предела функция возвращает ответ сразу.',
    density===none?['y = '+y,'Rock = '+(y===minY)]:['depth = '+(base-y),'density = '+(base-y)*unit],column,at,
    (i,j,k)=>j===sample(i,j,k)[0])
  add(0,[154,155,156],'Скалы и навесы','Вблизи поверхности поле cliffs меняет плотность. Отрицательная плотность означает воздух. Подсветка показывает места изменения границы.',
    ['density = '+value(density),density===none?'ранний выход':density<0?'воздух':'порода'],relief)
  add(0,[157],'Защищаем свод','Если плотность неотрицательна и меньше cover × 4096, генератор сохраняет породу. Для более плотных ячеек он проверяет залы и тоннели.',
    ['cover × Unit = '+cover*unit,'density = '+value(density)],relief,at,
    (i,j,k)=>{const row=sample(i,j,k);return row[3]>=0&&row[3]<row[1]*unit})
  add(0,[161],'Вырезаем залы','Там, где поле halls превышает 1950, остаётся воздух. «Пропуск» означает, что для выбранной точки функция уже вернула результат.',
    ['halls = '+value(hall),'порог = 1950'],halls)
  add(0,[162,163],'Проверяем тоннели','Тоннель возникает на пересечении двух полос. Обе величины по модулю должны быть меньше width. Если первая проверка сохраняет породу, C++ не вычисляет вторую.',
    ['width = '+threshold,'A = '+value(a),'B = '+value(b)],rawRock)
  add(1,[171,172,173],'Собираем 20 бит','К 16 высотам чанка добавляем две соседние ячейки сверху и снизу. Младший бит справа. У выбранной ячейки индекс ly + 2.',
    ['raw = '+binary(raw,20),'бит = '+(ly+2)],rawRock,at,(i,j,k)=>col(i,j,k)&&j>=first-2&&j<=first+17)
  add(1,[174],'Находим тройки','Побитовое И трёх сдвигов находит начала вертикальных отрезков из трёх блоков. Одиночные выступы не дают такого совпадения.',
    ['runs = '+binary(runs,20)],rawRock,at,(i,j,k)=>!!(sample(i,j,k)[8]&(1<<((j&15)+2))))
  add(1,[175],'Убираем тонкие обломки','Расширяем каждую тройку на все три её ячейки и отбрасываем запасные биты. Остаётся маска одного столбца в чанке.',
    ['mask = '+binary(mask,16),'ly = '+ly,'бит = '+((mask>>ly)&1)],supported)
  add(2,[341,342,345,346],'Записываем материалы','Только для установленных битов вызывается Material. Поверхность получает свой материал, под ней остаются грунт и камень.',
    ['y = '+y,'блок = '+blocks[w.block(x,y,z)]],w.block)
  add(2,[364],'Готовый рельеф','Итог содержит исходные блоки генератора v3. Поверни модель, чтобы рассмотреть пустоты под сводом.', ['чанк = ('+chunk(at)+')'],w.block,at,()=>false)
  return frames
}

function features(c:Capture){
  const {world:w,writes,target:{x,y,z},options}=c
  const at:Point=[x,y,z]
  const distance=(e:Int32Array)=>(e[1]-x)**2+(e[2]-y)**2+(e[3]-z)**2
  // Prefer the last writer of the selected cell. A trunk can replace leaves.
  const owner=writes.slice().reverse().find(e=>same(e,at))??writes.slice().sort((a,b)=>distance(a)-distance(b))[0]
  if(!owner){
    const seq=sequence(7,c,clip(w,x,z,10,y-9,y+8,5))
    seq.add(5,[349,350],'Проверка руды','В загруженной области рядом с точкой нет записей объектов. Загрузи столбцы или выбери другую точку.', ['записей = 0'],w.block)
    seq.add(5,[362,364],'Проверка растений','Генератор возвращает блоки без новых растений в этой области.', ['столбцов = '+(options.loaded??4)],w.block)
    return seq.frames
  }
  const [,,,,type,,ox,oy,oz,a,b,d]=owner
  const ore=type===8
  const root:Point=[ox,oy,oz]
  const events=writes.filter(e=>e[6]===ox&&e[7]===oy&&e[8]===oz&&(e[4]===8)===ore)
  const focus=xyz(owner)
  const box=clip(w,ox,oz,ore?8:7,oy-(ore?7:4),oy+(ore?7:Math.max(6,a+3)),ore?8:7)
  const {add,frames,inside}=sequence(7,c,box)
  const source=new Map<number,number>()
  for(const e of events)if(!source.has(key(...xyz(e))))source.set(key(...xyz(e)),e[5])
  const base:Read=(i,j,k)=>source.get(key(i,j,k))??c.pristine.block(i,j,k)
  const info=same(owner,at)?'':'В выбранной ячейке нет записи объекта. Показываем ближайшую. '
  // Plant finishes its entire trunk loop before the first Crown call.
  const group=(e:Int32Array)=>ore?e[12]:e[2]-oy+(e[4]===7?a:0)
  const parts=[...new Set(events.map(group))].sort((a,b)=>a-b)
  const chunks=new Set(events.map(e=>chunk(xyz(e))))
  const ids=new Map<number,number>()
  // A plant or vein can be generated by several chunks. Reunite their
  // successful writes by global anchor and loop iteration, then apply edits.
  const complete:Read=(i,j,k)=>ids.get(key(i,j,k))??base(i,j,k)
  if(ore){
    const cut:Read=(i,j,k)=>k<=oz?base(i,j,k):0
    add(5,[349,350],'Камень до появления руды',info+'В разрезе видна порода до записи выбранной жилы. PlaceOre вызывается после заполнения рельефа.',
      ['опора = ('+root.join(', ')+')'],cut,root,(i,j,k)=>source.has(key(i,j,k)))
    add(2,[95,96,97,107,108],'Ищем жилу в соседних областях','Для каждого чанка генератор проверяет соседние области. Дальше показаны только ячейки этой жилы, чтобы их было видно сквозь камень.',
      ['чанков = '+chunks.size,'ячеек = '+source.size],
      (i,j,k)=>source.has(key(i,j,k))?base(i,j,k):0,root)
    add(2,[109,110,111,112,113,114,115],'Направление и наклон','Из одних и тех же битов каждый чанк получает положение и форму жилы. Золотом отмечена первая группа точек.',
      ['axis = '+a,'slope = '+b,'half = '+d],
      (i,j,k)=>source.has(key(i,j,k))?base(i,j,k):0,xyz(events[0]),
      (i,j,k)=>events.some(e=>group(e)===parts[0]&&same(e,[i,j,k])))
  }else{
    add(1,[134,135,139,141,142],'Находим опору растения',info+'Область поиска шире чанка. На модели выделено основание. Остальные растения служат ориентиром.',
      ['X = '+ox,'Z = '+oz,'чанков = '+chunks.size],base,root,(i,j,k)=>i===ox&&k===oz)
    const neighbor=events.some(e=>(e[1]>>4)!==(ox>>4)||(e[3]>>4)!==(oz>>4))
    add(1,neighbor?[144,145,147,149]:[144,145],'Читаем высоту грунта',
      neighbor?'Для кроны за границей чанка высота опоры запрашивается по мировым координатам. Разные чанки находят одно растение.':'Когда опора внутри чанка, высота уже есть в tile.',
      ['ground.y = '+oy,'граница X/Z = '+(neighbor?'да':'нет')],base,root,(i,j,k)=>j===oy&&Math.abs(i-ox)<=2&&Math.abs(k-oz)<=2)
    add(0,[58,61,62,65,66,67],'Выбираем форму растения',
      a?'Значение roll прошло проверку treeChance. Из типа биома и битов генератор получает высоту ствола.':'Выпал куст. Высота ствола равна нулю, поэтому первыми появятся листья.',
      ['roll = '+b,'treeChance = '+d,'trunk = '+a],base,[ox,oy+1,oz],()=>false)
  }
  for(const n of parts){
    const batch=events.filter(e=>group(e)===n)
    for(const e of batch)ids.set(key(...xyz(e)),e[4])
    const pos=xyz(batch[0])
    const lines=[...new Set(batch.map(e=>e[0]))]
    const leaf=batch[0][4]===7
    const read:Read=ore?(i,j,k)=>ids.get(key(i,j,k))??0:complete
    const hot=new Set(batch.map(e=>key(...xyz(e))))
    add(ore?2:0,ore?[117,118,119,120,122,123,124]:lines,
      ore?'Продвигаем жилу · t = '+n:leaf?'Добавляем листву · Y = '+pos[1]:'Растёт ствол · Y = '+pos[1],
      ore?'Центральная точка и шесть соседей проходят через deposit. Показаны успешные записи этого шага из всех затронутых чанков.':
        lines.includes(73)||lines.includes(79)?'Put добавляет верхний блок листвы над центром растения.':
        leaf?'Crown перебирает смещения внутри радиуса. Put оставляет ствол на месте и записывает листву только в доступные ячейки.':
        'Put записывает древесину на следующем уровне над опорой. Каждый чанк принимает только свою часть ствола.',
      [ore?'t = '+n:'Y = '+pos[1],'записано = '+batch.length,'всего = '+ids.size],read,pos,(i,j,k)=>hot.has(key(i,j,k)))
  }
  add(ore?2:4,ore?[99,101,102]:[40,41,42,43],ore?'Что разрешено заменить':'Объединяем части растения',
    ore?'Руда замещает только камень на глубине от четырёх блоков. Дно мира защищено. В разрез возвращаем окружающую породу.':
    'Показаны все успешные вызовы Put для этой опоры. Древесина может заменить листву, листва не заменяет древесину.',
    ['блоков = '+ids.size,'чанков = '+chunks.size],
    ore?(i,j,k)=>k<=focus[2]?complete(i,j,k):0:complete,focus,(i,j,k)=>ids.has(key(i,j,k)))
  const changes=(options.removals??[]).filter(e=>e.seed===options.seed&&inside(e.x,e.y,e.z)&&w.present(e.x))
  add(3,[78,81,83],'Применяем правки',changes.length?'После генерации сохранённые удаления заменяют блоки воздухом. Восстанови блок в режиме 3D, чтобы сравнить результат.':'Участок готов. Удали блок в режиме 3D и повтори разбор, чтобы увидеть правку после генерации.',
    ['правок в области = '+changes.length,'блок = '+blocks[w.block(...focus)]],w.block,focus,()=>false)
  return frames
}

function water(c:Capture){
  const {world:w,writes,target:{x,z},section:s,surface,bottom}=c
  const wet=s.hit(x,false)!,dry=s.hit(x,true)!
  const at:Point=[x,wet.y,z],floor:Point=[x,dry.y,z]
  const sea=c.options.sea??7
  const terrain:Read=(i,j,k)=>{const id=w.block(i,j,k);return id===6||id===7||id===9?0:id}
  let y0=dry.y
  while(y0>minY&&!terrain(x,y0,z))y0--
  const box=clip(w,x,z,12,y0-5,Math.max(wet.y+6,sea+7))
  const {add,frames,inside}=sequence(8,c,box)
  const column:Highlight=(i,_j,k)=>i===x&&k===z
  const rows=writes.filter(e=>e[2]+e[8]>=box.low&&e[2]+e[7]<=box.high&&inside(e[1],box.low,e[3]))
  add(0,[341,342,345,346,350],'Готовим дно','После рельефа и рудных жил видна порода до заполнения водой. Для каждого столбца важен его верхний твёрдый блок.',
    ['X = '+x,'Z = '+z,'seaLevel = '+sea],terrain,[x,y0,z],column)
  if(rows.length){
    const basins=new Set(rows.map(e=>key(e[1],0,e[3])))
    add(0,[353,354],'Ограничиваем уровень моря','Воду получают открытые впадины. Подземная полость под твёрдым сводом остаётся сухой. Золотом отмечены столбцы, где есть запись воды.',
      ['seaLevel = '+sea,'столбцов = '+basins.size],terrain,[x,y0,z],(i,j,k)=>basins.has(key(i,0,k)))
    // Group actual first..last writes by chunk layer, then show that layer
    // from bottom to top. No guessed shoreline or procedural fill.
    const layers=[...new Set(rows.map(e=>e[2]))].sort((a,b)=>a-b)
    const waterCells=new Set<number>()
    for(const base of layers){
      const group=rows.filter(e=>e[2]===base)
      const ref=group.find(e=>e[1]===x&&e[3]===z)??group[0]
      const pos:Point=[ref[1],Math.max(box.low,base+ref[7]),ref[3]]
      const read:Read=(i,j,k)=>waterCells.has(key(i,j,k))?9:terrain(i,j,k)
      add(0,[354,355,356,357],'Начало заполнения · чанк Y = '+(base>>4),
        'first начинается над породой, но не ниже нулевой ячейки чанка. last ограничен уровнем моря и концом чанка.',
        ['base.y = '+base,'верх = '+ref[6],'first = '+ref[7],'last = '+ref[8]],read,pos,(i,_j,k)=>i===pos[0]&&k===pos[2])
      let n=0
      for(const row of group)for(let y=base+row[7];y<=base+row[8];y++){
        if(inside(row[1],y,row[3])){waterCells.add(key(row[1],y,row[3]));n++}
      }
      add(0,[358,359],'Записываем воду · чанк Y = '+(base>>4),
        'Цикл включает обе границы. На этом шаге показаны записи всех столбцов выбранного слоя чанков.',
        ['Water = 9','добавлено = '+n,'всего = '+waterCells.size],read,[pos[0],base+ref[8],pos[2]])
    }
  }else{
    add(0,[353,354,357,358],'Сухой участок','В этой области цикл не записал воду. Выбери «Глубина», чтобы увидеть заполнение нескольких чанков.',
      ['записей = 0','seaLevel = '+sea],terrain,at,column)
  }
  add(0,[362,364],'Возвращаем растительность','PlacePlants вызывается после воды. Модель теперь содержит все материалы этого участка.', ['seaLevel = '+sea],w.block,at)
  if(rows.length){
    const alpha=s.atlas[s.layers[9]*4*tileSize*tileSize+3]
    add(2,[68,70,72],'Прозрачность воды','Текстура из surface.png задаёт цвет, а непрозрачность каждого пикселя воды одинакова. Сквозь поверхность видны блоки под водой. Для сравнения выбери пример «Листва».',
      ['Water = 9','alpha = '+alpha+' / 255'],w.block,at,()=>false)
    add(3,[28,33],'Сортируем прозрачные грани','WaterDraw сравнивает глубину граней. При равной глубине порядок определяют координаты чанка и упакованная грань. Поверни модель, чтобы пересчитать порядок.',
      ['alpha = '+alpha],w.block,at,(i,j,k)=>w.block(i,j,k)===9)
  }else add(2,[68,69,72],'Отверстия в листве','Часть пикселей листвы имеет нулевую непрозрачность. Сквозь них видны соседние блоки.', ['Leaves = 7'],w.block,at,(i,j,k)=>w.block(i,j,k)===7)
  const rayMark=(j:number):Highlight=>(i,b,k)=>column(i,b,k)&&b===j
  add(1,[120,121,122,123,124,125],'Обычный луч','Идём сверху вниз до первой доступной ячейки. В этом режиме выбор останавливается и на воде.',
    ['WaterPick::Surface','проверок = '+surface.length,'Y = '+wet.y],w.block,at,rayMark(wet.y),true)
  add(4,[61,62,64,66],'Первое попадание','Raycast возвращает координаты блока и предыдущую свободную ячейку. В ней можно разместить блок.',
    ['блок = '+blocks[wet.id!],'Y = '+wet.y,'placement.y = '+(wet.placement??'—')],w.block,at,column,true)
  const skipped=bottom.filter(e=>e[2]<=wet.y&&!e[4])
  add(1,[124,125],'Выбор сквозь воду',skipped.length?'WaterPick::Through исключает воду из попаданий. Луч пройдёт все водяные ячейки до следующего блока.':'Лучу не встретилась вода. Оба режима выбрали один и тот же блок.',
    ['WaterPick::Through','пропущено = '+skipped.length],w.block,at,rayMark(wet.y),true)
  for(const e of skipped.filter((e,i)=>i===0||i===skipped.length-1||(e[2]&7)===0)){
    const row=e[2]
    add(4,[76,79,82,83],'Спуск луча · Y = '+row,'Показаны первая и последняя ячейки воды и уровни, кратные восьми. Ячейки между ними проверены тем же вызовом TraceGrid.',
      ['current.y = '+row,'step[1] = −1','occupied = false'],w.block,xyz(e),rayMark(row),true)
  }
  add(4,[61,62,64,66],'Результат прохода','Красная точка отмечает попадание луча в режиме Through. Предыдущая ячейка становится местом установки.',
    ['Y = '+dry.y,'placement.y = '+(dry.placement??'—'),'проверок = '+bottom.length],w.block,floor,()=>false,true)
  return frames
}
export function stageTrace(stage:Stage,options:Options,target:Position){
  const c=observeStage(stage,options,target)
  const frames=stage===6?caves(c):stage===7?features(c):water(c)
  return {frames,section:c.section}
}
