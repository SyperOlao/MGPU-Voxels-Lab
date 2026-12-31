import {execFileSync} from 'node:child_process'
import {writeFile} from 'node:fs/promises'

// Keep the two numeric CSVs from the same revision as the profiler lesson.
const checkout=process.argv[2]??'../Multi-GPU-Render-DX12'
const captures=['cpu','gpu'].map(mode=>{
  const file='fc4edda:MGPU-Voxels/analysis/sample-'+mode+'.csv'
  const csv=execFileSync('git',['-C',checkout,'show',file],{encoding:'utf8'})
  const [header,...lines]=csv.trimEnd().split(/\r?\n/)
  const keys=header.split(',')
  const rows=lines.map(line=>line.split(',').map(v=>v===''?null:Number(v)))
  if(rows.length!==120||rows.some(row=>row.length!==keys.length||row.some(Number.isNaN)))
    throw Error('Unexpected capture format in '+file)
  // Store each field name once. Missing measurements must stay distinct from zero.
  return '{\n'+keys.map((key,i)=>JSON.stringify(key)+':'+JSON.stringify(rows.map(r=>r[i]))).join(',\n')+'\n}'
})
await writeFile('src/captures.json','[\n'+captures.join(',\n')+'\n]\n')
