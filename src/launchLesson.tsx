import {useState} from 'react'
import {Choices,Diagram,LessonView,type LessonFrame,type LessonProps} from './lessonView'
import {launchExample} from './lessonModels'
import {launchReadings} from './architectureReadings'
import {range} from './model'
import {excerpt} from './traceSteps'

export const launchTitles=['Точка входа','Сцена','Ресурсы','Обновление','Отправка']
const components=['Камера','Свет','Небо','Блоки']
const windowOptions=['Работает','Свёрнуто','Нет камеры']
const entry=11,app=10,demo=17,scene=18,voxels=4,assets=19

function Sequence({label,items,selected}:{label:string,items:string[],selected:number}){
  return <Diagram label={label}>
    {items.map((item,i)=>{
      const h=140/items.length
      return <g key={item} data-order={i/Math.max(1,items.length-1)} transform={'translate(11 '+(7+h*i)+')'}>
        <rect width="188" height={h-6} rx="6" fill={i===selected?'#2263d8':'var(--diagram-cell)'}/>
        <text x="94" y={h/2+2} className={i===selected?'lightLabel':''}>{item}</text>
      </g>
    })}
  </Diagram>
}

function ScenePreview({focus=-1,hidden=false,label='Компоненты сцены'}:{focus?:number,hidden?:boolean,label?:string}){
  const opacity=(i:number)=>focus<0||focus===i?1:.29
  return <Diagram label={label}>
    <rect x="7" y="12" width="196" height="128" rx="8" fill="#fff" stroke="#99b5df"/>
    <g opacity={opacity(2)}>
      <rect x="8" y="13" width="194" height="126" rx="7" fill="#bcddff"/>
      <path d="M66 54a10 10 0 0 1 11-11 16 16 0 0 1 31 1 10 10 0 0 1 10 17H69Z" fill="#f3faff"/>
    </g>
    <g opacity={opacity(1)} fill="#ffc758" stroke="#e59a29">
      <circle cx="163" cy="41" r="13"/>
      {range(8).map(i=><path key={i} d="M163 21v-5" transform={'rotate('+i*45+' 163 41)'} strokeWidth="2"/>)}
    </g>
    <g opacity={opacity(3)} strokeLinejoin="round" strokeWidth="1.2" stroke="#f7fcff">
      {[[117,76],[154,89],[80,89],[117,102]].map(([x,y])=><g key={x+'-'+y} transform={'translate('+x+' '+y+')'}>
        <path d="M-37 0L0 13 37 0V22L0 35 -37 22Z" fill="#b27c52"/>
        <path d="M-37 0L0 13 37 0 0 -13Z" fill="#69c69d"/>
        <path d="M0 13V35" fill="none"/>
      </g>)}
    </g>
    {!hidden&&<g opacity={opacity(0)}>
      <path d="M31 74L97 48V105Z" fill="#3275df" fillOpacity=".15" stroke="#2464c9" strokeDasharray="4 3"/>
      <path d="M14 66H34V82H14Z M34 71L44 65V83L34 77Z" fill="#1c57b9"/>
    </g>}
  </Diagram>
}

function Chunks({radius}:{radius:number}){
  const n=2*radius,w=119/n
  return <Diagram label="Чанки · вид сверху">
    {range(n*n).map(i=><rect key={i} x={46+i%n*w} y={5+Math.floor(i/n)*w} width={w-2} height={w-2} rx="3"
      fill={i%n<radius?'#8ebcfa':'#b9d8ff'}/>)}
    <path d="M105 4V124M45 64H165" stroke="#3774bd" strokeDasharray="4 3"/>
    <circle cx="105" cy="64" r="4" fill="#1461d2"/>
    <text x="105" y="147">{n} × {n} = {n*n}</text>
  </Diagram>
}

