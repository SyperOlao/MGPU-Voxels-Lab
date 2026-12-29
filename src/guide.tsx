import {useState} from 'react'
import {Activity,Boxes,ArrowRight,Workflow} from 'lucide-react'
import {repo,sha,titles} from './content'
import {range} from './model'
import {SourceLink} from './volumeView'
import {Code} from './codeblock'
import captures from './captures.json'
const names=['Запуск','Клик по блоку','Меш на CPU','Меш на GPU','Кадр DX12','Стриминг','Палитра','Профайлер']
const modules=['SampleApp','Raycast','MeshScheduler','GpuMesher','VoxelRenderer','TerrainStream','VoxelChunk','Profiler']
type Node=[string,number,number,number,number,string,string,number?]
const routes:Node[][]=[
 [
 ['Точка входа',11,18,30,26,'WinMain читает параметры запуска и передаёт их в SampleApp. Параметр --gpu выбирает вычислительный шейдер, --culling отключает объединение граней.','SampleApp → Initialize → Run'],
 ['Сцена',17,14,22,19,'BuildDemoScene добавляет камеру, освещение, небо и модуль вокселей. Сцена хранит объекты, а за данные мира и перестройку геометрии отвечает VoxelModule.','4 модуля · режим Greedy'],
 ['Ресурсы',10,35,47,41,'Рендерер получает устройство DX12. При обычном запуске радиус 1 задаёт чанки от −1 до 0 по X и Z. На старте приложение дожидается копирования ресурсов.','2 × 2 чанка · 16³ ячеек в каждом',6],
 ['Обновление',10,98,109,102,'Каждый кадр модули обрабатывают ввод, движение камеры и изменения мира. Сцена обновляет объекты и собирает снимок для отрисовки.','Scene → RenderScene'],
 ['Отправка',10,126,140,128,'Приложение забирает результаты сборки и записывает загрузки. Кадр уже подготовлен, поэтому новый меш попадёт в отрисовку после публикации в одном из следующих кадров.','CollectMeshes → RecordUploads → RecordFrame',12]
 ],
 [
 ['Пиксель',10,200,215,213,'Левая кнопка удаляет блок, средняя ставит выбранный материал. Приложение использует сохранённую камеру и координаты курсора.','ЛКМ → place = false',8],
 ['Луч',4,229,240,235,'Две точки одного пикселя на разных глубинах задают луч в мировых координатах. Raycast возвращает первый твёрдый блок и, если возможно, соседнюю пустую ячейку.','hit.block → удалить · placement → поставить',8],
 ['Обход DDA',6,63,81,72,'Внутри Raycast выбирается ближайшая граница по трём осям. Если луч проходит через ребро или угол, он шагает сразу по нескольким осям. Предыдущая ячейка тогда не подходит для установки.','crossed = 2 → placement пуст',8],
 ['Запись',9,8,13,11,'После успешного изменения TerrainStream запоминает координаты и новый тип. Даже удаление сохраняется как явная правка с типом Air.','edits_[чанк][ячейка] = Air',11],
 ['Соседи',3,109,125,114,'Внутри SetBlock чанк попадает в очередь dirty. При удалении блока на стыке теперь видна грань у соседа. На углу мира 2 × 2 пересобираются свой чанк и два соседа по грани.','На углу → 3 меша · перекраска → 1',6]
 ],
 [
 ['Очередь',8,116,131,123,'Schedule берёт координаты из dirty. Задание содержит номер ревизии, копию чанка и доступные чанки по шести сторонам. Лимиты защищают от роста очереди снимков.','До 4 за кадр · до 8 незавершённых',12],
 ['Поток',8,72,80,78,'Рабочий поток читает собственный снимок. В режиме Culling он выдаёт по прямоугольнику на открытую грань. В Greedy пытается объединить соседние грани.','Снимок → вершины и индексы',5],
 ['Маска',1,274,285,282,'Для одного направления, слоя и материала берём 16 бит строки. Снимаем биты, напротив которых есть твёрдый сосед. На краю используем данные другого чанка.','001111 & ~000011 = 001100',5],
 ['Прямоугольник',1,84,95,92,'Находим первый установленный бит и длину серии. Пока в следующих строках есть вся серия, увеличиваем высоту. Использованные биты очищаем, чтобы не выпустить грань дважды.','Полный чанк → 1 536 граней → 6 quads',5],
 ['Ревизия',8,101,111,105,'Пока поток считал меш, блок могли снова изменить. Collect сравнивает версии. Если они различны, результат отбрасывается, а новая правка уже пометила чанк для сборки.','rev 7 ≠ 8 → отбросить',12],
 ['Загрузка',4,193,201,195,'Готовый CPU-меш уходит в VoxelAssets. Функция проверки ревизии остаётся с ним до публикации, потому что копирование на GPU тоже занимает время.','QueueMesh → проверка после fence',9]
 ],
 [
 ['Вход',4,203,217,212,'Здесь CPU передаёт материалы чанка и дополнительный слой по сторонам. Так каждый поток может проверить соседа даже на краю.','16 + 2 = 18 · 5 832 ячейки',12],
 ['Запуск',13,115,126,119,'Команда Dispatch запускает группу для каждой пары «слой и направление». Между проходами барьер делает записи доступными для следующего этапа.','16 × 6 = 96 групп',12],
 ['Грани',14,68,82,77,'В группе 16 × 16 потоков. Каждый поток проверяет одну ячейку среза и её соседа. Если объединение выключено, сразу записывается единичная грань.','256 потоков на группу',5],
 ['MergeRows',14,85,92,87,'Потоки одновременно выставляют биты через InterlockedOr. После синхронизации один поток на материал собирает прямоугольники, чтобы два потока не заняли одну грань.','Маски по материалам → quads',5],
 ['Finish',14,94,101,98,'Finish уплотняет результат и пишет заголовок для косвенного вызова. Один экземпляр соответствует прямоугольнику из двух треугольников. При переполнении число экземпляров обнуляется.','6 вершин × число quads',12],
 ['Вершины',24,18,28,20,'При ExecuteIndirect вершинный шейдер читает упакованное 32-битное описание по номеру экземпляра. ExpandQuad восстанавливает позицию угла, UV и нормаль.','4 байта на описание quad',9]
 ],
 [
 ['Публикация',19,317,330,322,'Fence показывает, что GPU закончил работу. Если ресурс уже удалён или мир изменился за время ожидания, устаревшая версия не попадёт в кадр.','Готовая и актуальная версия → рендерер'],
 ['Границы',12,13,20,19,'Границы чанка по каждой оси идут от −0,5 до 15,5. Рендерер переносит эту коробку в мир и проверяет пересечение с пирамидой видимости камеры.','Центр 7,5 · полуразмер 8',6],
 ['Видимость',7,56,69,63,'Если камера не видит чанк, в основной проход он не попадает. Но объект за пределами кадра может всё ещё отбрасывать тень на видимую поверхность.','mainChunks ≤ resident_chunks',13],
 ['Проходы',7,276,289,282,'Сначала записываются тени и нормали. SSAO оценивает затенение в углублениях. Основной проход рисует сцену, затем изображение выводится в буфер окна.','Shadows → Normals → SSAO → Main → Output',9],
 ['Present',10,139,150,146,'Очередь получает команды. Приложение запоминает fence для ресурсов кадра и загрузок. Present передаёт готовый буфер для показа, затем собирается статистика.','Present → новый кадр',13]
 ],
 [
 ['Радиус',4,96,108,104,'F9 включает квадрат вокруг чанка камеры. Высота окна фиксирована, а радиус по X и Z равен трём. Пока камера в прежнем чанке, переставлять окно не нужно.','(2 × 3 + 1)² = 49 чанков',11],
 ['Новые чанки',9,17,25,19,'Resize возвращает только новые координаты. При сдвиге окна на один чанк по X сохраняются шесть столбцов, генерируется один. Поверх рельефа снова накладываются ручные правки.','42 остаются · 7 загрузить · 7 выгрузить',11],
 ['Рельеф',5,63,76,69,'Высота вычисляется для мировых координат. Верхний блок столбца покрыт травой, два следующих слоя состоят из земли, ниже лежит камень.','seed + X + Z → высота',7],
 ['Сцена',4,49,65,54,'Когда координата вышла за пределы окна, модуль удаляет и объект сцены, и его меш. Для нового чанка создаётся свой объект.','Объекты сцены следуют за окном',6],
 ['Сброс',4,155,167,157,'Перемещение камеры сохраняет ручные изменения внутри текущего сеанса. Явное заполнение мира через Fill очищает edits_. Фиксированные шаблоны также выключают стриминг.','F5–F8 → сброс ручных правок',11]
 ],
 [
 ['Упаковка',5,68,76,76,'Генератор сначала создаёт обычный массив из 4 096 типов. Затем Pack собирает список встреченных типов и заменяет каждое значение его индексом.','Воздух тоже входит в палитру',6],
 ['Размер',0,64,76,70,'Если тип один, его индекс всегда равен нулю. Двум типам хватает одного бита на ячейку, трём или четырём нужны два. Здесь учтены только индексы.','1 → 0 Б · 2 → 512 Б · 3–4 → 1 024 Б',6],
 ['Чтение',0,49,58,52,'Для ячейки 5 при двух битах индекс начинается с бита 10. Читаем байт 1, сдвигаем вправо на 2, оставляем два младших бита и обращаемся к палитре.','cell 5 → байт 1 · сдвиг 2',6]
 ],
 [
 ['Управление',10,163,170,168,'F11 переключает панель, F10 включает и завершает запись. Чтобы замерить подгрузку, начни запись до F9 и дождись опустошения очереди.','F10 → F9 → F10',13],
 ['Время кадра',25,122,133,129,'Профайлер измеряет интервал между последовательными возвратами из Present. Этот интервал может включать ожидание. Время отдельных GPU-проходов измеряется отдельно.','frame_ms и gpu_total_ms могут различаться',13],
 ['Бенчмарк',16,103,119,114,'Автоматический прогон разделяет старт, заполнение мира, прогрев, движение камеры и правки. Сравнивай одинаковые фазы и шаблоны в каждом режиме.','Startup → Fill → Warmup → Motion → Edit',13],
 ['Тесты',20,90,100,95,'CMake регистрирует отдельные наборы тестов. После сборки тестовых целей запусти ctest из каталога сборки с той же конфигурацией.','ctest -C Release --output-on-failure',3]
 ]]
