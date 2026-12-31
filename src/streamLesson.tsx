import {useState} from 'react'
import {Choices,Diagram,LessonView,Slider,type LessonFrame,type LessonProps} from './lessonView'
import {windowExample} from './lessonModels'
import {streamReadings} from './architectureScene'
import {range} from './model'
import {excerpt} from './traceSteps'
import {palette} from './volume'

export const streamTitles=['Радиус','Новые чанки','Рельеф','Сцена','Сброс']
export function useStream(){
  const [x,X]=useState(1),[z,Z]=useState(0),[edit,E]=useState(true)
  return {x,X,z,Z,edit,E}
}
type WindowState=ReturnType<typeof useStream>

function WindowGrid({x,z,previous=false,objects=false}:{x:number,z:number,previous?:boolean,objects?:boolean}){
  const sign=previous?-1:1
  const label=objects?previous?'Старые объекты':'Новые объекты':previous?'До сдвига':'После сдвига'
  return <Diagram label={label}>
    {range(49).map(i=>{
      const dx=i%7-3,dz=Math.floor(i/7)-3
      const shared=Math.abs(dx+sign*x)<=3&&Math.abs(dz+sign*z)<=3
      const fill=shared?'#add0ff':previous?'#ffb46f':'#42bc98'
      return <g key={i} transform={'translate('+(45+i%7*17.5)+' '+(3+Math.floor(i/7)*17.5)+')'}>
        <rect width="16" height="16" rx={objects?5:1} fill={fill}/>
        {objects&&!shared?<path d={previous?'M4 8H12':'M4 8H12M8 4V12'} stroke="#1b4660" strokeWidth="1.8"/>:
          !objects&&i===24&&<circle cx="8" cy="8" r="5" fill="#1442a4"/>}
      </g>
    })}
    <text x="105" y="146">{objects?previous?'Убрать':'Создать':previous?'Центр (0, 0)':'Центр ('+x+', '+z+')'}</text>
  </Diagram>
}

function Column({h,removed=false,label}:{h:number,removed?:boolean,label:string}){
  return <Diagram label={label}>
    {range(16).map(y=><rect key={y} x="66" y={120-y*7.7} width="78" height="7"
      fill={y>=h?'var(--diagram-cell)':y===h-1?removed?'none':palette[1]:y>=h-3?palette[2]:palette[3]}
      stroke={removed&&y===h-1?'#bd591a':'none'} strokeDasharray="4 2"/>)}
    <text x="177" y={134-(h-1)*7.7-9} className="smallLabel">Y {h-1}</text>
    <text x="105" y="148">{removed?'Верх снят':'Высота '+h}</text>
  </Diagram>
}

