import {useEffect, useMemo, useRef, useState} from 'react'
import {CloudCheck, CloudOff, Copy, LogOut, RefreshCw} from 'lucide-react'
import {GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type Auth, type User} from 'firebase/auth'
import {child, onValue, ref, set, type Database} from 'firebase/database'
import {connect, copyGuest, decodeProfile, profileRef, replaceRecords, saveRecord, type Profile} from './cloud'
import webConfig from './firebase-web.json'
import App, {Modal} from './page'
import {parseBackup} from './storage'
import {answerId, Guest, guestData, StudyProvider, type Answers, type Cloud} from './study'
import './account.css'

export function withAccount(config: string, emulate: boolean) {
  const options = emulate ? {
    apiKey: 'demo-key', projectId: 'demo-mgpu', authDomain: 'demo-mgpu.firebaseapp.com',
    databaseURL: 'https://demo-mgpu-default-rtdb.firebaseio.com',
  } : config ? JSON.parse(config) : webConfig
  return <Session {...connect(options, emulate)}/>
}

function Session({auth, db}: {auth: Auth, db: Database}) {
  const [user, identify] = useState<User | null>()
  useEffect(() => onAuthStateChanged(auth, identify), [auth])
  if (user === undefined) return <p className="account-loading" role="status">Проверяем вход…</p>
  if (!user) return <Guest account={<Login auth={auth}/>}><App/></Guest>
  // Remount the editor, search and test state before showing a different person's data.
  return <SignedIn key={user.uid} user={user} auth={auth} db={db}/>
}

function Login({auth}: {auth: Auth}) {
  const [busy, setBusy] = useState(false)
  const [error, showError] = useState('')
  async function login() {
    setBusy(true)
    const google = new GoogleAuthProvider()
    google.setCustomParameters({prompt: 'select_account'})
    try { await signInWithPopup(auth, google) }
    catch (err) {
      const code = (err as {code?: string}).code
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') {
        showError(code === 'auth/popup-blocked' ? 'Разреши всплывающие окна для сайта и повтори вход.' :
          code === 'auth/unauthorized-domain' || code === 'auth/operation-not-allowed' ?
            'Для этого сайта ещё не настроен вход через Google.' : 'Проверь соединение и повтори вход через Google.')
      }
    } finally { setBusy(false) }
  }
  return <>
    <button className="account-login" disabled={busy} onClick={login} aria-label="Войти через Google">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09z"/>
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.98.66-2.23 1.05-3.72 1.05-2.86 0-5.29-1.93-6.16-4.53H2.17v2.84A11 11 0 0 0 12 23z"/>
        <path fill="#FBBC05" d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.17a11 11 0 0 0 0 9.88z"/>
        <path fill="#EA4335" d="M12 5.37c1.62 0 3.07.56 4.21 1.65l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.83 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37z"/>
      </svg>
      <span>{busy ? 'Вход…' : <>Войти<span> через Google</span></>}</span>
    </button>
    {error && <Modal title="Не удалось войти" close={() => showError('')}><p role="alert">{error}</p></Modal>}
  </>
}