export function Tour({start=0,compact=false,go}:{start?:number,compact?:boolean,go:(page:number)=>void}){
 const [route,R]=useState(start),[i,I]=useState(0)
 const open=(v:number)=>{R(v);I(0)}
 const steps=routes[route],[title,source,from,to,active,body,out,link]=steps[i]
 const next=[[1,5],[2,3],[4],[4],[7],[6,2,3],[2,3],[0]][route]
 return <div className="tour">
 {!compact&&<section className="card panel mapCard"><div className="split"><h2><Workflow/>От запуска до кадра</h2><a className="textlink" target="_blank" rel="noreferrer" href={repo+'/commit/'+sha}>fc4edda</a></div>
 <div className="mapFlow">{[[0],[1,5,6],[2,3],[4],[7]].map((col,j)=><div key={j}>{col.map(v=><button key={v} aria-pressed={v===route} onClick={()=>open(v)}>{names[v]}<small>{modules[v]}</small></button>)}</div>)}</div>
 <p>Выбери участок схемы, затем пройди по вызовам ниже. Мир хранит блоки. Из них CPU или GPU строит поверхность, а рендерер показывает её после проверки версии.</p></section>}
 <section className="card panel tourBody"><div className="split"><h2>{names[route]} · {i+1} из {steps.length}</h2><div className="runControls"><button className="nextStep" disabled={!i} onClick={()=>I(i-1)}>Назад</button><button className="nextStep" disabled={i===steps.length-1} onClick={()=>I(i+1)}>Шаг <ArrowRight size={14}/></button></div></div>
 <div className="nodeStrip">{steps.map(([t],k)=><button key={k} aria-pressed={i===k} onClick={()=>I(k)}>{k+1}. {t}</button>)}</div>
 <div className="tourSplit"><div><h3>{title}</h3><p>{body}</p><div className="outBox">{out}</div>{link&&<button className="textlink" onClick={()=>go(link)}>Открыть «{titles[link]}» <ArrowRight size={16}/></button>}</div>
 <Code s={{source,from,to,active:[active],title,text:body,values:[],phase:0}}/></div>
 {!compact&&<div className="continuation">Дальше {next.map(v=><button key={v} className="secondary" onClick={()=>open(v)}>{names[v]} <ArrowRight size={16}/></button>)}</div>}
 </section>
 {!compact&&<section className="card panel"><h2>Управление в приложении</h2><div className="keys">{[['ЛКМ / СКМ','Убрать / поставить блок'],['1 / 2 / 3','Трава / земля / камень'],['G','Сборка на CPU или GPU'],['F2 / F3','Вид отладки / сетка'],['F4','Greedy или Culling'],['F5 / F6','Полный / случайный мир'],['F7 / F8','Шахматный мир / рельеф'],['F9','Подгрузка чанков'],['F10 / F11','Запись / панель профайлера']].map(([key,l])=><div key={key}><kbd>{key}</kbd>{l}</div>)}</div></section>}
 </div>
}

