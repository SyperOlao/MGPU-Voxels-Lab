import {useMemo,useState,type ReactNode} from 'react'
import {ArrowRight,Boxes,Bug,ChevronRight,Compass,ExternalLink,FileCode2,FileText,GitCompareArrows,NotebookPen,Plus,Route,Triangle} from 'lucide-react'
import {icons,hashes,issueStages,repo,type RecordItem} from './content'
import {branchStages,worldSha,worldTotal} from './worldStages'
import {Scene,sceneModes,scenePresets,type SceneView} from './scene'
import {materials,type CellHighlight} from './volume'
import {SceneCanvas} from './sliceScene'
import {faces,rectangles,triangles} from './assembly'
import {CourseDictionary} from './courseDictionary'
import {GpuCourse} from './gpuCourse'
import {blockRow,buildCases,featuredFiles,overviewChapters,routes,type OverviewChapter} from './overviewModel'
import {attemptsKey,quizzes,terms} from './overviewPractice'
import changes from './files.json'
import recent from './recent.json'
import './overview.css'

type Props={
  chapter:OverviewChapter
  route:string
  seed:number
  setSeed:(value:number)=>void
  view:SceneView
  change:(next:SceneView)=>void
  done:number
  roadmap:ReactNode
  issues:RecordItem[]
  issueRow:(item:RecordItem,mini:boolean)=>ReactNode
  files:RecordItem[]
  notes:RecordItem[]
  edit:(r:RecordItem)=>void
  draft:(title:string,body:string)=>void
}

function Introduction({seed,setSeed,view,change,done,issues,files,notes}:Props){
  const shortcuts=[
    ['project-map','Схема проекта','От запуска до кадра'],
    ['greedy','Greedy Meshing','Разобрать меш в 3D'],
    ['chunks','Чанки','Изменить мир в 3D'],
    ['profiling','Профайлер','Сравнить CPU и GPU']
  ]
  return <>
    <div className="subtitle">
      <p><strong>MGPU-Voxels</strong> — воксельный движок на C++ и DirectX 12. Он строит и рисует мир из блоков.</p>
      <p>В <strong>MGPU-Voxels Lab</strong> можно менять мир, разбирать код и сравнивать рендер на одной и двух видеокартах.</p>
    </div>
    <Scene seed={seed} setSeed={setSeed} overview={{...view,change}}/>
    <div className="ov-hint">
      <p>{[
        'Потяни сцену мышью или пальцем. Для поворота с клавиатуры выбери сцену и нажимай стрелки.',
        'Линии показывают, как построена поверхность. Сравни число занятых ячеек и число треугольников под сценой.',
        'Цвет разделяет мир на чанки. Один чанк движка содержит 16 × 16 × 16 ячеек.'
      ][view.mode]} Измени начальное число (seed), затем верни прежнее при том же ландшафте. Сравни рельеф и счётчики.</p>
      <a className="textlink" href="#overview/routes">Выбрать маршрут<ChevronRight size={16}/></a>
    </div>
    <section className="card shortcuts" aria-label="Быстрые переходы">
      {shortcuts.map(([path,name,caption])=>{
        const Icon=icons[hashes.indexOf(path)]
        return <a key={path} href={'#'+path}><Icon/><span><b>{name}</b><small>{caption}</small></span><ChevronRight size={16}/></a>
      })}
    </section>
    <section className="ov-summary" aria-label="Сводка проекта">
      {[
        ['roadmap','Этапы 6.5','Готово · '+done+' из '+worldTotal],
        ['build','Ошибки сборки','На проверке · '+issues.filter(r=>r.status<2).length],
        ['files','Изменённые файлы','В списке · '+files.length],
        ['notes','Заметки к опытам','По проекту · '+notes.length]
      ].map(([id,title,caption],i)=>{
        const Icon=[Route,Bug,FileCode2,NotebookPen][i]
        return <a key={id} href={'#overview/'+id}><Icon size={18}/><span>{title}<small>{caption}</small></span></a>
      })}
    </section>
  </>
}

