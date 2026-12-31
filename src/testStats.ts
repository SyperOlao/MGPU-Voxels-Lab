import {questions, type Prompt, type Topic} from './testQuestions'
import {completedAttempts, fullTest, sectionTests, topicIds, topicTests, unsure, type Progress, type Test} from './testModel'
import type {Section} from './sectionTests'

// The general and themed tests reuse questions from the short tests.
// The same question should have one error counter across all three formats.
const sectionTopic: Record<Section, Topic> = {
  chunks: 'blocks', raycast: 'blocks',
  generation: 'world', streaming: 'world', seed: 'world',
  greedy: 'mesh', compute: 'mesh', exchange: 'frame',
  'dual-gpu': 'dual', 'dual-buffers': 'dual', 'voxel-gpu': 'dual',
  'project-map': 'frame', architecture: 'frame', engine: 'frame', 'cpu-render': 'frame',
  'single-gpu': 'frame', buffers: 'frame', render: 'frame', profiling: 'frame',
}
const exceptions: Record<string, Topic> = {
  'exchange.share': 'dual', 'exchange.early': 'dual', 'exchange.pair': 'dual',
  'exchange.free': 'dual', 'exchange.clocks': 'dual',
  'project-map.start': 'mesh', 'project-map.edit': 'mesh', 'project-map.cpuCopy': 'mesh',
  'project-map.travel': 'world', 'project-map.save': 'world', 'project-map.slot': 'world',
  'project-map.quit': 'world', 'architecture.relief': 'world', 'architecture.uploads': 'mesh',
}

export function questionInfo(test: Test, id: string) {
  const prompt = test.bank[id]
  const key = 'topic' in prompt ? id : test.id + '.' + id
  const topic = questions[key]?.topic ?? exceptions[key] ?? sectionTopic[test.id as Section]
  return {key, topic, prompt}
}

type QuestionInfo = {key: string, prompt: Prompt, topic: Topic}
type Answer = QuestionInfo & {choice: number}
export type QuestionStat = QuestionInfo & {
  times: number, missed: number, unsure: number,
  lastChoice: number, lastMiss: number,
}
type Point = {source: Test, number: number, at: number, score: number, total: number}
export type Stats<T extends Test | undefined = Test | undefined> = {
  test: T, total: number, correct: number, skipped: number, distinct: number,
  mistakes: QuestionStat[], pending: QuestionStat[], history: Point[],
}

function accumulator<T extends Test | undefined>(test: T) {
  const history: Point[] = []
  const questions = new Map<string, QuestionStat>()
  let total = 0, correct = 0, skipped = 0

  function add(source: Test, number: number, at: number, answers: Answer[]) {
    if (!answers.length) return
    let score = 0
    for (const {key, topic, prompt, choice} of answers) {
      const question = questions.get(key) ?? {
        key, topic, prompt, times: 0, missed: 0, unsure: 0, lastChoice: choice, lastMiss: 0,
      }
      question.times++
      question.lastChoice = choice
      if (choice === 0) score++
      else {
        question.missed++
        question.lastMiss = choice
        if (choice === unsure) {
          question.unsure++
          skipped++
        }
      }
      questions.set(key, question)
    }
    correct += score
    total += answers.length
    history.push({source, number, at, score, total: answers.length})
  }

  function summary(): Stats<T> {
    const mistakes = [...questions.values()].filter(q => q.missed)
      .sort((a, b) => b.missed - a.missed || Number(a.lastChoice === 0) - Number(b.lastChoice === 0) ||
        a.times - b.times || a.key.localeCompare(b.key))
    const pending = mistakes.filter(q => q.lastChoice !== 0)
    return {
      test, total, correct, skipped, distinct: questions.size, mistakes, pending,
      history: history.slice().reverse(),
    }
  }
  return {add, summary}
}

export function priorities(groups: Stats<Test>[]) {
  // Rank by the proportion of distinct questions still unresolved. Retrying
  // one question many times must not crowd out the rest of the topic.
  return groups.filter(group => group.pending.length)
    .sort((a, b) => b.pending.length / b.distinct - a.pending.length / a.distinct ||
      b.pending.length - a.pending.length)
}

export function buildStats(load: (test: Test) => Progress) {
  const overall = accumulator(undefined)
  const general = accumulator(fullTest)
  const short = accumulator(undefined)
  const topics = topicTests.map(test => accumulator(test))
  const sections = sectionTests.map(test => accumulator(test))
  let incomplete = false
  const attempts = [fullTest, ...topicTests, ...sectionTests].flatMap(source => {
    const progress = load(source)
    const records = completedAttempts(progress)
    if (records.length < progress.count) incomplete = true
    return records.map(({answers, at}, i) => ({
      source, at, number: progress.count - records.length + i + 1,
      answers: answers.map(([id, choice]) => ({...questionInfo(source, id), choice})),
    }))
  }).sort((a, b) => a.at - b.at)

  for (const {source, number, at, answers} of attempts) {
    overall.add(source, number, at, answers)
    if (source === fullTest) general.add(source, number, at, answers)
    const section = sectionTests.indexOf(source)
    if (section !== -1) {
      short.add(source, number, at, answers)
      sections[section].add(source, number, at, answers)
    }
    topicIds.forEach((topic, i) => {
      topics[i].add(source, number, at, answers.filter(answer => answer.topic === topic))
    })
  }
  return {
    overall: overall.summary(), general: general.summary(), short: short.summary(), incomplete,
    topics: topics.map(t => t.summary()), sections: sections.map(t => t.summary()),
  }
}
