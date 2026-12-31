import {errorTest, learningTest, readPractice, repeatedTest, stageTests, type StageTest} from './errorPractice'
import {
  createRun, finishPractice, fullTest, restorePracticeLog, sectionTests, shuffle, topicIds, topicTests, validItems,
  type PracticeLog, type Run, type Test,
} from './testModel'
import type {Topic} from './testQuestions'
import {questionInfo} from './testStats'

export const stages = ['repeated', 'missed', 'learning', 'mastered'] as const
export type Stage = typeof stages[number]
type Answer = {at: number, source: string, choice: number}
export type PracticeQuestion = {
  key: string, stage: Stage, missed: number, streak: number, answers: Answer[]
}

// Merge by question, not by test. A correct answer in a mixed batch can
// confirm a previous success in a short lesson's practice, and vice versa.
export function buildPracticeStats(load: (test: Test) => PracticeLog, mixed?: PracticeLog,
  logs: Partial<Record<StageTest['id'], PracticeLog>> = {}) {
  const sources = [
    ...[fullTest, ...topicTests, ...sectionTests].map(test => ({test, log: load(test)})),
    {test: errorTest, log: mixed},
    ...stageTests.map(test => ({test, log: logs[test.id]})),
  ]
  const attempts = sources.flatMap(({test, log}) =>
    (log?.practiceHistory ?? []).map(({at, answers}) => ({test, at, answers}))
  ).sort((a, b) => a.at - b.at)
  const byKey = new Map<string, PracticeQuestion>()
  for (const {test, at, answers} of attempts) {
    for (const [id, choice] of answers) {
      const key = test.bank === errorTest.bank ? id : questionInfo(test, id).key
      const row: PracticeQuestion = byKey.get(key) ?? {key, stage: 'missed', missed: 0, streak: 0, answers: []}
      row.answers.push({at, source: test.title, choice})
      if (choice === 0) {
        row.streak++
        row.stage = row.streak >= 2 ? 'mastered' : 'learning'
      } else {
        row.streak = 0
        row.missed++
        row.stage = row.missed >= 2 ? 'repeated' : 'missed'
      }
      byKey.set(key, row)
    }
  }
  const questions = [...byKey.values()].sort((a, b) =>
    stages.indexOf(a.stage) - stages.indexOf(b.stage) || b.missed - a.missed ||
    b.answers[b.answers.length - 1].at - a.answers[a.answers.length - 1].at)
  const counts = {repeated: 0, missed: 0, learning: 0, mastered: 0}
  for (const row of questions) counts[row.stage]++
  return {questions, counts, total: attempts.length, legacy: attempts.some(a => !a.at)}
}

// Each topic and the all-topics test can be paused independently. Completed
// runs share one timeline and remain available for review when statuses change.
export type PracticeScope = Topic | 'all'
export type StageState = PracticeLog & {runs: Partial<Record<PracticeScope, Run>>}
const scopes: PracticeScope[] = ['all', ...topicIds]
export const practiceScope = (value?: string) => scopes.find(scope => scope === value) ?? 'all'

export function readStage(raw: string | null, test: StageTest): StageState {
  const runs: StageState['runs'] = {}
  if (!raw) return {runs}
  try {
    const saved: StageState = JSON.parse(raw)
    for (const scope of scopes) {
      const run = saved.runs?.[scope]
      if (run?.practice !== true || !Number.isInteger(run.index) || run.index < 0 ||
        !validItems(run.items, run.index === run.items?.length, test) || run.index > run.items.length) continue
      if (scope === 'all' || run.items.every(item => test.bank[item.id].topic === scope)) runs[scope] = run
    }
    return {runs, ...restorePracticeLog(saved.practiceHistory, test)}
  } catch {
    return {runs}
  }
}

// The statistics page and both tests must see the same history before
// deciding which questions are still eligible, including after a reload.
export function practiceReport(load: (test: Test) => PracticeLog, get: (key: string) => string | null) {
  const saved = {
    repeated: readStage(get(repeatedTest.key), repeatedTest),
    learning: readStage(get(learningTest.key), learningTest),
  }
  return {...buildPracticeStats(load, readPractice(get(errorTest.key)).log, saved), saved}
}

export function stageSelection(test: StageTest, questions: PracticeQuestion[], saved: StageState, scope: PracticeScope) {
  const ids = questions.filter(q => q.stage === test.id &&
    (scope === 'all' || test.bank[q.key].topic === scope)).map(q => q.key)
  const run = saved.runs[scope]
  const review = run && run.index === run.items.length ? run : undefined
  const eligible = new Set(ids)
  // Another training may have resolved a question while this one was paused.
  const items = run && !review ? run.items.filter(item => eligible.has(item.id)) : []
  const paused = run && items.length ? {...run, items, index: Math.max(0, items.indexOf(run.items[run.index]))} : undefined
  const missed = review?.items.filter(item => item.answer !== 0 && eligible.has(item.id)).map(item => item.id) ?? []
  function start(retry = false) {
    const selection = retry ? missed : ids
    return selection.length ? createRun(shuffle([...selection]), true) : undefined
  }
  return {ids, paused, review, missed, start}
}

export function saveStage(saved: StageState, scope: PracticeScope, run: Run, finish = false, at = Date.now()): StageState {
  const state = {...saved, run}
  const {run: next, ...log} = finish ? finishPractice(state, at) : state
  return {...log, runs: {...saved.runs, [scope]: next}}
}
