'use client'
import {readRecords,writeRecord,backup,restore,storageKey} from './storage'
import {useStudy} from './study'
import {ConsoleBlock} from './codeHighlight'
import React,{useEffect,useState,useMemo,useRef} from 'react'
import {PanelLeft,ChevronRight,Search,CircleHelp,Plus,GitBranch,GitCommitHorizontal,Menu,X,Check,Clock3,FolderGit2,TriangleAlert,FileCode2,ChevronDown,ChevronUp,Trash2,Pencil,CheckCircle2,Circle,ExternalLink,ArrowUpRight,BookOpen,SquareTerminal,History,Route,NotebookPen,Copy,Layers,Boxes,GitCompareArrows,Code2,Folder,Settings2} from 'lucide-react'
import {OverviewLesson} from './overviewLesson'
import {overviewChapters,overviewChapterFor} from './overviewModel'
import {titles,hashes,icons,base,RecordItem,Kind,issueStages,kinds,statuses,tips,repo,sha,lessons} from './content'
import changes from './files.json'
import {Roadmap} from './roadmap'
import {BuildStep,FileStep} from './projectWalk'
import {Lab} from './lab'
import {SingleGpuLesson} from './singleGpuLesson'
import {singleChapterFor,singleChapters,singleCoursePath} from './singleCourseModel'
import {effects} from './effectModel'
import {CpuRenderLesson} from './cpuRenderLesson'
import {cpuChapterFor,cpuChapters} from './cpuCourseModel'
import {cpuExperiments} from './cpuPaths'
import {computeChapterFor,computeChapters,computeExperiments} from './computePaths'
import {ComputeWorkshop} from './computeWorkshop'
import {exchangeChapterFor,exchangeChapters,exchangeExperiments} from './exchangePaths'
import {ExchangeWorkshop} from './exchangeWorkshop'
import {EngineLesson} from './engineLesson'
import {engineChapters,engineChapterFor} from './engineModel'
import {examples as frameExamples,framePath} from './frameLessonModel'
import {CourseNav} from './gpuCourse'
import {DualCourse} from './dualCourse'
import {chapterFor,chapters} from './dualCourseModel'
import {Tour,Compute,tourSearch} from './guide'
import {architectureChapterFor,architectureChapters} from './architectureModel'
import {ArchitectureLesson} from './architectureLesson'
import {ProjectMap,type WalkReturn} from './projectMap'
import {mapChapterFor,mapChapters,gpuMapChapters} from './projectFlow'
import {LessonTest,Testing} from './testing'
import {VolumeView} from './volumeView'
import recent from './recent.json'
import stageSnippets from './stageSnippets.json'
import {Workflow,Boxes as CubeIcon,Activity,Mountain,Moon,Sun} from 'lucide-react'
import {branchStages,parentSha,scalingSha,worldSha,worldStage,worldTotal} from './worldStages'

