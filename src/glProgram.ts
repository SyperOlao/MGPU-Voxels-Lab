export function glProgram(gl:WebGL2RenderingContext,vertex:string,fragment:string){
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
  return program
}