function SignedIn({user, auth, db}: {user: User, auth: Auth, db: Database}) {
  const root = useMemo(() => profileRef(db, user.uid), [db, user.uid])
  const [profile, show] = useState<Profile>()
  const [connected, online] = useState(false)
  const [unavailable, fail] = useState(false)
  const [pending, count] = useState(0)
  const [menu, open] = useState(false)
  const [message, notify] = useState('')
  const failed = useRef(new Map<string, string>())
  const latest = useRef(new Map<string, Promise<void>>())
  const email = user.email || user.displayName || 'Google'
  useEffect(() => onValue(ref(db, '.info/connected'), snap => online(snap.val() === true)), [db])
  useEffect(() => onValue(root, snapshot => {
    try { show(decodeProfile(snapshot.val())) }
    catch { fail(true) }
  }, () => fail(true)), [root])
  const unsaved = pending > 0 || failed.current.size > 0
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  async function logout() {
    if (unsaved && !window.confirm('Часть изменений ещё не сохранена. Выйти и потерять эти изменения?')) return
    try { await signOut(auth) }
    catch { window.alert('Не удалось выйти из аккаунта. Повтори попытку.') }
  }
  if (unavailable || !profile) return <div className="account-loading">
    <p role="status">{unavailable ? 'Не удалось прочитать данные аккаунта.' : 'Загружаем заметки и ответы…'}</p>
    {(unavailable || !connected) && <button className="secondary" onClick={() => location.reload()}>Повторить</button>}
    <button className="textlink" onClick={logout}>Выйти</button>
  </div>
  async function track<T>(operation: () => Promise<T>) {
    count(n => n + 1)
    try { return await operation() }
    finally { count(n => n - 1) }
  }
  const cloud: Cloud = {
    email, records: profile.records,
    async writeRecord(record) {
      if (!connected) throw Error('Offline')
      return track(() => saveRecord(root, record))
    },
    async restore(json) {
      if (!connected) throw Error('Offline')
      const rows = parseBackup(json, 'в аккаунте ' + email)
      if (rows) await track(() => replaceRecords(root, rows))
      return rows
    },
  }
  const answers: Answers = {
    temporary: new Set(),
    get: key => failed.current.get(key) ?? profile.answers[answerId(key)] ?? null,
    put(key, value) {
      failed.current.delete(key)
      // An older request may fail after the next answer was already selected.
      const request = track(() => set(child(root, 'answers/' + answerId(key)), value))
      latest.current.set(key, request)
      void request.catch(() => {
        if (latest.current.get(key) !== request) return
        failed.current.set(key, value)
        notify('Не удалось сохранить ответы. Повтори отправку до выхода из аккаунта.')
        open(true)
      }).finally(() => {
        if (latest.current.get(key) === request) latest.current.delete(key)
      })
    },
  }
  async function importGuest() {
    try {
      const data = guestData()
      if (!data.records.length && !Object.keys(data.answers).length) return notify('Нет гостевых данных для копирования.')
      if (!window.confirm('Это твои гостевые записи и ответы? Скопировать их в ' + email + '? Данные в аккаунте не будут заменены. Оригиналы останутся в браузере.')) return
      await track(() => copyGuest(root, data))
      notify('Копирование завершено. Существующие записи и ответы сохранены.')
    } catch { notify('Не удалось скопировать гостевые данные.') }
  }
  const status = failed.current.size ? 'Не все ответы сохранены' : !connected ?
    'Нет связи. Дождись синхронизации перед выходом.' : pending ? 'Сохраняем изменения…' : 'Все изменения сохранены'
  const SyncIcon = failed.current.size || !connected ? CloudOff : pending ? RefreshCw : CloudCheck
  const account = <>
    <button className="account-user" title={email + ' · ' + status} aria-label={'Аккаунт ' + email + '. ' + status}
      onClick={() => open(true)} aria-haspopup="dialog">
      <SyncIcon size={17}/><span>{user.displayName || email}</span>
      <b aria-hidden="true">{Array.from(user.displayName || email)[0].toUpperCase()}</b>
    </button>
    {menu && <Modal title="Мой аккаунт" close={() => {open(false); notify('')}}>
      <p>{email}</p>
      <div className="account-status" role="status"><SyncIcon size={18}/>{status}</div>
      <p>Заметки, ответы и статистика доступны на других устройствах после входа через Google. На общем компьютере выйди из аккаунта, когда закончишь.</p>
      {message && <p role="status">{message}</p>}
      <div className="account-actions">
        {!!failed.current.size && <button className="primary" onClick={() => {
          notify('')
          for (const [key, value] of failed.current) answers.put(key, value)
        }}>Повторить отправку</button>}
        <button className="secondary" disabled={!connected || unsaved} onClick={importGuest}><Copy size={16}/>Скопировать гостевые данные</button>
        <button className="textlink" onClick={logout}><LogOut size={16}/>Выйти</button>
      </div>
    </Modal>}
  </>
  return <StudyProvider value={{cloud, answers, account}}><App/></StudyProvider>
}
