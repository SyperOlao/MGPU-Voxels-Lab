import type {Step} from './traceSteps'
import {axes,lookup,maskString,materials,Point,Quad,uvAxes} from './volume'
import {faces,triangles} from './assembly'
import type {OutputQuad} from './greedyTrace'

// Order of the six faces in GeometryGenerator::CreateBox.
const directions=[[2,-1],[2,1],[1,1],[1,-1],[0,-1],[0,1]]
export function neighbours(cells:Uint8Array,p:Point,output:OutputQuad[]){
  return directions.map(([axis,sign],face)=>{
    const point:Point=[...p]
    point[axis]+=sign
    const [u,v]=uvAxes[axis]
    const visible=output.some(q=>q.axis===axis&&Math.sign(q.key)===sign&&q.u===p[u]&&q.v===p[v])
    return {face,axis,sign,point,visible,mat:lookup(cells,...point),name:(sign>0?'+':'−')+axes[axis]}
  })
}
export type Neighbour=ReturnType<typeof neighbours>[number]

function source(from:number,to:number,active:number[],title:string,text:string,values:string[]):Step {
  return {source:1,phase:active[0],from,to,active,title,text,values}
}

export function cullingStep(point:Point,sides:Neighbour[],idx:number,count:number){
  const n=sides[idx-1]
  if(idx===0)return source(120,154,[126,127,128,129,130,131],'Берём блок ('+point.join(', ')+')',
    'Пропускаем воздух. У твёрдого блока шесть граней. Для каждой проверим, есть ли за ней другой блок. Нажми «Шаг» или выбери сторону в таблице.',
    ['x = '+point[0],'y = '+point[1],'z = '+point[2]])
  if(!n){
    const kept=sides.filter(s=>s.visible).length
    return source(120,154,[149,150],'Проверили все шесть сторон блока',
      'В меше остаётся '+faces(kept)+' из шести. На этот блок нужно '+triangles(kept*2)+'. Выбери другой блок в 3D или перейди к Greedy, чтобы объединить открытые грани.',
      ['visible = '+kept,'hidden = '+(6-kept),'result = '+count])
  }
  const action=n.visible?'оставляем грань':'пропускаем грань'
  const note=n.visible?'Там воздух. Записываем четыре вершины и шесть индексов. Получаются два треугольника.':
    'Там твёрдый блок («'+materials[n.mat]+'»). Общая сторона скрыта внутри модели. Команда continue переходит к следующей стороне, буферы не меняются.'
  return source(120,154,n.visible?[138,139,140,141,142,143,145,146,147,148]:[135,136,137],
    'Сторона '+n.name+' — '+action,'Проверяем ячейку ('+n.point.join(', ')+'). '+note,
    ['face = '+n.face,'IsSolid = '+(!n.visible),'result = '+count])
}

export function binarySteps(q:Quad,index:number,rows:Record<number,Uint16Array>){
  const {axis,sign,mat,u,v,w,h,layer}=q
  const [U,V]=uvAxes[axis].map(i=>axes[i])
  const run=((1<<w)-1)<<u
  const visible=Uint16Array.from(rows[266],(r,i)=>r&~rows[277][i])
  const side=(sign>0?'+':'−')+axes[axis]
  const next=layer+sign
  const steps=[
    source(253,289,[258,259,260,261,262,263,264,265,266],'Отмечаем материал «'+materials[mat]+'»',
      'У каждого слоя своя сетка 16 × 16. Единица отмечает блок выбранного материала. В памяти одна строка сетки занимает 16 бит.',
      ['i = '+layer,'m = '+(mat-1),'axis = '+axes[axis]]),
    source(253,289,[272,273,274,275,276,277],'Проверяем соседний слой со стороны '+side,
      (next<0||next>=16?'За краем этого чанка воздух. ':'В соседнем слое подходит любой твёрдый материал. ')+'Единицы на схеме показывают, где сосед закрывает грань.',
      ['d = '+sign,'adjacent = '+next,'v = '+v]),
    source(253,289,[281,282,283,285],'Оставляем только открытые грани',
      'Берём маску материала и убираем позиции с твёрдым соседом. В оставшихся единицах можно рисовать грани. Строки с единицами передаём в MergeRows.',
      ['material = '+maskString(rows[266][v]),'blocked = '+maskString(rows[277][v])]),
    source(82,98,[84,85,87],'Ищем первую свободную единицу',
      'Пропускаем пустые строки и уже занятые участки. В строке v = '+v+' первый свободный бит находится при u = '+u+'. С него начнётся новый прямоугольник.',
      ['u = '+u,'v = '+v]),
    source(82,98,[88,89],'Растём в ширину по оси '+U,
      'Считаем единицы подряд до первого нуля или конца строки. Ширина равна '+w+'. Маска run фиксирует выбранные столбцы.',
      ['width = '+w,'run = '+maskString(run)]),
    source(82,98,[90,91,92,93,94],'Проверяем высоту по оси '+V,
      'Включаем следующую строку, пока в ней заняты все столбцы из run. Использованные биты стираем. Получился участок '+w+' × '+h+'.',
      ['width = '+w,'end − v = '+h]),
    source(82,98,[95],'Сохраняем прямоугольник №'+(index+1),
      'В список rectangles попадают координаты, размеры, направление и материал. На маске остались только свободные грани. Синий контур показывает записанную область.',
      ['slice = '+(layer+Number(sign>0)),'key = '+mat*sign,'rectangles = '+(index+1)]),
    source(292,298,[294,295,296,297],'Записываем геометрию в mesh',
      'После сбора всех прямоугольников AppendQuad обрабатывает их по порядку. На выбранном участке было '+faces(w*h)+'. Теперь его покрывают два треугольника с общей диагональю.',
      ['base = '+index*4,'vertices = '+(index+1)*4,'indices = '+(index+1)*6])
  ]
  // The height loop clears rows at line 92, before push_back at line 95.
  const masks=[rows[266],rows[277],visible,rows[89],rows[89],rows[95],rows[95],rows[95]]
  return steps.map((step,i)=>({step,mask:masks[i],w:i<3?0:i===3?1:w,h:i<5?1:h}))
}