const rowCamera={a:-Math.PI+.56,b:Math.PI/6,z:1}

function BlockLab(){
  const [count,setCount]=useState(3),[spaced,space]=useState(false),[alternate,paint]=useState(false),[merge,combine]=useState(false)
  const [lines,showLines]=useState(true)
  const [selection,select]=useState({index:0,axis:1,sign:1})
  const row=useMemo(()=>blockRow(count,spaced,alternate),[count,spaced,alternate])
  const total=merge?row.quads.length:row.culling
  const hidden=6*count-row.culling
  const index=Math.min(selection.index,count-1),step=spaced?2:1
  const block=row.faces.filter(f=>f.p[0]===index*step)
  // A merged row has one rectangle per direction. Highlight it without restoring the internal seams.
  const joined=total<row.culling
  const quad=joined?row.quads.findIndex(q=>q.axis===selection.axis&&q.sign===selection.sign):-1
  const cell:CellHighlight=joined?{quad}:{point:block[0].p}
  const info=joined
    ? 'Прямоугольник '+row.quads[quad].w+' × '+row.quads[quad].h+' · '+triangles(2)
    : 'Блок '+(index+1)+' · '+materials[block[0].mat]+' · Открыто '+block.length+' из 6 граней'
  const hint=joined?'Нажми на грань для выбора.':'Нажми на блок для выбора.'
  return <section className="card sg-part">
    <h2><Boxes/>Сколько треугольников в ряду блоков?</h2>
    <p>У куба шесть граней. Когда два непрозрачных куба касаются, две грани оказываются внутри. Раздвинь блоки, затем соедини их снова и включи объединение.</p>
    <div className="ov-experiment">
      <figure>
        <div className="sliceHeading"><strong>Блоки в 3D</strong><code>{triangles(total*2)}</code></div>
        <SceneCanvas model={row} initial={rowCamera} cell={cell} done={joined?total:0} triangles={lines}
          label={'Блоков в ряду — '+count+'. Вращай модель мышью или стрелками. '+hint}
          selectFace={({p,axis,sign})=>select({index:p[0]/step,axis,sign})}/>
        <figcaption>
          <span aria-live="polite"><i className="selectedSwatch"/>{info}</span>
          <span>Потяни для поворота. {hint}</span>
        </figcaption>
      </figure>
      <div className="ov-settings">
        <label>Блоков в ряду <b>{count}</b>
          <input type="range" min="1" max="5" value={count} onChange={e=>setCount(+e.target.value)}/>
        </label>
        <label className="sg-check"><input type="checkbox" checked={spaced} onChange={e=>space(e.target.checked)}/>Раздвинуть блоки</label>
        <label className="sg-check"><input type="checkbox" checked={alternate} onChange={e=>paint(e.target.checked)}/>Чередовать материалы</label>
        <label className="sg-check"><input type="checkbox" checked={merge} onChange={e=>combine(e.target.checked)}/>Объединить грани</label>
        <label className="sg-check"><input type="checkbox" checked={lines} onChange={e=>showLines(e.target.checked)}/>Показать диагонали</label>
        <p>Каждая диагональ делит прямоугольник на два треугольника. В расчёт входят все наружные грани, включая дно.</p>
      </div>
    </div>
    <div className="ov-result" role="status">
      <h3><Triangle size={18}/>{faces(row.culling)} → {rectangles(total)} → {triangles(total*2)}</h3>
      <p>Снаружи осталось {count} × 6 − {hidden} = {row.culling}. {count===1?'Добавь второй блок, чтобы увидеть стык.':spaced?'Между блоками воздух. Каждая грань открыта.':alternate?'Стыки скрыты, но соседние участки разных материалов остаются раздельными.':merge?'Весь ряд покрывают шесть прямоугольников, как один длинный брусок.':'Соседние квадраты одного материала можно объединить без изменения формы.'}</p>
    </div>
    <div className="ov-links"><a href="#greedy" className="textlink">Разобрать Greedy Meshing<ChevronRight size={16}/></a><a href="#single-gpu/face" className="textlink">Как рисуется грань<ChevronRight size={16}/></a></div>
  </section>
}

