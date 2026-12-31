import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createServer} from 'vite'
import {deleteApp, initializeApp} from 'firebase/app'
import {connectAuthEmulator, getAuth, GoogleAuthProvider, signInAnonymously, signInWithCredential} from 'firebase/auth'
import {child, connectDatabaseEmulator, get, getDatabase, goOffline, onValue, set} from 'firebase/database'

// Requires only the two local emulators. Never read credentials or production configuration.
const server = await createServer({server: {middlewareMode: true, watch: null, hmr: false}})
const apps = []
const subscriptions = []
const config = {
  projectId: 'demo-mgpu', apiKey: 'demo-key',
  databaseURL: 'https://demo-mgpu-default-rtdb.firebaseio.com',
}
async function client(sub) {
  const app = initializeApp(config, randomUUID())
  apps.push(app)
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', {disableWarnings: true})
  const db = getDatabase(app)
  connectDatabaseEmulator(db, '127.0.0.1', 9000)
  if (!sub) return {auth, db}
  const token = JSON.stringify({sub, email: sub + '@example.test', email_verified: true})
  const {user} = await signInWithCredential(auth, GoogleAuthProvider.credential(token))
  return {db, uid: user.uid}
}

try {
  const {copyGuest, decodeProfile, profileRef, replaceRecords, saveRecord} = await server.ssrLoadModule('/src/cloud.ts')
  const {answerId} = await server.ssrLoadModule('/src/study.tsx')
  const {fullTest, topicTests, sectionTests, startTest, finishTest, restoreProgress, empty} = await server.ssrLoadModule('/src/testModel.ts')
  const {parseAttempts} = await server.ssrLoadModule('/src/gpuQuiz.ts')
  const {quizzes, attemptsKey} = await server.ssrLoadModule('/src/dualQuestions.ts')
  const sub = randomUUID()
  const [a, b, guest] = await Promise.all([client(sub), client(randomUUID()), client()])
  const root = profileRef(a.db, a.uid)
  await new Promise((resolve, reject) => subscriptions.push(onValue(root, resolve, reject)))
  const note = {id: 'one', kind: 'note', title: 'Личное', body: 'Текст', status: 0, tag: '0', rev: 0}
  const first = await saveRecord(root, note)
  assert.equal(first.rev, 1)
  assert.equal(await saveRecord(root, note), null)
  const attempt = startTest(empty)
  attempt.run.items[0].answer = 2
  const key = answerId(fullTest.key)
  const answers = Object.fromEntries([...topicTests, ...sectionTests].map(test =>
    [answerId(test.key), JSON.stringify(startTest(empty, false, test))]))
  answers[key] = JSON.stringify(attempt)
  answers[answerId('mgpu-voxels-lab.check.v1.roadmap.6.5.2')] = 'Проверь себя\n1'
  const quizKey = answerId(attemptsKey + '.balance')
  const quiz = {balance: {answers: [2], index: 1}}
  answers[quizKey] = JSON.stringify(quiz)
  await set(child(root, 'answers'), answers)
  await assert.rejects(get(root.parent), /permission.?denied/i)
  for (const {db} of [b, guest]) {
    const other = profileRef(db, a.uid)
    await assert.rejects(get(other), /permission.?denied/i)
    await assert.rejects(get(child(other, 'answers/' + key)), /permission.?denied/i)
    await assert.rejects(set(child(other, 'records/r-one'), null), /permission.?denied/i)
    await assert.rejects(set(child(other, 'answers/' + key), 'x'), /permission.?denied/i)
  }
  const anonymous = (await signInAnonymously(guest.auth)).user
  const anonymousRoot = profileRef(guest.db, anonymous.uid)
  await assert.rejects(get(anonymousRoot), /permission.?denied/i)
  await assert.rejects(set(child(anonymousRoot, 'answers'), answers), /permission.?denied/i)
  await assert.rejects(set(child(root, 'records/r-one/status'), 3), /permission.?denied/i)
  await assert.rejects(set(child(root, 'answers/unexpected'), 'x'), /permission.?denied/i)
  await assert.rejects(set(child(root, 'answers'), 'x'), /permission.?denied/i)
  assert.equal((await get(profileRef(b.db, b.uid))).exists(), false)
  await copyGuest(root, {records: [{...first, title: 'Гость'}, {...first, id: 'two'}], answers: {[key]: '{}'}})
  const secondDevice = await client(sub)
  assert.equal(secondDevice.uid, a.uid)
  const remote = profileRef(secondDevice.db, a.uid)
  const read = async () => decodeProfile((await get(remote)).val())
  const saved = await read()
  assert.deepEqual(saved.answers, answers)
  assert.deepEqual(parseAttempts(saved.answers[quizKey], quizzes), quiz)
  assert.equal(saved.records.length, 2)
  assert.deepEqual(saved.records.find(row => row.id === 'one'), first)
  assert.deepEqual(restoreProgress(saved.answers[key]).run, attempt.run)
  await saveRecord(root, {...first, deleted: true})
  assert.equal((await read()).records.find(row => row.id === 'one').deleted, true)
  await replaceRecords(root, [])
  assert.deepEqual((await read()).records, [])
  assert.deepEqual((await read()).answers, saved.answers)
  for (const item of attempt.run.items) item.answer ??= 0
  const finished = finishTest(attempt)
  await set(child(root, 'answers/' + key), JSON.stringify(finished))
  const restored = restoreProgress((await read()).answers[key])
  assert.deepEqual(restored.history, finished.history)
  assert.deepEqual(restored.result, finished.result)
  assert.equal(restored.best, fullTest.size - 1)
  console.log('OK: profile isolation, revisions, guest import, notes and answers on a second device')
} finally {
  subscriptions.forEach(stop => stop())
  for (const app of apps) goOffline(getDatabase(app))
  await Promise.all(apps.map(deleteApp))
  await server.close()
}
// The web SDK keeps background timers alive in Node after deleting the apps.
process.exit(0)
