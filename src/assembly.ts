import type {Quad,Volume,Camera} from './volume'

// A step replaces w × h separate squares by one quad. Unprocessed squares
// still contribute two triangles each to the intermediate view.
export function assemblyCounts(model:Volume) {
  const counts=[model.culling]
  for(const q of model.quads)counts.push(counts[counts.length-1]-q.w*q.h+1)
  return counts
}

export function assemblyStep(counts:number[],index:number) {
  const end=counts.length-1
  const final=index===end
  const before=final?0:index
  const after=final?end:index+1
  return {final,before,after,from:counts[before],to:counts[after]}
}

// Isolation shows just the faces on the selected layer pointing the same way.
export function sliceCounts(quads:Quad[],index:number) {
  const active=quads[index]
  let from=0
  for(const [i,q] of quads.entries()){
    if(q.axis===active.axis&&q.sign===active.sign&&q.layer===active.layer)
      from+=i<index?1:q.w*q.h
  }
  return {from,to:from-active.w*active.h+1}
}

export function assemblyCamera(q?:Quad):Camera {
  if(!q)return {a:.72,b:.55,z:1}
  if(q.axis===0)return {a:q.sign*1.03,b:.46,z:1}
  if(q.axis===1)return {a:.65,b:q.sign*.86,z:1}
  return {a:q.sign>0?.56:Math.PI-.56,b:.46,z:1}
}

const plurals=new Intl.PluralRules('ru')
export function withUnit(n:number,one:string,few:string,many:string){
  const form=plurals.select(n)
  return n.toLocaleString('ru-RU')+' '+(form==='one'?one:form==='few'?few:many)
}
export const faces=(n:number)=>withUnit(n,'грань','грани','граней')
export const rectangles=(n:number)=>withUnit(n,'прямоугольник','прямоугольника','прямоугольников')
export const triangles=(n:number)=>withUnit(n,'треугольник','треугольника','треугольников')
