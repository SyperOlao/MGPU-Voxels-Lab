import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Box,Boxes,Camera,ChevronLeft,ChevronRight,Download,FileCode2,Image,Layers,Mountain,PaintBucket,Pause,Play,RotateCcw,Sun,Triangle,Map,Grid2x2,ScanEye} from 'lucide-react'
import {ScenePreview} from './frameScenePreview'
import {ConsoleBlock,highlightSource} from './codeHighlight'
import {motionDelta} from './motionSpeed'
import {frameExperiments} from './frameExperiments'
import {examples,exampleIndex,frameFiles,framePath,sections,changes,firstRun,initialPicture,previewFrame,surfaceWidth,surfaceHeight,type Picture} from './frameLessonModel'
import './frameWorkshop.css'

export function DownloadExample({stage}:{stage:number}){
  const example=examples[stage]
  function download(){
    const link=document.createElement('a')
    link.download=example.file
    link.href=URL.createObjectURL(new Blob(['\uFEFF',example.source],{type:'text/plain;charset=utf-8'}))
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  return <button className="secondary" onClick={download}><Download size={16}/>Скачать {example.file}</button>
}

export function BuildExample({stage}:{stage:number}){
  const {file,source}=examples[stage]
  return <>
    <p>Скачай исходник и открой x64 Native Tools Command Prompt for VS с MSVC и Windows SDK. Перейди в папку с файлом и выполни команды по очереди. Нужна поддержка Direct3D 12.{stage>0&&' Шейдеры HLSL уже внутри файла. D3DCompile скомпилирует их при запуске.'}</p>
    <ConsoleBlock code={source.split(/\r?\n/)[1].slice(3)+'\n'+file.replace('.cpp','.exe')}/>
  </>
}

const stages={clear:PaintBucket,triangle:Triangle,cube:Box,texture:Image,light:Sun,camera:Camera,instances:Boxes,chunk:Layers,world:Mountain,
  stream:Map,greedy:Grid2x2,frustum:ScanEye}
const nextStep=['Нарисовать треугольник','Добавить третье измерение','Наложить текстуру','Добавить освещение','Управлять камерой',
  'Нарисовать несколько кубов','Собрать чанк','Сгенерировать мир','Подгружать чанки','Объединить грани','Отсечь невидимые чанки']
export function FrameWorkshop({path}:{path:string}){
  const stage=exampleIndex(path)
  return <>
    <div className="ff-stages" role="group" aria-label="Пример Direct3D 12">
      {examples.map((e,i)=>{
        const Icon=stages[e.id]
        return <a key={e.id} href={framePath(i)} aria-current={stage===i?'page':undefined}><Icon size={17}/>{i+1}. {e.title}</a>
      })}
    </div>
    <p>{examples[stage].intro}</p>
    <Reader stage={stage} key={stage}/>
    <div className="ff-download">
      <DownloadExample stage={stage}/>
      {stage<examples.length-1&&<a href={framePath(stage+1)} className="textlink">{nextStep[stage]}<ChevronRight size={16}/></a>}
    </div>
    <details>
      <summary>Как собрать {examples[stage].file} в Windows</summary>
      <BuildExample stage={stage}/>
      <p>На компьютере щёлкни по окну, чтобы сменить фон.{stage>=2&&stage<5&&' Куб поворачивается на 36° за секунду.'}
        {stage>=3&&' Текстура встроена в исходник. Нажми T для переключения между одним и четырьмя рисунками на грани.'}
        {stage>=4&&' Стрелки ← и → поворачивают свет.'}
        {stage>=5&&' WASD перемещают камеру. Зажми правую кнопку мыши и веди курсор для поворота. Клавиша R возвращает камеру.'}
        {stage===6&&' Стрелки ↑ и ↓ меняют сторону сетки. Нажми G, чтобы убрать или вернуть зазоры.'}
        {stage===7&&' Стрелки ↑ и ↓ добавляют и снимают слои. C переключает удаление внутренних граней.'}
        {stage===8&&' Стрелки ↑ и ↓ меняют seed. C переключает поиск соседей через границы чанков.'}
        {stage>=6&&stage<=8&&' Подсветка выбранного участка и раздвижение для осмотра доступны только в браузере.'}
        {stage>=9&&' Камера движется на постоянной высоте. Клавиши + и − меняют радиус, стрелки ↑ и ↓ меняют seed. Карта, контуры и счётчики доступны в браузере.'}
        {stage>=10&&' G переключает объединение граней.'}
        {stage===11&&' C переключает отсечение чанков.'}
        {' '}В браузере картинку рассчитывает учебный растеризатор по данным из C++. Изменения ползунков действуют только в модели.</p>
    </details>
  </>
}

function Preview({stage,line,jump}:{stage:number,line:number,jump:(n:number)=>void}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [settings,set]=useState({...initialPicture,stage})
  const [spin,play]=useState(false)
  const [draw,show]=useState(true)
  const {angle,shift,count,depth,warm,wire}=settings
  const update=(patch:Partial<Picture>)=>set(prev=>({...prev,...patch}))
  useEffect(()=>{
    if(!spin)return
    let frame=0,last=performance.now()
    const tick=(now:number)=>{
      const delta=motionDelta(now,last)
      last=now
      set(prev=>({...prev,angle:(prev.angle+delta*.036)%360}))
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(frame)
  },[spin])
  useLayoutEffect(()=>{
    if(stage===2&&line>=98&&line<=103){
      update({count:2*(line-97)})
      show(true)
    }
  },[stage,line])
  useLayoutEffect(()=>{
    const pixels=previewFrame({...settings,stage:draw?stage:0})
    canvas.current!.getContext('2d')!.putImageData(new ImageData(pixels,surfaceWidth,surfaceHeight),0,0)
  },[settings,stage,draw])
  function toggleColor(){
    update({warm:!warm})
    if(!stage)jump(21)
  }
  return <div className="ff-live">
    <div className="ff-screen">
      <div><img src="./favicon.svg" alt=""/>{examples[stage].file.slice(0,-4)}<span>960 × 600</span></div>
      <button onClick={toggleColor} aria-label="Сменить цвет фона" title="Сменить цвет фона">
        <canvas ref={canvas} width={surfaceWidth} height={surfaceHeight}/>
      </button>
    </div>
    <div className="ff-metrics">
      <b>{!stage||!draw?'Только заливка':stage===1?'3 вершины':'8 вершин · индексов '+count*3}</b>
      <span>{!stage||!draw?(warm?'Оранжевый фон':'Синий фон'):stage===1?'1 треугольник':'Треугольников · '+count}</span>
    </div>
    {!stage?<div className="eng-options">
      <button onClick={toggleColor}><PaintBucket size={16}/>Сменить цвет</button>
      <code>warm = {String(warm)}</code>
    </div>:<>
      <div className="eng-options">
        <button aria-pressed={draw} onClick={()=>{show(!draw);play(false);jump(stage===1?219:285)}}>{draw?'Скрыть фигуру':'Показать фигуру'}</button>
        <button disabled={!draw} aria-pressed={wire} onClick={()=>update({wire:!wire})}>Рёбра</button>
        {stage===2&&<button disabled={!draw} aria-pressed={depth} onClick={()=>{update({depth:!depth});jump(167)}}>Глубина {depth?'вкл.':'выкл.'}</button>}
      </div>
      {stage===1?<label className="eng-slider">Вершина 0 · X<b>{shift.toFixed(2)}</b>
        <input aria-label="Координата X верхней вершины" type="range" min="-.8" max=".8" step=".01" disabled={!draw} value={shift}
          onChange={e=>{update({shift:+e.target.value});jump(76)}}/>
      </label>:<>
        <div className="ff-turn">
          <button className="secondary" disabled={!draw} onClick={()=>{play(!spin);jump(278)}}>{spin?<Pause size={15}/>:<Play size={15}/>}{spin?'Пауза':'Вращать'}</button>
          <label className="eng-slider">Угол<b>{Math.floor(angle)}°</b>
            <input type="range" aria-label="Угол поворота куба" min="0" max="360" disabled={!draw} value={Math.floor(angle)}
              onChange={e=>{play(false);update({angle:+e.target.value});jump(279)}}/>
          </label>
        </div>
        <label className="eng-slider">Треугольники<b>{count} из 12</b>
          <input type="range" aria-label="Число треугольников" min="1" max="12" value={count} disabled={!draw}
            onChange={e=>{update({count:+e.target.value});jump(285)}}/>
        </label>
      </>}
      <div className="ff-reset">
        <button className="textlink" onClick={()=>{set({...initialPicture,stage});play(false);show(true);jump(stage===1?219:285)}}><RotateCcw size={14}/>Как в исходнике</button>
      </div>
    </>}
    {stage===2&&!depth&&draw&&<p className="eng-feedback" data-error="true">Теперь побеждает последний нарисованный треугольник. Поверни куб и сравни с включённой глубиной.</p>}
  </div>
}

function Reader({stage}:{stage:number}){
  const file=frameFiles[stage],example=examples[stage]
  const experiment=frameExperiments[example.id]
  const highlighted=useMemo(()=>highlightSource(file.map(l=>l.code).join('\n'),'C++'),[file])
  const [line,select]=useState([129,219,285,211,228,50,490,225,47,300,288,630][stage])
  const [guided,guide]=useState(false)
  const listing=useRef<HTMLDivElement>(null)
  const work=useRef<HTMLDivElement>(null)
  const all=file.filter(l=>l.code.trim()).map(l=>l.n)
  const route=stage?file.filter(l=>l.added).map(l=>l.n):firstRun
  const steps=guided?route:all
  const pos=steps.indexOf(line)
  const groups=sections(file)
  const section=groups.filter(([n])=>n<=line).at(-1)!
  function jump(n:number){
    if(!route.includes(n))guide(false)
    select(n)
  }
  function showLine(n:number){
    jump(n)
    const target=listing.current!.children[n-1] as HTMLElement
    target.focus({preventScroll:true})
    work.current?.scrollIntoView({block:'center'})
  }
  function move(delta:number){
    const n=steps[pos+delta]
    if(n)jump(n)
  }
  useLayoutEffect(()=>{
    const pane=listing.current!
    const active=pane.children[line-1] as HTMLElement
    pane.scrollTop=active.offsetTop-(pane.clientHeight-active.offsetHeight)/2
  },[line])
  return <>
    <div className="ff-stops" role="group" aria-label="Ключевые строки">
      {example.stops.map(([label,n])=><button key={n} onClick={()=>jump(n)} aria-pressed={line===n}>{label}<span>{n}</span></button>)}
    </div>
    <div className="ff-work" ref={work}>
      {stage<3?<Preview stage={stage} line={line} jump={jump}/>:<ScenePreview stage={stage} line={line} jump={jump}/>}
      <div className="ff-reader">
        <div className="ff-file">
          <b><FileCode2 size={16}/>{example.file}</b>
          <select aria-label="Перейти к разделу исходника" value={section[0]} onChange={e=>jump(+e.target.value)}>
            {groups.map(([n,title])=><option key={n} value={n}>{n} · {title}</option>)}
          </select>
        </div>
        <div className="ff-code" ref={listing} role="group" aria-label={'Строки '+example.file}
          onKeyDown={e=>{
            if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return
            e.preventDefault()
            const n=e.key==='Home'?steps[0]:e.key==='End'?steps.at(-1):steps[pos+(e.key==='ArrowDown'?1:-1)]
            if(n){jump(n);(listing.current!.children[n-1] as HTMLElement).focus({preventScroll:true})}
          }}>
          {file.map(({code,n,added})=>code.trim()?<button key={n} aria-current={line===n?'step':undefined} tabIndex={line===n?0:-1}
            onClick={()=>jump(n)} data-added={added}><i>{n}</i><code>{highlighted[n-1]}</code></button>:<div key={n}/>)}
        </div>
        <div className="ff-step">
          <button className="secondary" aria-label="Предыдущая строка" disabled={pos===0} onClick={()=>move(-1)}><ChevronLeft size={17}/></button>
          <input type="range" min="0" max={steps.length-1} value={pos} aria-label="Строка разбора" aria-valuetext={'Строка '+line} onChange={e=>jump(steps[+e.target.value])}/>
          <button className="primary" aria-label="Следующая строка" disabled={pos===steps.length-1} onClick={()=>move(1)}>Шаг<ChevronRight size={16}/></button>
        </div>
        <div className="ff-mode">
          <label><input type="checkbox" checked={guided} onChange={e=>{guide(e.target.checked);if(e.target.checked)select(route[0])}}/>
            {stage?'Только изменения':'По ходу выполнения'}</label>
          <span>{guided?'Шаг '+(pos+1)+' из '+steps.length:'Строка '+line+' из '+file.length}</span>
        </div>
      </div>
      <div className="ff-note" aria-live="polite">
        <b>{example.file} · строка {line}{file[line-1].added?' · изменено':''}</b>
        <p>{file[line-1].note}</p>
      </div>
    </div>
    <p className="ff-hint">{stage?'Зелёная полоса отмечает изменения относительно '+examples[stage-1].file+'. Включи «Только изменения», чтобы пропускать знакомые строки.':
      guided?'Показаны ключевые вызовы при старте, отрисовке кадра, клике и закрытии. Повторные вызовы и часть сообщений Windows пропущены.':'Кликни по коду или используй стрелки ↑ и ↓. «По ходу выполнения» ведёт от wWinMain к первому кадру, клику и выходу.'}</p>
    <div className="ff-experiment">
      <h3>{experiment.question}</h3>
      <p>{experiment.task}</p>
      <div className="ff-stops" role="group" aria-label="Строки опыта">
        {experiment.lines.map(([n,label])=><button key={n} onClick={()=>showLine(n)}>
          {label}<span>Строка {n}</span><ChevronRight size={14}/>
        </button>)}
      </div>
      <details>
        <summary>Проверить прогноз</summary>
        <p>{experiment.result}</p>
      </details>
    </div>
    {stage>0&&<details className="ff-changes">
      <summary>Как перейти от {examples[stage-1].file} к {example.file}</summary>
      <ol>{changes[stage].map(([n,description])=><li key={n}>{description}{' '}
        <button className="textlink" onClick={()=>showLine(n)}>Строка {n}<ChevronRight size={14}/></button>
      </li>)}</ol>
    </details>}
  </>
}
