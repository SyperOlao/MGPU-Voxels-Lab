import React,{useEffect,useState} from 'react'
import {Play,Pause,StepForward,StepBack,RotateCcw} from 'lucide-react'
import {Scene} from './scene'
import {greedy,range,trace,nodeHeight,height} from './model'
type Props={seed:number,setSeed:(n:number)=>void}
function usePlayback(end:number,initial=0){
 const [step,go]=useState(initial),[playing,start]=useState(false)
 const index=Math.min(end,step)
 function jump(i:number){start(false);go(Math.max(0,Math.min(end,i)))}
 useEffect(()=>{
  if(!playing)return
  if(step>=end){start(false);return}
  const tick=setTimeout(()=>go(step+1),650)
  return ()=>clearTimeout(tick)
 },[step,playing,end])
 const controls=<div className="transport"><button className="icon" title="В начало" aria-label="В начало" onClick={()=>jump(0)}><RotateCcw/></button><button className="icon" title="Назад" aria-label="Назад" disabled={!index} onClick={()=>jump(index-1)}><StepBack/></button><button className="primary" aria-label={playing?'Пауза':'Запуск'} disabled={!end} onClick={()=>{if(index===end)go(0);start(!playing)}}>{playing?<Pause size={17}/>:<Play size={17}/>}</button><button className="icon" aria-label="Шаг" title="Шаг" disabled={index>=end} onClick={()=>jump(index+1)}><StepForward/></button><input type="range" min={0} max={end} aria-label="Шаг алгоритма" value={index} onChange={e=>jump(+e.target.value)}/><b>{index} / {end}</b></div>
 return {index,jump,controls}
}
function Slider({name,min,max,value,change}:{name:string,min:number,max:number,value:number,change:(v:number)=>void}){
 return <label className="slider"><span>{name}</span><input aria-label={name} type="range" min={min} max={max} value={value} onChange={e=>change(+e.target.value)}/><b>{value}</b></label>
}
const data=(name:string,value:React.ReactNode)=><div className="field"><span>{name}</span><b>{value}</b></div>
function buildMask(k:number){
 const rows=['111100022200','111101122200','111101122200','000001100000','222221111111','222221111111','022200001111','022201100000']
 return rows.map((row,y)=>row.split('').map((ch,x)=>k===1?1:k===2?(x+y)%2:k===3?0:ch==='2'?-1:+ch))
}
function Greedy(){
 const [grid,set]=useState(()=>buildMask(0)),[pattern,choose]=useState(0)
 const rects=greedy(grid),count=grid.flat().filter(Boolean).length
 const {index,jump,controls}=usePlayback(rects.length,2),quad=rects[index-1],left=count-rects.slice(0,index).reduce((a,r)=>a+r.w*r.h,0)
 const modify=(y:number,x:number)=>{choose(-1);jump(0);set(grid.map((row,j)=>row.map((v,i)=>x===i&&y===j?v===1?-1:v===-1?0:1:v)))}
 return <div className="card panel"><div className="tabs">{['Пример','Сплошная','Шахматная','Очистить'].map((l,i)=><button key={i} className={pattern===i?'on':''} onClick={()=>{set(buildMask(i));choose(i);jump(0)}}>{l}</button>)}</div>
 <div className="lab"><div><div className="board mask">{grid.map((row,y)=>row.map((v,x)=><button aria-label={'Грань '+x+', '+y+' = '+v} key={y*12+x} onClick={()=>modify(y,x)} className={v>0?'pos':v<0?'neg':''}>{v>0?'+':v<0?'−':''}</button>))}
 {rects.slice(0,index).map((q,i)=><div key={i} className={'rect '+(q.d<0?'orange ':'')+(i===index-1?'last':'')} style={{top:q.y*12.5+'%',left:q.x/12*100+'%',width:q.w/12*100+'%',height:q.h*12.5+'%'}}>{q.w*q.h>1?q.w+'×'+q.h:''}</div>)}</div>{controls}</div>
 <div className="readout"><h2>Срез маски</h2><p>Нажми на ячейку, чтобы сменить нормаль или убрать грань. Синий означает +1, оранжевый −1.</p>
 {data('Граней до объединения',count)}{data('Прямоугольников',index)}{data('Осталось граней',left)}{data('Треугольников сейчас',2*(left+index))}
 <code className="cmd">{quad?'AppendQuad(u='+quad.x+', v='+quad.y+', w='+quad.w+', h='+quad.h+', dir='+quad.d+')':count?'Поиск первой ненулевой ячейки':'Маска пуста'}</code>
 <p>{index===rects.length&&count>0?'Сокращение числа треугольников на '+Math.round((1-index/count)*100)+'%.':'Каждый шаг расширяет одну область по ширине и высоте и удаляет её из маски.'}</p></div></div></div>
}
function Chunks(){
 const [x,setX]=useState(-1),[z,setZ]=useState(0),[y,setY]=useState(5)
 const cx=Math.floor(x/16),cz=Math.floor(z/16),lx=x-16*cx,lz=z-16*cz
 const list=[[cx,cz]]
 if(x===-1||x===0)list.push([-1-cx,cz])
 if(z===-1||z===0)list.push([cx,-1-cz])
 const {index,jump,controls}=usePlayback(list.length)
 const update=(f:(n:number)=>void)=>(n:number)=>{jump(0);f(n)}
 return <div className="card panel"><div className="lab chunks"><div><div className="chunkgrid">{range(4).map(n=>{
 const a=n%2-1,b=Math.floor(n/2)-1,i=list.findIndex(([u,v])=>a===u&&b===v)
 return <div key={n} className={'zone '+(i<0?'':i<index?'clean':i===0?'target':'dirty')}><strong>{a}, 0, {b}</strong>{range(256).map(k=>{
 const px=a*16+k%16,pz=b*16+Math.floor(k/16)
 return <button key={k} aria-label={'X '+px+' Z '+pz} title={px+', '+y+', '+pz} className={px===x&&pz===z?'picked':''} onClick={()=>{jump(0);setX(px);setZ(pz)}}/>})}</div>
 })}</div>{controls}</div>
 <div className="readout"><h2>SetBlock · срез XZ</h2><Slider name="X" min={-16} max={15} value={x} change={update(setX)}/><Slider name="Y" min={0} max={15} value={y} change={update(setY)}/><Slider name="Z" min={-16} max={15} value={z} change={update(setZ)}/>
 {data('Чанк',[cx,0,cz].join(', '))}{data('Локальная ячейка',[lx,y,lz].join(', '))}{data('Чанков в очереди',list.length-index)}
 <code className="cmd">{list.slice(index).map(([a,b])=>'('+a+', 0, '+b+')').join(' · ')||'Очередь пуста'}</code>
 <p>Синий чанк содержит изменённый блок. Оранжевым отмечены соседи по грани. Каждый шаг моделирует передачу одного чанка в очередь заданий CPU. Зелёный означает, что задание назначено. По Y в этом мире только один слой.</p></div></div></div>
}
function Terrain({seed,setSeed}:Props){
 const [x,X]=useState(-3),[z,Z]=useState(6)
 const i=Math.floor(x/10),j=Math.floor(z/10),u=x-i*10,v=z-j*10
 const nodes=range(4).map(k=>nodeHeight(i+k%2,j+Math.floor(k/2),seed))
 const row0=(nodes[0]*(10-u)+nodes[1]*u)/10,row1=(nodes[2]*(10-u)+nodes[3]*u)/10
 const {index,jump,controls}=usePlayback(3,3)
 return <><Scene seed={seed} setSeed={n=>{setSeed(n);jump(0)}}/><section className="card panel"><div className="lab"><div>
 <div className="surface" style={{background:'linear-gradient(140deg, #d6ecff, #bcecdf)'}}>
 {range(100).map(k=>{const a=i*10+k%10,b=j*10+Math.floor(k/10),h=height(a,b,seed);return <button key={k} style={{background:'hsl('+(206-(h-3)*6)+' 63% '+(94-(h-3)*4)+'%)'}} title={'X '+a+', Z '+b} disabled={a< -16||a>15||b< -16||b>15} className={a===x&&b===z?'picked':''} onClick={()=>{X(a);Z(b);jump(0)}}>{h}</button>})}
 {nodes.map((h,k)=><strong key={k} style={{left:k%2*100+'%',top:Math.floor(k/2)*100+'%'}}>{h}</strong>)}</div>{controls}</div>
 <div className="readout"><h2>{['Высоты четырёх узлов','Интерполяция по X','Интерполяция по Z','Заполнение столбца'][index]}</h2><Slider name="X" min={-16} max={15} value={x} change={X}/><Slider name="Z" min={-16} max={15} value={z} change={Z}/>
 {data('Смещение (u, v)',u+', '+v)}{data('Высоты рядов',index>=1?row0+' и '+row1:'—')}{data('До округления',index>=2?((row0*(10-v)+row1*v)/10).toFixed(2):'—')}{data('Height',index>=3?height(x,z,seed):'—')}
 <code className="cmd">{['NodeHeight(ix, iz, '+seed+')','row = (h₀ × '+(10-u)+' + h₁ × '+u+') / 10','h = ('+row0+' × '+(10-v)+' + '+row1+' × '+v+') / 10','0 ≤ y < '+height(x,z,seed)][index]}</code><p>Карта показывает ячейки между узлами с шагом 10. Серые числа находятся за границей мира. Выбери столбец и пройди расчёт по шагам.</p></div></div></section></>
}
function rayMap(){return range(9).map((y)=>range(14).map(x=>+(x===10&&y>=1&&y<=6||x===6&&y>5||y===0&&x>3&&x<8||y===7&&x>=9||x===3&&y===2)))}
function Ray(){
 const [slope,setSlope]=useState(-20),[grid,set]=useState(rayMap)
 const path=trace(grid,slope/100),{index,jump,controls}=usePlayback(path.length-1,4),cur=path[index],last=path[path.length-1]
 const mutate=(x:number,y:number)=>{set(grid.map((r,j)=>r.map((v,i)=>i===x&&j===y?1-v:v)));jump(0)}
 const t=Math.min(cur.tx,cur.ty),position=(n:number)=>[n%14,Math.floor(n/14)].join(', ')
 return <div className="card panel"><div className="lab"><div><div className="board ray">
 {grid.map((row,y)=>row.map((v,x)=>{const a=path.findIndex(p=>p.x===x&&p.y===y)
 return <button key={y*14+x} aria-label={'Блок '+x+', '+y} onClick={()=>mutate(x,y)} className={a===index&&cur.hit?'hit':v?'solid':a>=0&&a<=index?'track':''}>{a>=0&&a<=index?a+1:''}</button>}))}
 <svg viewBox="0 0 140 90"><line x1="5" y1="45" x2={5+10*t} y2={45+slope/10*t} stroke="#ee7b26" strokeWidth="1.1"/><circle cx="5" cy="45" r="2" fill="#ee7b26"/></svg>
 </div>{controls}<div className="flex"><button className="secondary" onClick={()=>{set(rayMap());setSlope(-20);jump(0)}}>Сбросить</button><button className="secondary" onClick={()=>jump(path.length-1)}>До конца</button></div></div>
 <div className="readout"><h2>TraceGrid · DDA</h2><Slider name="ΔZ / ΔX, %" min={-100} max={100} value={slope} change={s=>{setSlope(s);jump(0)}}/>
 {data('Ячейка X, Z',cur.x+', '+cur.y)}{data('nextX / nextZ',cur.tx.toFixed(2)+' / '+(isFinite(cur.ty)?cur.ty.toFixed(2):'∞'))}{data('Состояние',cur.hit?'Попадание':cur===last?'Выход из мира':'Воздух')}{data('placement',cur.hit&&cur.prev>=0?position(cur.prev):'—')}
 <p>Нажимай на клетки, чтобы добавлять и удалять блоки. Тёмные блоки твёрдые. Оранжевый луч проходит через пустые ячейки до первого попадания.</p>
 {cur.hit&&<div className="flex"><button className="secondary" onClick={()=>mutate(cur.x,cur.y)}>Убрать блок</button><button className="secondary" disabled={cur.prev<0} onClick={()=>mutate(cur.prev%14,Math.floor(cur.prev/14))}>Поставить</button></div>}</div></div></div>
}
function Render(props:Props){
 const {index,jump,controls}=usePlayback(3)
 return <><div className="card panel"><div className="flow passes">{['Тени','Нормали и SSAO','Основной проход','Вывод'].map((name,i)=><button key={i} className={index===i?'on':''} onClick={()=>jump(i)}>{name}<small>{['RecordShadow','RecordNormals + SSAO','RecordMain','RecordOutput'][i]}</small></button>)}</div>{controls}<p>{['Карта глубины для источника света. В модели оттенок показывает относительную глубину видимых граней.','Цвет кодирует ориентацию поверхности. Затемнение у соседних блоков иллюстрирует окклюзию.','Цвет, тени и материалы собираются в промежуточную текстуру. Проверь видимость слоя Opaque и режим сетки.','Полноэкранный quad выводит текстуру на back buffer. После перехода в PRESENT композиция должна совпадать с основным проходом.'][index]}</p></div><Scene {...props} pass={index}/><p className="caption">Упрощённая модель проходов на Canvas. Значения буферов и длительность кадра с GPU не считываются.</p></>
}
export function Lab({page,...props}:Props&{page:number}){
 return page===5?<Greedy/>:page===6?<Chunks/>:page===7?<Terrain {...props}/>:page===8?<Ray/>:<Render {...props}/>
}
