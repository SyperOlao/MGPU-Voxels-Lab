import {createContext, useContext, useEffect, useReducer, type ReactNode} from 'react'
import type {RecordItem} from './content'
import {readRecords} from './storage'

export type Answers = {
  get: (key: string) => string | null
  put: (key: string, value: string) => void
  temporary: ReadonlySet<string>
}
export type Cloud = {
  records: RecordItem[]
  writeRecord: (record: RecordItem) => Promise<RecordItem | null>
  restore: (json: string) => Promise<RecordItem[] | null>
  email: string
}
type Study = {answers: Answers, cloud?: Cloud, account?: ReactNode}
const StudyContext = createContext<Study | null>(null)
export const StudyProvider = StudyContext.Provider
export function useStudy() {
  const study = useContext(StudyContext)
  if (!study) throw Error('Missing StudyProvider')
  return study
}

// Keep the original guest keys. Lesson quizzes belong to the current tab.
const memory = new Map<string, string>()
const storage = (key: string) => key.startsWith('mgpu-voxels-lab.testing.') ? localStorage : sessionStorage
function guestAnswer(key: string) {
  if (memory.has(key)) return memory.get(key)!
  try { return storage(key).getItem(key) } catch { return null }
}

export function Guest({children, account}: {children: ReactNode, account?: ReactNode}) {
  const [, refresh] = useReducer(n => n + 1, 0)
  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (!event.key || event.key.startsWith('mgpu-voxels-lab.testing.')) refresh()
    }
    window.addEventListener('storage', changed)
    return () => window.removeEventListener('storage', changed)
  }, [])
  const answers: Answers = {
    get: guestAnswer,
    temporary: new Set(memory.keys()),
    put(key, value) {
      try {
        storage(key).setItem(key, value)
        memory.delete(key)
      } catch { memory.set(key, value) }
      refresh()
    }
  }
  return <StudyProvider value={{answers, account}}>{children}</StudyProvider>
}

// Only collect study data when the owner explicitly requests a copy.
export function guestData() {
  const keys = new Set(memory.keys())
  for (const store of [localStorage, sessionStorage]) {
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i)!
      if (/^mgpu-voxels-lab\.(testing|[a-z]+-quiz|check)\.v1(\.[a-zA-Z0-9-]+)*$/.test(key)) keys.add(key)
    }
  }
  const answers: Record<string, string> = {}
  for (const key of keys) {
    const value = guestAnswer(key)
    if (value) answers[answerId(key)] = value
  }
  return {records: readRecords(), answers}
}

// Firebase paths cannot contain dots. Study keys have no underscores.
export const answerId = (key: string) => key.replaceAll('.', '_')
export function useQuickCheck(id: string, question: string) {
  const {answers} = useStudy()
  const key = 'mgpu-voxels-lab.check.v1.' + id
  const value = answers.get(key)
  const prefix = question + '\n'
  return [value?.startsWith(prefix) ? Number(value.slice(prefix.length)) : undefined,
    (i: number) => answers.put(key, prefix + i)] as const
}