export function StreamLesson({index,go,state,extended}:{state:WindowState}&LessonProps){
  const {x,X,z,Z,edit,E}=state
  const [localX,pick]=useState(6),[reset,choose]=useState(0)
  const region=windowExample(x,z)
  const {kept,changed,from,to,cx,cz,startX,startZ,heights}=region
  const h=heights[localX],worldX=startX+localX
  const sliders=<><Slider label="Сдвиг X" min={-7} max={7} value={x} set={X}/><Slider label="Сдвиг Z" min={-7} max={7} value={z} set={Z}/></>
  const origin=windowExample(0,0).heights[0]
  const steps:LessonFrame[]=[
    {
      title:'Как камера выбирает соседние чанки?',
      body:'В режиме F9 на этапе 6 камера находится в центре квадрата. По X и Z берём по три чанка в обе стороны и добавляем центральный. Высота окна — один чанк. Синяя точка показывает центр.',
      figures:<><Diagram label="Ряд по X">
        {range(7).map(i=><g key={i} transform={'translate('+(7+i*28)+' 58)'}>
          <rect width="26" height="34" rx="4" fill={i===3?'#2660c6':'var(--diagram-highlight)'}/>
          <text x="13" y="22" className={i===3?'lightLabel':'smallLabel'}>{x+i-3}</text>
        </g>)}
        <text x="105" y="35">X = {x}</text><text x="105" y="126">3 + 1 + 3 = 7</text>
      </Diagram><WindowGrid x={x} z={z}/></>,
      controls:sliders,link:11,
      result:'От ('+from.join(', ')+') до ('+to.join(', ')+') по X и Z. В окне 7 × 7 = 49 чанков. Зелёным отмечены новые.',
      code:[
        excerpt('Границы окна',4,101,110,[102,103,104,105,106],'Сначала координата камеры превращается в номер чанка. Затем range вычитаем и прибавляем по обеим осям. Обе границы входят в окно.',
          'first = ('+from[0]+', 0, '+from[1]+')','last = ('+to[0]+', 0, '+to[1]+')'),
        excerpt('Проверка сдвига',4,108,113,[108,110],'Если синхронизация не запрошена и начало окна прежнее, метод завершается до вызова Move. Здесь считаем переход из центра (0, 0).',
          'syncNeeded_ = false',changed?'Move':'return')
      ]
    },
    {
      title:'Что останется после сдвига?',
      body:'Сравниваем новое окно с исходным. Голубые чанки уже есть в памяти. Оранжевые уходят за границу. Только для зелёных координат движок заново вычислит рельеф.',
      figures:<><WindowGrid x={x} z={z} previous/><WindowGrid x={x} z={z}/></>,controls:sliders,link:11,
      result:'Остаётся '+kept+' из 49. Выгрузить — '+changed+', загрузить — '+changed+'.',
      code:[
        excerpt('Новые координаты',3,35,44,[40,41,42],'try_emplace пропускает существующие координаты. Новые чанки получают флаг dirty и попадают в список added.',
          'added.size() = '+changed),
        excerpt('Удаление',3,19,28,[21,22,23,24],'Координаты вне новых границ удаляются. После удаления у соседей могут открыться грани.',
          'удалить = '+changed),
        excerpt('Генерация',9,17,25,[18,19,20,24],'Move вызывает FillChunk для добавленных координат и возвращает сохранённые правки поверх рельефа.',
          'FillChunk × '+changed)
      ]
    },
    {
      title:'Как заполнить новый чанк?',
      body:'Возьмём чанк ('+cx+', 0, '+cz+') '+(changed?'на новом краю окна.':'из текущего окна. При нулевом сдвиге он уже загружен.')+' На срезе видны 16 столбцов при Z = '+startZ+'. Передвинь рамку и рассмотри один столбец.',
      figures:<><Diagram label="Срез рельефа">
        {heights.map((height,i)=><g key={i}>
          {range(height).map(j=><rect key={j} x={9+i*12} y={119-j*7.5} width="11.5" height="7.5"
            fill={palette[j===height-1?1:j>=height-3?2:3]}/>)}
        </g>)}
        <rect x={9+localX*12} y="7" width="12" height="120" stroke="#1d5aca" fill="none" strokeWidth="2"/>
        <text x="105" y="149">Мировой X = {worldX}</text>
      </Diagram><Column label="Выбранный столбец" h={h}/></>,
      controls:<Slider label="Локальный X" value={localX} max={15} set={pick}/>,link:7,
      result:'Высота '+h+'. На Y = '+(h-1)+' растёт трава. Под ней два слоя земли'+(h>3?' и камень.':'. Для камня места не осталось.'),
      code:[
        excerpt('Слои',5,60,72,[60,63,67,68,69,70],'Из начала чанка и локальной координаты получаем мировую. Глубина от поверхности определяет материал. Начиная с Y = height остаётся воздух.',
          'x = '+worldX,'z = '+startZ,'height = '+h),
        excerpt('Высота',5,43,52,[48,49,50,52],'Генератор смешивает высоты четырёх узлов сначала по X, затем по Z и округляет один раз.',
          'seed = 17','Height = '+h)
      ]
    },
    {
      title:'Что меняется в сцене?',
      body:'У каждого активного чанка есть объект сцены и место для его меша. Если чанк исчез из мира, движок удаляет оба. Новые объекты получают позицию первой ячейки своего чанка.',
      figures:<><WindowGrid previous objects x={x} z={z}/><WindowGrid objects x={x} z={z}/></>,controls:sliders,link:6,
      result:changed?'Заменяем '+changed+' из 49 объектов. Для чанка ('+cx+', 0, '+cz+') начало в мире — ('+startX+', 0, '+startZ+').':'Камера осталась в исходном чанке. Все 49 объектов на месте.',
      code:[
        excerpt('Освобождение',4,49,57,[50,54,55,56],'Если у координаты есть версия, объект остаётся в сцене. Для исчезнувшего чанка удаляем объект, меш и запись renderData_.',
          'RemoveObject × '+changed,'RemoveMesh × '+changed),
        excerpt('Создание',4,58,72,[60,61,63,70,71],'Уже знакомые координаты пропускаем. Для остальных создаём новый слот меша и объект с позицией base.',
          'CreateMeshSlot × '+changed,'AddObject × '+changed)
      ]
    },
    {
      title:'Вернётся ли блок после выгрузки?',
      body:'В исходном чанке (0, 0, 0) можно снять верхний блок. Сравни два сценария этапа 6. В первом камера уходит и возвращается. Во втором Fill заново заполняет мир рельефом.',
      figures:<><Column label="До выгрузки" h={origin} removed={edit}/><Column label={reset?'После Fill':'После возврата'} h={origin} removed={edit&&!reset}/></>,
      controls:<><Choices label="Действие" options={['Уйти и вернуться','Заполнить заново']} value={reset} set={choose}/>
        <label className="gridOpt"><input type="checkbox" checked={edit} onChange={ev=>E(ev.target.checked)}/>Убрать верхний блок</label></>,
      result:!edit?'Ручной правки нет. Исходная высота сохраняется.':reset?'Fill очищает правки. Снова появляется трава.':'Move возвращает запись Air. Верхняя ячейка остаётся пустой.',
      code:[
        reset?excerpt('Сброс',4,155,165,[157,159,160],'Fill сначала очищает edits_. Восстановление исходного рельефа больше не учитывает удалённый блок.',
          'edits_.size() = 0'):
          excerpt('Возврат',9,17,25,edit?[19,20,23,24]:[19,20,21],'После генерации Move находит сохранённые правки по номеру чанка и повторно применяет их к миру.',
            'правок = '+Number(edit)),
        excerpt('Хранение правок',9,8,15,[9,10,11,15],'После успешного изменения Edit запоминает новый тип по локальному адресу. ClearEdits очищает весь список.',
          edit?'local = (0, '+(origin-1)+', 0)':'нет правок')
      ]
    }
  ]
  return <LessonView step={steps[index]} go={go} insight={extended?streamReadings(region,localX,origin,edit,reset)[index]:undefined}/>
}