function StudyRoutes({route}:{route:string}){
  const current=routes.find(item=>item.id===route)??routes[0]
  return <section className="card sg-part">
    <h2><Compass/>Что хочется разобрать?</h2>
    <div className="ov-choices">{routes.map(r=>
      <a key={r.id} href={'#overview/routes/'+r.id} aria-current={current===r?'page':undefined}>{r.title}</a>)}</div>
    <h3>{current.question}</h3>
    <div className="ov-trail">{current.steps.map(([path,title,action],i)=>
      <a key={path} href={'#'+path}><b>{i+1}</b><span><strong>{title}</strong>{action}</span><ChevronRight size={18}/></a>)}</div>
    <p>Открой первый опыт, затем нажми «Вернуться к обзору», чтобы выбрать следующий. У каждого маршрута свой адрес.</p>
  </section>
}

function BuildGuide({issues,issueRow}:Pick<Props,'issues'|'issueRow'>){
  const [step,select]=useState(2)
  const [sample,explain]=buildCases[step]
  return <>
    <section className="card sg-part">
      <h2><Bug/>На каком шаге искать причину?</h2>
      <p>Выбери этап, чтобы увидеть пример диагностики. В журнале ниже собраны сообщения прошлых сборок и возможные проблемы, найденные при чтении кода.</p>
      <div className="ov-choices">{issueStages.map((label,i)=>
        <button key={label} aria-pressed={i===step} onClick={()=>select(i)}>{i+1}. {label}</button>)}</div>
      <div className="ov-result" role="status"><h3>{sample}</h3><p>{explain}</p></div>
      <div className="ov-links"><a className="textlink" href="#engine/debug">Разобрать пустой кадр<ChevronRight size={16}/></a></div>
    </section>
    <section className="card panel logs">
      <div className="split"><h2><Bug/>Журнал сборки</h2><a href="#issues" className="textlink">Все ошибки ({issues.length})<ChevronRight size={16}/></a></div>
      {issues.slice(0,3).map(r=>issueRow(r,true))}
      {!issues.length&&<p>Журнал пуст.</p>}
    </section>
  </>
}

function SourceGuide({files,edit}:Pick<Props,'files'|'edit'>){
  const [index,select]=useState(0)
  const [name,,question,path]=featuredFiles[index]
  const match=(r:typeof changes[number])=>r.filename.endsWith('/'+name)
  const file=changes.find(match)!,commit=recent.find(match)
  const entry=files.find(r=>r.title===file.filename)
  return <section className="card sg-part">
    <div className="sg-row"><h2><FileCode2/>Где искать код?</h2><a className="textlink" href="#files">Все файлы ({files.length})<ChevronRight size={16}/></a></div>
    <p>Выбери задачу. Сравни изменения файла за всю ветку с изменениями в одном коммите. Снимок проекта закреплён на версии <code>{worldSha.slice(0,7)}</code>.</p>
    <div className="ov-choices">{featuredFiles.map(([filename,title],i)=>
      <button key={filename} aria-pressed={i===index} onClick={()=>select(i)}>{title}</button>)}</div>
    <div className="ov-result" aria-live="polite">
      <h3><FileText size={18}/>{name}</h3><code>{file.filename}</code>
      <p>{question}</p>
      <div className="ov-changes">{[file,commit].map((r,i)=><div key={i}>
        <b><GitCompareArrows size={16}/>{i?'Коммит '+worldSha.slice(0,7):'Ветка от master'}</b>
        {r?<span>Добавлено строк <strong>+{r.additions}</strong> · удалено <strong>−{r.deletions}</strong></span>:'Файл не менялся'}
      </div>)}</div>
    </div>
    <div className="ov-links">
      <a className="textlink" href={'#'+path}>К опыту<ChevronRight size={16}/></a>
      {entry&&<button className="textlink" onClick={()=>edit(entry)}>Карточка файла<ChevronRight size={16}/></button>}
      <a className="textlink" target="_blank" rel="noreferrer" href={repo+'/blob/'+worldSha+'/'+file.filename}>Исходник на GitHub<ExternalLink size={15}/></a>
    </div>
  </section>
}

