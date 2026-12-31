import {useEffect,useEffectEvent,useMemo,useState} from 'react'
import {FileCheck2,RotateCcw,Save} from 'lucide-react'
import {Seed} from './scene'
import {Choice} from './worldMap'
import {blocks,skies} from './world'
import {maxSaveBytes,previewId,readSave} from './worldSave'
import {columns,generateSection,minY} from './stageRunner'
import {StageSlice} from './stageSlice'
import {Stack} from './lessonFigures'
import {LessonSteps,worldExcerpt as source,type LessonFrame} from './lessonView'

function Inspector(){
  const [info,show]=useState<ReturnType<typeof readSave>>(),[error,warn]=useState(''),[busy,wait]=useState(false)
  async function inspect(file:File){
    wait(true);show(undefined);warn('')
    try{
      if(file.size>maxSaveBytes)throw Error('Размер файла превышает 64 МиБ.')
      show(readSave(await file.arrayBuffer()))
    }catch(e){warn(e instanceof Error?e.message:'Не удалось прочитать файл.')}
    finally{wait(false)}
  }
  return <div className="saveReader worldControls">
    <label>Файл мира из MGPU-Voxels
      <input type="file" accept=".vxl" disabled={busy} onChange={e=>{
        const file=e.target.files?.[0]
        if(file)inspect(file)
        e.target.value=''
      }}/>
    </label>
    <small>Стандартная папка — <code>%LOCALAPPDATA%\MGPU-Voxels\Worlds</code>. Выбери world.vxl внутри каталога мира. Файл читается на этом устройстве. Сайт не изменяет его и не отправляет на сервер.</small>
    <small>Формат 1 хранит целые блоки, формат 2 добавляет уровень воды с шагом в 1/32 блока, формат 3 — снег и столбцы с более тонким покровом.</small>
    {busy&&<p role="status">Читаем данные…</p>}
    {error&&<div className="error" role="alert">{error}</div>}
    {info&&<>
      <h3 role="status"><FileCheck2 size={20}/> MGVW · Формат {info.format} · CRC-32 {info.crc.toString(16).padStart(8,'0').toUpperCase()} совпадает</h3>
      <code>{info.id}</code>
      <div className="worldGrid">
        <div>
          <div className="field">Слот / Seed<b>{info.w.slot} / {info.w.seed}</b></div>
          <div className="field">Генератор<b>v{info.w.version} · Y от {info.w.minY} до {info.w.maxY}</b></div>
          <div className="field">Море / Шаг / Амплитуда<b>{info.w.sea} / {info.w.step} / {info.w.amplitude}</b></div>
          {info.w.version>=3&&<div className="field">Свод / Ширина / Выходы<b>{info.w.depth} / {info.w.width} / {info.w.entrances}%</b></div>}
          <div className="field">Радиусы XZ / Y<b>{info.xz} / {info.y}</b></div>
          <div className="field">LOD<b>{['Авто','Полный','Шаг до 2'][info.lod]}</b></div>
          <div className="field">Погода<b>{skies[info.sky.mode]} · {info.sky.intensity}%</b></div>
          <div className="field">Ветер<b>{info.sky.speed} блок/с · {info.sky.angle}°</b></div>
          <div className="field">Водопады<b>{info.sky.falls?'Вкл':'Выкл'}</b></div>
        </div>
        <div>
          <div className="field">Камера XYZ<b>{info.origin.map((v,i)=>(v+info.position[i]).toFixed(2)).join(', ')}</b></div>
          <div className="field">Подгрузка по F9<b>{info.streaming?'Вкл':'Выкл'}</b></div>
          <div className="field">Чанков с правками<b>{info.chunks}</b></div>
          <div className="field">Изменено блоков<b>{info.edits}</b></div>
          {info.format>=2&&<>
            <div className="field">Неполных блоков воды<b>{info.partial}</b></div>
            <div className="field">Объём воды в правках<b>{info.waterUnits} / 32</b></div>
          </>}
          {info.format===3&&<>
            <div className="field">Толщина снега в блоках<b>{info.snowDepth.toLocaleString('ru-RU',{maximumSignificantDigits:5})}</b></div>
            <div className="field">Столбцов с меньшей толщиной<b>{info.snowColumns}</b></div>
          </>}
          {info.materials.map((n,i)=>n>0&&<div key={i} className="field">{i?blocks[i]:'Удалено'}<b>{n}</b></div>)}
        </div>
      </div>
    </>}
  </div>
}

