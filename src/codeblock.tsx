import {useEffect,useMemo,useState} from 'react'
import {Check,Copy,ExternalLink} from 'lucide-react'
import {highlightSource,sourceLanguage} from './codeHighlight'
import {StepMotion} from './stepMotion'
import {Step} from './traceSteps'
import {repo,sha} from './content'
import snippets from './snippets.json'
import world from './worldSources.json'
export type LocalExcerpt={path:string,lines:string[],preview?:boolean,revision?:string,repoRelative?:boolean}
export function Code({s,follow,worldFile,local,motionId}:{s:Step,follow?:string,worldFile?:keyof typeof world.sources,local?:LocalExcerpt,motionId?:string}){
 const src=worldFile?{path:worldFile.includes('/')||['Source.cpp','SampleApp.cpp','CMakeLists.txt'].includes(worldFile)?worldFile:'src/Voxels/'+worldFile,file:worldFile,lines:world.sources[worldFile]}:snippets[s.source]
 const projectPath=local?.repoRelative?local.path:local?'MGPU-Voxels/'+(local.revision?'':'src/')+local.path:
   src.path.startsWith('Common/')&&worldFile?src.path:'MGPU-Voxels/'+src.path
 const revision=local?.revision??(worldFile||local?world.sha:sha)
 const file=local?.path??src.file
 const data:Partial<Record<number,string>>=src.lines
 const raw=local?.lines??Array.from({length:s.to-s.from+1},(_,i)=>data[s.from+i]||'')
 const indent=Math.min(...raw.filter(x=>x.trim()).map(x=>x.search(/\S/)))
 const lines=raw.map(x=>x.slice(indent))
 const display=follow?lines.map(x=>x.replace(/^ +/,spaces=>' '.repeat(Math.floor(spaces.length/2)))):lines
 const language=sourceLanguage(file)
 const text=display.join('\n')
 const highlighted=useMemo(()=>highlightSource(text,language),[language,text])
 const [copy,set]=useState('')
 useEffect(()=>{if(copy){const timer=setTimeout(()=>set(''),2000);return ()=>clearTimeout(timer)}},[copy])
 useEffect(()=>{set('')},[s.source,s.from])
 async function toClipboard(){
  try{await navigator.clipboard.writeText(lines.join('\n'));set('Скопировано')}catch{set('Выдели код вручную')}
 }
 return <div className="lessonCode"><div className="sourceBar">
 {local?.preview?<b>{file.split('/').pop()} · локальная версия</b>:<a href={repo+'/blob/'+revision+'/'+projectPath+'#L'+s.from+'-L'+s.to} target="_blank" rel="noreferrer">{follow||file.split('/').pop()}<ExternalLink size={14}/></a>}
 <span>{language}</span><button aria-label="Скопировать код" title="Скопировать код" onClick={toClipboard}>{copy==='Скопировано'?<Check size={17}/>:<Copy size={16}/>}</button></div>
 <StepMotion s={s} source={worldFile??local?.path??String(s.source)} raw={raw} context={motionId}/>
 <pre><code>{highlighted.map((line,i)=><span className="srcLine" data-line={s.from+i} key={s.from+i}><i aria-hidden>{i+s.from}</i><span>{line}</span>{'\n'}</span>)}</code></pre>
 <div className="watch">{s.values.map(v=><code key={v}>{v}</code>)}</div>
 {copy&&<span className="copied" role="status" onClick={()=>set('')}>{copy}</span>}</div>
}
