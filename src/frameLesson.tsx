import {useState} from 'react'
import {Choices,Diagram,LessonView,type LessonProps,type LessonFrame} from './lessonView'
import {excerpt} from './traceSteps'
import {viewExample} from './lessonModels'

export const frameTitles=['Публикация','Границы','Видимость','Проходы','Present']
export const passes=['Тени','Нормали','SSAO','Цвет','Вывод']

function Fence({done}:{done:boolean}){
  return <Diagram label="Очередь GPU">
    <path d="M25 67H185" stroke="#c0d4ef" strokeWidth="6"/>
    {[40,41,42].map((n,i)=><g key={n} transform={'translate('+(37+i*68)+' 67)'}>
      <circle r="20" fill={i<2||done?'#2371d8':'#d7e5f8'}/>
      <text y="6" className={i<2||done?'lightLabel':'tileLabel'}>{n}</text>
    </g>)}
    <text x="105" y="23">Ждём fence 42</text>
    <text x="105" y="127">{done?'Готово · 42':'Готово · 41'}</text>
  </Diagram>
}

function Camera({cx}:{cx:number}){
  // Plan view: one world unit is 2.2 pixels and the camera is at (80, 119).
  const {visible}=viewExample(cx,false)
  return <Diagram label="Вид сверху · XZ">
    <path d="M80 119L1 40H159Z" fill="#d0e3ff" stroke="#618ed1" strokeDasharray="4 3"/>
    <path d="M80 119V28" stroke="#82a8dc" strokeDasharray="3 4"/>
    <path d="M72 118L80 106L88 118Z" fill="#184eaa"/>
    <rect x={80+(cx*16-8)*2.2} y={119-32*2.2} width="35.2" height="35.2" fill={visible?'#4bba9d99':'#ffb873aa'} stroke={visible?'#157659':'#bb6619'} strokeWidth="1.8"/>
    <text x="105" y="20">Поле зрения 90°</text>
    <text x="80" y="142">Камера</text>
  </Diagram>
}

export function PassPreview({pass}:{pass:number}){
  const [top,left,right]=[
    ['#e1e9f3','#9eb1c8','#6f86a1'],['#80ef80','#f88080','#8480ff'],
    ['#fafcff','#e3e7ed','#c5ceda'],['#83d8a2','#cc946d','#96654a'],['#83d8a2','#cc946d','#96654a']
  ][pass]
  return <Diagram label={['Карта глубины','Направления граней','Затенение у стыка','Цвет сцены','Буфер окна'][pass]}>
    <rect x="7" y="11" width="196" height="123" rx="8" fill={pass===2?'#fff':pass===0?'#577088':'#dcecff'} stroke={pass===4?'#234b84':'#adc7e9'} strokeWidth={pass===4?5:1}/>
    {pass>=2&&<path d="M11 92L111 66L199 85V129H11Z" fill={pass===2?'#edf1f8':'#a0cfad'}/>}
    {pass>=2&&<path d="M52 91L104 121L181 95L131 77Z" fill={pass===2?'#9caec2':'#659e80'}/>}
    <path d="M54 46L102 25L150 46L102 68Z" fill={top}/>
    <path d="M54 46L102 68V116L54 93Z" fill={left}/>
    <path d="M102 68L150 46V93L102 116Z" fill={right}/>
    {pass===4&&<path d="M105 136V145M76 146H134" stroke="#234b84" strokeWidth="5"/>}
  </Diagram>
}

