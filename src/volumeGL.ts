import {glProgram} from './glProgram'
import type {ScreenFace} from './volume'

// The slice and assembly views already project and order faces for picking.
// Stream those same squares in painter's order, with one draw per layer.
const vertex=`#version 300 es
layout(location=0) in vec4 centerU;
layout(location=1) in vec2 axisV;
layout(location=2) in vec4 rgbFlags;
layout(location=3) in vec3 diagonal;
uniform vec2 viewport;
out vec2 uv;
out float line;
flat out vec3 fill;
flat out int flags;
void main(){
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = centerU.xy + centerU.zw*(2.0*uv.x-1.0) + axisV*(2.0*uv.y-1.0);
  gl_Position = vec4((2.0*p/viewport-1.0)*vec2(1,-1), 0, 1);
  line = dot(vec3(uv, 1), diagonal);
  fill = rgbFlags.rgb / 255.0;
  flags = int(rgbFlags.w);
}`

const fragment=`#version 300 es
precision highp float;
in vec2 uv;
in float line;
flat in vec3 fill;
flat in int flags;
uniform float ratio;
out vec4 color;
void main(){
  bool hot = (flags & 16) != 0;
  bool done = (flags & 32) != 0;
  bool world = (flags & 64) != 0;
  vec3 rgb = fill;
  float dist = abs(line) / max(length(vec2(dFdx(line), dFdy(line))), 0.000001);
  vec3 ink = hot ? vec3(23,50,76) : vec3(43,71,101);
  rgb = mix(rgb, ink/255.0, clamp(0.5 + 0.5*ratio - dist, 0.0, 1.0)*(hot ? 0.7 : 0.5));
  // Edge bits follow the four corners in buildVolume. Suppress interior
  // edges as each greedy rectangle is assembled.
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  vec2 size = inversesqrt(dx*dx + dy*dy);
  float edge = 10000.0;
  if ((flags & 1) != 0) edge = min(edge, size.y*uv.y);
  if ((flags & 2) != 0) edge = min(edge, size.x*(1.0-uv.x));
  if ((flags & 4) != 0) edge = min(edge, size.y*(1.0-uv.y));
  if ((flags & 8) != 0) edge = min(edge, size.x*uv.x);
  float width = hot ? 2.0 : done ? 1.4 : 0.75;
  vec3 border = hot ? (done ? vec3(0,100,83) : vec3(148,65,12))
                    : (done ? vec3(26,55,94) : vec3(28,64,107));
  float alpha = hot ? 1.0 : done ? 0.8 : 0.45;
  if (world) { border = vec3(25,52,97); width = 0.7; alpha = 0.333; }
  color = vec4(mix(rgb, border/255.0, alpha*clamp(0.5 + ratio*width*0.5 - edge, 0.0, 1.0)), 1.0);
}`

export function volumeGL(capacity:number){
  const layer=document.createElement('canvas')
  const gl=layer.getContext('webgl2',{antialias:true,failIfMajorPerformanceCaveat:true})
  if(!gl)return
  const program=glProgram(gl,vertex,fragment)
  if(!program)return
  const buffer=gl.createBuffer()
  if(!buffer){gl.deleteProgram(program);return}
  gl.useProgram(program)
  const viewport=gl.getUniformLocation(program,'viewport'),ratio=gl.getUniformLocation(program,'ratio')
  const stride=13,data=new Float32Array(stride*capacity)
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  let offset=0
  for(const [index,n] of [4,2,4,3].entries()){
    gl.enableVertexAttribArray(index)
    gl.vertexAttribPointer(index,n,gl.FLOAT,false,stride*4,offset)
    gl.vertexAttribDivisor(index,1)
    offset+=n*4
  }
  let cursor=0
  return {
    available:()=>!gl.isContextLost(),
    face(t:ScreenFace,base:string,shade:number,edges:number,hot:boolean,done:boolean,world:boolean,
         du:number,dv:number,bias:number){
      data[cursor++]=t.x;data[cursor++]=t.y
      data[cursor++]=t.ux;data[cursor++]=t.uy
      data[cursor++]=t.vx;data[cursor++]=t.vy
      const rgb=parseInt(base.slice(1),16)
      data[cursor++]=(rgb>>16)*shade
      data[cursor++]=(rgb>>8&255)*shade
      data[cursor++]=(rgb&255)*shade
      data[cursor++]=edges+(hot?16:0)+(done?32:0)+(world?64:0)
      data[cursor++]=du;data[cursor++]=dv;data[cursor++]=bias
    },
    flush(ctx:CanvasRenderingContext2D,r:number){
      if(!cursor)return
      const {width,height}=ctx.canvas
      if(layer.width!==width||layer.height!==height){layer.width=width;layer.height=height}
      gl.viewport(0,0,width,height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(viewport,width/r,height/r)
      gl.uniform1f(ratio,r)
      gl.bufferData(gl.ARRAY_BUFFER,data,gl.STREAM_DRAW,0,cursor)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,cursor/stride)
      ctx.drawImage(layer,0,0,width/r,height/r)
      cursor=0
    },
    dispose(){
      gl.useProgram(null)
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    }
  }
}
