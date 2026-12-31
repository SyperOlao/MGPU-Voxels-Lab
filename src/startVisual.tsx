import {AppWindow,ArrowRight,Boxes,Check,CircleX,Cpu,FolderOpen,Gpu,Repeat2,RotateCcw,SquareTerminal} from 'lucide-react'
import type {StartMoment} from './startModel'
import {HighlightedCode} from './codeHighlight'

function FileArt(){
  return <svg className="sw-art" viewBox="0 0 170 142" aria-hidden="true">
    <path d="M37 24Q37 14 47 14H100L130 44V119Q130 129 120 129H47Q37 129 37 119Z" fill="#bdd5fa"/>
    <path d="M37 18Q37 8 47 8H100L130 38V113Q130 123 120 123H47Q37 123 37 113Z" fill="white" stroke="#719ee3" strokeWidth="2"/>
    <path d="M100 8V30Q100 38 108 38H130Z" fill="#cee3ff" stroke="#719ee3" strokeLinejoin="round"/>
    <image href="./favicon.svg" x="59" y="37" width="48" height="51"/>
    <rect x="57" y="95" width="52" height="19" rx="5" fill="#e1eeff"/>
    <text x="83" y="109" fontSize="13" fill="#1653b6" textAnchor="middle" fontWeight="700">EXE</text>
    <g className="sw-cursor" strokeLinejoin="round" strokeWidth="2.5">
      <path d="M116 88L153 103L137 108L131 124Z" fill="#163463" stroke="white"/>
      <path d="M107 80L101 74M115 76V67M103 89H96" stroke="#2877e8" strokeLinecap="round"/>
    </g>
  </svg>
}

function MemoryArt({object=false}:{object?:boolean}){
  return <svg className="sw-art" viewBox="0 0 170 142" aria-hidden="true">
    {[2,1,0].map(i=><g key={i} transform={'translate(0 '+i*14+')'} strokeLinejoin="round">
      <path d="M15 66L85 98L155 66V76L85 109L15 76Z" fill="#528fea" stroke="#f1f7ff"/>
      <path d="M85 98L155 66V76L85 109Z" fill="#225dc4"/>
      <path d="M15 66L85 34L155 66L85 98Z" fill={i?'#86b4f4':'#c3ddff'} stroke="#6b9ada"/>
      <path d="M25 76L36 81M41 83L46 85" stroke="#dcfaff" strokeWidth="2.5"/>
    </g>)}
    <g className="sw-loaded">
      {object?<image href="./favicon.svg" x="51" y="5" width="68" height="73"/>:<>
        <rect x="43" y="11" width="88" height="65" rx="9" fill="#779ee0"/>
        <rect x="39" y="8" width="88" height="65" rx="9" fill="#193762" stroke="white" strokeWidth="2"/>
        <path d="M39 24H127" stroke="#587ab0"/>
        {[50,58,66].map(x=><circle key={x} cx={x} cy="16" r="2" fill="#97bbef"/>)}
        <path d="M62 37L74 48L62 59M83 58H101" stroke="#7cf1d2" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="4"/>
      </>}
    </g>
  </svg>
}

function Transfer({label}:{label:string}){
  return <div className="sw-transfer"><span>{label}</span><i/></div>
}

function LaunchFile({gpu,next}:{gpu:boolean,next:()=>void}){
  return <div className="sw-diagram">
    <button className="sw-item sw-file" onClick={next} aria-label="Открыть MGPU-Voxels.exe в примере">
      <FileArt/><b>MGPU-Voxels.exe</b><span>{gpu?'С ключом --gpu':'Двойной щелчок'}</span>
    </button>
    <Transfer label="Windows"/>
    <div className="sw-item"><MemoryArt/><b>WinMain</b><span>Программа в памяти</span></div>
  </div>
}

function Options({gpu,setGpu}:{gpu:boolean,setGpu:(gpu:boolean)=>void}){
  return <div className="sw-options">
    <div className="sw-cli"><SquareTerminal size={20}/><HighlightedCode language="Console" code={gpu?'MGPU-Voxels.exe --gpu':'MGPU-Voxels.exe'}/></div>
    <div className="sw-choose" role="group" aria-label="Кто соберёт поверхность блоков">
      {[Cpu,Gpu].map((Icon,i)=><button key={i} onClick={()=>setGpu(!!i)} aria-pressed={gpu===!!i}>
        <Icon size={34}/><b>{i?'Видеокарта':'Процессор'}</b><span>{i?'GPU':'CPU'}</span>
        {gpu===!!i&&<Check size={17}/>}
      </button>)}
    </div>
    <span>{gpu?'Параметр --gpu включён':'Без параметров запуска'}</span>
  </div>
}