export function Stream(){
 const [x,X]=useState(1),[z,Z]=useState(0),[cam,C]=useState<null|number>(null)
 const [edit,E]=useState(true)
 const retained=Math.max(0,7-Math.abs(x))*Math.max(0,7-Math.abs(z)),outside=Math.abs(x)>3||Math.abs(z)>3
 const tiles=range(49).map(n=>({x:n%7-3,z:Math.floor(n/7)-3,n})).sort((a,b)=>a.x+a.z-b.x-b.z)
 const marker=cam===null?null:tiles.find(t=>t.n===cam)
 return <div className="card panel stream"><div className="split"><h2><Boxes/>Окно камеры · F9</h2><button className="secondary" onClick={()=>{X(0);Z(0);C(null)}}>К началу</button></div>
 <div className="tourSplit"><div className="streamView">
 <svg viewBox="0 0 448 273" role="img" aria-label="49 чанков текущего окна камеры">
 {tiles.map(t=>{
 const i=t.x+x,j=t.z+z,added=Math.abs(i)>3||Math.abs(j)>3,mid=t.n===24
 const fill=t.n===cam?'#ffbf4c':mid?'#2765df':added?'#46c9a0':'#b0ccef'
 return <g key={t.n} transform={'translate('+(224+(t.x-t.z)*30)+','+(128+(t.x+t.z)*15)+')'} onClick={()=>C(t.n)} style={{cursor:'pointer'}}>
 <title>{i}, 0, {j}</title><path d="M-29 0L0 14 29 0V12L0 26 -29 12Z" fill={added?'#258771':'#7898c2'}/><path d="M0 -14L29 0 0 14 -29 0Z" fill={fill} stroke="#fff"/>
 {edit&&i===0&&j===0&&<circle r="5" fill="#ed5d46" stroke="white" strokeWidth="2"/>}
 {mid&&<g><path d="M0 -4V-24" stroke="#1b458b" strokeWidth="2.5"/><path d="M0 -26L19 -21 0 -15Z" fill="#134cc2"/></g>}
 </g>})}
 </svg><div className="viewHint">Флажок — камера. Зелёный — новый чанк, голубой — сохранённый. Нажми на плитку для координат.</div></div>
 <div className="streamControls"><h3>Сдвиг от (0, 0, 0) в чанках</h3>
 {[x,z].map((v,i)=><label className="axis" key={i}>{i?'Z':'X'}<input type="range" min={-7} max={7} value={v} onChange={ev=>(i?Z:X)(+ev.target.value)}/><b>{v}</b></label>)}
 <div className="volStats">{['Осталось','Загрузить','Выгрузить'].map((l,i)=><div key={i}><small>{l}</small><b>{i?49-retained:retained}</b></div>)}</div>
 <p>{marker?'Выбранный чанк ('+(x+marker.x)+', 0, '+(z+marker.z)+'). ':''}Окно от ({x-3}, 0, {z-3}) до ({x+3}, 0, {z+3}). Здесь считаем один переход из начального окна.</p>
 <label className="gridOpt"><input type="checkbox" checked={edit} onChange={ev=>E(ev.target.checked)}/>Правка в исходном чанке</label>
 <p>{edit?outside?'Чанк (0, 0, 0) выгружен. В edits_ осталась запись. Верни камеру к началу, чтобы восстановить блок.':'Красная точка отмечает правку в (0, 0, 0). Сдвинь камеру минимум на четыре чанка по любой оси.':'Без правок выгруженный чанк восстанавливается из seed.'}</p>
 </div></div></div>
}
type Metric='frame_ms'|'gpu_total_ms'|'dirty_after'|'main_chunks'|'upload_bytes'|'gpu_ssao_blur_ms'|'main_quads'
const metrics:Record<Metric,string>={frame_ms:'Кадр, мс',gpu_total_ms:'GPU, мс',dirty_after:'Очередь dirty',main_chunks:'Чанки в кадре',upload_bytes:'Загрузка, Б',gpu_ssao_blur_ms:'SSAO, мс',main_quads:'Quads в кадре'}
export function Profile(){
 const [metric,set]=useState<Metric>('frame_ms'),[k,K]=useState(30)
 const max=Math.max(...captures.flatMap(rows=>rows.map(r=>r[metric])),1),colors=['#2563eb','#0eaa84'],names=['CPU Greedy','GPU Merge']
 const X=(i:number)=>40+i*700/119,Y=(v:number)=>190-164*v/max
 const num=(v:number)=>v.toLocaleString('ru-RU',{maximumFractionDigits:3})
 return <section className="card panel profiler"><div className="split"><h2><Activity/>Профиль подгрузки</h2><select aria-label="Метрика" value={metric} onChange={e=>set(e.target.value as Metric)}>{Object.entries(metrics).map(([v,s])=><option key={v} value={v}>{s}</option>)}</select></div>
 <p>Две записи 1920 × 1080 из репозитория. Синхронизация по нажатию F9, 30 кадров до и 90 начиная с переключения. Выбери точку на графике или перемести ползунок.</p>
 <svg viewBox="0 0 760 220" role="img" aria-label="Сравнение CPU Greedy и GPU Merge по кадрам" onClick={ev=>{let b=ev.currentTarget.getBoundingClientRect();K(Math.max(0,Math.min(119,Math.round(((ev.clientX-b.left)/b.width*760-40)*119/700))))}}>
 {range(5).map(i=><g key={i}><path d={'M40 '+Y(max*i/4)+'H740'} stroke="#dce6f3"/><text x="34" y={Y(max*i/4)+4} textAnchor="end" fontSize="12" fill="#5b7598">{max<1000?Number((max*i/4).toFixed(1)):Math.round(max*i/4000)+'k'}</text></g>)}
 <path d={'M'+X(30)+' 15V190'} stroke="#e09124" strokeDasharray="4 3"/><text x={X(30)+5} y="14" fontSize="13" fill="#a66412">F9</text>
 <path d={'M'+X(k)+' 15V190'} stroke="#344665"/>
 {captures.map((rs,i)=><g key={i}><polyline fill="none" stroke={colors[i]} strokeWidth="2.3" points={rs.map((r,j)=>X(j)+','+Y(r[metric])).join(' ')}/><circle cx={X(k)} cy={Y(rs[k][metric])} r="5" stroke="white" fill={colors[i]}/></g>)}
 {[0,15,30,45,60,75,90,105,119].map(i=><text x={X(i)} y="211" key={i} fontSize="13" fill="#5b7598" textAnchor="middle">{i-30}</text>)}</svg>
 <label className="axis">Кадр от F9<input type="range" min={0} max={119} value={k} onChange={ev=>K(+ev.target.value)}/><b>{k-30}</b><button className="secondary" onClick={()=>K(30)}>F9</button></label>
 <div className="samplePair">{captures.map((rs,i)=>{const r=rs[k];return <div key={i}><div className="split"><b style={{color:colors[i]}}>{names[i]}</b><strong>{num(r[metric])}</strong></div><p>Кадр {r.frame} · в мире {r.resident_chunks} · в кадре {r.main_chunks}<br/>Назначено {r.scheduled} · dirty {r.dirty_after} · опубликовано {r.uploads_published}</p><SourceLink file={'analysis/sample-'+(i?'gpu':'cpu')+'.csv'} lines={String(k+2)}/></div>})}</div>
 <p>{metric==='frame_ms'?'frame_ms измеряет интервал между возвратами Present.':metric==='gpu_total_ms'?'gpu_total_ms складывает шесть интервалов графической очереди.':'Обе кривые используют одинаковую шкалу.'} Это примеры одного переключения в каждом режиме. Для оценки производительности на своей машине сравни несколько одинаковых прогонов.</p>
 <details><summary>Как повторить замер и запустить тесты</summary><p>Запусти Release рядом с Data и Shaders. F11 показывает панель, F10 включает и завершает запись. CSV сохраняется в %LOCALAPPDATA%\MGPU-Voxels\Profiles или в MGPU_PROFILE_DIR. Анализ записей доступен в <a className="textlink" href={repo+'/blob/'+sha+'/MGPU-Voxels/analysis/Profiler.ipynb'} target="_blank" rel="noreferrer">Profiler.ipynb</a>.</p><p>Для отдельного бенчмарка запусти из каталога сборки один из вариантов. После каждого запуска перенеси voxel-benchmark.csv, чтобы следующий прогон его не заменил.</p><pre className="cmd">MGPU-Voxels.exe --benchmark-large{'\n'}MGPU-Voxels.exe --benchmark-large --gpu{'\n'}MGPU-Voxels.exe --benchmark-large --culling{'\n'}MGPU-Voxels.exe --benchmark-large --gpu --culling</pre><SourceLink file="tests/CompareMeshing.ps1" lines="1-L12" label="Скрипт сравнения режимов"/></details>
 </section>
}