type Edits=Record<number,number>
const low=-16,rows=48
const cell=(x:number,y:number)=>(y-minY)*columns+x+32
function readSlot(key:string){
  try{
    const raw=localStorage.getItem(key)
    const changes:Edits=JSON.parse(raw??'{}')
    if(!changes||typeof changes!=='object'||Array.isArray(changes)||Object.entries(changes).some(([i,id])=>
      !Number.isInteger(+i)||String(+i)!==i||+i<cell(-32,low)||+i>=cell(-32,low+rows)||!Number.isInteger(id)||id<0||id>9))throw Error()
    return {changes,raw,error:''}
  }catch{return {changes:{},raw:null,error:'Не удалось прочитать слот. Запись отключена.'}}
}

type Props={seed:number,setSeed:(n:number)=>void}
function Sandbox({seed,setSeed,slot,setSlot}:{slot:number,setSlot:(n:number)=>void}&Props){
  const id=previewId(seed,slot),key='mgpu-voxels-lab.slice.'+id
  const [saved,remember]=useState(()=>readSlot(key))
  const [edits,edit]=useState<Edits>(saved.changes),[error,warn]=useState('')
  const [[x,y],pick]=useState([-16,16])
  const [material,setMaterial]=useState(0),[step,seek]=useState(0)
  const base=useMemo(()=>generateSection(8,{seed,firstX:-2,z:0}),[seed])
  const section=useMemo(()=>{
    const cells=base.cells.slice()
    for(const [i,id] of Object.entries(edits))cells[+i]=id
    const order=Int32Array.from(cells.keys()).filter(i=>cells[i]===9)
    return {...base,cells,order,block:(x:number,y:number)=>cells[cell(x,y)]}
  },[base,edits])
  const index=cell(x,y),original=base.cells[index],current=section.cells[index]
  const count=Object.keys(edits).length
  const changed=JSON.stringify(edits)!==JSON.stringify(saved.changes)
  function change(value:number){
    const next={...edits}
    if(value===original)delete next[index]
    else next[index]=value
    edit(next)
  }
  function save(){
    if(!changed)return true
    if(saved.error)return false
    try{
      const raw=JSON.stringify(edits),current=localStorage.getItem(key)
      if(current!==saved.raw&&current!==raw){
        warn('Слот изменился в другой вкладке. Загрузи его заново, чтобы увидеть новую версию.')
        return false
      }
      if(current!==raw)localStorage.setItem(key,raw)
      remember({changes:edits,raw,error:''});warn('')
      return true
    }catch{warn('Не удалось записать слот. Проверь доступ к хранилищу и повтори сохранение.');return false}
  }
  useEffect(()=>{
    if(!changed||saved.error||error)return
    const timer=setTimeout(save,10000)
    return ()=>clearTimeout(timer)
  },[changed,edits,saved,error])
  // Flush the latest edits on navigation, even before the idle timer expires.
  const flush=useEffectEvent(()=>{if(changed&&!error&&!saved.error)save()})
  useEffect(()=>{
    const leave=()=>flush()
    window.addEventListener('pagehide',leave)
    return ()=>{window.removeEventListener('pagehide',leave);leave()}
  },[])
  const controls=<Choice names={['Слот 1','Слот 2','Слот 3']} value={slot-1} set={n=>{if(save())setSlot(n+1)}}/>
  const contents=<Stack label="Срез Z = 0" rows={['Seed · '+seed,'Слот · '+slot,'Правок · '+count]} active={2}/>
  const steps:LessonFrame[]=[
    {
      title:'Как найти свой мир?',
      body:'При обычном запуске приложение читает указатель last. Параметры --seed и --slot явно выбирают мир. В профиле --stage6 и бенчмарках сохранения отключены.',
      figures:<>{contents}<Stack label="Каталог" rows={['Слот','Параметры мира','world.vxl']} active={0}/></>,controls,
      result:'Имя каталога для этих параметров · '+id,
      code:[source('Имя каталога','WorldSave.cpp',279,288,[281,283,285,286],'Id перечисляет параметры рельефа в фиксированном порядке.'),source('Загрузка','WorldSave.cpp',297,317,[302,303,310,313,316],'Сначала проверяются данные, затем устанавливаются камера и правки.')]
    },{
      title:'Какие изменения останутся?',
      body:'При записи движок сравнивает каждый изменённый блок с результатом генератора. Если материал вернулся к исходному, запись о нём исчезает.',
      figures:<><Stack label="Блок" rows={['Было · '+blocks[original],'Стало · '+blocks[current]]} active={1}/>{contents}</>,
      controls:<button className="secondary" onClick={()=>change(current===original?(original?0:3):original)}>{current===original?'Изменить блок':'Вернуть исходный'}</button>,
      result:current===original?'Этот блок не попадёт в список правок.':'В файле для блока хранится локальный индекс и ID материала '+current+'.',
      code:[source('Сравнение','WorldSave.cpp',118,133,[123,125,127,132],'Для ещё не загруженного чанка исходные блоки восстанавливаются при записи.'),source('Упаковка','WorldSave.cpp',135,142,[137,138,140],'В формате 1 младшие 16 бит хранят индекс, старшие — материал.')]
    },{
      title:'Когда можно заменить файл?',
      body:'Движок отправляет снимок в фоновый поток. Он пишет временный файл, сбрасывает буферы и заново читает данные. Только после проверки CRC-32 можно заменить world.vxl.',
      figures:<><Stack label="Запись" rows={['Снимок','world.vxl.tmp','Проверка']}/><Stack label="Публикация" rows={['world.vxl','last']} active={0}/></>,
      controls:<button className="secondary" onClick={()=>save()} disabled={!changed||!!saved.error}>Сохранить срез</button>,
      result:'В игре F12 запускает запись вручную и позволяет повторить её после ошибки. Изменённый извне файл защищён от перезаписи.',
      code:[source('Проверка','WorldSave.cpp',233,248,[236,242,245,247],'MoveFileExW вызывается после проверки временного файла.'),source('Конфликт','WorldSave.cpp',260,270,[263,264,266,269],'Версия на диске должна совпадать с ранее прочитанной.'),source('Фон','WorldSave.cpp',341,355,[343,345,349,354,355],'Запрос создаётся по таймеру раз в 10 секунд, при выгрузке с изменениями или вручную.')]
    }
  ]
  return <>
    <div className="worldGrid">
      <div className="worldFigure">
        <StageSlice section={section} x={x} y={y} low={low} rows={rows} pass={2} ray={false} pick={(a,b)=>pick([a,b])}/>
      </div>
      <div className="worldControls">
        <div className="split"><Seed seed={seed} setSeed={n=>{if(save())setSeed(n)}}/>{controls}</div>
        <div className="field">Исходный блок<b>{blocks[original]}</b></div>
        <label>Новый материал<select value={material} onChange={e=>setMaterial(+e.target.value)}>
          {blocks.map((name,i)=><option value={i} key={i}>{i?name:'Воздух · удалить блок'}</option>)}
        </select></label>
        <div className="flex">
          <button className="secondary" onClick={()=>change(material)} disabled={material===current}>Применить</button>
          <button className="textlink" onClick={()=>change(original)} disabled={original===current}>Вернуть исходный</button>
        </div>
        <div className="field">Правок в срезе<b>{count}</b></div>
        <div className="flex">
          <button className="primary" onClick={()=>save()} disabled={!changed||!!saved.error}><Save size={16}/>Сохранить</button>
          <button className="secondary" onClick={()=>{const s=readSlot(key);remember(s);edit(s.changes);warn('')}}><RotateCcw size={15}/>Загрузить</button>
        </div>
        <small role="status">{saved.error||error||(changed?'Есть правки. Автосохранение через 10 секунд после последней правки.':saved.raw?'Срез сохранён в этом браузере.':'Новый учебный слот. Выбери блок на срезе и измени его.')}</small>
      </div>
    </div>
    <small>Учебные слоты хранят только правки среза Z = 0 в браузере. Срез сохраняется при смене слота, seed и выходе из урока. Кнопка «Загрузить» отменяет несохранённые изменения. Для просмотра файла приложения выбери «Открыть world.vxl».</small>
    <LessonSteps names={['Слот','Правки','Запись']} index={step} select={seek} step={steps[step]}/>
  </>
}

export function SaveLesson({seed,setSeed}:Props){
  const [slot,setSlot]=useState(1),[tab,show]=useState(0)
  return <>
    <Choice names={['Учебные слоты','Открыть world.vxl']} value={tab} set={show}/>
    {tab===1&&<Inspector/>}
    <div className="slotDemo" hidden={tab!==0}>
      <Sandbox key={slot+'-'+seed} {...{seed,setSeed,slot,setSlot}}/>
    </div>
  </>
}
