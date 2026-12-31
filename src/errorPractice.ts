import {
  createRun, fullTest, mistakes, restorePracticeLog, sectionTests, shuffle, testKey, validItems,
  type PracticeLog, type Run, type Test,
} from './testModel'
import {questionInfo, type QuestionStat} from './testStats'
import type {Prompt, Topic} from './testQuestions'

// Keep practice outside the graded test registry. The keys here are the same
// canonical question IDs used by the statistics, including section-only tasks.
const bank: Record<string, Prompt & {topic: Topic}> = {}
for (const test of [fullTest, ...sectionTests]) {
  for (const id of Object.keys(test.bank)) {
    const {key, topic, prompt} = questionInfo(test, id)
    bank[key] = {...prompt, topic}
  }
}
export const errorTest = {
  id: 'mistakes', title: 'Тест по частым ошибкам', key: testKey + '.mistakes', size: 10, bank,
} satisfies Test
function stageTest<S extends 'repeated' | 'learning'>(id: S, title: string) {
  return {id, title, key: testKey + '.' + id, size: Object.keys(bank).length, bank} satisfies Test
}
export const repeatedTest = stageTest('repeated', 'Тест по повторным ошибкам')
export const learningTest = stageTest('learning', 'Тест «Закрепить»')
export const stageTests = [repeatedTest, learningTest]
export type StageTest = typeof stageTests[number]

export type Practice = PracticeLog & {run: Run, covered: string[]}

// Stats already rank by miss count, then by whether the latest answer was
// wrong. Reserve a place for the hardest question in every represented topic.
export function nextBatch(ranked: QuestionStat[], previous?: Practice) {
  const seen = new Set(previous?.covered)
  const available = ranked.filter(q => !seen.has(q.key))
  const picked = new Set<string>()
  const topics = new Set<Topic>()
  for (const {key, topic} of available) {
    if (!topics.has(topic)) picked.add(key)
    topics.add(topic)
  }
  for (const {key} of available) {
    if (picked.size >= errorTest.size) break
    picked.add(key)
  }
  return [...picked]
}

export function startBatch(ids: string[], previous?: PracticeLog & {covered?: string[]}): Practice {
  // Starting another cycle clears coverage only, never the training history.
  const prior = previous?.covered ?? []
  const covered = ids.some(id => prior.includes(id)) ? [...ids] : [...prior, ...ids]
  return {...previous, run: createRun(shuffle([...ids]), true), covered}
}

export function retryMissed(practice: Practice): Practice {
  const ids = mistakes(practice.run.items).map(q => q.id)
  return ids.length ? {...practice, run: createRun(shuffle(ids), true)} : practice
}

// A stale selection (e.g. after importing a different graded history) must
// not prevent reading past training results or erase them on a new start.
export function readPractice(raw: string | null, ranked?: QuestionStat[]): {current?: Practice, log: PracticeLog} {
  if (!raw) return {log: {}}
  try {
    const {run, covered, practiceHistory}: Practice = JSON.parse(raw)
    const valid = run?.practice === true && Number.isInteger(run.index) && run.index >= 0 &&
      validItems(run.items, run.index === run.items?.length, errorTest) && run.index <= run.items.length
    const log = restorePracticeLog(practiceHistory, errorTest, valid ? run : undefined)
    if (!valid || !ranked || !Array.isArray(covered) || covered.length > ranked.length) return {log}
    const eligible = new Set(ranked.map(q => q.key))
    const seen = new Set(covered)
    if (seen.size !== covered.length || !covered.every(id => eligible.has(id)) ||
      !run.items.every(q => seen.has(q.id))) return {log}
    return {current: {run, covered, ...log}, log}
  } catch {
    return {log: {}}
  }
}
