import {mix,saturate} from './shadingModel'

// Per-effect experiments use a single sample, ray or work group. These are
// independent inputs, not recorded timings or a simulation of a whole D3D frame.
export const effects=[
  {id:'shadow',name:'Карта теней',project:'ShadowMap',slider:'Глубина × 100',max:100,start:50,
    job:'Глубина со стороны света',send:'',back:'Карта теней',finish:'Освещение сцены'},
  {id:'ssao',name:'SSAO',project:'SSAO',slider:'Перекрыто проб',max:14,start:4,
    job:'Пробы SSAO и фильтр',send:'Глубина и нормали',back:'Карта AO',finish:'Фоновое освещение'},
  {id:'hbao',name:'Горизонт HBAO',project:'SSAO',slider:'Высота уступа × 10',max:50,start:24,
    job:'Поиск горизонта',send:'Глубина',back:'Карта AO',finish:'Фоновое освещение'},
  {id:'gtao',name:'XeGTAO',project:'SSAO',slider:'Скачок глубины × 100',max:150,start:60,
    job:'Пирамида Z, AO и подавление шума',send:'Глубина и нормали',back:'Карта AO',finish:'Фоновое освещение'},
  {id:'cube',name:'Кубическая карта',project:'CubeMap',slider:'Поворот, °',max:359,start:70,
    job:'Шесть видов из центра пробы',send:'',back:'Цвет граней куба',finish:'Выборка по отражённому лучу'},
  {id:'ssr',name:'Отражения SSR',project:'SSR',slider:'Толщина × 100',max:100,start:30,
    job:'Поиск отражения на экране',send:'Цвет, глубина и нормали',back:'Цвет с отражением',finish:'Вывод в окно'},
  {id:'motion',name:'Размытие движения',project:'MBlur',slider:'Длина движения, пикс.',max:24,start:9,
    job:'Скорость, TileMax и NeighbourMax',send:'Глубина',back:'Векторы по плиткам',finish:'Размытие вдоль движения'},
  {id:'dof',name:'Глубина резкости',project:'DOF',slider:'Фокус, м',max:30,start:12,
    job:'Поиск дыр, PatchMatch и фильтр',send:'Цвет и глубина R16',back:'Заполненный цвет и веса',finish:'Gather и композиция'},
  {id:'ui',name:'Интерфейс',project:'IMGUI',slider:'Альфа текстуры, %',max:100,start:45,
    job:'Отрисовка слоя UI',send:'',back:'Текстура интерфейса',finish:'Смешивание с фоном'},
  {id:'noise',name:'Шум облаков',project:'Noise',slider:'Октавы fBm',min:1,max:7,start:7,
    job:'Процедурный шум облаков',send:'',back:'Текстура облаков',finish:'Наложение на небо'},
  {id:'air',name:'Атмосфера',project:'Atmosphere',slider:'Оптическая толщина × 10',max:40,start:9,
    job:'Таблицы рассеяния и проход по лучу',send:'Цвет рельефа и глубина',back:'Цвет луча и таблица пропускания',finish:'Обработка цвета'},
  {id:'particle',name:'Частицы',project:'Particles',slider:'Шаг времени, мс',max:500,start:200,
    job:'Рождение, движение и удаление',send:'',back:'Пул, живые и свободные индексы',finish:'Рисование живых частиц'},
  {id:'fluid',name:'Жидкость SPH',project:'FluidSimulation',slider:'Радиус × 10',min:1,max:30,start:14,
    job:'Поиск соседей и шаг симуляции',send:'',back:'Позиции и скорости',finish:'Рисование частиц жидкости'},
  {id:'grass',name:'Трава и ветер',project:'Grass',slider:'Расстояние',max:1500,start:220,
    job:'Отсечение, ветер и генерация вершин',send:'',back:'Буфер вершин и счётчик',finish:'Нормали и цвет травы'},
  {id:'bones',name:'Анимация',project:'Animations',slider:'Скорость вращения, рад/с',max:12,start:6,
    job:'Смещение вершин от движения костей',send:'',back:'Общий буфер смещений',finish:'Скиннинг и рисование'},
  {id:'split',name:'Область экрана',project:'SFR',slider:'Левая часть, %',min:5,max:95,start:50,
    job:'Правая часть кадра',send:'Цвет левой области',back:'',finish:'Сборка и вывод в окно'}
] as const
export type Effect=typeof effects[number]
export type EffectId=Effect['id']
export function effectFor(dual:boolean,selected?:string){
  return effects.find(e=>e.id===selected)??effects[dual?5:0]
}
// GCrossAdapterResource, one RGBA8 subresource with the default alignments.
export function sharedFootprint(width:number,height:number){
  const row=width*4,pitch=Math.ceil(row/256)*256
  const bytes=pitch*height,heap=Math.ceil(bytes/65536)*65536
  return {row,pitch,bytes,heap,padding:heap-row*height}
}
export const variants:Partial<Record<EffectId,[string,string]>>={
  cube:['Все грани','По одной грани'],ssr:['Вывод на GPU 1','Вывод на GPU 2'],
  noise:['4096 × 4096','512 × 512'],air:['Рельеф на GPU 1','Рельеф на GPU 2'],
  grass:['Штиль','Сильный ветер'],split:['MGPU-SFR','MGPU-SimpleSample']
}