export function Compute({go}:{go:(n:number)=>void}){
 const [gpu,set]=useState(false),[merge,toggle]=useState(true),[count,N]=useState(12),[stale,S]=useState(true)
 const mode=(gpu?'GPU ':'CPU ')+(merge?gpu?'Merge':'Greedy':'Culling')
 return <><section className="card panel compute">
 <div className="split"><h2>{mode}</h2><div className="tabs"><button className={!gpu?'on':''} onClick={()=>set(false)}>CPU</button><button className={gpu?'on':''} onClick={()=>set(true)}>GPU</button></div></div>
 <label className="gridOpt"><input type="checkbox" checked={merge} onChange={ev=>toggle(ev.target.checked)}/>Объединять грани · F4</label>
 <div className="flow">{[gpu?'QueueGpuMesh':'Schedule',gpu?'18³ блоков':'Снимок чанка',gpu?merge?'Build + MergeRows':'EmitUnitFace':merge?'BuildBinaryGreedy':'BuildCulling',gpu?'Finish':'Collect',gpu?'ExecuteIndirect':'Draw'].map((l,i)=><div key={i}>{l}</div>)}</div>
 <p>{gpu?'Шейдер получает материалы и граничный слой. Индексы треугольников загружать с CPU не требуется.':'Фоновые потоки готовят массивы вершин и индексов. Главный поток проверяет версии и ставит данные в очередь загрузки.'} На полном одиночном чанке с одним материалом {merge?'останется 6 прямоугольников, по одному на сторону.':'останутся 1 536 открытых граней.'}</p>
 <label className="axis">Dirty<input type="range" min={1} max={49} value={count} onChange={ev=>N(+ev.target.value)}/><b>{count}</b></label>
 <div className="jobs">{range(count).map(k=><i key={k} className={k<4?'scheduled':''}/>)}</div>
 <p>Если нет предыдущих заданий, в первый кадр можно назначить {Math.min(count,4)} из {count}. Для всей очереди при таком лимите нижняя граница в кадрах равна {Math.ceil(count/4)}. Реальное время зависит от выполнения и публикации.</p>
 {!gpu&&<><label className="gridOpt"><input type="checkbox" checked={stale} onChange={ev=>S(ev.target.checked)}/>Изменить чанк, пока поток строит меш</label>
 <code className="cmd">Job.rev = 7 · World.rev = {stale?8:7} · {stale?'stale, отбросить результат':'передать в QueueMesh'}</code></>}
 <code className="cmd">MGPU-Voxels.exe{gpu?' --gpu':''}{merge?'':' --culling'}</code>
 </section><Tour key={+gpu} compact start={gpu?3:2} go={go}/></>
}