export function passFrame(pass:number,pick:(i:number)=>void,link?:number):LessonFrame{
  return {
      title:'Как из геометрии получается кадр?',
      body:'Один кадр проходит пять этапов. Выбери проход и сравни условную картинку с вызовом в RecordFrame. В браузере показана схема ресурсов, команды DirectX здесь не выполняются.',
      figures:<><Diagram label="Порядок проходов">
        {passes.map((name,i)=><g key={name} transform={'translate(32 '+(4+i*30)+')'}>
          <rect width="146" height="26" rx="5" fill={i===pass?'#2364da':i<pass?'#c0dafa':'#e1ebfa'}/>
          <text x="73" y="19" className={i===pass?'lightLabel':''}>{i+1}. {name}</text>
        </g>)}
      </Diagram><PassPreview pass={pass}/></>,controls:<Choices label="Проход кадра" options={passes} value={pass} set={pick}/>,link,
      result:['Карта хранит глубину со стороны источника света.','Нормали показывают, куда обращены грани. Глубина и нормали понадобятся SSAO.','SSAO оценивает затенение от соседних поверхностей, например у основания куба.','Основной проход соединяет материалы, карту теней и затенение SSAO.','Готовый цвет копируется в буфер окна. Затем буфер переводится в состояние PRESENT.'][pass],
      code:[
        excerpt('Порядок вызовов',7,276,289,pass===4?[286,288,289]:[278+pass*2],
          'Подсвеченный вызов соответствует выбранной картинке. После последнего прохода барьер готовит буфер к показу.',
          'Pass::'+['Shadows','Normals','Ssao','Main','Output'][pass]),
        [excerpt('Карта теней',7,192,201,[195,197,200],'При наличии источника света рисуем объекты в карту. Затем открываем её для чтения шейдером.'),
         excerpt('Нормали',7,212,220,[216,218,219],'Две карты переводятся в режим чтения.'),
         excerpt('Вход SSAO',7,214,220,[218,219],'SSAO использует карту нормалей и карту глубины из предыдущего прохода.'),
         excerpt('Освещение',7,237,245,[241,242,244],'Тени и окружающее затенение подключаются до отрисовки непрозрачных блоков.'),
         excerpt('Буфер окна',7,259,271,[260,264,269,271],'RecordOutput подаёт цвет в шейдер и рисует полноэкранный прямоугольник.')][pass]
      ]
    }
}