export function routing(effect:Effect,dual:boolean,variant:boolean){
  const {id,job,finish}=effect
  const screen=id==='split'||id==='ssr'&&variant
  const terrain=id==='air'&&variant
  const send=dual&&!terrain?effect.send:''
  const back=dual&&!screen?(terrain?'Цвет луча':variant&&id==='cube'?'Цвет одной грани':effect.back):''
  return {send,back,processor:dual?2:1,display:dual&&screen?2:1,
    job:id==='split'&&!dual?'Вся сцена':terrain?'Рельеф, атмосфера и проход по лучу':id==='cube'&&variant?'Одна грань пробы':job,
    finish:id==='split'&&!dual?'Вывод в окно':finish}
}

// HorizonOcclusion, a single direction with a flat starting tangent.
export function horizon(heights:number[],radius:number){
  let high=Math.tan(Math.PI/6)
  return heights.map((z,i)=>{
    const x=i+1,d2=x*x+z*z,t=z/x
    if(d2>=radius*radius||t<=high)return 0
    const sin=(u:number)=>u/Math.sqrt(1+u*u)
    const result=(1-d2/(radius*radius))*(sin(t)-sin(high))
    high=t
    return result
  })
}
// DepthMIPFilter for effective radius 1, falloff range 0.5.
export function depthMip(depth:number[]){
  const far=Math.max(...depth)
  const weights=depth.map(d=>saturate(2-2*(far-d)))
  return {weights,depth:depth.reduce((s,d,i)=>s+d*weights[i],0)/weights.reduce((a,b)=>a+b,0)}
}
// Orthographic slice of FindSsrHit. The screen ends at d=8, the wall has view Z=5.75.
export function screenRay(thickness:number){
  const wall=5.75
  const trace:number[]=[]
  for(let d=1;d<=8;d++){
    const z=2+d
    trace.push(z)
    if(z<wall||z-wall>thickness)continue
    let low=d-1,high=d
    for(let i=0;i<5;i++){
      const mid=(low+high)/2
      if(2+mid>=wall)high=mid
      else low=mid
    }
    return {trace,hit:high}
  }
  return {trace,hit:null}
}
export function circleOfConfusion(z:number,focus:number,range:number,max:number){
  return saturate(Math.abs(z-focus)/Math.max(range,.0001))*max
}
export function tileMotion(vertical:number){
  // The centre tile moves along +Y. A neighbor moves 16 pixels along +X.
  const longest=Math.max(vertical,16)
  const f=(vertical/longest)**2
  return {x:vertical>=16?0:mix(16,0,f>.01?f:0),y:f>.01?longest*f:0}
}
export function grassLod(distance:number,gust:boolean){
  const level=distance<=300?0:distance<=900?1:2
  const blades=[4,2,1][level],segments=level===0?(gust?6:4):1
  return {level,blades,segments,vertices:blades*segments*6}
}
export function particleStep(dt:number){
  const life=.35-dt
  if(life<=0)return null
  const velocity=2-10*dt
  return {life,velocity,y:1+velocity*dt,frame:Math.floor((1-life/.5)*8)}
}
export function densityAt(distances:number[],radius:number){
  // Show unnormalised kernel sums so the effect of a neighbour can be isolated.
  const weights=distances.map(d=>Math.max(0,radius-d)**2)
  const density=weights.reduce((x,y)=>x+y,0)
  return {weights,density,pressure:(density-3)*2}
}
export function boneOffset(omega:number,distance:number){
  const angle=-.05*omega*distance
  return {x:distance*(Math.cos(angle)-1),y:distance*Math.sin(angle)}
}

// CloudsNoiseCS: 2D simplex noise and the base fBm term.
const frac=(x:number)=>x-Math.floor(x)
export function noise(x:number,y:number){
  const k=.366025404,g=.211324865
  const i=Math.floor(x+(x+y)*k),j=Math.floor(y+(x+y)*k)
  const a=x-i+(i+j)*g,b=y-j+(i+j)*g
  function corner(u:number,v:number){
    const dx=a-u+(u+v)*g,dy=b-v+(u+v)*g
    const hash=(f:number,h:number)=>-1+2*frac(Math.sin((i+u)*f+(j+v)*h)*43758.5453123)
    const w=Math.max(.5-dx*dx-dy*dy,0)
    return 70*w**4*(dx*hash(127.1,311.7)+dy*hash(269.5,183.3))
  }
  return corner(0,0)+(a>b?corner(1,0):corner(0,1))+corner(1,1)
}
export function cloud(x:number,y:number,octaves:number){
  let total=0,amplitude=.1
  for(let i=0;i<octaves;i++){
    total+=noise(x,y)*amplitude
    const old=x
    x=1.6*x+1.2*y
    y=-1.2*old+1.6*y
    amplitude*=.4
  }
  return total
}
