import {Fragment,memo,type ReactNode} from 'react'
import {cppLanguage} from '@codemirror/lang-cpp'
import {highlightTree,tagHighlighter,tags as t} from '@lezer/highlight'
import {tokenizeHlsl} from './hlslHighlight'
import {tokenizeCMake} from './cmakeHighlight'
import {tokenizeConsole} from './consoleHighlight'

const colors=tagHighlighter([
  {tag:[t.keyword,t.modifier,t.processingInstruction],class:'cpp-keyword'},
  {tag:[t.typeName,t.namespace],class:'cpp-type'},
  {tag:[t.function(t.variableName),t.function(t.propertyName)],class:'cpp-call'},
  {tag:[t.bool,t.null,t.special(t.name)],class:'cpp-constant'},
  {tag:t.number,class:'cpp-number'},
  {tag:[t.string,t.character,t.escape],class:'cpp-string'},
  {tag:t.comment,class:'cpp-comment'},
  {tag:t.variableName,class:'identifier'}
])

function tokenizeCpp(code:string,emit:(text:string,style?:string)=>void){
  let pos=0
  highlightTree(cppLanguage.parser.parse(code),colors,(from,to,style)=>{
    if(from>pos)emit(code.slice(pos,from))
    const text=code.slice(from,to)
    pos=to
    // The Direct3D examples embed HLSL in a C++ raw string named shader.
    if(style==='cpp-string'&&text.startsWith('R"(')&&text.endsWith(')"')&&/\bshader\s*\[\s*\]\s*=\s*$/.test(code.slice(0,from))){
      emit('R"(',style)
      tokenizeHlsl(text.slice(3,-2),emit)
      emit(')"',style)
      return
    }
    // Win32 constants such as WM_QUIT also appear as ordinary identifiers.
    if(style==='identifier')style=/^[A-Z][A-Z0-9_]+$/.test(text)?'cpp-constant':''
    emit(text,style)
  })
  if(pos<code.length)emit(code.slice(pos))
}

const tokenizers={'C++':tokenizeCpp,HLSL:tokenizeHlsl,CMake:tokenizeCMake,Console:tokenizeConsole}
type Language=keyof typeof tokenizers

export function sourceLanguage(file:string):Language{
  if(/(?:^|[\\/])CMakeLists\.txt$|\.cmake$/i.test(file))return 'CMake'
  return /\.hlsli?$/i.test(file)?'HLSL':'C++'
}

// Split only after tokenizing so comments and raw strings can cross numbered lines.
export function highlightSource(code:string,language:Language){
  const lines:ReactNode[][]=[[]]
  tokenizers[language](code,(text,style)=>{
    text.split('\n').forEach((part,i)=>{
      if(i)lines.push([])
      if(!part)return
      const line=lines[lines.length-1]
      const last=line.at(-1)
      if(!style&&typeof last==='string')line[line.length-1]=last+part
      else line.push(style?<span key={line.length} className={style}>{part}</span>:part)
    })
  })
  return lines
}

export const HighlightedCode=memo(function HighlightedCode({code,language}:{code:string,language:Language}){
  return <code className={'language-'+(language==='C++'?'cpp':language.toLowerCase())}>{highlightSource(code,language).map((line,i)=>
    <Fragment key={i}>{i>0&&'\n'}{line}</Fragment>
  )}</code>
})

export function ConsoleBlock({code}:{code:string}){
  return <pre className="cmd console"><HighlightedCode code={code} language="Console"/></pre>
}