function MeshPublication({phase}:{phase:number}){
  return <Diagram label="Версия в кадре">
    <rect x="17" y="9" width="176" height="95" rx="6" fill="#d7eaff" stroke="#7394bf" strokeWidth="3"/>
    {[0,1,2,3].map(i=><g key={i}>
      <rect x={33+i*36} y="61" width="35" height="34" fill="#8db7ec" stroke="#477aba"/>
      {(i!==2||phase===2)&&<rect x={33+i*36} y="26" width="35" height="34" fill={i===2?'#5ac49c':'#8db7ec'} stroke="#477aba"/>}
    </g>)}
    <path d="M105 105V114M72 115H138" stroke="#7394bf" strokeWidth="4"/>
    <text x="105" y="143">{phase===2?'Новый меш':'Старый меш'}</text>
  </Diagram>
}

export function LaunchLesson({index,go,extended}:LessonProps){
  const [gpu,setGpu]=useState(false),[culling,setCulling]=useState(false)
  const [benchmark,setBenchmark]=useState(0),[focus,select]=useState(3)
  const [windowState,changeWindow]=useState(0),[phase,seek]=useState(0)
  const launch=launchExample(gpu,culling,benchmark,windowState)
  const {args,radius,count,mode,mesher,canRender,prepared}=launch
  const options=<><Choices label="Устройство" options={['CPU','GPU']} value={+gpu} set={n=>setGpu(!!n)}/>
    <Choices label="Алгоритм" options={['Greedy','Culling']} value={+culling} set={n=>setCulling(!!n)}/></>
  const windowControl=<Choices label="Условия кадра" options={windowOptions} value={windowState} set={changeWindow}/>
  const status=prepared?'Снимок готов':canRender?'Нет камеры':'Окно свёрнуто'
  const sceneLines=[[15],[16],[17],[19,20,21]][focus]
  const selected=['Камера задаёт точку наблюдения и проекцию.','Направленный свет освещает мир и задаёт направление теней.',
    'Модуль неба добавляет фон сцены.','Модуль вокселей заполняет мир и связывает чанки с объектами сцены.'][focus]
  const ready=phase===2
  const steps:LessonFrame[]=[
    {
      title:'Кто будет строить поверхность блоков?',
      body:'При запуске WinMain читает параметры командной строки. Выбери устройство и алгоритм. Greedy объединяет соседние грани одного материала на одной плоскости. Culling оставляет отдельный квадрат для каждой открытой грани.',
      figures:<><Diagram label="Командная строка">
        <rect x="4" y="9" width="202" height="136" rx="8" fill="#182c4a"/>
        <path d="M14 24l7 6 -7 6M26 36H38" stroke="#87dccc" strokeWidth="2" fill="none"/>
        <text x="105" y="58" className="console-command">MGPU-Voxels.exe</text>
        {(args.length?args:['без параметров']).map((arg,i)=>
          <text key={arg} x="105" y={82+i*24} className={args.length?'console-option smallLabel':'lightLabel smallLabel'}>{arg}</text>)}
      </Diagram><Sequence label="Путь запуска" items={['WinMain','SampleApp','Initialize','Run']} selected={0}/></>,
      controls:options,
      result:'Режим — '+mesher+'. '+(gpu?'Флаг --gpu переносит сборку на видеокарту.':'Без --gpu поверхность строят потоки CPU.')+' '+(culling?'Добавляется --culling.':'Greedy выбран по умолчанию.'),
      code:[
        excerpt('Параметры',entry,18,30,[19,20,...(benchmark?[20+benchmark]:[]),...(gpu?[23]:[]),...(culling?[24]:[]),26,27,30],
          'WinMain передаёт options в конструктор. Если Initialize возвращает false, приложение завершается до входа в основной цикл Run.',
          'gpu = '+gpu,'mode = '+mode,'benchmarkRadius = '+(benchmark?radius:0)),
        excerpt('Применение',app,35,42,gpu?[38,39,40,41]:[38,39,41],'После создания сцены приложение применяет выбранный режим. При флаге --gpu дополнительно переключается устройство сборки.',mesher),
        excerpt('Название режима',voxels,150,153,[gpu?151:152],'MesherName объединяет выбор устройства и алгоритма. На GPU метод Greedy называется GPU Merge.',mesher)
      ]
    },
    {
      title:'Из чего собирается сцена?',
      body:'BuildDemoScene добавляет четыре модуля. Выбери любой из них — на схеме останется яркой та часть сцены, за которую он отвечает. Затем AttachAll подключает модули к сцене и ресурсам.',
      figures:<><Sequence label="Модули" items={['CameraModule','LightingModule','SkyModule','VoxelModule']} selected={focus}/>
        <ScenePreview focus={focus} label={components[focus]}/></>,
      controls:<Choices label="Модуль сцены" options={components} value={focus} set={select}/>,
      result:selected+(focus===3?' После применения параметров запуска режим — '+mesher+'.':''),
      code:[
        excerpt('Добавление модулей',demo,14,23,sceneLines,
          focus===3?'VoxelModule создаётся с Greedy. Ссылка result позволяет SampleApp сразу изменить настройки модуля.':selected,
          'modules = 4','radius = '+radius),
        excerpt('Подключение',app,36,43,[38,41,42],'После выбора режима AttachAll подключает модули. Приложение получает активную камеру сцены.',mesher),
        excerpt('Блоки мира',voxels,41,45,[42,43,44],'При подключении VoxelModule создаёт рельеф, помечает чанки для перестроения и создаёт объекты сцены.','чанков = '+count)
      ]
    },
    {
      title:'Что нужно подготовить до первого кадра?',
      body:'Приложение получает устройство DX12, загружает текстуры и готовит модели. Размер начального мира задаёт радиус. Перед входом в цикл приложение ждёт завершения стартовых загрузок на GPU.',
      figures:<><Chunks radius={radius}/><Sequence label="Подготовка ресурсов" selected={2} items={['Текстуры и модели','Отправить команды','Дождаться GPU','Опубликовать']}/></>,
      controls:<Choices label="Размер при запуске" options={['Обычный','--benchmark','--benchmark-large']} value={benchmark} set={setBenchmark}/>,
      result:'По X и Z номера чанков идут от −'+radius+' до '+(radius-1)+' включительно. '+(benchmark?'Запущен автоматический замер. Клики по блокам отключены.':'Обычный запуск позволяет редактировать блоки мышью.'),link:6,
      code:[
        excerpt('Стартовая загрузка',app,35,48,[36,37,38,43,44,45,46,47],
          'Номер fence отмечает отправленные команды. WaitForFenceValue ждёт завершения, затем PublishCompletedUploads делает готовые ресурсы доступными.',
          'radius = '+radius,'чанков = '+count),
        excerpt('Размер мира',voxels,21,23,[22],'В конструкторе левая граница равна −radius. Правая на единицу меньше radius. По Y здесь всего один слой.',
          'first = ('+(-radius)+', 0, '+(-radius)+')','last = ('+(radius-1)+', 0, '+(radius-1)+')'),
        excerpt('Текстуры',app,25,33,[28,29,30,...(benchmark?[31]:[]),32,33],'Графическая очередь и ресурсы создаются до подключения сцены. При ненулевом benchmarkRadius создаётся бенчмарк.',
          'benchmarkRadius = '+(benchmark?radius:0))
      ]
    },
    {
      title:'Как сцена превращается в кадр?',
      body:'В начале Update приложение сбрасывает указатель на предыдущий кадр. Если окно доступно для отрисовки, приложение обновляет модули и объекты сцены. Чтобы собрать их в снимок RenderScene, нужна активная камера.',
      figures:<><ScenePreview label={status} hidden={windowState===2}/>
        <Sequence label="Вызовы Update" items={!canRender?['CanRender','Выход']:!prepared?['UpdateAll','UpdateObjects','Нет камеры','Выход']:['UpdateAll','UpdateObjects','BuildRenderScene','PrepareFrame']} selected={!canRender?1:3}/></>,
      controls:windowControl,
      result:!canRender?'Окно свёрнуто. Update сразу завершается, подготовленного кадра нет.':!prepared?'Модули обновились, но без камеры снимок не создаётся. Сохранённая камера для кликов сброшена.':
        'Снимок хранит камеру, свет и объекты для рисования. Подготовленный кадр передаётся в Draw.',
      code:[
        excerpt('Проверки',app,92,!canRender?97:prepared?109:108,!canRender?[93,94,96]:!prepared?[102,103,104,105,106,107]:[102,103,104,109],
          'CanRender проверяет готовность окна. При отсутствии камеры pickCamera_ сбрасывается, чтобы не обрабатывать клики по старому виду.',
          'CanRender = '+canRender,'prepared_ = '+(prepared?'&frame':'nullptr')),
        ...(prepared?[
          excerpt('Снимок',scene,98,107,[100,102,105],'BuildRenderScene собирает направленный свет и объекты с описанием отрисовки. Этот код выполняется только при наличии камеры.'),
          excerpt('Подготовка',app,109,118,[115,116,117,118],'Перед PrepareFrame движок публикует завершённые загрузки. Камера снимка сохраняется для обработки кликов.','pickCamera_ = snapshot.camera')
        ]:[])
      ]
    },
    {
      title:'Когда новая поверхность появится на экране?',
      body:prepared?'Представь, что в мире появился ещё один блок. Меш чанка изменился, но к моменту Draw кадр уже подготовлен. Переключай этапы загрузки и следи за пустым местом в верхнем ряду.':
        'После Update нет подготовленного кадра. Draw проверяет это до записи команд. Верни рабочее состояние окна, чтобы проследить за загрузкой.',
      figures:prepared?<><Sequence label="Состояние загрузки" items={['Отправка','В работе на GPU','Публикация']} selected={phase}/>
        <MeshPublication phase={phase}/></>:<><ScenePreview label={status} hidden={windowState===2}/>
        <Sequence label="Проверка Draw" items={['Нет кадра','Выход']} selected={1}/></>,
      controls:prepared?<Choices label="Момент загрузки" options={['Отправили','GPU занят','GPU закончил']} value={phase} set={seek}/>:windowControl,
      result:prepared?['Команды загрузки отправлены. Уже подготовленный кадр использует прежний меш.',
        'Пока GPU копирует данные, в следующих кадрах может оставаться прежний меш.',
        'В начале следующего подходящего кадра движок публикует актуальный меш. Зелёный блок становится виден.'][phase]:
        'Команды отрисовки не отправляются. Present для этого кадра не вызывается.',link:12,
      code:!prepared?[excerpt('Пропуск кадра',app,121,126,[122,123,124],'При пустом prepared_ функция Draw заканчивается до получения списка команд.','prepared_ = nullptr')]:[
        phase===0?excerpt('Отправка',app,126,141,[128,133,139,140,141],'CollectMeshes забирает результаты сборки. RecordUploads добавляет команды загрузки, а RecordFrame использует уже подготовленный кадр.',
          'меш = прежний',mesher):
        ready?excerpt('Замена меша',assets,326,335,gpu?[326,327,330,331,332,335]:[335],
          'GPU завершил работу, версия чанка осталась прежней. Движок заменяет текущий меш. '+(gpu?'Для GPU-сборки из заголовка читается число квадратов.':'Для CPU-сборки ветка upload.build пропускается.'),'меш = новый'):
          excerpt('Ожидание',assets,317,325,[317],'Пока IsFinish возвращает false, цикл не начинается и загрузка остаётся в очереди.', 'IsFinish = false','меш = прежний'),
        ...(ready?[excerpt('Проверка версии',assets,317,325,[317,321,322],'После завершения работы GPU движок сверяет версию. Если мир успел измениться, устаревшая загрузка отбрасывается.', 'IsFinish = true','revision совпадает')]:[]),
        excerpt('Следующий кадр',app,112,118,[115,116],'PublishCompletedUploads вызывается в Update до подготовки очередного кадра. Только так новый меш попадёт в него.'),
        excerpt('Показ',app,139,146,[140,143,146],'После отправки приложение связывает загрузки с номером fence и вызывает Present для показа кадра.')
      ]
    }
  ]
  return <LessonView step={steps[index]} go={go} insight={extended?launchReadings(launch,focus,phase)[index]:undefined}/>
}
