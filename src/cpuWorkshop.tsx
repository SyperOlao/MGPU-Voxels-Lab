import {useState} from 'react'
import {Choices,LessonSteps,Slider} from './lessonView'
import {cpuLabIndex,cpuLabs,type CpuGroup} from './cpuPaths'
import type {Experiment} from './cpuVisual'
import {workersLab} from './cpuWorkersLab'
import {sceneLab} from './cpuSceneLab'
import {waterLab} from './cpuWaterLab'
import {prepareLab} from './cpuPrepareLab'

const related={
  workers:[['Приоритет чанков','roadmap/world-3'],['Билеты задач','roadmap/world-4'],['Сборка меша','project-map/mesh'],['Замеры движка','profiling']],
  scene:[['Выбор блока','raycast'],['Цвет текстуры','single-gpu/texture'],['Анимация на GPU','dual-gpu/effects/bones']],
  water:[['Течение','roadmap/world-8/flow'],['Высота воды','roadmap/world-8/surface'],['Погода','roadmap/world-8/weather'],['Прозрачность','cpu-render/sort']],
  prepare:[['Шейдеры вокселей','single-gpu/shading'],['CPU и две видеокарты','dual-gpu/cpu'],['Синхронизация','dual-gpu/sync']]
}

function buildStep(group:CpuGroup,index:number,controls:Experiment){
  switch(group){
    case 'workers':return workersLab(cpuLabs.workers[index][0],controls)
    case 'scene':return sceneLab(cpuLabs.scene[index][0],controls)
    case 'water':return waterLab(cpuLabs.water[index][0],controls)
    case 'prepare':return prepareLab(cpuLabs.prepare[index][0],controls)
  }
}

export function CpuWorkshop({group,selected}:{group:CpuGroup,selected?:string}){
  const items=cpuLabs[group]
  const index=cpuLabIndex(group,selected)
  const [id,,,initial,choice]=items[index]
  const [settings,set]=useState<Record<string,{value:number,option:number}>>({})
  const {value,option}=settings[id]??{value:initial,option:choice}
  const change=(value:number,option:number)=>set(all=>({...all,[id]:{value,option}}))
  const step=buildStep(group,index,{
    value,option,
    slider:(label,min,max)=><Slider label={label} min={min} max={max} value={value} set={v=>change(v,option)}/>,
    choose:(label,options)=><Choices label={label} options={options} value={option} set={o=>change(value,o)}/>
  })
  const select=(i:number)=>{location.hash='cpu-render/'+group+'/'+items[i][0]}
  return <section className="card panel renderLab">
    <LessonSteps names={items.map(item=>item[1])} index={index} select={select} step={step} label="Вычисления на CPU"/>
    <p className="renderNote">Учебные данные по коду {id==='pose'||id==='subdivide'?'MGPU-Animations':id==='devices'?'Graphics и MGPU-DOF':id==='heap'||id==='barriers'?'Graphics':'MGPU-Voxels'} · 1b816f8. {group==='workers'&&'Время в опытах задано для сравнения.'}</p>
    <div className="renderPicks">{related[group].map(([label,path])=><a href={'#'+path} key={path}>{label}</a>)}</div>
  </section>
}
