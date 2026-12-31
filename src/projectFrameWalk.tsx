import {useState} from 'react'
import {ArrowRight,Box,Check,FileBox,HardDrive,Monitor,TriangleAlert} from 'lucide-react'
import {MapWalk,type WalkPlayer} from './mapWalk'
import {PassPreview} from './frameLesson'
import {closingResult,frameMoments,frameWalkTitles,initialFrameOptions,type FrameTopic} from './projectFrameModel'

type Props=WalkPlayer&{topic:FrameTopic,number:string}

export function FrameWalk({topic,number,...player}:Props){
  const [options,set]=useState(initialFrameOptions)
  const {done,decision}=options
  const change=(patch:Partial<typeof options>)=>{
    player.play(false)
    set({...options,...patch})
  }
  const outcome=closingResult(decision)
  const moments=frameMoments(topic,options)
  const gpuProgress=<label className="sg-check">
    <input type="checkbox" checked={done} onChange={e=>change({done:e.target.checked})}/>GPU дошёл до отметки 42
  </label>
  return <MapWalk {...player} kind={topic} number={number} title={frameWalkTitles[topic]} moments={moments}
    onRestart={()=>set(initialFrameOptions)}>
    {(moment,pick)=>{
      const index=moments.indexOf(moment)
      return <div className="pm-experiment">
        {topic==='render'&&<>
          <PassPreview pass={index}/>
          <strong>{moment.call}</strong>
          <div className="pm-passes">{moments.map((m,i)=>
            <button key={m.id} aria-pressed={i===index} onClick={()=>pick(i)}><PassPreview pass={i}/><span>{m.label}</span></button>)}</div>
        </>}
        {topic==='present'&&<>
          <b>Наборы данных кадра</b>
          <div className="pm-ring">{['A','B','C'].map((name,i)=>
            <div key={name} data-active={i===0}><Monitor/><b>{name}</b><span>{i===0?'fence 42':index===2?'fence '+(42+i):'следом'}</span></div>)}</div>
          <strong>{index===0?'Команды A отправлены':index===1?'Кадр передан на показ':done?'A свободен · 42 из 42':'A занят · 41 из 42'}</strong>
          {index===2?gpuProgress:<button className="secondary" onClick={()=>pick(2)}>Пройти B и C<ArrowRight size={15}/></button>}
        </>}
        {topic==='exit'&&<>
          <div className="pm-pair">
            <div>{index===2&&outcome!=='cancelled'?<FileBox/>:<Box/>}
              <b>{index===2&&outcome!=='cancelled'?'Новый запуск':'В игре'}</b>
              <span>{index===2&&outcome==='discarded'?'Блока нет':'Новый блок'}</span></div>
            <ArrowRight/>
            <div><HardDrive/><b>world.vxl</b><span>{index>0&&outcome==='saved'?'Новый блок':'Старая версия'}</span></div>
          </div>
          <strong>{index===0?<><TriangleAlert size={18}/>Ошибка записи</>:
            outcome==='saved'?<><Check size={18}/>Запись завершена</>:outcome==='cancelled'?'Окно осталось открытым':'Выход без записи'}</strong>
          <div className="sw-conditions" role="group" aria-label="Решение при ошибке записи">
            {['Повторить запись','Отменить выход','Выйти без сохранения'].map((label,i)=>
              <button key={label} aria-pressed={index>0&&decision===i} onClick={()=>{change({decision:i});if(!index)pick(1)}}>{label}</button>)}
          </div>
        </>}
      </div>
    }}
  </MapWalk>
}
