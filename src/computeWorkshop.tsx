import {useState} from 'react'
import {Choices,LessonSteps,Slider} from './lessonView'
import type {Experiment} from './computeVisual'
import {computeChapters,gpuLabs,type ComputeGroup} from './computePaths'
import {voxelsLab} from './computeVoxelsLab'
import {indexLab,fluidLab} from './computeFluidLab'
import {windLab,grassLab} from './computeWindLab'
import {motionLab} from './computeMotionLab'
import './renderLabs.css'

function frame(group:ComputeGroup,index:number,controls:Experiment){
  switch(group){
    case 'voxels':return voxelsLab(gpuLabs.voxels[index][0],controls)
    case 'grid':return indexLab(gpuLabs.grid[index][0],controls)
    case 'fluid':return fluidLab(gpuLabs.fluid[index][0],controls)
    case 'wind':return windLab(gpuLabs.wind[index][0],controls)
    case 'grass':return grassLab(gpuLabs.grass[index][0],controls)
    case 'motion':return motionLab(gpuLabs.motion[index][0],controls)
  }
}
const related:Record<ComputeGroup,string[][]>={
  voxels:[['Генерация мира','roadmap/world-11'],['Уровни детализации','roadmap/world-10'],['Сборка меша','architecture/gpu']],
  grid:[['Расчёт жидкости','compute/fluid'],['Уплотнение меша','compute/voxels/finish']],
  fluid:[['Поиск соседей','compute/grid'],['Жидкость на двух GPU','dual-gpu/effects/fluid'],['Вода в вокселях на CPU','cpu-render/water']],
  wind:[['Влияние на траву','compute/grass/bend'],['Трава на двух GPU','dual-gpu/effects/grass']],
  grass:[['Расчёт ветра','compute/wind'],['Трава на одном GPU','single-gpu/effects/grass']],
  motion:[['Поза скелета на CPU','cpu-render/scene/pose'],['Частицы на двух GPU','dual-gpu/effects/particle'],['Облака','single-gpu/effects/noise']]
}

export function ComputeWorkshop({path}:{path:string}){
  const [name,selected]=path.split('/')
  const chapter=computeChapters.find(c=>c.id===name)??computeChapters[0]
  const [settings,set]=useState<Record<string,{value:number,option:number}>>({})
  const nav=<div className="renderPicks">{computeChapters.map(c=>
    <a key={c.path} href={'#'+c.path} aria-current={c===chapter?'page':undefined}>{c.title}</a>)}</div>
  if(!chapter.id)return <section className="card panel renderLab">
    <h2>Вычисления на GPU</h2>
    <p className="renderNote">В MGPU-Voxels видеокарта генерирует блоки и собирает меш. В соседних проектах она рассчитывает жидкость, ветер, движение частиц и вершин. Выбери задачу, чтобы изменить входные данные и проследить результат в коде.</p>
    {nav}
    <a className="textlink worldLink" href="#exchange">Как CPU и видеокарты передают данные и ждут друг друга →</a>
  </section>
  const group=chapter.id as ComputeGroup,items=gpuLabs[group]
  const index=Math.max(0,items.findIndex(([id])=>id===selected))
  const [id,,,initial,choice]=items[index],key=group+'/'+id
  const {value,option}=settings[key]??{value:initial,option:choice}
  const change=(value:number,option:number)=>set(all=>({...all,[key]:{value,option}}))
  const step=frame(group,index,{
    value,option,
    slider:(label,min,max)=><Slider label={label} min={min} max={max} value={value} set={v=>change(v,option)}/>,
    choose:(label,options)=><Choices label={label} options={options} value={option} set={o=>change(id==='bend'&&!!option!==!!o?(o?60:14):value,o)}/>
  })
  const select=(i:number)=>{location.hash=chapter.path+'/'+items[i][0]}
  return <section className="card panel renderLab">
    {nav}
    <LessonSteps names={items.map(item=>item[1])} index={index} select={select} step={step} label={chapter.title}/>
    <p className="renderNote">Учебная модель в браузере по коду {chapter.description} · 1b816f8. Данные и параметры примера заданы для наглядности. DirectX 12 здесь не запускается.</p>
    <div className="renderPicks">{related[group].map(([label,url])=><a href={'#'+url} key={url}>{label}</a>)}</div>
  </section>
}
