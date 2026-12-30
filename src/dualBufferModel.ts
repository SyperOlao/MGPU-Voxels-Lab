import {bufferFrame,columns,type Surface} from './bufferModel'

export type Layout={mode:'objects',sendDepth:boolean}|{mode:'screen',share:number}
export const carriesDepth=(layout:Layout)=>layout.mode==='objects'&&layout.sendDepth

// For screen slices the two final output rectangles never overlap. For
// objects, alpha 0 marks an empty pixel on the otherwise full-size plane.
export function exchange(layout:Layout,behind:boolean){
  const scene=bufferFrame(behind,0)
  const cut=layout.mode==='screen'?Math.round(columns*layout.share/100):null
  const first=scene.map(({cube,visible},i)=>({visible:cut===null?cube:i%columns<cut?visible:null}))
  const second=scene.map(({base,visible},i)=>({visible:cut===null?base:i%columns>=cut?visible:null}))
  const sendDepth=carriesDepth(layout)
  const result=scene.map((reference,i)=>{
    const a=first[i].visible,b=second[i].visible
    // Ignoring depth deliberately demonstrates the "paste GPU 1 on top" error.
    const useFirst=a!==null&&(!b||!sendDepth||a.depth<b.depth)
    const visible=useFirst?a:b!
    return {visible,gpu:useFirst?1:2,wrong:visible!==reference.visible}
  })
  const errors=result.filter(p=>p.wrong).length
  return {first,second,result,errors,cut,sendDepth}
}
export type Exchange=ReturnType<typeof exchange>

export function rgba(point:Surface|null){
  if(!point)return [0,0,0,0]
  const rgb=parseInt(point.color.slice(1),16)
  return [rgb>>16,(rgb>>8)&255,rgb&255,255]
}

export function transferSize(layout:Layout,width:number,height:number){
  const sentWidth=layout.mode==='screen'?Math.round(width*layout.share/100):width
  const color=sentWidth*height*4
  const depth=carriesDepth(layout)?color:0
  return {sentWidth,color,depth,total:color+depth}
}

export function transferSteps(sendDepth:boolean){
  return ['Рисуем','Цвет',...(sendDepth?['Глубина']:[]),'Сигнал','Сборка','Показ']
}

export function transferState(sendDepth:boolean,step:number){
  const signal=sendDepth?3:2
  const colorReady=step>=1,depthReady=sendDepth&&step>=2
  const ready=colorReady&&(!sendDepth||depthReady)&&step>=signal
  const merged=ready&&step>=signal+1
  return {colorReady,depthReady,ready,merged,shown:merged&&step>=signal+2}
}
