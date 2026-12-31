// Quoted paths and CTest filters can contain whitespace and shell operators.
const tokens=/\r?\n|[^\S\r\n]+|#[^\r\n]*|"(?:\\"|[^"\r\n])*"?|'[^'\r\n]*'?|&&|\|\||>>|[|&;<>]|[^\s"'|&;<>]+|\r/g
const option=/^(--?[a-zA-Z][\w-]*|\/[a-zA-Z][\w-]*)(?:([=:])(.*))?$/

function argumentStyle(text:string){
  if(/^[-+]?\d+(?:\.\d+)?$/.test(text))return 'console-number'
  if(/^(?:%[^%]+%|\$[\w:]+)$/.test(text))return 'console-variable'
  if(/^['"]|[\\/]|\.\w+$/.test(text))return 'console-string'
  return 'console-argument'
}

export function tokenizeConsole(code:string,emit:(text:string,style?:string)=>void){
  let command=true
  for(const [text] of code.matchAll(tokens)){
    if(/^\s/.test(text)){
      if(text.includes('\n'))command=true
      emit(text)
    }else if(text.startsWith('#'))emit(text,'console-comment')
    else if(/^[|&;<>]/.test(text)){
      command=/^[|&;]/.test(text)
      emit(text,'console-operator')
    }else if(command){
      emit(text,'console-command')
      command=false
    }else{
      // Support both --config=Debug and MSVC switches such as /std:c++17.
      const match=text.match(option)
      if(!match){emit(text,argumentStyle(text));continue}
      const [,flag,separator,value]=match
      emit(flag,'console-option')
      if(separator)emit(separator)
      if(value)emit(value,argumentStyle(value))
    }
  }
}
