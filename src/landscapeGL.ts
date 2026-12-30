import {tileSize} from './stageRunner'
import {regionColor,stageProjection,type Orbit} from './stageRender'
import type {StageFace,StageMesh} from './stageMesh'

// Each instance expands to the same unit square as renderStage (uvAxes).
const vertex=`#version 300 es
layout(location=0) in vec4 face; // block centre, signed (axis + 1)
layout(location=1) in vec2 material;
layout(location=2) in vec3 tint;
uniform vec4 clipX, clipY, view;
uniform float depthSpan;
out vec2 uv;
flat out vec2 layerLight;
flat out vec3 chunk;
void main(){
  int axis = int(abs(face.w)) - 1;
  float side = sign(face.w);
  if (side * view[axis] < 0.00001) {
    gl_Position = vec4(2.0, 0.0, 0.0, 1.0);
    return;
  }
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec3 offset = vec3(uv - 0.5, side * 0.5);
  vec4 p = vec4(face.xyz + (axis == 0 ? offset.zyx : axis == 1 ? offset.xzy : offset), 1.0);
  gl_Position = vec4(dot(p, clipX), dot(p, clipY), -dot(p, view) / depthSpan, 1.0);
  layerLight = material;
  chunk = tint;
}`

const fragment=`#version 300 es
precision highp float;
uniform highp sampler2DArray tiles;
uniform int mode;
uniform float edge;
in vec2 uv;
flat in vec2 layerLight;
flat in vec3 chunk;
out vec4 color;
void main(){
  ivec2 size = textureSize(tiles, 0).xy;
  ivec2 t = clamp(ivec2(uv * vec2(size)), ivec2(0), size - 1);
  vec4 texel = texelFetch(tiles, ivec3(t.x, size.y - 1 - t.y, int(layerLight.x)), 0);
  if (texel.a == 0.0) discard;
  vec2 border = min(uv, 1.0 - uv);
  float shade = layerLight.y * (mode == 1 && min(border.x, border.y) < edge ? 0.54 : 1.0);
  color = mode == 2 ? vec4(chunk * shade, 1.0) : vec4(texel.rgb * shade, texel.a);
}`

const stride=9
function pack(data:Float32Array,i:number,f:StageFace){
  const color=regionColor(f.chunk)
  let k=i*stride
  data[k++]=f.p[0];data[k++]=f.p[1];data[k++]=f.p[2]
  data[k++]=f.sign*(1+f.axis)
  data[k++]=f.layer;data[k++]=f.light
  data[k++]=color[0]/255;data[k++]=color[1]/255;data[k]=color[2]/255
}

// Only the overview needs colour alone. Weather, picking and the multi-GPU
// lesson keep using CPU depth buffers without a synchronous GPU readback.
export function landscapeGL(canvas:HTMLCanvasElement,mesh:StageMesh){
  const gl=canvas.getContext('webgl2',{antialias:false,failIfMajorPerformanceCaveat:true})
  if(!gl)return
  const program=gl.createProgram()
  if(!program)return
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
    const shader=gl.createShader(type)
    if(!shader){gl.deleteProgram(program);return}
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    console.warn(gl.getProgramInfoLog(program))
    gl.deleteProgram(program)
    return
  }
  const texture=gl.createTexture(),solid=gl.createBuffer(),water=gl.createBuffer()
  const dispose=()=>{
    gl.useProgram(null)
    gl.deleteProgram(program)
    gl.deleteTexture(texture)
    gl.deleteBuffer(solid)
    gl.deleteBuffer(water)
  }
  if(!texture||!solid||!water){dispose();return}
  gl.useProgram(program)
  const uniform=(name:string)=>gl.getUniformLocation(program,name)
  const clipX=uniform('clipX'),clipY=uniform('clipY'),view=uniform('view'),span=uniform('depthSpan')
  const modeId=uniform('mode'),edgeId=uniform('edge')
  const {atlas}=mesh.world
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,texture)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.NEAREST)
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MAG_FILTER,gl.NEAREST)
  gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,tileSize,tileSize,atlas.length/(4*tileSize*tileSize),
    0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(atlas.buffer,atlas.byteOffset,atlas.byteLength))

  const count=mesh.faces.length-mesh.liquid.length
  const fixed=new Float32Array(count*stride),sorted=new Float32Array(mesh.liquid.length*stride)
  let i=0
  for(const f of mesh.faces)if(f.id!==7&&f.id!==9)pack(fixed,i++,f)
  for(const f of mesh.faces)if(f.id===7)pack(fixed,i++,f)
  gl.bindBuffer(gl.ARRAY_BUFFER,solid)
  gl.bufferData(gl.ARRAY_BUFFER,fixed,gl.STATIC_DRAW)
  for(let attr=0;attr<3;attr++){
    gl.enableVertexAttribArray(attr)
    gl.vertexAttribDivisor(attr,1)
  }
  gl.enable(gl.DEPTH_TEST)
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
  const batch=(n:number)=>{
    gl.vertexAttribPointer(0,4,gl.FLOAT,false,stride*4,0)
    gl.vertexAttribPointer(1,2,gl.FLOAT,false,stride*4,4*4)
    gl.vertexAttribPointer(2,3,gl.FLOAT,false,stride*4,6*4)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n)
  }
  const draw=(cam:Orbit,mode:number,w:number,h:number)=>{
    const {X,Y,D,scale,cx,cy,edge,centerDepth,depthSpan}=stageProjection(mesh,cam,w,h,true)
    const sx=2*scale/w,sy=-2*scale/h
    gl.viewport(0,0,w,h)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.uniform4f(clipX,X[0]*sx,X[1]*sx,X[2]*sx,2*cx/w-1)
    gl.uniform4f(clipY,Y[0]*sy,Y[1]*sy,Y[2]*sy,1-2*cy/h)
    gl.uniform4f(view,D[0],D[1],D[2],-centerDepth)
    gl.uniform1f(span,depthSpan)
    gl.uniform1i(modeId,mode)
    gl.uniform1f(edgeId,edge)
    gl.bindBuffer(gl.ARRAY_BUFFER,solid)
    batch(count)
    if(!mesh.liquid.length)return
    const order=mesh.order(D)
    for(let i=0;i<order.length;i++)pack(sorted,i,mesh.liquid[order[i]])
    gl.bindBuffer(gl.ARRAY_BUFFER,water)
    gl.bufferData(gl.ARRAY_BUFFER,sorted,gl.STREAM_DRAW)
    gl.enable(gl.BLEND)
    batch(order.length)
    gl.disable(gl.BLEND)
  }
  return {draw,dispose}
}
