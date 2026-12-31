import {Choices,Diagram,LessonView,Slider} from './lessonView'
import {Stack,BlockAddress} from './lessonFigures'
import {excerpt,frames,initial,terrainInfo} from './traceSteps'
import {range,type trace} from './model'
import {palette} from './volume'

type Playback={index:number,jump:(i:number)=>void}
export function QueueDetail({list,x,y,z,index,jump}:Playback&{list:number[][],x:number,y:number,z:number}){
  const targets=list.map(([a,b])=>'('+a+', 0, '+b+')')
  const last=index===list.length
  const lines=[114]
  for(const [axis,n] of [x,y,z].entries()){
    const p=(n+16)%16
    if(p===0||p===15)lines.push(120+2*axis+(p===15?1:0))
  }
  const action=index?excerpt('Назначение',8,119,135,[120,122,123,129,131,132,134],
    'После копирования снимка в jobs_ отмечаем чанк как назначенный. Сборка меша и проверка его версии произойдут позже.',
    'job = '+targets[index-1],'scheduled = '+index):
    excerpt('Соседи',3,109,126,lines,'При переходе между воздухом и твёрдым блоком проверяем шесть сторон. MarkDirty пропускает чанки за границей мира.', 'dirty = '+list.length)
  return <LessonView step={{
    title:index?'Как движок передаёт работу потоку?':'Какие чанки меняют поверхность?',
    body:index?'Первым выходит чанк, который дольше всех ждал в очереди dirty. Справа видно, какие снимки уже переданы планировщику.':'Слева выбранная ячейка в пределах чанка. На границе 0 или 15 видимость соседних граней может измениться. В очередь попадают только существующие чанки.',
    figures:<>{index?<Stack label="Осталось в dirty" rows={last?['Пусто']:targets.slice(index)} active={last?-1:0}/>:
      <BlockAddress label="Локальный адрес" x={(x+16)%16} y={y} z={(z+16)%16}/>}
      <Stack label={index?'Задания CPU':'Очередь dirty'} rows={index?targets.slice(0,index):targets} active={Math.max(0,index-1)}/></>,
    controls:<Slider label="Назначено" value={index} max={list.length} set={jump}/>,
    result:index?'Передали '+targets[index-1]+'. '+(last?'Очередь dirty пуста. Меши могут ещё строиться.':'Следующим будет '+targets[index]+'.'):
      'Первым помечен чанк '+targets[0]+'. Соседей по грани в очереди — '+(list.length-1)+'.',
    code:[action,excerpt('Адрес',2,29,45,[32,41,42,43,44],'Размер чанка равен 16. Индекс для отрицательной координаты округляется вниз.', 'global = ('+[x,y,z].join(', ')+')','chunk = '+targets[0])]
  }}/>
}

export function HeightDetail({x,z,seed,index,jump}:Playback&{x:number,z:number,seed:number}){
  const e={...initial(seed),x,z}
  const {ns,r,s,u,v,h}=terrainInfo(e)
  const step=frames(3,e)[index+1]
  return <LessonView step={{
    title:step.title,body:step.text,
    figures:<><Diagram label="Опорные узлы">
      <rect x="36" y="19" width="138" height="114" fill="var(--diagram-cell)" stroke="#94b8dc"/>
      {index>0&&<path d="M36 19H174M36 133H174" stroke="#2562c6" strokeWidth="3"/>}
      {index>1&&<path d={'M'+(36+13.8*u)+' 19v114'} stroke="#2562c6" strokeWidth="3"/>}
      {ns.map((n,k)=><g key={k} transform={'translate('+(36+k%2*138)+' '+(19+(k>>1)*114)+')'}>
        <circle r="17" fill="#244a84"/><text y="5" className="lightLabel">{n}</text>
      </g>)}
      <circle cx={36+13.8*u} cy={19+11.4*v} r="5" stroke="white" fill="#f58923"/>
    </Diagram>
    {index===3?<Diagram label="Столбец Y">
      {range(16).map(n=><rect key={n} x="66" y={140-n*9} width="74" height="8" rx="1"
        fill={n>=h?'var(--diagram-cell)':palette[n===h-1?1:n>=h-3?2:3]}/>)}
      <text x="34" y={149-(h-1)*9} className="gpuBlue">{h-1}</text>
    </Diagram>:<Stack label={['Высоты','Взвешенные суммы','Округление'][index]}
      rows={index===0?['Сверху · '+ns.slice(0,2).join(', '),'Снизу · '+ns.slice(2).join(', ')]:index===1?['row0 = '+r,'row1 = '+s]:
        ['По Z · '+((r*(10-v)+s*v)/100),'Height = '+h]} active={index===2?1:-1}/>}</>,
    controls:<Choices label="Расчёт высоты" options={['Узлы','По X','По Z','Блоки']} value={index} set={jump}/>,
    result:'X = '+x+', Z = '+z+'. '+['Оранжевая точка отмечает столбец между узлами.','После деления на 10 получим '+r/10+' и '+s/10+'.','Столбец содержит '+h+' блоков.','Последняя твёрдая ячейка находится на Y = '+(h-1)+'.'][index],
    code:[{...step,title:'Расчёт',text:['Высота узла зависит от seed и целочисленных координат сетки.','В C++ суммы рядов ещё не разделены на десять.','Масштаб равен 100. Добавка 50 нужна для округления.','Заполнение прекращается перед высотой Height.'][index]}]
  }}/>
}

