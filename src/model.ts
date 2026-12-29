export function nodeHeight(ix:number,iz:number,seed:number){
 let h=seed^Math.imul(ix,0x9e3779b9)^Math.imul(iz,0x85ebca6b)
 h=Math.imul(h^(h>>>16),0x7feb352d)
 h=Math.imul(h^(h>>>15),0x846ca68b)
 return 3+((h^(h>>>16))>>>0)%11
}
export function height(x:number,z:number,seed:number){
 let i=Math.floor(x/10),j=Math.floor(z/10),u=x-i*10,v=z-j*10
 let row=(k:number)=>nodeHeight(i,k,seed)*(10-u)+nodeHeight(i+1,k,seed)*u
 return Math.floor((row(j)*(10-v)+row(j+1)*v+50)/100)
}
export const range=(n:number)=>Array.from({length:n},(_,i)=>i)
export function greedy(input:number[][]){
 const mask=input.map(row=>row.slice()),out=[]
 for(let y=0;y<mask.length;y++)for(let x=0;x<mask[y].length;x++){
  const d=mask[y][x];if(!d)continue
  let w=1,h=1
  while(mask[y][x+w]===d)w++
  while(mask[y+h]?.slice(x,x+w).every(t=>t===d))h++
  for(let j=0;j<h;j++)mask[y+j].fill(0,x,x+w)
  out.push({x,y,w,h,d})
 }
 return out
}
export function trace(m:number[][],slope:number){
 let x=0,y=4,tx=.5,ty=slope?.5/Math.abs(slope):Infinity,prev=-1
 let path=[]
 while(x>=0&&y>=0&&x<m[0].length&&y<m.length){
  path.push({x,y,tx,ty,prev,hit:!!m[y][x]})
  if(m[y][x])break
  let t=Math.min(tx,ty),dx=tx<=t+1e-12,dy=ty<=t+1e-12
  prev=dx&&dy?-1:y*m[0].length+x
  if(dx){x++;tx++}if(dy){y+=Math.sign(slope);ty+=1/Math.abs(slope)}
 }
 return path
}
