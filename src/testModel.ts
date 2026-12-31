import {questions, topics, type Prompt, type Topic} from './testQuestions'
import {sections, type Section} from './sectionTests'
import {extraQuestions} from './extraQuestions'

export const topicIds = Object.keys(topics) as Topic[]
export const perTopic = 3
export const total = topicIds.length * perTopic
export const unsure = -1
export type Entry = {id: string, order: number[], answer: number | null}
export type Run = {items: Entry[], index: number, practice: boolean}
type Series = {ids: string[], score: number}
// Both histories store the original answer index, independent of display order.
export type AttemptRecord = {at: number, answers: [string, number][]}
export type PracticeLog = {practiceHistory?: AttemptRecord[]}
export type Progress = PracticeLog & {
  count: number, best: number, result?: Entry[], run?: Run, series?: Series, history?: AttemptRecord[]
}
export const empty: Progress = {count: 0, best: 0}
export const testKey = 'mgpu-voxels-lab.testing.v1'

export type Test = {
  id: string, title: string, bank: Record<string, Prompt>, size: number, key: string
}
// Preserve the original storage key and the 3-per-topic sampling for the full test.
export const fullTest: Test = {id: 'all', title: 'Общий тест', bank: questions, size: total, key: testKey}
function focusedTest(id: string, title: string, size: number, bank: Test['bank']): Test {
  return {id, title, bank, size, key: testKey + '.' + id}
}
export const topicTests = topicIds.map(id => focusedTest(id, topics[id], 6,
  Object.fromEntries(Object.entries(questions).filter(([, q]) => q.topic === id))))
export const sectionTests = (Object.keys(sections) as Section[]).map(id =>
  focusedTest(id, sections[id].title, 4, {...sections[id].bank, ...extraQuestions[id]}))
export const poolSize = (test: Test) => Object.keys(test.bank).length
const tests = [fullTest, ...topicTests, ...sectionTests]
export const testFor = (id: string) => tests.find(test => test.id === id)
export const testHash = (test: Test) => '#testing/' + test.id

export function gradeScale(size: number) {
  const [excellent, good, pass] = size === total ? [14, 12, 9] : [size, size - 1, size - 2]
  return [
    {min: excellent, mark: 5, label: 'Отлично'},
    {min: good, mark: 4, label: 'Хорошо'},
    {min: pass, mark: 3, label: 'Удовлетворительно'},
    {min: 0, mark: 2, label: 'Стоит повторить основы'},
  ]
}
export const grade = (score: number, size = total) => gradeScale(size).find(g => score >= g.min)!
export const correct = (item: Entry) => item.answer === 0
export const mistakes = (items: Entry[]) => items.filter(item => !correct(item))
export const forTopic = (items: Entry[], topic: Topic, bank: Record<string, {topic: Topic}> = questions) =>
  items.filter(item => bank[item.id].topic === topic)

export function shuffle<T>(values: T[]) {
  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[values[i], values[j]] = [values[j], values[i]]
  }
  return values
}

// Older saves contain just the last result. Count it as the first set in the series.
export function currentSeries({series, result = []}: Progress): Series {
  return series ?? {ids: result.map(item => item.id), score: result.filter(correct).length}
}

function drawQuestions(progress: Progress, test: Test) {
  const {ids} = currentSeries(progress)
  // Even across the boundary between two series, avoid the most recent set.
  const used = new Set(ids.length === poolSize(test) ? progress.result?.map(q => q.id) : ids)
  const draw = (bank: Test['bank'], n: number) =>
    shuffle(Object.keys(bank).filter(id => !used.has(id))).slice(0, n)
  return test.id === fullTest.id
    ? topicTests.flatMap(({bank}) => draw(bank, perTopic))
    : draw(test.bank, test.size)
}

export function createRun(ids: string[], practice: boolean): Run {
  const items = ids.map(id => ({id, order: shuffle([0, 1, 2]), answer: null}))
  return {items, index: 0, practice}
}

export function startTest(progress: Progress, practice = false, test = fullTest): Progress {
  const ids = practice ? mistakes(progress.result ?? []).map(item => item.id) : drawQuestions(progress, test)
  return ids.length ? {...progress, run: createRun(ids, practice)} : progress
}

function record(items: Entry[], at: number): AttemptRecord {
  return {at, answers: items.map(item => [item.id, item.answer!])}
}

export function completedAttempts(progress: Progress): AttemptRecord[] {
  // The last result is the only recoverable set of answers in a legacy save.
  return progress.history ?? (progress.result ? [record(progress.result, 0)] : [])
}

// Commit the completed run and its history in one save, for both kinds of practice.
export function finishPractice<T extends PracticeLog & {run?: Run}>(state: T, at = Date.now()): T {
  const {run} = state
  if (!run?.practice || run.index >= run.items.length || run.items.some(item => item.answer === null)) return state
  return {
    ...state, run: {...run, index: run.items.length},
    practiceHistory: [...(state.practiceHistory ?? []), record(run.items, at)],
  }
}

