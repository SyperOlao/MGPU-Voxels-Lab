import {useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowLeft,ArrowRight,Check,ChevronDown,ChevronLeft,ChevronRight,CircleCheck,CircleHelp,CircleX,Code2,type LucideIcon,RotateCcw} from 'lucide-react'
import {CppLab,showPractice} from './cppLab'
import type {Practice} from './cppPractice'
import {parseAttempts,type Attempt,type QuizBank} from './gpuQuiz'
import {useStudy} from './study'

type Chapter={id:string,path:string,title:string,description:string}
type Chapters=readonly Chapter[]
type NavProps={chapters:Chapters,current?:Chapter,label:string,Icon:LucideIcon,close:()=>void}

export function CourseNav({chapters,current,label,Icon,close}:NavProps){
  const group=chapters[0].path.split('/')[0]
  const topicsId=group.replace(/-(gpu|render)$/,'')+'-topics'
  const active=useRef<HTMLAnchorElement>(null)
  const [expanded,expand]=useState(!!current)
  useEffect(()=>{if(current)expand(true)},[current])
  useEffect(()=>{
    if(expanded&&current)active.current?.scrollIntoView({block:'nearest'})
  },[expanded,current])
  return <div className="dc-nav">
    <div className={'dc-parent'+(current?' active':'')}>
      <a href={'#'+group} title={label} onClick={()=>{expand(true);close()}}><Icon/><span>{label}</span></a>
      <button aria-controls={topicsId} aria-expanded={expanded} aria-label={(expanded?'Свернуть':'Развернуть')+' подразделы «'+label+'»'}
        onClick={()=>expand(!expanded)}><ChevronDown size={16}/></button>
    </div>
    <div id={topicsId} className="dc-topics" hidden={!expanded}>
      {chapters.map((c,i)=><a key={c.id} href={'#'+c.path} onClick={close} ref={current===c?active:null} aria-current={current===c?'page':undefined}>
        <span>{i+1}</span>{c.title}
      </a>)}
    </div>
  </div>
}

function CourseMenu({chapter,chapters,index,practice}:{chapter:Chapter,chapters:Chapters,index:number,practice?:Practice}){
  const [open,show]=useState(false)
  const prev=chapters[index-1],next=chapters[index+1]
  return <section className="dc-index card">
    <div className="dc-row">
      <button aria-expanded={open} aria-controls="dc-toc" onClick={()=>show(!open)}>
        <span>{index+1} / {chapters.length}</span>{chapter.title}<ChevronDown size={17}/>
      </button>
      <div className="dc-track" aria-hidden="true">{chapters.map((c,i)=><i key={c.id} data-current={index===i}/>)}</div>
      {practice&&<button className="dc-practice" aria-label="К практике C++" onClick={showPractice}>
        <Code2 size={17}/><b>К практике </b>C++
      </button>}
      {prev&&<a href={'#'+prev.path} className="icon" aria-label={'Назад · '+prev.title} title={prev.title}><ChevronLeft/></a>}
      {next&&<a href={'#'+next.path} className="icon" aria-label={'Далее · '+next.title} title={next.title}><ChevronRight/></a>}
    </div>
    <div id="dc-toc" hidden={!open}>
      {chapters.map((c,i)=><a key={c.id} href={'#'+c.path} onClick={()=>show(false)} aria-current={c===chapter?'page':undefined}>
        <strong>{i+1}. {c.title}</strong><span>{c.description}</span>
      </a>)}
    </div>
  </section>
}

const initial:Attempt={answers:[],index:0}
function Quiz({chapter,chapters,quizzes,attempt,update}:{
  chapter:Chapter,chapters:Chapters,quizzes:QuizBank,attempt:Attempt,update:(value:Attempt)=>void
}){
  const {answers,index}=attempt
  const questions=quizzes[chapter.id],question=questions[index]
  const selected=answers[index],answered=selected!==undefined
  const score=answers.filter((value,i)=>value===questions[i].correct).length
  const final=chapter.id==='test'
  const repeat=final?new Set(quizzes.test.filter((q,i)=>answers[i]!==q.correct).map(q=>q.topic)):null
  return <section className="card sg-part dc-quiz">
    <div className="dc-question">
      <h2>{question?<CircleHelp/>:<CircleCheck/>}{question?(final?'Разбор ситуаций':'Проверь себя'):'Результат'}</h2>
      <span>{question?'Вопрос '+(index+1):'Верно '+score} из {questions.length}</span>
    </div>
    {question?<div className="dc-task" key={index}>
      <h3>{question.text}</h3>
      <div className="dc-answers">
        {question.choices.map((choice,i)=>{
          const good=answered&&i===question.correct,bad=i===selected&&!good
          return <button key={i} aria-pressed={i===selected} aria-disabled={answered}
            className={good?'dc-good':bad?'dc-bad':''}
            onClick={()=>{if(!answered)update({index,answers:[...answers,i]})}}>
            <span>{good?<Check size={17}/>:bad?<CircleX size={17}/>:'АБВ'[i]}</span>{choice}
          </button>
        })}
      </div>
      <div aria-live="polite">
        {answered&&<p><b>{selected===question.correct?'Верно.':'Правильный ответ — «'+question.choices[question.correct]+'».'}</b> {question.why}</p>}
      </div>
      {answered&&<button className="primary" onClick={()=>update({answers,index:index+1})}>
        {index+1<questions.length?'Следующий вопрос':'Показать результат'}<ArrowRight size={16}/></button>}
    </div>:<>
      <p role="status">{score===questions.length?'Все ответы верны.':final?'Вернись к темам, где были ошибки, или пройди тест ещё раз.':'Можно повторить опыт выше и попробовать ещё раз.'}</p>
      {repeat&&<div className="dc-review">{chapters.map(c=>c.id!=='test'&&repeat.has(c.id)&&
        <a className="textlink" key={c.id} href={'#'+c.path}>{c.title}<ChevronRight size={16}/></a>)}</div>}
      <button className="secondary" onClick={()=>update(initial)}><RotateCcw size={16}/>Пройти ещё раз</button>
    </>}
  </section>
}

type CourseProps={
  chapter:Chapter
  chapters:Chapters
  quizzes:QuizBank
  attemptsKey:string
  practice?:Practice
  previous?:{path:string,title:string}
  children:ReactNode
}

export function GpuCourse({chapter,chapters,quizzes,attemptsKey,previous,practice,children}:CourseProps){
  const index=chapters.indexOf(chapter)
  const prev=chapters[index-1]??previous,next=chapters[index+1]
  const {answers}=useStudy()
  const id=chapter.id
  const key=attemptsKey+'.'+id
  const attempts=parseAttempts(answers.get(key)??answers.get(attemptsKey),quizzes)
  function record(value:Attempt){
    answers.put(key,JSON.stringify({[id]:value}))
  }
  return <>
    <CourseMenu key={id} chapter={chapter} chapters={chapters} index={index} practice={practice}/>
    {children}
    {practice&&<CppLab {...practice}/>}
    <div className="sg-lesson">
      {quizzes[id]&&<Quiz key={id} chapter={chapter} chapters={chapters} quizzes={quizzes} attempt={attempts[id]??initial} update={record}/>}
      <div className="dc-pager">
        {prev&&<a href={'#'+prev.path} className="textlink"><ArrowLeft size={17}/>{prev.title}</a>}
        <a href={'#'+(next?.path??chapters[0].path)} className="primary">{next?.title??'К началу'}<ArrowRight size={17}/></a>
      </div>
    </div>
  </>
}
