// Cross-section of TestWaterFlow at Z=8. Only the two bottom cells
// communicate. The other three sides are solid at Y=1.
export const fullWater=32
export function basin(step:number,volume=fullWater){
  let y=4,left=volume,right=0
  for(let i=1;i<=step;i++){
    if(i===5)continue // UpdateWater(..., publishing=true)
    if(y>1){y--;continue}
    if(i<5)continue // closed gate
    while(right<left-1){
      left--
      right++
    }
  }
  return {left,right,y,closed:step<5}
}