export function RayDetail({path,index,jump}:Playback&{path:ReturnType<typeof trace>}){
  const cell=path[index],last=index===path.length-1
  const {tx,ty,hit,prev}=cell,diagonal=Math.abs(tx-ty)<1e-10
  const format=(t:number)=>Number.isFinite(t)?t.toFixed(2):'∞'
  const axis=diagonal?'X и Z':tx<ty?'X':'Z'
  const place=prev<0?'нет':'('+prev%14+', '+Math.floor(prev/14)+')'
  const next=path[index+1]
  return <LessonView step={{
    title:hit?'Луч нашёл блок':last?'Луч выходит за границу':'Какая граница ближе?',
    body:hit?'Сначала проверяем содержимое текущей клетки. Если она твёрдая, обход заканчивается до вычисления следующего шага.':
      'Сравниваем параметры луча на следующих границах. Меньший определяет ось перехода. При равенстве сдвигаемся сразу по двум осям.',
    figures:<><Stack label="Клетка · XZ" rows={['('+cell.x+', '+cell.y+')',hit?'Твёрдый блок':'Воздух']} active={1}/>
      {hit?<Stack label="Установка" rows={['Сосед по грани',place]} active={1}/>:
        <Diagram label="До пересечения">
          {[tx,ty].map((t,i)=><g key={i} transform={'translate(11 '+(15+66*i)+')'}>
            <text x="94" y="16">{i?'Z':'X'} · {format(t)}</text>
            <rect y="27" width="188" height="17" rx="4" fill="var(--track)"/>
            {isFinite(t)&&<rect y="27" width={188*t/(isFinite(ty)?Math.max(tx,ty):tx)} height="17" rx="4"
              fill={t<=Math.min(tx,ty)+1e-10?'#2563d9':'#8cb7ed'}/>}
          </g>)}
        </Diagram>}</>,
    controls:<Slider label="Клетка" min={1} max={path.length} value={index+1} set={n=>jump(n-1)}/>,
    result:hit?'Можно удалить блок. '+(prev<0?'Свободного соседа по грани нет.':'Для установки подходит '+place+'.'):
      last?'До края сетки твёрдых блоков нет. Возвращаем пустой результат.':'Шаг по '+axis+' ведёт в ('+next.x+', '+next.y+'). '+(diagonal?'Сбрасываем previous.':'Запоминаем текущую клетку.'),
    code:[excerpt('Проверка',6,57,65,hit?[59,60,61]:last?[63,64,65]:[60,63],
      'В TraceGrid проверка solid идёт перед выбором следующей границы. При t ≥ leave следующая точка уже за пределами мира.', 'solid = '+hit, 'previous = '+place),
      ...(last?[]:[excerpt('Переход',6,67,81,diagonal?[72,75,76,81]:[72,75,76,78,79],
        'В цикле учитываются все совпавшие пересечения. Хранить предыдущую клетку можно только при одном переходе.', 'crossed = '+(diagonal?2:1))])]
  }}/>
}
