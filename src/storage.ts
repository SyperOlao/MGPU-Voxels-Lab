import type {RecordItem} from './content'

export const storageKey = 'mgpu-voxels-lab.v1'
const limits = {task: 2, file: 2, issue: 3, note: 0}

export function validate(data: unknown): RecordItem[] {
  if (!Array.isArray(data)) throw Error('Неверный формат копии')
  const ids = new Set<string>()
  for (const r of data) {
    if (!r || typeof r.id !== 'string' || !/^[a-z0-9-]{1,60}$/.test(r.id) ||
        ids.has(r.id) || !Number.isSafeInteger(r.rev) || r.rev < 1 ||
        typeof r.kind !== 'string' || !Object.hasOwn(limits, r.kind) ||
        !Number.isInteger(r.status) || r.status < 0 || r.status > limits[r.kind as keyof typeof limits] ||
        typeof r.title !== 'string' || !r.title.trim() || r.title.length > 200 ||
        typeof r.body !== 'string' || r.body.length > 12000 ||
        typeof r.tag !== 'string' || r.tag.length > 100 ||
        (r.deleted !== undefined && typeof r.deleted !== 'boolean')) {
      throw Error('Некорректная запись')
    }
    ids.add(r.id)
  }
  return data
}

export function readRecords(): RecordItem[] {
  return validate(JSON.parse(localStorage.getItem(storageKey) ?? '[]'))
}

export function writeRecord(record: RecordItem): RecordItem | null {
  const all = readRecords()
  const old = all.find(x => x.id === record.id)
  if ((old?.rev ?? 0) !== record.rev) return null
  const next = {...record, rev: record.rev + 1}
  const updated = [...all.filter(x => x.id !== next.id), next]
  localStorage.setItem(storageKey, JSON.stringify(validate(updated)))
  return next
}

export function backup(records = readRecords()) {
  const json = JSON.stringify({format: storageKey, records}, null, 2)
  const url = URL.createObjectURL(new Blob([json], {type:'application/json'}))
  const link = document.createElement('a')
  link.download = 'mgpu-records-' + new Date().toISOString().slice(0,10) + '.backup.json'
  link.href = url
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

export function parseBackup(json: string, target: string): RecordItem[] | null {
  const data = JSON.parse(json)
  if (data?.format !== storageKey) throw Error('Неверный формат копии')
  const rows = validate(data.records)
  if (!window.confirm('Заменить все правки '+target+' записями из копии ('+rows.length+')? Это действие нельзя отменить.')) return null
  return rows
}

export function restore(json: string): RecordItem[] | null {
  const rows = parseBackup(json, 'в этом браузере')
  if (!rows) return null
  localStorage.setItem(storageKey, JSON.stringify(rows))
  return rows
}
