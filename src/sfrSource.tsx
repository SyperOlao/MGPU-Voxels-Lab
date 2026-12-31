import {ExternalLink,FileCode2} from 'lucide-react'
import {repo} from './content'
import {worldSha} from './worldStages'

export function Source({lines,label,queue=false}:{lines:string,label:string,queue?:boolean}){
  const file=queue?'Graphics/GCommandQueue.cpp':'MGPU-SFR/SFRApp.cpp'
  return <a className="textlink" href={repo+'/blob/'+worldSha+'/'+file+'#L'+lines} target="_blank" rel="noreferrer">
    <FileCode2 size={15}/>{label}<ExternalLink size={14}/>
  </a>
}
