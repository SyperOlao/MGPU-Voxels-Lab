type Emit=(text:string,style?:string)=>void

const control=new Set('if elseif else endif foreach endforeach while endwhile function endfunction macro endmacro block endblock break continue return'.split(' '))
const keywords=new Set((
  'AND OR NOT DEFINED EXISTS IS_DIRECTORY IS_ABSOLUTE IN_LIST MATCHES EQUAL LESS GREATER LESS_EQUAL GREATER_EQUAL '+
  'STREQUAL STRLESS STRGREATER VERSION_LESS VERSION_GREATER VERSION_EQUAL IN LISTS ITEMS RANGE '+
  'VERSION LANGUAGES REQUIRED COMPONENTS CONFIG QUIET PRIVATE PUBLIC INTERFACE STATIC SHARED MODULE OBJECT IMPORTED ALIAS '+
  'CACHE FORCE PARENT_SCOPE ABSOLUTE DIRECTORY APPEND PROPERTY PROPERTIES GLOB GLOB_RECURSE CONFIGURE_DEPENDS '+
  'STRINGS REGEX MATCH NAME COMMAND OUTPUT DEPENDS WORKING_DIRECTORY VERBATIM TIMEOUT STATUS WARNING SEND_ERROR FATAL_ERROR'
).split(' '))

// Keep nested variable references and generator expressions intact, even inside quotes.
function argument(text:string,style:string,emit:Emit){
  if(!text.includes('$'))return emit(text,style)
  const ends:string[]=[]
  let start=0,offset=0
  for(const {0:token,index} of text.matchAll(/\\[\s\S]|\$(?:ENV|CACHE)?\{|\$<|[}>]/g)){
    if(token.startsWith('$')){
      if(!ends.length)start=index
      ends.push(token==='$<'?'>':'}')
    }else if(token===ends.at(-1)){
      ends.pop()
      if(!ends.length){
        if(start>offset)emit(text.slice(offset,start),style)
        offset=index+1
        emit(text.slice(start,offset),token==='>'?'cmake-constant':'cmake-type')
      }
    }
  }
  if(offset<text.length)emit(text.slice(offset),style)
}

// Bracket arguments and comments close with the same number of '=' characters.
const tokens=/#?\[(=*)\[[\s\S]*?(?:\]\1\]|$)|#[^\n]*|"(?:\\[\s\S]|[^"\\])*"?|\s+|[()]|(?:\\[\s\S]|[^\\\s()#"])+|\\/g

export function tokenizeCMake(code:string,emit:Emit){
  let command='',first=false
  for(const {0:text,index} of code.matchAll(tokens)){
    if(text.startsWith('#')){emit(text,'cmake-comment');continue}
    if(/^\s/.test(text)){emit(text);continue}
    if(text==='('||text===')'){first=text==='(';emit(text);continue}
    if(/^\w+$/.test(text)&&!keywords.has(text)&&/^[ \t]*\(/.test(code.slice(index+text.length))){
      command=text.toLowerCase()
      emit(text,control.has(command)?'cmake-keyword':'cmake-call')
      continue
    }
    let style=''
    if(text.startsWith('"')||/[\\/]/.test(text))style='cmake-string'
    else if(first&&(command==='function'||command==='macro'))style='cmake-call'
    else if(first&&/^(?:set|unset|option|project|add_library|add_executable|add_custom_target|target_\w+)$/.test(command))style='cmake-type'
    else if(keywords.has(text))style='cmake-keyword'
    else if(/^[+-]?(?:\d+(?:\.\d+)*|0x[\da-f]+)$/i.test(text))style='cmake-number'
    else if(/^(?:C|CXX|RC|CUDA|ASM|BOOL|FILEPATH|PATH|STRING|INTERNAL)$/.test(text)||text.includes('::'))style='cmake-type'
    else if(/^(?:ON|OFF|YES|NO|TRUE|FALSE)$/i.test(text)||/^[A-Z_][A-Z_0-9]+$/.test(text))style='cmake-constant'
    if(/^\[=*\[/.test(text))emit(text,'cmake-string')
    else argument(text,style,emit)
    first=false
  }
}
