import {FlaskConical,ScanLine} from 'lucide-react'
import type {Insight} from './architectureReadings'

export function ArchitectureInsight({data}:{data:Insight}){
  return <div className="arch-insight">
    <div aria-live="polite">
      <h3><ScanLine size={18}/>{data.title}</h3>
      <code>{data.trace}</code>
      <p>{data.text}</p>
    </div>
    <div className="arch-experiment">
      <h3><FlaskConical size={18}/>Попробуй сам</h3>
      <p>{data.task}</p>
      <details key={data.task}>
        <summary>Проверить прогноз</summary>
        <p>{data.answer}</p>
      </details>
    </div>
  </div>
}