const link=(f:string)=>repo+'/blob/'+worldSha+'/'+f
const mapPage=hashes.indexOf('project-map')
const testingPage=hashes.indexOf('testing')
const cpuRenderPage=hashes.indexOf('cpu-render')
const enginePage=hashes.indexOf('engine')
const architecturePage=hashes.indexOf('architecture')
const repoPages=[1,4,2,3]
const exchangePage=hashes.indexOf('exchange')
const coursePages=new Set([0,mapPage,architecturePage,enginePage,cpuRenderPage,exchangePage,12,14,15])
function readPage(){
 const path=singleCoursePath(location.hash.slice(1))
 const [key,...parts]=path.split('/')
 const page=Math.max(0,hashes.indexOf(key))
 const subPath=coursePages.has(page)||page===testingPage?parts.join('/'):''
 return {path,key,stage:parts[0],page,subPath}
}
const frameKeywords:Record<string,string>={
 triangle:'DrawInstanced HLSL вершины',cube:'DrawIndexedInstanced индексы матрица глубина',
 texture:'UV SRV Texture2D Sample сэмплер HLSL CopyTextureRegion',light:'нормаль Ламберт направленный свет dot ambient',
 camera:'WASD мышь полёт матрица вида LookToLH yaw pitch',instances:'инстансинг SV_InstanceID DrawIndexedInstanced',
 chunk:'воксели меш грани соседи AppendFace',world:'рельеф генерация seed стыки чанков',
 stream:'бесконечный воксельный мир генерация стриминг подгрузка выгрузка чанков камера WASD',
 greedy:'greedy meshing оптимизация объединение граней прямоугольники маска',
 frustum:'frustum culling отсечение чанков AABB пирамида видимости поле зрения'
}
// The first example shares its address with the C++ chapter.
const frameTopics=frameExamples.slice(1).map(({id,title,file,stops},i)=>({
 title:title+(id==='texture'||id==='light'?' куба':'')+' · '+file,section:titles[enginePage],
 terms:[frameKeywords[id],...stops.map(([name])=>name)].join(' '),path:framePath(i+1).slice(1)
}))
const courseSubpages=new Set<string>([...singleChapters.slice(1),...chapters.slice(1)].map(c=>c.path))
const added=recent.filter(f=>f.status==='added').length
const blank=(kind:Kind,page:number):RecordItem=>({kind,id:'',status:kind==='issue'?1:0,tag:kind==='issue'?issueStages[1]:String(page>=5?page:0),title:'',body:'',rev:0})
const fileGroup=(path:string)=>path.replace('MGPU-Voxels/','').replace('src/','').split('/').length<2?'Проект':path.replace('MGPU-Voxels/','').replace('src/','').split('/')[0]
const fileDelta=(change:typeof changes[number])=>change.binary?'PNG · текстура':'+'+change.additions+'  −'+change.deletions
const fileRows:RecordItem[]=changes.map(({filename,status},i)=>({id:'git-'+i,kind:'file',tag:fileGroup(filename),title:filename,body:fileDelta(changes[i]),status:status==='added'?0:1,rev:0}))
const entries=base.concat(fileRows)
const pipeline=[
 ['WorldSettings','Seed и параметры генератора задают ключ мира. Радиусы окна хранятся отдельно.',7,'world-1'],
 ['WorldSave','Выбирает слот, возвращает настройки, камеру и изменения блоков из world.vxl.',11,'world-9'],
 ['VoxelTerrain','Генератор вычисляет высоту, климат, веса биомов и материалы для столбцов поверхности.',7,'world-5'],
 ['TerrainStream','Управляет подгрузкой по трём осям и проверяет результаты генерации.',11,'world-3'],
 ['GenerationQueue','Рабочие потоки заполняют чанки в фоне и применяют правки из снимка.',12,'world-4'],
 ['VoxelWorld','Хранит блоки в чанках и передаёт изменённые чанки на перестроение.',6],
 ['VoxelModule','Обновляет окно мира и выбирает путь обработки чанков.',10],
 ['MeshScheduler','Раздаёт снимки чанков рабочим потокам. Готовые результаты проверяются по ревизии.',12],
 ['VoxelMesher','Строит CPU-меш из видимых граней. Binary Greedy группирует одинаковые грани по битовым маскам.',5],
 ['GpuMesher','Записывает Build и Finish, чтобы собрать GPU-буфер и аргументы рисования.',12],
 ['VoxelAssets','Ставит меши в очередь, подготавливает ресурсы для отрисовки.',9],
 ['Weather','По температуре и влажности выбирает долю снега и плотность осадков. Водопады включаются отдельно.',9,'world-8'],
 ['VoxelRenderer','Записывает проходы кадра и выводит результат.',9]
] as const
const short=(p:string)=>p.split('/').pop()
function badge(r:RecordItem){return <span className={'badge '+r.kind+r.status}>{statuses[r.kind][r.status]}</span>}
function Github(){return <svg viewBox="0 0 24 24" fill="currentColor" width="21" height="21"><path d="M12 .7a11.5 11.5 0 0 0-3.63 22.42c.58.1.79-.25.79-.56v-2.2c-3.21.7-3.88-1.36-3.88-1.36-.53-1.34-1.29-1.7-1.29-1.7-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.97.1-.75.4-1.26.74-1.55-2.56-.29-5.25-1.28-5.25-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.12-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.16-1.18 3.16-1.18.64 1.59.24 2.76.12 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.7 5.4-5.27 5.69.42.36.78 1.06.78 2.14v3.22c0 .31.21.66.8.56A11.5 11.5 0 0 0 12 .7"/></svg>}
export function Modal({title,close,children}:{title:string,close:()=>void,children:React.ReactNode}){
 const el=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const d=el.current!;d.showModal();return ()=>d.close()},[])
 return <dialog ref={el} onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}><div className="dialogBody"><div className="split"><h2>{title}</h2><button className="icon" aria-label="Закрыть" onClick={close}><X/></button></div>{children}</div></dialog>
}
function Editor({r,save,close,edit}:{r:RecordItem,save:(item:RecordItem)=>Promise<string>,close:()=>void,edit:(r:RecordItem)=>void}){
 const [message,msg]=useState(''),[pending,wait]=useState(false),[confirm,ask]=useState(false)
 const set=(p:Partial<RecordItem>)=>edit({...r,...p})
 const persist=async(deleted=false)=>{wait(true);const error=await save({...r,deleted});if(error){wait(false);msg(error)}}
 const detect=(body:string)=>{
 const code=body.match(/\b(LNK[0-9]{4}|C[0-9]{4}|MSB[0-9]{4}|CMake Error)\b/i)?.[0]
 if(!code||r.kind!=='issue'||r.title||r.id)return set({body})
 const line=body.split('\n').find(l=>l.includes(code))||''
 set({body,title:line.slice(line.indexOf(code)).slice(0,160),tag:issueStages[code.toUpperCase().startsWith('LNK')?2:code.toUpperCase().startsWith('CMAKE')?0:1]})
 }
 const git=r.id.startsWith('git-'),alg=r.kind==='note'||r.kind==='task'
 return <Modal title={r.id?kinds[r.kind]:'Новая запись'} close={close}><form className="stack" onSubmit={e=>{e.preventDefault();persist()}}>
 {!r.id&&<div className="tabs">{(Object.keys(kinds) as Kind[]).map(k=><button type="button" className={r.kind===k?'on':''} key={k} onClick={()=>edit({...blank(k,Number(r.tag)||0),title:r.title,body:r.body})}>{kinds[k]}</button>)}</div>}
 <label>{r.kind==='file'?'Путь к файлу':'Название'}<input autoFocus={!r.id} required maxLength={200} disabled={git} value={r.title} onChange={e=>set({title:e.target.value})} placeholder={r.kind==='issue'?'Код и текст ошибки':'Название записи'}/></label>
 <div className="line">
 {(alg||r.kind==='issue')&&<label>{alg?'Раздел':'Этап сборки'}<select value={r.tag} onChange={e=>set({tag:e.target.value})}>{alg?[0,...lessons.map((_,i)=>i+5)].map(n=><option key={n} value={n}>{n?titles[n]:'Проект'}</option>):issueStages.map(s=><option key={s}>{s}</option>)}</select></label>}
 {r.kind!=='note'&&<label>Статус<select disabled={git} value={r.status} onChange={e=>set({status:+e.target.value})}>{statuses[r.kind].map((s,i)=><option key={i} value={i}>{s}</option>)}</select></label>}</div>
 <label>{r.kind==='issue'?'Диагностика, лог и решение':'Описание'}<textarea rows={7} maxLength={12000} value={r.body} placeholder={r.kind==='issue'?'Вставь строку из лога. Если название пустое, код ошибки и этап подставятся автоматически.':''} onChange={e=>detect(e.target.value)}/></label>
 {git&&<a href={link(r.title)} className="textlink" target="_blank" rel="noreferrer">Исходник на GitHub <ExternalLink size={16}/></a>}
 {message&&<div className="error">{message}</div>}
 <div className="actions">{r.id&&!git&&<button type="button" className="danger" disabled={pending} onClick={()=>confirm?persist(true):ask(true)}><Trash2 size={16}/>{confirm?'Подтвердить удаление':'Удалить'}</button>}<button type="button" className="secondary" onClick={close}>Отмена</button><button disabled={pending||!r.title.trim()} className="primary">{pending?'Сохранение…':'Сохранить'}</button></div>
 </form></Modal>
}
function ThemeToggle(){
 const [dark,setDark]=useState(()=>document.documentElement.dataset.theme==='dark')
 const label=dark?'Включить светлую тему':'Включить тёмную тему'
 function toggle(){
  const theme=dark?'light':'dark'
  document.documentElement.dataset.theme=theme
  setDark(!dark)
  try{localStorage.setItem('mgpu-voxels-lab.theme',theme)}catch{ /* Keep the choice in this tab. */ }
 }
 return <button className="icon" aria-label={label} title={label} onClick={toggle}>
  {dark?<Sun/>:<Moon/>}
 </button>
}

