import {initializeApp, type FirebaseOptions} from 'firebase/app'
import {
  browserPopupRedirectResolver, browserSessionPersistence, connectAuthEmulator, initializeAuth,
} from 'firebase/auth'
import {
  child, connectDatabaseEmulator, getDatabase, ref, runTransaction, serverTimestamp, set,
  type DatabaseReference,
} from 'firebase/database'
import type {RecordItem} from './content'
import {validate} from './storage'

export function connect(config: FirebaseOptions, emulate: boolean) {
  const {projectId, apiKey, authDomain, databaseURL} = config
  if (!projectId || !apiKey || !authDomain || !databaseURL) throw Error('Incomplete Firebase config')
  const app = initializeApp(config)
  const auth = initializeAuth(app, {
    persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver,
  })
  const db = getDatabase(app)
  if (emulate) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true})
    connectDatabaseEmulator(db, '127.0.0.1', 9000)
  }
  return {auth, db}
}

export type Profile = {records: RecordItem[], answers: Record<string, string>}
type Stored = {records?: Record<string, RecordItem & {savedAt: number}>, answers?: Profile['answers']}
export function decodeProfile(data: Stored | null): Profile {
  const rows = Object.values(data?.records ?? {}).sort((a, b) => a.savedAt - b.savedAt)
  const answers = data?.answers ?? {}
  if (Object.values(answers).some(raw => typeof raw !== 'string')) throw Error('Invalid answers')
  return {records: validate(rows.map(({savedAt, ...record}) => record)), answers}
}

const recordId = (row: RecordItem) => 'r-' + row.id
function encodeRecords(rows: RecordItem[]) {
  return Object.fromEntries(validate(rows).map(row => [recordId(row), {...row, savedAt: serverTimestamp()}]))
}
export function profileRef(db: ReturnType<typeof getDatabase>, uid: string) {
  return ref(db, 'study/' + uid)
}

export async function saveRecord(root: DatabaseReference, record: RecordItem) {
  const [next] = validate([{...record, rev: record.rev + 1}])
  const result = await runTransaction(child(root, 'records/' + recordId(next)), current => {
    if ((current?.rev ?? 0) !== record.rev) return
    return {...next, savedAt: serverTimestamp()}
  }, {applyLocally: false})
  return result.committed ? next : null
}

export function replaceRecords(root: DatabaseReference, rows: RecordItem[]) {
  return set(child(root, 'records'), encodeRecords(rows))
}

// An explicit guest import adds missing entries only, including across simultaneous writes.
export function copyGuest(root: DatabaseReference, guest: Profile) {
  const records = encodeRecords(guest.records)
  return runTransaction(root, (current: Stored | null) => ({
    records: {...records, ...current?.records},
    answers: {...guest.answers, ...current?.answers},
  }), {applyLocally: false})
}
