const keywords=new Set((
  'break case cbuffer class const continue default discard do else extern for groupshared if in inline inout '+
  'namespace out packoffset precise register return shared static struct switch tbuffer typedef uniform volatile while '+
  'column_major row_major centroid linear nointerpolation noperspective sample point line triangle lineadj triangleadj'
).split(' '))
const attributes=new Set('branch flatten loop unroll fastopt earlydepthstencil numthreads domain partitioning outputtopology outputcontrolpoints patchconstantfunc maxvertexcount shader'.split(' '))
const numericType=/^(?:bool|int|uint|dword|half|float|double|min(?:10float|12int|16float|16int|16uint)|(?:u?int|float)(?:16|32|64)_t)(?:[1-4](?:x[1-4])?)?$/
const resourceType=/^(?:(?:RW|RasterizerOrdered)?(?:Texture(?:1D|2D(?:MS)?|3D|Cube)(?:Array)?|(?:ByteAddress|Structured)?Buffer)|(?:AppendStructured|ConsumeStructured|Constant|Texture)Buffer|Sampler(?:Comparison)?State)$/

// Match comments and quoted strings before identifiers, including in partial shader excerpts.
const tokens=/\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|"(?:\\.|[^"\\\n])*"?|#[ \t]*\w+|(?:0[xX][\da-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)[uUhHfFlL]*|[a-zA-Z_]\w*|\s+|./g
const semantics=/^(?:SV_\w+|POSITIONT?|TEXCOORD|NORMAL|COLOR|TANGENT|BINORMAL|BLENDINDICES|BLENDWEIGHT|PSIZE)\d*$/i

export function tokenizeHlsl(code:string,emit:(text:string,style?:string)=>void){
  const types=new Set(['void','vector','matrix','InputPatch','OutputPatch','PointStream','LineStream','TriangleStream'])
  let previous='',binding=false
  for(const {0:text,index} of code.matchAll(tokens)){
    if(/^\s/.test(text)){emit(text);continue}
    if(text.startsWith('//')||text.startsWith('/*')){emit(text,'hlsl-comment');continue}
    let style=''
    if(text.startsWith('"'))style='hlsl-string'
    else if(/^(?:\d|\.\d)/.test(text))style='hlsl-number'
    else if(text.startsWith('#')||keywords.has(text)||(previous==='['&&attributes.has(text)))style='hlsl-keyword'
    else if(/^[a-zA-Z_]/.test(text)){
      if(previous==='struct'||previous==='cbuffer'||previous==='class')types.add(text)
      if(types.has(text)||numericType.test(text)||resourceType.test(text))style='hlsl-type'
      else if(/^\s*\(/.test(code.slice(index+text.length)))style='hlsl-call'
      else if(/^(?:true|false|[A-Z][A-Z0-9_]+)$/.test(text)||(previous===':'&&semantics.test(text))||
        (binding&&/^(?:[tubs]|space)\d+$/.test(text)))style='hlsl-constant'
    }
    if(text==='('&&previous==='register')binding=true
    if(text===')')binding=false
    emit(text,style)
    previous=text
  }
}