export default function App(){
 const {cloud,account}=useStudy()
 const [recentOnly,setRecent]=useState(false),[labTab,pickLab]=useState(0)
 const [initial]=useState(readPage)
 const [subPath,setSubPath]=useState(initial.subPath),[backToMap,setBackToMap]=useState('')
 const [sceneView,changeScene]=useState({preset:0,mode:0})
 const [backToOverview,setBackToOverview]=useState('')
 const walkReturn=useRef<WalkReturn|null>(null)
 const [backToTest,setBackToTest]=useState('')
 const [page,setPage]=useState(initial.page),[small,collapse]=useState(false),[menu,toggle]=useState(false),[seed,setSeed]=useState(17)
 const [repoOpen,setRepoOpen]=useState(false)
 const repoNav=useRef<HTMLElement>(null)
 const [modal,open]=useState(''),[draft,edit]=useState<RecordItem|null>(null),[localRecords,replace]=useState<RecordItem[]>([]),[db,setDb]=useState(cloud?'ok':'loading')
 const records=cloud?.records??localRecords
 const [filter,filterBy]=useState('Все'),[query,search]=useState(''),[term,find]=useState(''),[selected,select]=useState(initial.page===1?initial.stage||'':''),[notice,announce]=useState('')
 const inWorld=page===1&&!!worldStage(selected)
 const rows=useMemo(()=>{let map=new Map(entries.map(r=>[r.id,r]));records.forEach(r=>map.set(r.id,r));return [...map.values()].filter(r=>!r.deleted)},[records])
 const tasks=rows.filter(r=>r.kind==='task'),issues=rows.filter(r=>r.kind==='issue').sort((a,b)=>+(a.status>=2)-+(b.status>=2)),files=rows.filter(r=>r.kind==='file'),notes=rows.filter(r=>r.kind==='note')
 const worldTasks=tasks.filter(r=>worldStage(r.id))
 const done=worldTasks.filter(t=>t.status===2).length,nactive=issues.filter(t=>t.status===0||t.status===1).length
 const go=(i:number)=>{
  // Selecting the open lesson again should keep the step shown in the URL.
  if(i!==page||!(i===mapPage||i===architecturePage||i===enginePage))location.hash=hashes[i]
  if(i===testingPage)setSubPath('')
  toggle(false);open('');filterBy('Все');select('');find('');setPage(i);pickLab(0);window.scrollTo(0,0)
 }
 const load=()=>{
  if(cloud)return
  try {replace(readRecords());setDb('ok')} catch {setDb('error')}
 }
 useEffect(()=>{
  if(cloud)return
  const sync=(e:StorageEvent)=>{if(e.key===storageKey||e.key===null)load()}
  window.addEventListener('storage',sync)
  return ()=>window.removeEventListener('storage',sync)
 },[])
 useEffect(()=>{
  const hash=(event?:HashChangeEvent)=>{
   const {path,key,stage,page:p,subPath}=readPage()
   const singleChapter=singleChapterFor(path)
   const from=event?new URL(event.oldURL).hash:''
   const withinCourse=(overviewChapterFor(path)&&overviewChapterFor(from.slice(1)))||
     (mapChapterFor(path)&&mapChapterFor(from.slice(1)))||
     (architectureChapterFor(path)&&architectureChapterFor(from.slice(1)))||
     (engineChapterFor(path)&&engineChapterFor(from.slice(1)))||
     (cpuChapterFor(path)&&cpuChapterFor(from.slice(1)))||
     (computeChapterFor(path)&&computeChapterFor(from.slice(1)))||
     (exchangeChapterFor(path)&&exchangeChapterFor(from.slice(1)))||
     (singleChapter&&singleChapterFor(from.slice(1)))||
     (chapterFor(path)&&chapterFor(from.slice(1)))
   setBackToTest(previous=>withinCourse?previous:
     /^#testing(?:\/|$)/.test(from)&&p!==testingPage?from:'')
   setBackToOverview(previous=>withinCourse?previous:
     p!==0&&from.startsWith('#overview/')&&from!=='#overview/test'?from:'')
   const withinWalk=walkReturn.current&&['chunks','seed','streaming','roadmap','architecture','greedy','cpu-render','engine','compute','buffers','single-gpu'].includes(key)
   setBackToMap(previous=>withinCourse||(withinWalk&&previous)?previous:
     /^#project-map(?:\/|$)/.test(from)&&p!==mapPage&&p!==0&&p!==4?from:'')
   setSubPath(subPath)
   setPage(p)
   if(key==='files')setRecent(false)
   pickLab(key==='chunks'&&stage==='slice'?1:0);filterBy('Все');select(p===1?stage||'':'');find('')
   const sameWorkshop=(p===cpuRenderPage&&cpuChapterFor(path)===cpuChapterFor(from.slice(1)))||
     (p===12&&computeChapterFor(path)===computeChapterFor(from.slice(1)))||
     (p===exchangePage&&exchangeChapterFor(path)===exchangeChapterFor(from.slice(1)))
   if(!sameWorkshop)window.scrollTo(0,0)
  }
  const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!document.querySelector('dialog')){e.preventDefault();search('');open('search')}if(e.key==='Escape')toggle(false)}
  hash();load();window.addEventListener('hashchange',hash);window.addEventListener('keydown',key)
  return ()=>{window.removeEventListener('hashchange',hash);window.removeEventListener('keydown',key)}
 },[])
 useEffect(()=>{if(!inWorld&&repoPages.includes(page))setRepoOpen(true)},[page,inWorld])
 useEffect(()=>{
  if(repoOpen)repoNav.current?.scrollIntoView({block:'nearest'})
 },[repoOpen])
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>announce(''),2600);return()=>clearTimeout(t)},[notice])
 const save=async(r:RecordItem)=>{
  if(db!=='ok')return 'Хранилище браузера недоступно. Разреши сохранение данных для сайта.'
  try{
   const record={...r,id:r.id||crypto.randomUUID(),tag:r.kind==='file'?fileGroup(r.title):r.tag}
   const written=cloud?await cloud.writeRecord(record):writeRecord(record)
   if(!written)return 'Запись уже изменилась. Скопируй правки и открой запись заново.'
   if(!cloud)replace(old=>[...old.filter(x=>x.id!==written.id),written])
   edit(null);announce(r.deleted?'Запись удалена':'Сохранено')
   if(!r.id){if(r.kind==='task'){chooseStage(written.id);return ''}if(page<5||r.kind!=='note'||+r.tag!==page)go(({note:4,file:3,issue:2,task:1})[r.kind]);else window.scrollTo(0,document.body.scrollHeight);select(written.id)}
   return ''
  }catch{return cloud?'Не удалось сохранить в аккаунте. Проверь подключение и повтори.':'Не удалось сохранить. Проверь доступ к хранилищу браузера и свободное место.'}
 }
 const nav=(ids:number[])=>ids.map(i=>{const Icon=icons[i];return <button key={i} className={page===i&&!inWorld?'active':''} onClick={()=>go(i)} title={titles[i]}><Icon/><span>{titles[i]}</span>{i===2&&!!nactive&&<b>{nactive}</b>}</button>})
 const to=(i:number,label:string)=><button onClick={()=>go(i)} className="textlink">{label}<ChevronRight size={16}/></button>
 const add=()=>edit(blank(page===1?'task':page===2?'issue':page===3?'file':'note',page))
 const rowDetail=(r:RecordItem)=><div className="detail"><p>{r.body||'Пока без описания'}</p><div className="flex">{+r.tag>=5&&to(+r.tag,titles[+r.tag])}<button className="secondary" onClick={()=>edit(r)}><Pencil size={15}/>Изменить</button></div></div>
 const chooseStage=(id:string)=>{location.hash='roadmap/'+id;select(id.split('/')[0]);setPage(1);toggle(false);open('');window.scrollTo(0,0)}
 const roadmap=<div className="card panel"><div className="split"><h2><Route/>Roadmap · 6.5</h2>{worldTasks.length>0&&<button className="textlink" onClick={()=>chooseStage(worldTasks[0].id)}>Все этапы<ChevronRight size={16}/></button>}</div>
 <div className="progressline"><div className="bar"><i style={{width:done/worldTotal*100+'%'}}/></div><b>{done} из {worldTotal}</b></div>
 <div className="timeline">{worldTasks.map(r=>{
   const w=worldStage(r.id)!
   return <div key={r.id}><button className="listrow" onClick={()=>chooseStage(r.id)}>
     <span className={'circle c'+r.status}>{r.status===2?<Check size={13} strokeWidth={3}/>:r.status===1?<i/>:null}</span>
     <span className="title"><span className="stagenum">{w.number}</span> {r.title}</span>
     {badge(r)}
   </button></div>
 })}{!worldTasks.length&&<p>В этом разделе нет этапов.</p>}</div></div>
 const bugrow=(r:RecordItem,mini=false)=><div key={r.id}><button className="listrow bugrow" onClick={()=>mini?edit(r):select(selected===r.id?'':r.id)}><span className={'sym s'+r.status}>{r.status===3?<History/>:r.status===2?<Check/>:<TriangleAlert/>}</span><span className="title">{r.title}<small>{r.tag}<span className="minorstatus"> · {statuses.issue[r.status]}</span></small></span>{badge(r)}{!mini&&(selected===r.id?<ChevronUp/>:<ChevronDown/>)}</button>{!mini&&selected===r.id&&rowDetail(r)}</div>
 const cards=(list:RecordItem[])=><div className="notelist">{list.map(r=><article key={r.id} className="card panel"><div className="split"><h2>{r.title}</h2><button aria-label="Изменить заметку" className="icon" onClick={()=>edit(r)}><Pencil/></button></div><p>{r.body}</p>{page<5&&+r.tag>=5&&to(+r.tag,titles[+r.tag])}</article>)}{!list.length&&<div className="empty">В этом разделе пока нет заметок.</div>}</div>
 const tabs=(names:string[])=><div className="tabs">{names.map(n=><button className={filter===n?'on':''} key={n} onClick={()=>{filterBy(n);select('')}}>{n}</button>)}</div>
 const shownFiles=files.filter(r=>!recentOnly||recent.some(f=>f.filename===r.title))
 const groups=Array.from(new Set(shownFiles.map(r=>r.tag))).sort((a,b)=>files.filter(r=>r.tag===b).length-files.filter(r=>r.tag===a).length)
 const visible=files.filter(r=>(!recentOnly||recent.some(f=>f.filename===r.title))&&(filter==='Все'||r.tag===filter)&&r.title.toLowerCase().includes(term.toLowerCase()))
 const waterTab=/снег|снеж|таян|snow/i.test(query)?'/snow':
   /водопад|waterfall|watercontact|waterheight|waterdrop|поверхност. воды/i.test(query)?'/surface':
   /течени|растека|watersimulation|поток воды|плотин|перелив|напор|tickwater|wakewater|waterlevel/i.test(query)?'/flow':
   /погод|ветер|дожд|снег|водопад|брызг|осадк|weather/i.test(query)?'/weather':''
 const found=rows.filter(r=>{
   const w=worldStage(r.id)
   const sources=w&&!w.code?stageSnippets[w.build].map(s=>s.title+' '+s.path).join(' '):w?.code?.file
   const keywords=r.id==='world-8'?'Weather дождь снег снежный покров накопление снега таяние снега SnowCover SettleSnow водопады брызги осадки ветер течение воды поток воды растекание воды по блокам плотина перелив напор WaterSimulation TickWater WakeWater WaterLevel BuildWaterfalls WaterContact WaterDrop WaterHeight поверхность воды':
     r.id==='world-3'?'StreamingCenter TerrainStream приоритет загрузки чанков очередь':
     r.id==='world-10'?'StreamBudget.h FilterReady ReduceLod гистерезис детализация':
     r.id==='world-11'?'GpuGenerator.cpp Generate Veins ApplyEdits PackHalo Compute Shader HLSL':''
   return [r.title,r.body,r.tag,w?.number,w?.intro,sources,keywords].join(' ').toLowerCase().includes(query.toLowerCase())
 })
 const changeFor=(r:RecordItem)=>{const change=recentOnly&&recent.find(f=>f.filename===r.title);return change?{...r,status:change.status==='added'?0:1,body:fileDelta(change)}:fileRows.find(x=>x.id===r.id)||r}
 const stage=pipeline.find(r=>r[0]===term)
 const pipelineWorldId=stage?.[3]
 const issueList=issues.filter(r=>filter==='Все'||r.tag===filter||statuses.issue[r.status]===filter)
 const coursePath=hashes[page]+(subPath&&coursePages.has(page)?'/'+subPath:'')
 const overview=overviewChapterFor(coursePath)
 const mapChapter=mapChapterFor(coursePath)
 const projectChapters=mapChapter?.gpu?gpuMapChapters:mapChapters
 const architecture=architectureChapterFor(coursePath)
 const engine=engineChapterFor(coursePath)
 const compute=computeChapterFor(coursePath)
 const exchange=exchangeChapterFor(coursePath)
 const cpu=cpuChapterFor(coursePath),single=singleChapterFor(coursePath),chapter=chapterFor(coursePath)
 const closeNav=()=>{toggle(false);window.scrollTo(0,0)}
 const topics=[
   ...overviewChapters.map(c=>({...c,section:titles[0]})),
   ...projectChapters.map(c=>({...c,section:titles[mapPage]})),
   ...(mapChapter?.gpu?mapChapters:gpuMapChapters).filter(c=>c.id==='mesh').map(c=>({...c,section:titles[mapPage]})),
   ...architectureChapters.map(c=>({...c,section:titles[architecturePage]})),
   ...(query.trim()?tourSearch.map(c=>({...c,section:titles[architecturePage]})):[]),
   ...engineChapters.map(c=>({...c,section:titles[enginePage]})),
   ...frameTopics,
   ...cpuChapters.map(c=>({...c,section:titles[cpuRenderPage]})),
   ...(query.trim()?cpuExperiments.map(c=>({...c,section:titles[cpuRenderPage]})):[]),
   ...computeChapters.map(c=>({...c,section:titles[12]})),
   ...exchangeChapters.map(c=>({...c,section:titles[exchangePage]})),
   ...(query.trim()?exchangeExperiments:[]),
   ...(query.trim()?computeExperiments.map(c=>({...c,section:'Вычисления на GPU · '+computeChapterFor(c.path)?.title})):[]),
   ...singleChapters.map(c=>({...c,section:titles[14]})),
   ...chapters.map(c=>({...c,section:titles[15]})),
   ...(query.trim()?effects.flatMap(e=>['single-gpu','dual-gpu'].map((course,i)=>({
     title:e.name,section:titles[14+i],path:course+'/effects/'+e.id,
     terms:['MGPU-'+e.project,e.id,e.job,e.send,e.back,e.finish,e.id==='ssr'?'MGPU-Reflection':'',e.id==='split'?'MGPU-SimpleSample GPU-CopyTest':''].join(' ')
   }))):[]),
 ].filter(c=>(c.title+' '+c.terms).toLowerCase().includes(query.toLowerCase()))
 return <div className={'app '+(small?'small ':'')+(menu?'menu':'')}>
 {menu&&<button className="veil" aria-label="Закрыть меню" onClick={()=>toggle(false)}/>}
 <aside><button className="brand" onClick={()=>go(0)}><img src="./favicon.svg" alt="" width={32} height={34}/><strong>MGPU-Voxels</strong></button>
 <nav aria-label="Разделы"><h4>Проект</h4>
 {nav([0,mapPage])}
 <CourseNav chapters={architectureChapters} current={architecture} label={titles[architecturePage]} Icon={icons[architecturePage]} close={closeNav}/>
 <CourseNav chapters={engineChapters} current={engine} label={titles[enginePage]} Icon={icons[enginePage]} close={closeNav}/>
 <CourseNav chapters={cpuChapters} current={cpu} label={titles[cpuRenderPage]} Icon={icons[cpuRenderPage]} close={closeNav}/>
 <CourseNav chapters={exchangeChapters} current={exchange} label={titles[exchangePage]} Icon={icons[exchangePage]} close={closeNav}/>
 <CourseNav chapters={singleChapters} current={single} label={titles[14]} Icon={icons[14]} close={closeNav}/>
 <CourseNav chapters={chapters} current={chapter} label={titles[15]} Icon={icons[15]} close={closeNav}/>
 {nav([testingPage])}<div className="rule"/><h4>Алгоритмы</h4>{nav([5,6,7])}
 {!!worldTasks.length&&<button className={inWorld?'active':''} onClick={()=>chooseStage(worldTasks[0].id)} title="Генерация мира"><Mountain/><span>Генерация мира</span></button>}
 {nav([8,11])}
 <CourseNav chapters={computeChapters} current={compute} label={titles[12]} Icon={icons[12]} close={closeNav}/>
 {nav([9,13])}</nav>
 <nav className="bottom" aria-label="Репозиторий" ref={repoNav}>
  <div className="repo-row">
   <button aria-expanded={repoOpen} aria-controls="repo-pages" title="Репозиторий" onClick={()=>setRepoOpen(!repoOpen)}>
    <Github/><span>Репозиторий</span><ChevronDown/>
   </button>
   <a href={repo+'/tree/feature/voxels-new'} target="_blank" rel="noreferrer" title="Открыть репозиторий на GitHub" aria-label="Открыть репозиторий на GitHub"><ExternalLink size={16}/></a>
  </div>
  <div id="repo-pages" hidden={!repoOpen}>{nav(repoPages)}</div>
 </nav>
 </aside>
 <div className="main"><header><button className="icon desktop" aria-label={small?'Развернуть меню':'Свернуть меню'} onClick={()=>collapse(!small)}><PanelLeft/></button><button aria-label="Открыть меню" className="icon mobile" onClick={()=>toggle(true)}><Menu/></button><span className="divider"/><a className="repo" href={repo} target="_blank" rel="noreferrer">Multi-GPU-Render-DX12</a><ChevronRight size={15} className="crumb"/><span className="current">{single?titles[14]:chapter?titles[15]:titles[page]}</span>
 <button className="search" aria-label="Поиск по проекту" onClick={()=>{search('');open('search')}}><Search size={17}/><span>Поиск по проекту</span><kbd>Ctrl K</kbd></button>
 <ThemeToggle/>
 <button className="icon" aria-label="Справка" onClick={()=>open('info')}><CircleHelp size={20}/></button>{account}</header>
 <main><div className="pagehead"><div className="headline"><h1>{page===0?'Обзор проекта':single?'Рендер на одной видеокарте':chapter?'Рендер на двух видеокартах':titles[page]}</h1>{page===0&&<button title="Информация о ветке" className="branch" onClick={()=>open('info')}><GitBranch size={16}/>feature/voxels-new</button>}</div><button className="primary add" onClick={add} aria-label={page===2?'Добавить ошибку':page===1?'Добавить этап':page===3?'Добавить файл':page>=4?'Новая заметка':'Новая запись'}><Plus size={19}/><span>{page===2?'Добавить ошибку':page===1?'Добавить этап':page===3?'Добавить файл':page>=4?'Новая заметка':'Новая запись'}</span></button></div>
 {db==='error'&&<div className="error">Браузер не открыл локальное хранилище. Просмотр доступен, сохранение отключено. <button onClick={load}>Повторить</button></div>}
 {page!==0&&!compute?.id&&!cpu&&!chapter&&!single&&!mapChapter&&!engine&&!architecture&&!(page===testingPage&&subPath)&&<p className="subtitle">{inWorld?`Генерация мира · В приложении реализовано ${branchStages} из ${worldTotal} подэтапов.`:tips[page]}</p>}
 {backToOverview&&<a href={backToOverview} className="textlink worldLink"><BookOpen size={16}/>Вернуться к обзору</a>}
 {backToTest&&<a href={backToTest} className="textlink worldLink">Вернуться к тестированию</a>}
 {backToMap&&<a href={backToMap} className="textlink worldLink"><Workflow size={16}/>Вернуться к схеме проекта</a>}
 {(page===7||page===11)&&worldTasks.some(r=>r.id===(page===7?'world-5':'world-3'))&&
 <button className="textlink worldLink" onClick={()=>chooseStage(page===7?'world-5':'world-3')}>
   <Mountain size={17}/>{page===7?'6.5.5 · Открыть карты биомов и климата':'6.5.3 · Подгрузка по трём осям'}<ChevronRight size={16}/>
 </button>}
 {overview&&<OverviewLesson chapter={overview} route={subPath.split('/')[1]} seed={seed} setSeed={setSeed}
   view={sceneView} change={changeScene} done={done} roadmap={roadmap} issues={issues} issueRow={bugrow}
   files={files} notes={notes.filter(n=>n.tag==='0')} edit={edit}
   draft={(title,body)=>edit({...blank('note',0),title,body})}/>}
 {page===1&&<Roadmap tasks={tasks} selected={selected} edit={edit} choose={chooseStage} go={go} seed={seed} setSeed={setSeed}/>}
 {page===2&&<><div className="card panel"><h2><SquareTerminal/>Цепочка сборки</h2><div className="flow">{issueStages.map((s,i)=><button key={s} onClick={()=>filterBy(filter===s?'Все':s)} className={filter===s?'on':''}>{s}<small>{['CMakeLists.txt','cl.exe · .obj','link.exe · .exe','DX12'][i]} · {issues.filter(r=>r.tag===s&&r.status<2).length} на проверке</small></button>)}</div>{issueStages.includes(filter)?<BuildStep key={filter} index={issueStages.indexOf(filter)}/>:<p>Выбери шаг, чтобы открыть схему с кодом и отфильтровать сообщения.</p>}
 <ConsoleBlock code="cmake --build cmake-build-debug --target MGPU-Voxels --config Debug"/></div>
 <div className="card panel">{tabs(['Все',...statuses.issue])}{issueList.map(r=>bugrow(r))}{!issueList.length&&<p>Сообщений нет.</p>}</div></>}
 {page===3&&<><section className="card panel updateInfo"><div className="split"><h2><GitCommitHorizontal/>{worldSha.slice(0,7)} · Рельеф, HD-текстуры и сохранения</h2><a href={repo+'/commit/'+worldSha} className="textlink" target="_blank" rel="noreferrer">Коммит <ExternalLink size={15}/></a></div>
 <p>По сравнению с {parentSha.slice(0,7)} добавлено {added} файлов, обновлено {recent.length-added}. Генератор v5 создаёт пещеры, леса, руду и водоёмы. Добавлены осадки, водопады, слоты сохранений и настройка дальности до 128 чанков по горизонтали.</p>
 <div className="tabs"><button className={!recentOnly?'on':''} onClick={()=>{setRecent(false);find('');filterBy('Все')}}>Ветка · {files.length}</button><button className={recentOnly?'on':''} onClick={()=>{setRecent(true);find('');filterBy('Все')}}>Последний коммит · {recent.length}</button></div></section><section className="card panel"><div className="split"><h2><GitCompareArrows/>Путь данных</h2>{!!term&&<button className="textlink" onClick={()=>find('')}>Сбросить</button>}</div><div className="flow path">{pipeline.map(([label])=><button key={label} className={term===label?'on':''} onClick={()=>{filterBy('Все');find(term===label?'':label)}}>{label}</button>)}</div>{stage?<><FileStep key={stage[0]} name={stage[0]} body={stage[1]}/>{pipelineWorldId&&worldTasks.some(r=>r.id===pipelineWorldId)?<button className="textlink" onClick={()=>chooseStage(pipelineWorldId)}>Открыть «{worldStage(pipelineWorldId)?.title}»<ChevronRight size={16}/></button>:to(stage[2],'Открыть '+titles[stage[2]])}</>:<p>Выбери класс, чтобы увидеть его роль и отфильтровать файлы.</p>}</section><section className="card panel"><div className="split"><h2><FolderGit2/>Файлы по модулям</h2><a className="textlink" href={repo+'/compare/d17e45bcfef0a16af0f7ee74e936c162845bd221...'+worldSha} target="_blank" rel="noreferrer">GitHub diff <ExternalLink size={15}/></a></div><div className="modules">{groups.map(g=>{const n=shownFiles.filter(r=>r.tag===g).length;return <button key={g} className={filter===g?'on':''} onClick={()=>{find('');filterBy(filter===g?'Все':g)}}>{g} <b>{n}</b><i style={{width:100*n/shownFiles.length+'%'}}/></button>})}</div></section>
 <div className="card panel"><div className="split"><h2>{filter} · {visible.length}</h2><input placeholder="Найти файл" value={term} onChange={e=>find(e.target.value)}/></div>
 {visible.map(r=><button className="listrow file" key={r.id} onClick={()=>edit(r)}><FileCode2/><span className="title">{short(r.title)}<small>{r.title}</small></span>{r.id.startsWith('git-')&&<code>{changeFor(r).body}</code>}{badge(r.id.startsWith('git-')?changeFor(r):r)}</button>)}{!visible.length&&<p>Файлы не найдены.</p>}</div></>}
 {page===4&&<>{tabs(['Все','Проект',...titles.slice(5)])}{cards(notes.filter(r=>filter==='Все'||filter===(+r.tag?titles[+r.tag]:'Проект')).reverse())}</>}
 {page===9&&<button className="textlink worldLink" onClick={()=>go(14)}>Как работает рендер на одной видеокарте<ChevronRight size={16}/></button>}
 {engine&&<EngineLesson chapter={engine} path={subPath}/>}
 {cpu&&<CpuRenderLesson chapter={cpu} selected={subPath.split('/')[1]}/>}
 {single&&<SingleGpuLesson chapter={single} selected={subPath.split('/')[1]}/>}
 {chapter&&<DualCourse chapter={chapter} go={go} selected={subPath.split('/')[1]}/>}
 {mapChapter&&<ProjectMap chapter={mapChapter} onPath={setSubPath} walkReturn={walkReturn}/>}
 {page===testingPage&&<Testing path={subPath}/>}
 {page===9&&<a href="#single-gpu/shading" className="textlink worldLink">Разобрать шейдеры, тени и SSAO<ChevronRight size={16}/></a>}
 {architecture&&<ArchitectureLesson chapter={architecture} path={subPath} onPath={setSubPath} go={go}/>}
 {page===11&&worldTasks.some(r=>r.id==='world-10')&&<button className="textlink worldLink" onClick={()=>chooseStage('world-10')}>6.5.10 · Дальние чанки, LOD и бюджет памяти<ChevronRight size={16}/></button>}
 {page===11&&<Tour start={5} compact go={go}/>}
 {compute&&<ComputeWorkshop path={subPath}/>}
 {exchange&&<ExchangeWorkshop group={exchange.id} selected={subPath.split('/')[1]}/>}
 {compute&&!compute.id&&worldTasks.some(r=>r.id==='world-11')&&<button className="textlink worldLink" onClick={()=>chooseStage('world-11')}>6.5.11 · Генерация блоков на GPU<ChevronRight size={16}/></button>}
 {compute&&!compute.id&&<Compute go={go}/>}
 {page===13&&<Tour start={7} compact go={go}/>}
 {page===5&&<><VolumeView seed={seed} standalone/>
 <div className="tabs volumeTabs"><button className={labTab===1?'on':''} aria-expanded={labTab===1} onClick={()=>pickLab(labTab?0:1)}><Layers size={16}/>Срез 2D</button><button onClick={()=>chooseStage('step-1/code')}><Code2 size={16}/>Пошаговый разбор 2D</button></div>
 {labTab===1&&<Lab page={page} seed={seed} setSeed={setSeed}/>}</>}
 {page===6&&<><div className="tabs volumeTabs"><button className={labTab===0?'on':''} aria-pressed={labTab===0} onClick={()=>{pickLab(0);history.replaceState(null,'','#chunks')}}><CubeIcon size={16}/>3D-модель</button><button className={labTab===1?'on':''} aria-pressed={labTab===1} onClick={()=>{pickLab(1);history.replaceState(null,'','#chunks/slice')}}><Layers size={16}/>Срез 2D</button><button onClick={()=>chooseStage('step-2/code')}><Code2 size={16}/>Пошаговый разбор 2D</button></div>
 {labTab===0?<VolumeView key={page} world seed={seed}/>:<Lab key={page} page={page} seed={seed} setSeed={setSeed}/>}</>}
 {page>=7&&page<=9&&<Lab key={page} page={page} seed={seed} setSeed={setSeed}/>}
 {page>=5&&page!==testingPage&&<LessonTest section={hashes[page]}/>}
 {page>=5&&<><div className="split"><h2>Заметки</h2>{lessons[page-5][1]&&<a className="textlink" target="_blank" rel="noreferrer" href={link((page===15||page===18?'':'MGPU-Voxels/')+(page>=10?'':page===9?'src/Rendering/':'src/Voxels/')+lessons[page-5][1])}>{short(lessons[page-5][1])}<ExternalLink size={15}/></a>}</div>{cards(notes.filter(n=>+n.tag===page).reverse())}</>}
 </main></div>
 {draft&&<Editor r={draft} save={save} close={()=>edit(null)} edit={edit}/>}
 {modal==='search'&&<Modal title="Поиск по проекту" close={()=>open('')}><input autoFocus value={query} onChange={e=>search(e.target.value)} placeholder="Раздел, файл, ошибка или заметка"/><div className="results">{titles.map((t,i)=>!courseSubpages.has(hashes[i])&&t.toLowerCase().includes(query.toLowerCase())&&<button className="listrow" key={i} onClick={()=>go(i)}>{t}<small>Раздел</small></button>)}
 {topics.map(c=><button className="listrow" key={c.path} onClick={()=>{open('');location.hash=c.path;window.scrollTo(0,0)}}>{c.title}<small>{c.section}</small></button>)}
 {found.map(r=><button className="listrow" key={r.id} onClick={()=>{if(r.kind==='task')chooseStage(r.id+(r.id==='world-8'?waterTab:''));else{open('');edit(r)}}}>{worldStage(r.id)?.number} {r.kind==='file'?short(r.title):r.title}<small>{kinds[r.kind]}</small></button>)}{!found.length&&!topics.length&&!titles.some(t=>t.toLowerCase().includes(query.toLowerCase()))&&<p>Ничего не найдено</p>}</div></Modal>}
 {modal==='info'&&<Modal title="MGPU-Voxels" close={()=>open('')}><p>{cloud?'Заметки, правки и ответы синхронизируются с аккаунтом '+cloud.email+'.':account?'Сейчас ты в гостевом режиме. Войди через Google, чтобы сохранять заметки и ответы на разных устройствах. Гостевые данные можно скопировать через меню аккаунта.':'Заметки, правки и ответы сохраняются в этом браузере.'} Резервная копия включает записи и правки. Ответы на тесты в неё не входят.</p>
 <div className="tabs">
 <button onClick={()=>{try{backup(cloud?.records)}catch{alert('Не удалось прочитать записи.')}}}>Скачать копию JSON</button>
 <button onClick={()=>document.getElementById('records-file')?.click()}>Загрузить копию</button>
 <input id="records-file" type="file" accept=".json,application/json" hidden onChange={async e=>{
  const file=e.target.files?.[0];e.target.value=''
  if(!file)return
  try{
   const json=await file.text()
   const next=cloud?await cloud.restore(json):restore(json)
   if(next){if(!cloud)replace(next);setDb('ok');open('');announce('Копия загружена')}
  }catch{alert('Копия не загружена. Проверь файл и доступ к хранилищу.')}
 }}/>
 </div><p>Снимок feature/voxels-new относительно master. Примеры этапа 6 используют код {sha.slice(0,7)}, основные уроки мира и список файлов — {worldSha.slice(0,7)}. Примеры подгрузки, воды, снега, LOD и генерации на GPU обновлены по {scalingSha.slice(0,7)}. Файлы и статусы сборки не обновляются из GitHub автоматически. Правки на сайте сохраняются отдельно от репозитория.</p><a className="textlink" href={repo+'/commit/'+worldSha} target="_blank" rel="noreferrer"><GitCommitHorizontal/>{worldSha.slice(0,7)} · Рельеф, HD-текстуры и сохранения <ExternalLink size={15}/></a><p>Вращай сцену мышью или пальцем. В меню ландшафта выбери берег, лес или горы генератора v5. Там же остались демо-сцена и рельеф v1. Карты климата доступны в «Генерация мира → Биомы», работа с world.vxl — в «Сохранениях». Введи seed от 0 до 4 294 967 295 и нажми Enter.</p><p>Счётчики относятся к модели на экране. Каждый открытый квадрат даёт два треугольника до Greedy Meshing. В проекте F3 переключает сетку, F4 меняет способ построения меша.</p><p>В разделе «Движок по шагам» можно проследить ход одного кадра. Для изменения статуса этапа нажми на карандаш. Поиск открывается по Ctrl K или ⌘ K.</p></Modal>}
 {notice&&<div role="status" className="toast"><CheckCircle2/>{notice}</div>}
 </div>
}
