import React,{useEffect,useState} from 'react'
import {Check,Copy,ExternalLink} from 'lucide-react'
import {Step} from './traceSteps'
import {repo,sha} from './content'
import snippets from './snippets.json'
function highlight(line:string){
 return line.split(/(\b(?:if|for|else|const|static_cast|auto|continue|return|while|constexpr|int|double|void|bool|true|false|unsigned|float|DWORD)\b|\b[\w]+(?=\()|\b(?:0x[\da-f]+|\d+(?:\.\d+)?)[fu]?\b)/g).map((token,i)=>i%2?<span key={i} className={/^\d/.test(token)?'literal':/^[A-Z]/.test(token)||/^(?:assert|fill_n|all_of|min|max|floor|abs|size|reset|push_back|insert|end)$/.test(token)?'func':'keyword'}>{token}</span>:token)
}
export function Code({s}:{s:Step}){
 const src=snippets[s.source],data:Partial<Record<string,string>>=src.lines
 const raw=Array.from({length:s.to-s.from+1},(_,i)=>data[s.from+i]||'')
 const indent=Math.min(...raw.filter(x=>x.trim()).map(x=>x.search(/\S/)))
 const lines=raw.map(x=>x.slice(indent))
 const [copy,set]=useState('')
 useEffect(()=>{if(copy){const timer=setTimeout(()=>set(''),2000);return ()=>clearTimeout(timer)}},[copy])
 useEffect(()=>{set('')},[s.source,s.from])
 async function toClipboard(){
  try{await navigator.clipboard.writeText(lines.join('\n'));set('Скопировано')}catch{set('Выдели код вручную')}
 }
 return <div className="lessonCode"><div className="sourceBar"><a href={repo+'/blob/'+sha+'/MGPU-Voxels/'+src.path+'#L'+s.from+'-L'+s.to} target="_blank" rel="noreferrer">{src.file.split('/').pop()}<ExternalLink size={14}/></a><span>{src.file.includes('hlsl')?'HLSL':src.file.includes('CMake')?'CMake':'C++'}</span><button aria-label="Скопировать код" title="Скопировать код" onClick={toClipboard}>{copy==='Скопировано'?<Check size={17}/>:<Copy size={16}/>}</button></div>
 <pre><code>{lines.map((l,i)=><span className={'srcLine '+(s.active.includes(s.from+i)?'activeSrc':'')} key={i}><i aria-hidden>{i+s.from}</i><span>{highlight(l)}</span>{'\n'}</span>)}</code></pre>
 <div className="watch">{s.values.map(v=><code key={v}>{v}</code>)}</div>
 {copy&&<span className="copied" role="status" onClick={()=>set('')}>{copy}</span>}</div>
}
