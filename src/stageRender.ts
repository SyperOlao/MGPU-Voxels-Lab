import {Camera,Point,uvAxes} from './volume'
import {tileSize} from './stageRunner'
import {StageMesh,StageFace} from './stageMesh'

export type Orbit=Camera & {panX:number,panY:number}
const dot=(a:Point,b:Point)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const regions=[[99,164,244],[149,137,233],[58,196,169],[236,175,84],[100,205,225],[242,139,112],[110,200,119]]
export const regionColor=(chunk:number)=>regions[(chunk*3)%regions.length]

// Keep framing and the native water sort identical on both rendering paths.
export function stageProjection(mesh:StageMesh,cam:Orbit,w:number,h:number,fit:boolean){
  const {world,low,top,front,faces}=mesh
  const {left,right,back}=world
  const co=Math.cos(cam.a),si=Math.sin(cam.a),p=Math.cos(cam.b),up=Math.sin(cam.b)
  const X:Point=[co,0,-si],Y:Point=[si*up,-p,co*up],D:Point=[si*p,up,co*p]
  const center:Point=[(left+right)/2,(low+top)/2,(back+front)/2]
  const extent:Point=[right-left+1,top-low+1,front-back+1]
  const span=(v:Point)=>Math.abs(v[0])*extent[0]+Math.abs(v[1])*extent[1]+Math.abs(v[2])*extent[2]
  let midY=dot(center,Y),height=span(Y)
  if(fit&&faces.length){
    let min=Infinity,max=-Infinity
    for(const f of faces){
      const y=dot(f.p,Y)
      min=Math.min(min,y)
      max=Math.max(max,y)
    }
    midY=(min+max)/2
    height=max-min+2
  }
  const scale=cam.z*Math.min((fit?.91:.87)*w/span(X),(fit?.89:.82)*h/height)
  const cx=w*(.5+cam.panX)-scale*dot(center,X),cy=h*(.5+cam.panY)-scale*midY
  const edge=Math.min(.14,.55/scale)
  const project=(point:Point):[number,number]=>[cx+scale*dot(point,X),cy+scale*dot(point,Y)]
  return {X,Y,D,scale,cx,cy,edge,project,centerDepth:dot(center,D),depthSpan:span(D)}
}

type Projection=ReturnType<typeof stageProjection>
type Passes={accept:(face:StageFace)=>boolean,deferWater:boolean}

// For a GPU frame only the clicked pixel needs a CPU depth/owner buffer.
// Translate the original projection without refitting it to the 1x1 target.
export function pickStagePixel(mesh:StageMesh,view:Projection,x:number,y:number){
  const pixel={...view,cx:view.cx-Math.floor(x),cy:view.cy-Math.floor(y)}
  return rasterize(mesh,pixel,0,1,1,new Uint8ClampedArray(4),new Float32Array(1),new Int32Array(1)).pick(0,0)
}

// Rain only needs to know which side of the terrain a particle is on.
// Sample depth at a bounded resolution without reading WebGL back to JS.
export function weatherFrame(mesh:StageMesh,view:Projection,w:number,h:number,previous?:Float32Array){
  const step=Math.max(1,Math.ceil(Math.sqrt(w*h/160000)))
  const width=Math.ceil(w/step),height=Math.ceil(h/step)
  const depth=previous?.length===width*height?previous:new Float32Array(width*height)
  const small={...view,scale:view.scale/step,cx:view.cx/step,cy:view.cy/step}
  const {exposed}=rasterize(mesh,small,0,width,height,null,depth,null)
  return {depth,project:view.project,scale:view.scale,exposed:(p:Point,x:number,y:number)=>
    exposed(p,x/step,y/step)}
}

// The software path also supplies depth and picking for the interactive lessons.
export function renderStage(mesh:StageMesh,cam:Orbit,mode:number,w:number,h:number,pixels:Uint8ClampedArray,
                            depth=new Float32Array(w*h),owner=new Int32Array(w*h),fit=false,passes?:Passes){
  return rasterize(mesh,stageProjection(mesh,cam,w,h,fit),mode,w,h,pixels,depth,owner,passes)
}

