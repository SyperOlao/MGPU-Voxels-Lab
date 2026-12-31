import {useState,type ReactNode} from 'react'
import {ArrowUpRight,BookOpen,Search} from 'lucide-react'

export type Term<Topic extends string>=[Topic,string,string,string]
type DictionaryProps={
  title:string
  placeholder:string
  entries:Term<string>[]
  chapters:readonly {id:string,path:string}[]
  action?:ReactNode
  children?:ReactNode
}

const normalize=(s:string)=>s.toLowerCase().replaceAll('ё','е')
export function CourseDictionary({title,placeholder,entries,chapters,action,children}:DictionaryProps){
  const [query,search]=useState('')
  const found=entries.filter(([,ru,en,text])=>normalize(ru+' '+en+' '+text).includes(normalize(query.trim())))
  return <section className="card sg-part">
    <div className="sg-row">
      <h2><BookOpen/>{title}</h2>
      {action}
      <label className="sg-search"><Search size={17}/><input type="search" aria-label="Найти термин" placeholder={placeholder} value={query} onChange={e=>search(e.target.value)}/></label>
    </div>
    <div className="sg-dictionary">
      {found.map(([id,ru,en,text])=><details key={en}>
        <summary>{ru} <span>{en}</span></summary>
        <p>{text}</p>
        <a className="textlink" href={'#'+chapters.find(c=>c.id===id)!.path}>К примеру<ArrowUpRight size={16}/></a>
      </details>)}
      {!found.length&&<p>Термин не найден. Попробуй часть слова или английское название.</p>}
    </div>
    {children}
  </section>
}