function LabNotes({seed,view,notes,draft,edit}:Props){
  const preset=scenePresets[view.preset],mode=sceneModes[view.mode]
  const title=preset+' · seed '+seed
  const body=['Ландшафт — '+preset,'Seed — '+seed,'Режим — '+mode,'','Что меняю — ','Что ожидаю увидеть — ','Что получилось — ','Как повторить — '].join('\n')
  return <section className="card sg-part">
    <div className="sg-row"><h2><NotebookPen/>Как повторить опыт?</h2><a className="textlink" href="#notes">Все заметки<ChevronRight size={16}/></a></div>
    <p>Запиши условия и измени один параметр. Например, оставь ландшафт и seed, переключись с 3D-вида на сетку и сравни число треугольников.</p>
    <div className="ov-result"><h3>{title}</h3><p>Режим просмотра — {mode}. Параметры взяты из 3D-сцены обзора.</p>
      <div className="ov-links"><button className="primary" onClick={()=>draft(title,body)}><Plus size={16}/>Создать черновик</button>
        <a href="#overview/scene" className="textlink">Изменить сцену<ChevronRight size={16}/></a></div>
    </div>
    <p>Дополни черновик и нажми «Сохранить». В справке можно скачать копию записей и правок в JSON. Ответы на тесты в копию не входят.</p>
    {!!notes.length&&<div><h3>Заметки проекта · {notes.length}</h3>
      {notes.slice(-3).reverse().map(r=><button key={r.id} className="listrow" onClick={()=>edit(r)}><NotebookPen/><span className="title">{r.title}</span><ChevronRight/></button>)}
    </div>}
  </section>
}

export function OverviewLesson(props:Props){
  const {chapter,route,roadmap}=props
  const id=chapter.id
  return <>
    <GpuCourse chapter={chapter} chapters={overviewChapters} quizzes={quizzes} attemptsKey={attemptsKey}>
      {id==='scene'&&<Introduction {...props}/>}
      {id!=='scene'&&id!=='test'&&<div className="sg-lesson ov-lesson">
        {id==='blocks'&&<BlockLab/>}
        {id==='routes'&&<StudyRoutes route={route}/>}
        {id==='roadmap'&&<>
          <section className="card sg-part">
            <h2><Route/>Как читать план генерации мира?</h2>
            <p>В разделе 6.5 запланировано {worldTotal} подэтапов. В лаборатории доступно {branchStages}. Полоса ниже показывает, сколько записей отмечено как «Готово». Изменение статуса влияет на счётчик, а исходный код остаётся прежним.</p>
            <p>Начни с настроек мира, затем сравни подгрузку чанков и сохранение правок. Нажми на строку, чтобы открыть соответствующий опыт.</p>
          </section>
          {roadmap}
        </>}
        {id==='build'&&<BuildGuide {...props}/>}
        {id==='files'&&<SourceGuide {...props}/>}
        {id==='notes'&&<LabNotes {...props}/>}
        {id==='terms'&&<CourseDictionary title="Словарь обзора" placeholder="Например, воксель или seed" entries={terms} chapters={overviewChapters}/>}
      </div>}
    </GpuCourse>
    {id==='test'&&<div className="sg-lesson"><a className="textlink sg-more" href="#project-map">Дальше · Схема проекта<ArrowRight size={16}/></a></div>}
  </>
}
