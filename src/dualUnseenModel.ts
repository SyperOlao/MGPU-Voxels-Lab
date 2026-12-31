import {strips} from './dualBalanceModel'
import {bestBoundary,denseWidth,measureStrips,readWork,timing} from './dualMovingModel'

export const turns=[4,8,12] as const
export type Turn=typeof turns[number]
export const phases=['Поворот','Прогноз CPU','Замер GPU','Поправка']

// Screen-space bounds after culling and projection, in panorama columns.
// The CPU knows these ranges before rendering, but not the final overdraw.
const objects=[
  {begin:9,end:11,geometry:2,foliage:0},
  {begin:strips,end:strips+denseWidth,geometry:2,foliage:1}
]
function objectEstimate(column:number){
  const visible=objects.filter(o=>o.begin<=column&&column<o.end)
  return visible.reduce((cost,o)=>cost+o.geometry+o.foliage,1)
}

// Only the simulated renderer can see the number of overlapping layers.
function rasterCosts(turn:number,layers:boolean){
  return Array.from({length:strips},(_,i)=>{
    const column=i+turn
    if(column===9||column===10)return 3
    if(column<strips||column>=strips+denseWidth)return 1
    return layers&&column>=strips+2?8:4
  })
}

const oldCosts=rasterCosts(0,false)
const oldFrame=measureStrips(oldCosts,bestBoundary(oldCosts,1),1)

export function predictTurn(turn:Turn){
  const old=readWork(oldFrame)
  const history=old.map((_,i)=>old[i+turn]??null)
  const sky=history.map(value=>value??1)
  const forecast=history.map((value,i)=>value??objectEstimate(i+turn))
  const first=bestBoundary(forecast,1)
  return {old,history,sky,forecast,expected:timing(forecast,first,1)}
}

export function unseenRun(turn:Turn,layers:boolean){
  const plan=predictTurn(turn)
  const actual=rasterCosts(turn,layers)
  const measured=measureStrips(actual,plan.expected.first,1)
  const observed=readWork(measured)
  const corrected=timing(actual,bestBoundary(observed,1),1)
  const baseline=timing(actual,bestBoundary(plan.sky,1),1)
  return {...plan,turn,layers,measured,observed,corrected,baseline}
}
export type UnseenRun=ReturnType<typeof unseenRun>