export function FrameLesson({index,go}:LessonProps){
  const [upload,setUpload]=useState(1),[position,move]=useState(1),[shadows,cast]=useState(true)
  const [pass,pick]=useState(2),[done,finish]=useState(false)
  const cx=[0,2,3][position],{left,right,center,visible,inside,keep}=viewExample(cx,shadows)
  const where=<Choices label="Положение чанка" options={['По центру','На краю','Снаружи']} value={position} set={move}/>
  const live=upload===1,ready=upload!==0
  const steps:LessonFrame[]=[
    {
      title:'Когда можно заменить старый меш?',
      body:'У чанка уже есть поверхность. Новая копия ждёт в очереди GPU. Номер fence отмечает, до какого задания дошла видеокарта. Когда копирование завершено, движок сверяет версию перед заменой.',
      figures:<><Fence done={ready}/><Diagram label="Поверхность чанка">
        {[0,1].map(i=><g key={i} transform={'translate('+(9+i*100)+' 0)'}>
          <rect y="34" width="91" height="64" rx="6" fill={i===+live?'#c5f0e2':'#e0e9f7'} stroke={i===+live?'#118263':'#93adca'}/>
          <path d="M10 80V52H30V66H50V41H80V80Z" fill={i===+live?'#239876':'#9db7d8'}/>
          {!i&&<rect x="49" y="40" width="32" height="18" fill={live?'#e0e9f7':'#c5f0e2'}/>}
          <text x="46" y="123">{i?'Новая':'Старая'}</text>
        </g>)}
      </Diagram></>,
      controls:<Choices label="Состояние загрузки" options={['Копирование','Готово','Устарело']} value={upload} set={setUpload}/>,
      result:['GPU ещё не дошёл до 42. Пока видна старая поверхность.','Копирование завершено и версия совпала. Новая поверхность заменяет старую.','После отправки блок изменился. Версия устарела, поэтому старая поверхность остаётся до следующей сборки.'][upload],
      code:[
        excerpt('Готовность и версия',19,317,325,!ready?[317]:live?[317,321,322]:[321,322,323,324],
          'IsFinish проверяет fence. Если слот исчез, его версия сменилась или stillCurrent вернула false, загрузку пропускают.',
          'IsFinish = '+ready,ready?'stillCurrent = '+live:'версия ещё не проверена'),
        excerpt('Замена',19,334,341,[335],'Только актуальная версия попадает в current. При пустом меше эта же операция убирает старую поверхность.',
          live?'current = новая':'строка 335 пропущена')
      ]
    },
    {
      title:'Зачем чанку ограничивающая коробка?',
      body:'Проверить весь чанк по одной коробке дешевле, чем проверять каждый блок. Центры 16 блоков идут от 0 до 15. До внешнего края с каждой стороны остаётся ещё половина блока.',
      figures:<><Diagram label="Границы по X">
        {Array.from({length:16},(_,i)=><rect key={i} x={17+i*11} y="55" width="10" height="37" fill="#abcdfb"/>)}
        <path d="M17 43V103M105 36V104M193 43V103" stroke="#155bbc" strokeWidth="2"/>
        <text x="105" y="25">Центр {center}</text>
        <text x="25" y="125">{left}</text><text x="183" y="125">{right}</text>
      </Diagram><Camera cx={cx}/></>,controls:where,link:6,
      result:'У чанка ('+cx+', 0, 1) центр по X равен 7,5 + '+16*cx+' = '+center+'. '+(inside?'Коробка внутри поля зрения.':visible?'Даже частичного пересечения достаточно.':'Коробка целиком за пределами обзора.'),
      code:[
        excerpt('Границы',12,13,20,[14,15,16,18,19],'Радиус равен половине стороны. Матрица world переносит коробку в мир. Intersects проверяет пересечение с объёмом обзора камеры.',
          'radius = 8','center = 7.5','Intersects = '+visible),
        excerpt('Камера',12,6,11,[8,9],'Объём обзора строится из матрицы проекции и переводится в мировые координаты. На схеме его горизонтальный срез.',
          'камера X = 7.5','камера Z = −0.5')
      ]
    },
    {
      title:'Почему объект вне кадра может остаться?',
      body:'Смотрим на чанк с уже готовым мешем. В основном проходе нужны объекты в поле зрения. Для карты теней могут понадобиться и другие объекты, если они отбрасывают тени и есть источник света.',
      figures:<><Camera cx={cx}/><Diagram label="Куда попадёт чанк">
        {['Основной','Тени'].map((name,i)=>{
          const on=i?shadows:visible
          return <g key={name} transform={'translate(10 '+(18+65*i)+')'}>
            <rect width="190" height="50" rx="7" fill={on?'#cff2e7':'#e0e9f6'}/>
            <text x="78" y="31">{name}</text>
            <text x="160" y="31" className={on?'okLabel':'warnLabel'}>{on?'Да':'Нет'}</text>
          </g>
        })}
      </Diagram></>,
      controls:<>{where}<label className="gridOpt"><input type="checkbox" checked={shadows} onChange={ev=>cast(ev.target.checked)}/>Чанк отбрасывает тень</label></>,link:13,
      result:visible?(inside?'Чанк целиком в кадре. ':'Видна только часть чанка. ')+'Счётчик mainChunks увеличится на один.'+(shadows?' Чанк участвует и в проходе теней.':' В проход теней его не передадут.'):
        keep?'Чанк вне кадра. Сохраняем его для карты теней, mainChunks не меняется.':'Ни один проход не требует этот чанк. Движок пропускает его.',
      code:[
        excerpt('Отбор',7,62,69,!keep?[63,64]:visible?[63,65,67]:[63,64,65],'В примере есть источник теней. Только видимые чанки увеличивают mainChunks. Отдельно проверяется флаг castsShadow.',
          'inView = '+visible,'castsShadow = '+shadows,'mainChunks += '+Number(visible)),
        excerpt('Отрисовка',7,167,176,[172,173,174],'Вне прохода теней невидимые элементы пропускаются. Для карты теней требуется castsShadow.',
          keep?'добавлен в список':'отсеян до DrawLayer')
      ]
    },
    passFrame(pass,pick,9),
    {
      title:'Когда можно использовать буфер снова?',
      body:'После отправки команд приложение запоминает номер fence и вызывает Present для показа кадра. Когда очередь снова дойдёт до этого набора ресурсов, готовность проверят по номеру fence.',
      figures:<><Fence done={done}/><Diagram label="Повторное использование">
        <rect x="34" y="20" width="142" height="81" rx="7" fill={done?'#cbf3e5':'#ffdfb4'} stroke={done?'#108260':'#d38427'}/>
        <text x="105" y="56">Кадр</text><text x="105" y="81" className="tileLabel">fence = 42</text>
        <text x="105" y="134" className={done?'okLabel':'warnLabel'}>{done?'Свободно':'Ожидание'}</text>
      </Diagram></>,
      controls:<Choices label="Момент проверки" options={['GPU занят','GPU завершил']} value={+done} set={n=>finish(!!n)}/>,link:13,
      result:done?'Номер 42 достигнут. Ожидание при повторном захвате этого набора не требуется.':'Для этого набора ещё выполняются команды. Acquire дождётся номера 42.',
      code:[
        excerpt('Отправка и показ',10,139,147,[140,141,143,146],'Один номер связывает ресурсы кадра и загрузки. Present вызывается после отправки команд.',
          'fence = 42'),
        excerpt('Повторный захват',21,13,24,done?[16,18,23]:[16,17,23],'MarkSubmitted сохраняет номер. Когда очередь снова дойдёт до этого слота, Acquire проверит IsFinish.',
          'IsFinish = '+done)
      ]
    }
  ]
  return <LessonView step={steps[index]} go={go}/>
}
