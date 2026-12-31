import {useState} from 'react'
import {Choices,LessonSteps,Slider} from './lessonView'
import type {Experiment} from './exchangeView'
import {exchangeChapters,exchangeLabs,type ExchangeGroup} from './exchangePaths'
import {uploadLab,queuesLab} from './exchangeUpload'
import {readbackLab} from './exchangeReadback'
import {sharedLab} from './exchangeShared'
import {asyncLab} from './exchangeAsync'
import {risksLab} from './exchangeRisks'
import './renderLabs.css'
import {sha} from './exchangeSources.json'

function frame(group:ExchangeGroup,i:number,c:Experiment){
  switch(group){
    case 'upload':return uploadLab(exchangeLabs.upload[i][0],c)
    case 'queues':return queuesLab(exchangeLabs.queues[i][0],c)
    case 'readback':return readbackLab(exchangeLabs.readback[i][0],c)
    case 'shared':return sharedLab(exchangeLabs.shared[i][0],c)
    case 'async':return asyncLab(exchangeLabs.async[i][0],c)
    case 'risks':return risksLab(exchangeLabs.risks[i][0],c)
  }
}
const related:Record<ExchangeGroup,string[][]>={
  upload:[['Загрузка меша','project-map/upload'],['Генерация блоков','compute/voxels'],['Буферы GPU','buffers']],
  queues:[['Ресурсы кадра','cpu-render/resources'],['Барьеры ресурсов','cpu-render/prepare/barriers'],['Роли двух карт','dual-gpu/cpu']],
  readback:[['Диапазоны меша','compute/voxels/finish'],['Частицы','compute/motion/emit'],['Профилирование','profiling']],
  shared:[['Буферы двух карт','dual-buffers'],['Скорость передачи','dual-gpu/speed']],
  async:[['Эффекты на двух GPU','dual-gpu/effects'],['Расчёт ветра','compute/wind']],
  risks:[['Готовность и освобождение','dual-gpu/sync'],['Ожидания очередей','exchange/queues/wait']]
}

export function ExchangeWorkshop({group,selected}:{group:ExchangeGroup,selected?:string}){
  const [settings,set]=useState<Record<string,{value:number,option:number}>>({})
  const items=exchangeLabs[group],chapter=exchangeChapters.find(c=>c.id===group)!
  const index=Math.max(0,items.findIndex(([id])=>id===selected))
  const [id,,,initial,choice]=items[index],key=group+'/'+id
  const {value,option}=settings[key]??{value:initial,option:choice}
  const change=(value:number,option:number)=>set(all=>({...all,[key]:{value,option}}))
  const step=frame(group,index,{
    value,option,
    slider:(label,min,max)=><Slider label={label} min={min} max={max} value={value} set={v=>change(v,option)}/>,
    choose:(label,options)=><Choices label={label} options={options} value={option} set={o=>change(value,o)}/>
  })
  const select=(i:number)=>{location.hash=chapter.path+'/'+items[i][0]}
  return <section className="card panel renderLab">
    <nav className="renderPicks" aria-label="Маршруты обмена">{exchangeChapters.map(c=>
      <a key={c.path} href={'#'+c.path} aria-current={c===chapter?'page':undefined}>{c.title}</a>)}</nav>
    <LessonSteps names={items.map(item=>item[1])} index={index} select={select} step={step} label={chapter.title}/>
    <p className="renderNote">{group==='risks'?'Сценарии показывают возможный порядок событий при заданных задержках. Варианты «Модель» служат для сравнения. Код DX12 не изменён.':'Учебные размеры и время заданы в браузере. Исходники взяты из MGPU-Voxels, библиотек движка и отдельных примеров с двумя картами.'} Версия исходников {sha.slice(0,7)}.</p>
    <div className="renderPicks">{related[group].map(([label,url])=><a href={'#'+url} key={url}>{label}</a>)}</div>
  </section>
}