function rasterize(mesh:StageMesh,view:Projection,mode:number,w:number,h:number,pixels:Uint8ClampedArray|null,
                   depth:Float32Array,owner:Int32Array|null,passes?:Passes){
  const {faces,liquid,world:{atlas}}=mesh
  const {X,Y,D,scale,cx,cy,edge,project}=view
  pixels?.fill(0)
  depth.fill(-Infinity)
  owner?.fill(-1)
  // The inverse of the projected unit square is common to all parallel faces.
  const transforms=uvAxes.map(([u,v])=>{
    const det=(X[u]*Y[v]-X[v]*Y[u])*scale
    return {
      dx:scale*.5*(Math.abs(X[u])+Math.abs(X[v])),dy:scale*.5*(Math.abs(Y[u])+Math.abs(Y[v])),
      ux:Y[v]/det,uy:-X[v]/det,vx:-Y[u]/det,vy:X[u]/det,du:D[u],dv:D[v]
    }
  })
  function draw(f:StageFace,index:number){
    const {p,axis,sign,id,light}=f
    if(sign*D[axis]<.00001)return
    const {dx,dy,ux,uy,vx,vy,du,dv}=transforms[axis]
    const sx=cx+scale*(dot(p,X)+X[axis]*sign*.5),sy=cy+scale*(dot(p,Y)+Y[axis]*sign*.5)
    const startX=Math.max(0,Math.floor(sx-dx)),endX=Math.min(w,Math.ceil(sx+dx))
    const startY=Math.max(0,Math.floor(sy-dy)),endY=Math.min(h,Math.ceil(sy+dy))
    if(startX>=endX||startY>=endY)return
    const base=dot(p,D)+D[axis]*sign*.5
    const tile=f.layer*4*tileSize*tileSize,color=regionColor(f.chunk)
    for(let y=startY;y<endY;y++){
      let a=.5+uy*(y+.5-sy)+ux*(startX+.5-sx)
      let b=.5+vy*(y+.5-sy)+vx*(startX+.5-sx)
      for(let x=startX;x<endX;x++,a+=ux,b+=vx){
        if(a<0||b<0||a>=1||b>=1)continue
        const i=y*w+x,d=base+(a-.5)*du+(b-.5)*dv
        if(d<=depth[i])continue
        const t=tile+4*((a*tileSize|0)+tileSize*(tileSize-1-(b*tileSize|0)))
        const alpha=atlas[t+3]
        if(!alpha)continue
        if(!pixels||!owner){depth[i]=d;continue}
        const shade=mode===1&&(a<edge||b<edge||a>1-edge||b>1-edge)?light*.54:light
        const r=(f.highlight?225+atlas[t]*.16:mode===2?color[0]:atlas[t])*shade
        const g=(f.highlight?138+atlas[t+1]*.2:mode===2?color[1]:atlas[t+1])*shade
        const blue=(f.highlight?29+atlas[t+2]*.14:mode===2?color[2]:atlas[t+2])*shade
        const j=i*4
        if(id===9&&mode!==2){
          const mix=alpha/255
          const behind=pixels[j+3]/255*(1-mix),opacity=mix+behind
          pixels[j]=(r*mix+pixels[j]*behind)/opacity
          pixels[j+1]=(g*mix+pixels[j+1]*behind)/opacity
          pixels[j+2]=(blue*mix+pixels[j+2]*behind)/opacity
          pixels[j+3]=255*opacity
        }else{
          pixels[j]=r;pixels[j+1]=g;pixels[j+2]=blue;pixels[j+3]=255
        }
        depth[i]=d
        owner[i]=index
      }
    }
  }
  // Solid pass, leaf mask, then native WaterDraw order from back to front.
  // Both devices fit the full mesh, then filter only the opaque/cutout draws.
  for(let i=0;i<faces.length;i++)
    if(faces[i].id!==7&&faces[i].id!==9&&(!passes||passes.accept(faces[i])))draw(faces[i],i)
  for(let i=0;i<faces.length;i++)
    if(faces[i].id===7&&(!passes||passes.accept(faces[i])))draw(faces[i],i)
  function drawWater(){
    if(!pixels){for(const face of liquid)draw(face,0);return}
    for(const i of mesh.order(D))draw(liquid[i],faces.length+i)
  }
  if(!passes?.deferWater)drawWater()
  function pick(x:number,y:number){
    if(!owner||x<0||x>=w||y<0||y>=h)return
    const index=owner[Math.floor(y)*w+Math.floor(x)]
    return index>=faces.length?liquid[index-faces.length]:faces[index]
  }
  function exposed(point:Point,x:number,y:number){
    return x>=0&&y>=0&&x<w&&y<h&&dot(point,D)>=depth[Math.floor(y)*w+Math.floor(x)]-.06
  }
  return {project,pick,scale,exposed,drawWater}
}