function Application({gpu}:{gpu:boolean}){
  const Device=gpu?Gpu:Cpu
  return <div className="sw-diagram">
    <div className="sw-item">
      <div className="sw-config">
        <span><Device size={22}/>Меш на {gpu?'GPU':'CPU'}</span>
        <span><FolderOpen size={22}/>Поиск сохранения</span>
      </div>
      <b>options</b><span>Настройки</span>
    </div>
    <Transfer label="создаём"/>
    <div className="sw-item"><MemoryArt object/><b>theApp</b><span>Объект SampleApp</span></div>
  </div>
}

function Preparation({failed,setFailed}:{failed:boolean,setFailed:(failed:boolean)=>void}){
  return <div className="sw-init">
    <b>Что с сохранением?</b>
    <div className="sw-conditions" role="group" aria-label="Результат открытия сохранения">
      <button aria-pressed={!failed} onClick={()=>setFailed(false)}>Открылось</button>
      <button aria-pressed={failed} onClick={()=>setFailed(true)}>Ошибка</button>
    </div>
    <div className="sw-tasks" key={String(failed)}>
      {[FolderOpen,AppWindow,Boxes].map((Icon,i)=><div key={i} data-state={!failed?'done':i?'skipped':'error'}>
        <div><Icon size={32}/>{!failed?<Check size={16}/>:!i&&<CircleX size={16}/>}</div>
        <b>0{i+2} · {['Мир','Окно','Сцена'][i]}</b>
        <span>{failed?(i?'Пропуск':'Ошибка'):'Готово'}</span>
      </div>)}
    </div>
  </div>
}

// A small illustration of the result, independent of the renderer in the lab.
function WindowArt(){
  return <svg viewBox="0 0 320 178" aria-hidden="true">
    <rect x="1" y="1" width="318" height="176" rx="9" fill="white" stroke="#94b7eb"/>
    <image href="./favicon.svg" x="10" y="6" width="15" height="16"/>
    <text x="31" y="18" fontSize="12" fontWeight="600" fill="#234370">MGPU-Voxels</text>
    <path stroke="#637d9d" fill="none" d="M248 17h9M272 10h8v8h-8zM296 10l8 8m0-8-8 8"/>
    <path fill="#92d7ff" d="M7 28H313V170H7Z"/>
    <path fill="#edfaff" d="M7 55H29V46H64V53H82V62H7ZM190 72H203V61H225V68H244V78H190Z"/>
    <path fill="#fff5be" d="M252 40H274V62H252Z"/>
    <path fill="#78afcf" d="M7 81H42V93H92V83H119V70H152V82H168V94H216V104H262V87H288V74H313V170H7Z"/>
    <path fill="#398ee9" d="M7 108H313V170H7Z"/>
    <path fill="#85d6ff" d="M185 116h28v3h-28zM155 135h34v3h-34zM202 144h17v3h-17z"/>
    <path fill="#935b3b" d="M7 92H50V103H96V115H145V136H117V148H155V170H7ZM222 125H259V103H313V170H244V146H222Z"/>
    <path fill="#57b262" d="M7 92H50V103H96V115H145V123H96V115H50V104H7ZM222 125H259V103H313V116H259V136H222ZM7 137H117V148H155V161H117V153H7Z"/>
    <path stroke="#a3e466" strokeWidth="5" fill="none" d="M7 92H50M50 103H96M96 115H145M7 137H117M117 148H155M222 125H259M259 103H313"/>
    {[['36','106'],['74','138'],['281','108']].map(([x,y])=><g key={x} transform={'translate('+x+' '+y+')'}>
      <path fill="#774428" d="M-5 0V-34H5V0Z"/>
      <path fill="#157451" d="M-20-20V-40H-12V-55H12V-40H20V-20Z"/>
      <path fill="#38a357" d="M-20-26V-40H-12V-55H4V-40H10V-26Z"/>
      <path fill="#75ce56" d="M-12-55H8V-48H-12Z"/>
    </g>)}
    <path d="M160 92v14m-7-7h14" stroke="white" strokeWidth="2"/>
  </svg>
}

type Props={
  scene:StartMoment['id'],gpu:boolean,failed:boolean,
  setGpu:(value:boolean)=>void,setFailed:(value:boolean)=>void,pick:(index:number)=>void
}

export function StartVisual({scene,gpu,failed,setGpu,setFailed,pick}:Props){
  switch(scene){
    case 'file': return <LaunchFile gpu={gpu} next={()=>pick(1)}/>
    case 'options': return <Options gpu={gpu} setGpu={setGpu}/>
    case 'app': return <Application gpu={gpu}/>
    case 'init': return <Preparation failed={failed} setFailed={setFailed}/>
    case 'outcome': return failed?<div className="sw-failure">
      <CircleX size={42}/><b>Не удалось открыть сохранение</b>
      <span>Запуск остановлен · 0 кадров</span>
      <button className="secondary" onClick={()=>pick(3)}><RotateCcw size={15}/>Вернуться к подготовке</button>
    </div>:<div className="sw-success">
      <WindowArt/>
      <div><Repeat2 size={20}/>Ввод<ArrowRight size={15}/>Обновление<ArrowRight size={15}/>Кадр</div>
    </div>
  }
}