export function finishTest(progress: Progress, at = Date.now()): Progress {
  const run = progress.run
  if (!run) return progress
  if (run.practice) return finishPractice(progress, at)
  if (run.items.some(item => item.answer === null)) return progress
  const score = run.items.filter(correct).length
  const ids = run.items.map(item => item.id)
  const prior = currentSeries(progress)
  // A repeated ID starts a fresh series, including a retry already in flight
  // when upgrading from the old fixed question sets.
  const restart = ids.some(id => prior.ids.includes(id))
  return {
    ...(progress.practiceHistory && {practiceHistory: progress.practiceHistory}),
    count: progress.count + 1,
    best: Math.max(progress.best, score),
    result: run.items,
    history: [...completedAttempts(progress), record(run.items, at)],
    series: restart ? {ids, score} : {ids: prior.ids.concat(ids), score: prior.score + score},
  }
}

// Reject incomplete or obsolete attempts before using saved IDs as question keys.
export function validItems(items: Entry[], finished: boolean, test: Test): boolean {
  return Array.isArray(items) && items.length > 0 && items.length <= test.size &&
    items.every(item => item && typeof item.id === 'string' && Object.hasOwn(test.bank, item.id) &&
      Array.isArray(item.order) && item.order.length === 3 && [0, 1, 2].every(n => item.order.includes(n)) &&
      (item.answer === null ? !finished : item.answer === unsure || item.order.includes(item.answer))) &&
    new Set(items.map(item => item.id)).size === items.length
}

function completeSet(items: Entry[], test: Test) {
  return items.length === test.size && (test.id !== fullTest.id ||
    topicIds.every(topic => forTopic(items, topic).length === perTopic))
}

function validSeries({ids, score}: Series, result: Entry[], count: number, test: Test) {
  if (!Array.isArray(ids) || ids.length > poolSize(test) || ids.length % test.size ||
    ids.length > count * test.size || new Set(ids).size !== ids.length ||
    !ids.every(id => typeof id === 'string' && Object.hasOwn(test.bank, id))) return false
  const last = ids.length - test.size
  const previousScore = score - result.filter(correct).length
  if (!Number.isInteger(score) || previousScore < 0 || previousScore > last ||
    !result.every((item, i) => ids[last + i] === item.id)) return false
  return test.id !== fullTest.id || topicIds.every(topic =>
    ids.filter(id => questions[id].topic === topic).length === ids.length / topicIds.length)
}

function validRecord(attempt: AttemptRecord, test: Test) {
  if (!attempt || !Number.isSafeInteger(attempt.at) || attempt.at < 0 || attempt.at > 8640000000000000 ||
    !Array.isArray(attempt.answers) || !attempt.answers.length || attempt.answers.length > test.size) return false
  const ids = new Set<string>()
  for (const pair of attempt.answers) {
    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== 'string' ||
      !Object.hasOwn(test.bank, pair[0]) || ![unsure, 0, 1, 2].includes(pair[1])) return false
    ids.add(pair[0])
  }
  return ids.size === attempt.answers.length
}

export function restorePracticeLog(history: unknown, test: Test, run?: Run): PracticeLog {
  const saved = Array.isArray(history) ? history.filter(item => validRecord(item, test)) : []
  if (saved.length) return {practiceHistory: saved}
  // Old versions kept only the most recent review, with no completion date.
  if (run?.practice && run.index === run.items.length) return {practiceHistory: [record(run.items, 0)]}
  return {}
}

function validHistory(history: AttemptRecord[], result: Entry[], count: number, test: Test) {
  if (!Array.isArray(history) || !history.length || history.length > count) return false
  for (const attempt of history) {
    if (!validRecord(attempt, test) || attempt.answers.length !== test.size) return false
    if (test.id === fullTest.id && topicIds.some(topic =>
      attempt.answers.filter(([id]) => questions[id].topic === topic).length !== perTopic)) return false
  }
  const last = history[history.length - 1].answers
  return result.every((item, i) => last[i][0] === item.id && last[i][1] === item.answer)
}

function restoreRun(run: Run | undefined, result: Entry[] | undefined, test: Test) {
  if (!run || !Number.isInteger(run.index) || run.index < 0 || typeof run.practice !== 'boolean' ||
    !validItems(run.items, run.index === run.items?.length, test)) return
  if (run.practice) {
    const missed = mistakes(result ?? [])
    if (run.index > missed.length || run.items.length !== missed.length ||
      run.items.some((item, i) => item.id !== missed[i].id)) return
  } else if (run.index >= test.size || !completeSet(run.items, test)) return
  return run
}

export function restoreProgress(raw: string | null, test = fullTest): Progress {
  if (!raw) return empty
  try {
    const {count, best, result, run, series, history, practiceHistory}: Progress = JSON.parse(raw)
    if (!Number.isSafeInteger(count) || count < 0 || !Number.isInteger(best) || best < 0 || best > test.size) return empty
    if (count === 0 ? result !== undefined || best !== 0 :
      !result || !validItems(result, true, test) || !completeSet(result, test) || result.filter(correct).length > best) return empty
    const active = restoreRun(run, result, test)
    const saved: Progress = {count, best, result, ...restorePracticeLog(practiceHistory, test, active)}
    if (series && result && validSeries(series, result, count, test)) saved.series = series
    if (history && result && validHistory(history, result, count, test)) saved.history = history
    if (active) saved.run = active
    return saved
  } catch {
    return empty
  }
}
