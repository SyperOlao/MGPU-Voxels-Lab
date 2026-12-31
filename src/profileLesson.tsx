import {useState} from 'react'
import {Choices,Diagram,LessonView,Slider,type LessonFrame,type LessonProps} from './lessonView'
import {benchmarkPhases,suites,testTarget} from './lessonModels'
import {excerpt} from './traceSteps'
import {captures,f9,last,modes} from './profileModel'
import {profileReadings} from './architectureProfile'

export const profileTitles=['Управление','Время кадра','Бенчмарк','Тесты']
const fmt=(n:number)=>n.toLocaleString('ru-RU',{maximumFractionDigits:4})

export function ProfileLesson({index,go,k,K,extended}:LessonProps&{k:number,K:(n:number)=>void}){
  const [show,panel]=useState(true),[recording,record]=useState(false),[key,press]=useState(0)
  const [mode,setMode]=useState(0),[phase,selectPhase]=useState(3),[suite,pick]=useState(0)
  const sample=captures[mode][k], {frame_ms:frame,gpu_total_ms:gpu}=sample
  const max=Math.max(frame,gpu)
  const target=testTarget(suite)
  const conditions=['90 кадров с idle','Завершение сборки','90 кадров','240 кадров','12 правок']
  const stepText=[
    'Счётчик Startup растёт только в кадрах, где нет незавершённой работы. Эти кадры не записываются в таблицу.',
    'Fill заполняет мир выбранным шаблоном и ждёт окончания работы. Время этого этапа зависит от сцены.',
    'После 90 кадров прогрева начинается движение камеры.',
    'Камера делает оборот за 240 кадров. Затем начинается серия правок.',
    'После каждой правки ждём готовности мира. После двенадцатой — следующий шаблон или конец прогона.'
  ]
  const steps:LessonFrame[]=[
    {
      title:'Чем панель отличается от записи?',
      body:'F11 показывает или скрывает показатели поверх сцены. F10 начинает или завершает запись в CSV. Попробуй кнопки ниже. Это модель управления, файл на компьютере не создаётся.',
      figures:<><Diagram label="Окно приложения">
        <rect x="7" y="12" width="196" height="122" rx="8" fill="#c6dffc" stroke="#7195c4"/>
        <path d="M8 128V84H39V64H96V80H140V95H202V128Z" fill="#60bc96"/>
        <path d="M8 130V96H39V76H96V92H140V107H202V130Z" fill="#a5744a"/>
        {show&&<g><rect x="18" y="23" width="115" height="47" rx="5" fill="#183554"/>
          <text x="75" y="43" className="lightLabel">Панель</text>
          <text x="75" y="62" className="lightLabel">{recording?'REC':'F11'}</text></g>}
      </Diagram><Diagram label="Журнал CSV">
        <path d="M61 6H130L153 31V104H61Z M130 6V31H153" stroke="#7f9abd" fill="white"/>
        {[0,1,2,3].map(i=><path key={i} d={'M75 '+(43+i*15)+'h64'} stroke={recording?'#189477':'#d7e3f5'} strokeWidth="5"/>)}
        <text x="105" y="138" className={recording?'okLabel':''}>{recording?'Идёт запись':'Нет записи'}</text>
      </Diagram></>,
      controls:<><button className="secondary" onClick={()=>{press(0);panel(!show)}}>F11 · {show?'Скрыть':'Показать'}</button>
        <button className="secondary" onClick={()=>{press(1);if(!recording)panel(true);record(!recording)}}>F10 · {recording?'Стоп':'Записать'}</button></>,
      result:recording?(show?'Запись активна. Скрой панель кнопкой F11 и проверь, продолжится ли запись.':'Панель скрыта, запись продолжается. Профайлер остаётся активным.'):
        show?'Показатели видны на экране. В CSV данные не записываются.':'Панель и запись выключены. Нажатие F10 включит обе.',link:13,
      code:[
        excerpt('Клавиши',10,163,170,[key?168:167],'MsgProc отбрасывает автоповтор клавиш. F11 вызывает ToggleOverlay, F10 — ToggleRecording.',
          'show_ = '+show,'csv_ = '+(recording?'файл':'nullptr')),
        excerpt('Старт и остановка',25,51,58,[52,53,54,57],'При старте записи скрытая панель включается. При остановке освобождается журнал, а состояние панели не меняется.'),
        excerpt('Активность',25,76,83,[79,80],'Достаточно хотя бы одного из двух условий. При отключении обоих сбрасывается отсчёт времени.',
          'active_ = '+(show||recording))
      ]
    },
    {
      title:'Почему у одного кадра два времени?',
      body:'Выбери запись и кадр относительно F9. Слева — интервал между двумя соседними отметками после Present. Справа — время проходов на GPU. Обе шкалы одинаковые. Это реальные записи из репозитория.',
      figures:<>{[frame,gpu].map((time,i)=><Diagram key={i} label={i?'Проходы GPU':'Весь кадр'}>
        <rect x="10" y="55" width="190" height="34" rx="5" fill="var(--track)"/>
        <rect x="10" y="55" width={190*time/max} height="34" rx="5" fill={i?'#12a582':'#3777df'}/>
        <text x="105" y="33">{fmt(time)} мс</text>
        <text x="105" y="121" className="tileLabel">{i?'gpu_total_ms':'frame_ms'}</text>
      </Diagram>)}</>,
      controls:<><Choices label="Запись" options={modes} value={mode} set={setMode}/>
        <Slider label="Кадр от F9" value={k-f9} set={n=>K(n+f9)} min={-f9} max={last-f9}/></>,link:13,
      result:modes[mode]+', кадр № '+sample.frame+'. '+(gpu>frame?'GPU может работать дольше интервала между кадрами. Работа CPU и GPU перекрывается.':'Время кадра включает и ожидание. Разность двух чисел не даёт точное время работы CPU.'),
      code:[
        excerpt('Время кадра',25,122,132,[128,129,130],'Lap обновляет отметку stage_. Из неё вычитается предыдущая отметка. presentMs охватывает лишь часть этого интервала.',
          'frame_ms = '+frame),
        excerpt('Метки GPU',25,201,211,[201,207,210],'После завершения работы GPU профайлер читает временные метки из буфера и переводит их в длительности.',
          'gpu_total_ms = '+gpu),
        excerpt('Границы замера',10,143,150,[145,146,149],'BeforePresent вызывается перед показом кадра, EndFrame — после него.',
          'frame = '+sample.frame)
      ]
    },
    {
      title:'Что происходит в автоматическом прогоне?',
      body:'Сначала движок запускается. Затем для каждого шаблона он заполняет мир, прогревает сцену, двигает камеру и меняет блоки. Сравнивай одинаковые фазы одного шаблона.',
      figures:<><Diagram label="Этапы замера">
        {benchmarkPhases.map((name,i)=><g key={name}>
          <rect x="30" y={4+i*30} width="150" height="25" rx="5" fill={phase===i?'#2a63cd':i<phase?'var(--diagram-highlight)':'var(--diagram-cell)'}/>
          <text x="105" y={22+i*30} className={phase===i?'lightLabel':''}>{name}</text>
        </g>)}
      </Diagram><Diagram label="Условие перехода">
        {phase===3?<g><ellipse cx="105" cy="50" rx="79" ry="33" fill="none" stroke="#7cabe9" strokeWidth="2" strokeDasharray="5 3"/>
          <circle cx="105" cy="50" r="13" fill="#5bb391"/><path d="M105 83L94 65H116Z" fill="#1d5bc8"/></g>:
          phase===1?<g>{[0,1,2,3,4,5,6,7,8].map(i=><rect key={i} x={57+33*(i%3)} y={6+29*Math.floor(i/3)} width="30" height="26" fill="#8dbcf5"/>)}</g>:
          <g>{Array.from({length:phase===4?12:90},(_,i)=><rect key={i} x={16+(i%(phase===4?6:15))*(phase===4?30:12)}
            y={15+Math.floor(i/(phase===4?6:15))*(phase===4?37:13)} width={phase===4?26:10} height={phase===4?31:11} rx="2" fill={phase===4&&i%2===0?'#ffc588':'#74a8eb'}/>)}</g>}
        <text x="105" y="117">{conditions[phase]}</text>
        <text x="105" y="143" className="gpuBlue">{phase===4?'Смена сцены':'→ '+benchmarkPhases[phase+1]}</text>
      </Diagram></>,
      controls:<Choices label="Фаза замера" options={benchmarkPhases} value={phase} set={selectPhase}/>,link:13,result:stepText[phase],
      code:[
        excerpt('Переход',16,phase<3?103:110,phase<3?112:123,[[105],[108],[111],[114],[117,119,120,121]][phase],
          'В конце кадра switch проверяет условие для текущей фазы. idle означает, что незавершённой работы не осталось.',
          'phase_ = '+benchmarkPhases[phase]),
        excerpt('Сцены и длина движения',16,13,17,[15,16],'После старта последовательно проверяются сплошной мир, шахматное заполнение и рельеф. Frames задаёт длину движения камеры.'),
        excerpt('Движение',16,83,87,[84,85,86],'В фазе Motion параметр t зависит от номера кадра. Камера движется по эллипсу и смотрит на одну точку.')
      ]
    },
    {
      title:'Как CTest находит нужную проверку?',
      body:'CMake регистрирует восемь наборов тестов. Выбери один и проследи, какую программу запустит CTest. Схема показывает регистрацию и команду запуска в каталоге сборки. Тесты DX12 в браузере не выполняются.',
      figures:<><Diagram label="Наборы CTest">
        {suites.map((s,i)=><g key={s} transform={'translate('+(i%2*104+2)+' '+(9+Math.floor(i/2)*35)+')'}>
          <rect width="101" height="30" rx="5" fill={i===suite?'#2364da':'var(--diagram-cell)'}/>
          <text x="50" y="20" className={'smallLabel '+(i===suite?'lightLabel':'')}>{s}</text>
        </g>)}
      </Diagram><Diagram label="Программа">
        <rect x="5" y="21" width="200" height="103" rx="7" fill="#193452"/>
        <path d="M17 37l8 6 -8 6M30 50H42" stroke="#94dccc" strokeWidth="2" fill="none"/>
        <text x="105" y="76" className="console-command">{target.gpu?'VoxelGpuTests':'VoxelTests'}</text>
        <text x="105" y="102" className={target.gpu?'lightLabel':'console-argument'}>{target.gpu?'без аргумента':suites[suite]}</text>
      </Diagram></>,
      controls:<label className="lessonSelect">Проверка<select value={suite} onChange={ev=>pick(+ev.target.value)}>
        {suites.map((s,i)=><option key={s} value={i}>Voxel{s}</option>)}</select></label>,
      result:'После сборки Release выполни команду в каталоге сборки.',
      command:'ctest -C Release -R "^'+target.name+'$" --output-on-failure',
      code:[
        excerpt('Регистрация',20,88,100,target.gpu?[92,95,96]:[90,97,98],
          target.gpu?'Для GPU зарегистрирована отдельная программа с тайм-аутом 90 секунд.':'foreach подставляет имя набора в имя теста и передаёт его программе отдельным аргументом.',
          'NAME '+target.name,'COMMAND '+target.command)
      ]
    }
  ]
  return <LessonView step={steps[index]} go={go} insight={extended?profileReadings(show,recording,sample,phase,suite)[index]:undefined}/>
}
