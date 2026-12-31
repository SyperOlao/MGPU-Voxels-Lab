import {useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {Check,ChevronDown,CircleCheck,CircleX,Code2,FileCode2,FlaskConical,Lightbulb,Play,RotateCcw,Square} from 'lucide-react'
import {EditorState} from '@codemirror/state'
import {EditorView,keymap,lineNumbers,highlightActiveLine,highlightActiveLineGutter} from '@codemirror/view'
import {defaultKeymap,history,historyKeymap,indentWithTab} from '@codemirror/commands'
import {bracketMatching,indentUnit} from '@codemirror/language'
import {cpp} from '@codemirror/lang-cpp'
import {oneDark} from '@codemirror/theme-one-dark'
import {HighlightedCode} from './codeHighlight'
import {formatValue,matches,sourceFor,testProgram,type Exercise,type Practice,type PracticeTask} from './cppPractice'
import {startCpp,type RunState} from './cppRunner'
import './cppLab.css'

type Draft={code:string,solved:boolean}
const prefix='mgpu.engine.cpp.v1.'
const memory=new Map<string,Draft>()
function read({id,exercise}:PracticeTask):Draft{
  const cached=memory.get(id)
  if(cached)return cached
  try{
    const draft=JSON.parse(localStorage.getItem(prefix+id)??'null')
    if(typeof draft?.code==='string'&&typeof draft.solved==='boolean')return draft
  }catch{/* Storage may be disabled for file:// pages. */}
  return {code:sourceFor(exercise),solved:false}
}
function save(id:string,draft:Draft){
  try{
    localStorage.setItem(prefix+id,JSON.stringify(draft))
    memory.delete(id)
  }catch{memory.set(id,draft)}
}

function Checks({exercise,values}:{exercise:Exercise,values?:number[]}){
  const tests=exercise.tests
  const correct=tests.filter(([, ,expected],i)=>values&&matches(values[i],expected)).length
  return <div className="cpp-checks">
    <div className="cpp-strip">
      <b><FlaskConical size={16}/>Проверки</b>
      <span role="status" data-score={values?(correct===tests.length?'pass':'fail'):undefined}>
        {values?'Пройдено '+correct+' из '+tests.length:'До запуска'}
      </span>
    </div>
    <table aria-label="Результаты проверки функции">
      <thead><tr><th>Сценарий и аргументы</th><th>Ожидалось</th><th>Получено</th></tr></thead>
      <tbody>{tests.map(([label,args,expected],i)=>{
        const value=values?.[i]
        const ok=value!==undefined&&matches(value,expected)
        return <tr key={label}>
          <th scope="row">{label}<code>({args})</code></th>
          <td><code>{formatValue(exercise,expected)}</code></td>
          <td data-score={values?(ok?'pass':'fail'):undefined}>
            {values?<span><code>{value===undefined?'—':formatValue(exercise,value)}</code>
              {ok?<CircleCheck size={16} aria-label="Верно"/>:<CircleX size={16} aria-label="Ошибка"/>}</span>:'—'}
          </td>
        </tr>
      })}</tbody>
    </table>
  </div>
}

export function showPractice(){
  const lab=document.getElementById('cpp-lab')
  lab?.focus({preventScroll:true})
  lab?.scrollIntoView({block:'start'})
}

export function CppLab({id,tasks,children}:Practice&{children?:ReactNode}){
  const jumping=useRef(false)
  useLayoutEffect(()=>{
    if(jumping.current)showPractice()
    jumping.current=false
  },[id])
  return <Editor key={id} task={tasks.find(t=>t.id===id)!} tasks={tasks} onNavigate={()=>{jumping.current=true}}>
    {children}
  </Editor>
}

function Editor({task,tasks,onNavigate,children}:{task:PracticeTask,tasks:PracticeTask[],onNavigate:()=>void,children?:ReactNode}){
  const {id,exercise}=task
  const [draft,setDraft]=useState(()=>read(task))
  const [others]=useState(()=>new Set(tasks.filter(t=>t.id!==id&&read(t).solved).map(t=>t.id)))
  const [indexOpen,showIndex]=useState(false)
  const [result,setResult]=useState<RunState>()
  const [help,setHelp]=useState<'hint'|'answer'>()
  const cancel=useRef<(()=>void)|null>(null)
  const host=useRef<HTMLDivElement>(null)
  const editor=useRef<EditorView|null>(null)
  const starter=sourceFor(exercise),answer=sourceFor(exercise,exercise.solution)
  const running=result?.kind==='loading'||result?.kind==='compiling'||result?.kind==='running'
  const solved=others.size+Number(draft.solved)

  function change(next:Draft){
    setDraft(next)
    save(id,next)
  }
  function stop(){
    cancel.current?.()
    cancel.current=null
    setResult(undefined)
  }
  // The parent keys the lab by exercise, including each frame example.
  useLayoutEffect(()=>{
    const view=new EditorView({
      parent:host.current!,
      state:EditorState.create({
        doc:draft.code,
        extensions:[
          cpp(),oneDark,lineNumbers(),history(),bracketMatching(),indentUnit.of('    '),
          highlightActiveLine(),highlightActiveLineGutter(),EditorView.lineWrapping,
          EditorView.contentAttributes.of({'aria-label':'Редактор C++ · '+exercise.title,spellcheck:'false',autocapitalize:'off'}),
          keymap.of([...defaultKeymap,...historyKeymap,indentWithTab]),
          EditorView.updateListener.of(update=>{
            if(!update.docChanged)return
            stop()
            change({code:update.state.doc.toString(),solved:false})
          })
        ]
      })
    })
    editor.current=view
    return ()=>{cancel.current?.();view.destroy();editor.current=null}
  },[id])

  function replace(code:string){
    const view=editor.current!
    view.dispatch({changes:{from:0,to:view.state.doc.length,insert:code},selection:{anchor:0}})
    setHelp(undefined)
    view.focus()
  }
  function run(){
    if(cancel.current)return
    if(!draft.code.trim()){
      setResult({kind:'error',message:'Введи функцию или верни заготовку кнопкой «Сбросить».'})
      return
    }
    cancel.current=startCpp(testProgram(exercise,draft.code),state=>{
      if(state.kind==='result'||state.kind==='error')cancel.current=null
      if(state.kind==='result'){
        const passed=exercise.tests.every(([, ,expected],i)=>matches(state.values[i],expected))
        change({code:draft.code,solved:passed})
        if(!state.values.length){
          setResult({kind:'error',message:'Программа завершилась до проверок. Используй return внутри функции.'})
          return
        }
      }
      setResult(state)
    })
  }
  function jump(line:number){
    const view=editor.current!
    const anchor=view.state.doc.line(Math.max(1,Math.min(line,view.state.doc.lines))).from
    view.dispatch({selection:{anchor},scrollIntoView:true})
    view.focus()
  }

  return <div className="eng">
    <section className="card eng-lab cpp-lab" id="cpp-lab" aria-labelledby="cpp-title" tabIndex={-1}>
      <div className="cpp-heading">
        <h2 id="cpp-title"><Code2/>Практика на C++</h2>
        <button className="cpp-progress" aria-expanded={indexOpen} aria-controls="cpp-index" onClick={()=>showIndex(!indexOpen)}
          title="Все задания по C++">
          <progress value={solved} max={tasks.length} aria-hidden="true"/>Решено {solved} из {tasks.length}<ChevronDown size={16}/>
        </button>
      </div>
      <div id="cpp-index" className="cpp-index" hidden={!indexOpen}>
        {indexOpen&&tasks.map((item,i)=>{
          const current=item.id===id
          const complete=current?draft.solved:others.has(item.id)
          return <a key={item.id} href={item.href} aria-current={current?'page':undefined} onClick={e=>{
            if(e.ctrlKey||e.shiftKey||e.altKey||e.metaKey)return
            if(current){e.preventDefault();showIndex(false)}
            else onNavigate()
          }}>
            <span>{complete?<CircleCheck size={16} aria-label="Решено"/>:i+1}</span>{item.label}
          </a>
        })}
      </div>
      <h3>{exercise.title}{draft.solved&&<span><Check size={15}/>Решено</span>}</h3>
      <p>{exercise.task}</p>
      <div className="cpp-grid">
        <div className="cpp-left">
          <div className="cpp-code">
            <div className="cpp-strip">
              <b><FileCode2 size={16}/>main.cpp</b><span>C++17</span>
              <button onClick={()=>replace(starter)} disabled={draft.code===starter} title="Вернуть заготовку"><RotateCcw size={14}/>Сбросить</button>
            </div>
            <div ref={host} onKeyDownCapture={e=>{
              if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){
                e.preventDefault()
                e.stopPropagation()
                if(!e.repeat)run()
              }
            }}/>
          </div>
          <div className="eng-controls">
            {running?<button className="secondary" onClick={stop}><Square size={15}/>Остановить</button>:
              <button className="primary" onClick={run} aria-keyshortcuts="Control+Enter Meta+Enter">
                <Play size={15}/>Запустить<kbd>Ctrl ↵</kbd>
              </button>}
            <button className="secondary" aria-expanded={help==='hint'} onClick={()=>setHelp(help==='hint'?undefined:'hint')}>
              <Lightbulb size={16}/>Подсказка
            </button>
            <button className="textlink" aria-expanded={help==='answer'} onClick={()=>setHelp(help==='answer'?undefined:'answer')}>
              {help==='answer'?'Скрыть решение':'Решение'}
            </button>
          </div>
          <div className="cpp-info" role="status">
            {running?<span className="cpp-running">{{loading:'Загружаем Clang…',compiling:'Компилируем функцию…',running:'Выполняем проверки…'}[result.kind]}</span>:
              result?.kind==='error'?<div className="cpp-error">
                {result.line?<button onClick={()=>jump(result.line!)}>{result.message}</button>:result.message}
                {result.detail&&<pre>{result.detail}</pre>}
              </div>:
              result?.kind==='result'?<>
                {draft.solved?<span data-score="pass">Все проверки пройдены.</span>:<span>Сравни результаты в отмеченных строках и исправь функцию.</span>}
                {result.output&&<pre>{result.output}</pre>}
              </>:draft.solved?'Решение сохранено в этом браузере. Можно запустить проверки ещё раз.':
                draft.code!==starter?'Запусти проверки для текущего кода.':
                <>Измени функцию и запусти проверки в браузере. {location.protocol!=='file:'&&'При первом запуске загрузится Clang (до 30 МБ).'}</>}
          </div>
          {help&&<div className="cpp-help">
            {help==='hint'?exercise.hint:<>
              <pre><HighlightedCode code={answer} language="C++"/></pre>
              <button className="textlink" onClick={()=>replace(answer)}>Вставить в редактор</button>
            </>}
          </div>}
        </div>
        <Checks exercise={exercise} values={result?.kind==='result'?result.values:undefined}/>
      </div>
      {children}
    </section>
  </div>
}
