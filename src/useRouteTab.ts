import {useEffect,useState} from 'react'

// Keep a lab's selected example in its URL without adding history entries
// for every tab change. Embedded labs can keep their tabs local.
export function useRouteTab(base:string, suffixes:readonly string[], fallback=0) {
  const read=()=>{
    if(!base||typeof location==='undefined'||!location.hash.startsWith(base))return fallback
    const index=suffixes.indexOf(location.hash.slice(base.length))
    return index<0?fallback:index
  }
  const [index,setIndex]=useState(read)
  useEffect(()=>{
    if(!base)return
    const sync=()=>setIndex(read())
    sync()
    window.addEventListener('hashchange',sync)
    return ()=>window.removeEventListener('hashchange',sync)
  },[base,suffixes,fallback])
  const select=(next:number)=>{
    if(next===index)return
    setIndex(next)
    if(base)window.history.replaceState(null,'',base+suffixes[next])
  }
  return [index,select] as const
}
