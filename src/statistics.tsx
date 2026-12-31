import {useMemo, useState} from 'react'
import {ArrowLeft, ArrowRight, BookOpen, ChartColumn, CheckCircle2, ChevronDown, ChevronRight, CircleHelp, CircleX, History, ListRestart, Target} from 'lucide-react'
import {withUnit} from './assembly'
import {fullTest, sectionTests, testHash, topicIds, topicTests, unsure, type Progress, type Test} from './testModel'
import {topics} from './testQuestions'
import {buildStats, priorities, type QuestionStat, type Stats} from './testStats'
import {errorTest, learningTest, nextBatch, readPractice, stageTests, startBatch, type StageTest} from './errorPractice'
import {
  practiceReport, practiceScope, saveStage, stageSelection, stages,
  type PracticeQuestion, type PracticeScope, type Stage, type StageState,
} from './practiceStats'
import {useStudy} from './study'
import './statistics.css'

export const statsHash = (test?: Test) => '#testing/stats' + (test ? '/' + test.id : '')
const sectionsHash = statsHash() + '/sections'
export const practiceStatsHash = statsHash() + '/practice'
export const practiceSuffix = (topic: PracticeScope) => topic === 'all' ? '' : '/' + topic
const pct = (n: number, total: number) => total ? Math.round(100 * n / total) : 0
const questionCount = (n: number) => withUnit(n, 'вопрос', 'вопроса', 'вопросов')
const date = new Intl.DateTimeFormat('ru-RU', {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'})

function Meter({value}: {value: number}) {
  return <div className="ts-meter" aria-hidden="true"><i style={{width: value + '%'}}/></div>
}

function PracticeInvite({ranked, scope}: {ranked: QuestionStat[], scope?: string}) {
  const {answers} = useStudy()
  const url = testHash(errorTest) + (scope ? '/' + scope : '')
  const {current, log} = readPractice(answers.get(errorTest.key), ranked)
  const run = current?.run
  const paused = run && run.index < run.items.length
  const next = nextBatch(ranked, current)
  const ids = paused ? run.items.map(q => q.id) : next.length ? next : nextBatch(ranked)
  const topicCount = new Set(ids.map(id => errorTest.bank[id].topic)).size
  function launch() {
    if (!paused) answers.put(errorTest.key, JSON.stringify(startBatch(ids, current ?? log)))
    location.hash = url
  }
  return <section className="card test-box ts-practice">
    <div>
      <h2><ListRestart/>{errorTest.title}</h2>
      <p>{paused ? 'Ответов дано ' + run.items.filter(q => q.answer !== null).length + ' из ' + ids.length :
        questionCount(ids.length)} · {withUnit(topicCount, 'тема', 'темы', 'тем')}</p>
      <p>Вопросы из всех тем, включая ответы «Пока не знаю». Результаты тренировок учитываются отдельно от оценок.</p>
    </div>
    <div>
      <button className="primary" onClick={launch}>
        {paused ? 'Продолжить тренировку' : current && next.length ? 'Следующая подборка' : 'Начать тренировку'}
        <ArrowRight size={16}/>
      </button>
      {current && !paused && <a className="textlink" href={url}>Последний разбор</a>}
      {scope && !['practice', 'sections'].includes(scope) &&
        <a className="textlink" href={practiceStatsHash}>Статистика тренировок</a>}
    </div>
  </section>
}

const stageTitle = {repeated: 'Повторные ошибки', missed: 'Одна ошибка', learning: 'Закрепить', mastered: 'Усвоено'}
const stageHelp = {
  all: 'Сначала идут вопросы, в которых ты снова ошиблась на последней тренировке.',
  repeated: 'Ты ошиблась в последней попытке и хотя бы раз до неё.',
  missed: 'В последней попытке ты впервые ошиблась на этом вопросе.',
  learning: 'В прошлый раз ты ответила на эти вопросы верно. Попробуй ещё раз без подсказок.',
  mastered: 'На эти вопросы ты ответила верно как минимум два раза подряд.',
}
const outcome = (choice: number) => choice === 0 ? 'Верно' : choice === unsure ? 'Пока не знаю' : 'Ошибка'

function PracticeRow({row}: {row: PracticeQuestion}) {
  const {key, answers, stage, missed, streak} = row
  const {topic, text, choices, why, lesson} = errorTest.bank[key]
  const [limit, show] = useState(5)
  return <details className="ts-question ts-drill">
    <summary>
      <div>
        <div className="ts-question-meta">
          <b data-stage={stage}>{stageTitle[stage]}</b>
          <span>{topics[topic]}</span>
          <span>Ошибок — {missed} из {answers.length}</span>
          {streak > 0 && <span>Верно подряд — {streak}</span>}
        </div>
        <strong>{text}</strong>
        <div className="ts-recent">
          <span>{answers.length > 5 ? 'Последние 5 ответов' : 'Ответы по порядку'}</span>
          {answers.slice(-5).map(({choice, at}, i) => {
            const Icon = choice === 0 ? CheckCircle2 : choice === unsure ? CircleHelp : CircleX
            const label = outcome(choice) + (at ? ' · ' + date.format(at) : '')
            return <span key={i} role="img" aria-label={label} title={label} className={choice === 0 ? 'ts-up' : 'ts-down'}>
              <Icon size={16}/>
            </span>
          })}
        </div>
      </div>
      <ChevronDown size={18}/>
    </summary>
    <div className="ts-answer">
      <p><b>Верный ответ — {choices[0]}</b></p>
      <p>{why}</p>
      <a className="textlink" href={'#' + lesson}><BookOpen size={16}/>Открыть урок<ArrowRight size={15}/></a>
      <h3>История ответов</h3>
      {answers.slice(-limit).reverse().map(({source, at, choice}, i) =>
        <div key={answers.length - i} className="ts-drill-answer">
          <small>№{answers.length - i} · {at ? date.format(at) : 'До обновления'} · {source}</small>
          <b className={choice === 0 ? 'ts-up' : 'ts-down'}>{outcome(choice)}</b>
          {choice !== unsure && ' — ' + choices[choice]}
        </div>)}
      {answers.length > limit && <button className="textlink" onClick={() => show(limit + 5)}>Более ранние ответы<ChevronDown size={16}/></button>}
    </div>
  </details>
}

function StageInvite({test, questions, saved, topic}: {
  test: StageTest, questions: PracticeQuestion[], saved: StageState, topic: PracticeScope,
}) {
  const {answers} = useStudy()
  const {ids, paused, review, start} = stageSelection(test, questions, saved, topic)
  const url = testHash(test) + practiceSuffix(topic)
  const learning = test === learningTest
  const Icon = learning ? CheckCircle2 : ListRestart
  const empty = learning ? 'Пока нет вопросов для закрепления' : 'Повторных ошибок пока нет'
  function launch() {
    const run = paused ?? start()
    if (!run) return
    answers.put(test.key, JSON.stringify(saveStage(saved, topic, run)))
    location.hash = url
  }
  return <section className="ts-stage" data-stage={test.id} aria-labelledby={test.id + '-test-title'}>
    <div>
      <h3 id={test.id + '-test-title'}><Icon size={18}/>{test.title}</h3>
      <p>{paused ? 'Ответов дано ' + paused.items.filter(q => q.answer !== null).length + ' из ' + paused.items.length :
        ids.length ? questionCount(ids.length) : empty} · {topic === 'all' ? 'Все темы' : topics[topic]}</p>
      {ids.length > 0 && <small>{learning ? 'Ещё один верный ответ переведёт вопрос в «Усвоено».' :
        'Здесь только вопросы со статусом «Повторные ошибки».'}</small>}
    </div>
    {(ids.length > 0 || review) && <div className="ts-stage-actions">
      {ids.length > 0 && <button className="primary" onClick={launch}>
        {paused ? 'Продолжить тест' : learning ? 'Проверить себя' : 'Пройти тест'}<ArrowRight size={16}/>
      </button>}
      {review && <a className="textlink" href={url}>Последний разбор</a>}
    </div>}
  </section>
}

function PracticeProgress({load, ranked, initialTopic}: {
  load: (test: Test) => Progress, ranked: QuestionStat[], initialTopic?: string,
}) {
  const {answers} = useStudy()
  const {questions, counts, total, legacy, saved} = useMemo(() => practiceReport(load, answers.get), [load, answers])
  const [stage, select] = useState<Stage | 'all'>('all')
  const [topic, choose] = useState(practiceScope(initialTopic))
  const [limit, show] = useState(8)
  const byTopic = questions.filter(q => topic === 'all' || errorTest.bank[q.key].topic === topic)
  const availableTests = stageTests.filter(test => stage === 'all' || stage === test.id)
  const list = byTopic.filter(q => stage === 'all' || q.stage === stage)
  const filters = ['all', ...stages] as const
  if (!total) return <section className="card test-box ts-empty">
    <History size={28}/><div><h2>Пока нет завершённых тренировок</h2>
      <p>Пройди тест по частым ошибкам или выбери «Работа над ошибками» после обычного теста. Ответы появятся здесь, когда откроешь результат.</p></div>
    {!ranked.length && <a href="#testing" className="primary">Выбрать тест<ArrowRight size={16}/></a>}
  </section>
  return <>
    <section className="card ts-totals" aria-label="Итоги работы над ошибками">
      <div><span>Тренировок</span><strong>{total}</strong><small>{questionCount(questions.length)} в работе</small></div>
      <div><span>Усвоено</span><strong className="ts-up">{counts.mastered}</strong><small>Два верных ответа подряд или больше</small></div>
      <div><span>Закрепить</span><strong>{counts.learning}</strong><small>Нужен ещё один верный ответ</small></div>
      <div><span>С ошибками</span><strong>{counts.missed + counts.repeated}</strong><small>Из них с повторными — {counts.repeated}</small></div>
    </section>
    {legacy && <p className="ts-note">Для старых тренировок доступен только последний сохранённый разбор каждого теста без даты.</p>}
    <section className="card test-box ts-drills">
      <div className="split">
        <h2><Target/>Вопросы из тренировок</h2>
        <select aria-label="Тема вопроса" value={topic} onChange={event => {choose(practiceScope(event.target.value)); show(8)}}>
          <option value="all">Все темы</option>
          {topicIds.map(id => <option key={id} value={id}>{topics[id]}</option>)}
        </select>
      </div>
      <p>{stageHelp[stage]} Нажми на вопрос, чтобы увидеть свои ответы и разбор.</p>
      <div className="tabs" role="group" aria-label="Статус вопроса">
        {filters.map(id => <button key={id} aria-pressed={stage === id} className={stage === id ? 'on' : ''}
          onClick={() => {select(id); show(8)}}>
          {id === 'all' ? 'Все' : stageTitle[id]} ({id === 'all' ? byTopic.length : byTopic.filter(q => q.stage === id).length})
        </button>)}
      </div>
      {availableTests.length > 0 && <div className="ts-stage-tests">
        {availableTests.map(test => <StageInvite key={test.id} test={test} questions={questions} topic={topic} saved={saved[test.id]}/>)}
      </div>}
      {!list.length && !availableTests.length && <p role="status">{byTopic.length ? 'В этой группе пока нет вопросов.' : 'По этой теме ещё нет завершённых тренировок.'}</p>}
      {list.slice(0, limit).map(row => <PracticeRow key={row.key} row={row}/>)}
      {list.length > limit && <button className="textlink ts-more" onClick={() => show(limit + 8)}>Ещё {questionCount(Math.min(list.length - limit, 8))}<ChevronDown size={16}/></button>}
    </section>
  </>
}

function Totals({stats, review}: {stats: Stats, review: () => void}) {
  const {correct, total, history, distinct, skipped, pending} = stats
  const last = history[0]
  return <section className="card ts-totals" aria-label="Итоги тестирования">
    <div><span>Верных ответов</span><strong>{pct(correct, total)}%</strong><small>{correct} из {total}</small></div>
    <div><span>Попыток в истории</span><strong>{history.length}</strong><small>Последняя — {last.score} из {last.total}</small></div>
    <div><span>Разных вопросов</span><strong>{distinct}</strong><small>«Пока не знаю» — {skipped}</small></div>
    <div><span>К повторению</span><strong>{pending.length}</strong>
      {pending.length ? <button className="textlink" onClick={review}>К вопросам<ArrowRight size={14}/></button> :
        <small>По последнему ответу</small>}</div>
  </section>
}

function Breakdown({groups, sections}: {groups: Stats<Test>[], sections: boolean}) {
  const ordered = groups.slice().sort((a, b) => Number(!!b.total) - Number(!!a.total))
  return <section className="card test-box ts-breakdown">
    <h2><ChartColumn/>{sections ? 'Прогресс по разделам' : 'Прогресс по темам'}</h2>
    <p>Открой строку, чтобы увидеть динамику и разобрать ошибки.</p>
    {ordered.map(group => {
      const {test, total, correct, history} = group
      const value = pct(correct, total)
      return <a className="ts-row" href={statsHash(test)} key={test.id}>
        <span>
          <b>{test.title}</b>
          <small>{total ? 'Верно ' + correct + ' из ' + total + ' · ' + withUnit(history.length, 'попытка', 'попытки', 'попыток') : 'Ещё нет результатов'}</small>
        </span>
        <Meter value={value}/>
        <strong>{total ? value + '%' : '—'}</strong>
        <ChevronRight size={17}/>
      </a>
    })}
  </section>
}

function Recommendations({groups, started, sections}: {groups: Stats<Test>[], started: boolean, sections: boolean}) {
  const list = priorities(groups).slice(0, 3)
  return <section className="ts-recommend">
    <h2><Target/>Что повторить</h2>
    {!started ? <p>После первого теста здесь появятся подсказки по твоим ответам.</p> :
      !list.length ? <p>Все последние ответы верны. Проверь себя на новых заданиях или выбери ещё одну тему.</p> :
      <>
        <p>В начале списка — {sections ? 'разделы' : 'темы'} с наибольшей долей ошибок. По каждому вопросу учитывается последний ответ.</p>
        {list.map(({test, pending, distinct}, i) =>
          <a key={test.id} href={statsHash(test)} className="ts-suggestion">
            <b>{i + 1}</b>
            <span>{test.title}<small>К повторению — {pending.length} из {distinct}</small></span>
            <ChevronRight size={17}/>
          </a>)}
      </>}
  </section>
}

function Mistake({item}: {item: QuestionStat}) {
  const {prompt, times, missed, lastChoice, lastMiss} = item
  return <details className="ts-question">
    <summary>
      <div>
        <div className="ts-question-meta">
          <b>Ошибок — {missed} из {times}</b>
          <span>{topics[item.topic]}</span>
          {lastChoice === 0 && <span className="ts-fixed"><CheckCircle2 size={15}/>Последний ответ верный</span>}
        </div>
        <strong>{prompt.text}</strong>
      </div>
      <ChevronDown size={18}/>
    </summary>
    <div className="ts-answer">
      <p>Неверных ответов — {missed - item.unsure}. «Пока не знаю» — {item.unsure}.</p>
      <p>При последней ошибке ты выбрала «{lastMiss === unsure ? 'Пока не знаю' : prompt.choices[lastMiss]}».</p>
      <p><b>Верный ответ — {prompt.choices[0]}</b></p>
      <p>{prompt.why}</p>
      <a className="textlink" href={'#' + prompt.lesson}><BookOpen size={16}/>Открыть урок<ArrowRight size={15}/></a>
    </div>
  </details>
}

function CommonMistakes({stats, unresolved, filter}: {stats: Stats, unresolved: boolean, filter: (onlyPending: boolean) => void}) {
  const [limit, show] = useState(5)
  const list = unresolved ? stats.pending : stats.mistakes
  return <section className="card test-box ts-errors" id="frequent-mistakes" tabIndex={-1}>
    <div className="split">
      <h2><ListRestart/>Частые ошибки</h2>
      {!!stats.mistakes.length && <div className="tabs">
        <button className={!unresolved ? 'on' : ''} aria-pressed={!unresolved} onClick={() => {filter(false); show(5)}}>Все ({stats.mistakes.length})</button>
        <button className={unresolved ? 'on' : ''} aria-pressed={unresolved} onClick={() => {filter(true); show(5)}}>К повторению ({stats.pending.length})</button>
      </div>}
    </div>
    <p>{list.length ? 'Сначала вопросы с наибольшим числом ошибок, включая «Пока не знаю». Нажми на вопрос, чтобы открыть объяснение.' :
      unresolved ? 'Все вопросы с ошибками ты уже решила верно в следующих тестах.' : 'Пока все ответы верны.'}</p>
    {list.slice(0, limit).map(item => <Mistake key={item.key} item={item}/>)}
    {list.length > limit && <button className="textlink ts-more" onClick={() => show(limit + 5)}>Ещё {questionCount(Math.min(list.length - limit, 5))}<ChevronDown size={16}/></button>}
  </section>
}

function AttemptHistory({stats}: {stats: Stats}) {
  const [limit, show] = useState(6)
  const [latest, previous] = stats.history
  const diff = previous ? pct(latest.score, latest.total) - pct(previous.score, previous.total) : 0
  return <section className="card test-box ts-history">
    <h2><History/>История попыток</h2>
    {!previous || !latest.at ? <p>После следующей попытки можно будет сравнить результаты.</p> :
      stats.test && <p>Последние две попытки — {pct(previous.score, previous.total)}% → {pct(latest.score, latest.total)}%.
        {diff !== 0 && <b className={diff > 0 ? 'ts-up' : 'ts-down'}> {diff > 0 ? '+' : '−'}{Math.abs(diff)} п. п.</b>}</p>}
    {stats.history.slice(0, limit).map(({source, number, at, score, total}) => {
      const value = pct(score, total)
      return <div className="ts-history-row" key={source.id + ':' + number}>
        <span><b>{source.title} · №{number}</b><small>{at ? date.format(at) : 'До обновления · без даты'}</small></span>
        <Meter value={value}/>
        <span>{score} из {total}</span><strong>{value}%</strong>
      </div>
    })}
    {stats.history.length > limit && <button className="textlink ts-more" onClick={() => show(limit + 6)}>Более ранние попытки<ChevronDown size={16}/></button>}
  </section>
}

export function Statistics({scope, load, temporary, initialTopic}: {
  scope?: string, load: (test: Test) => Progress, temporary: boolean, initialTopic?: string,
}) {
  const [unresolved, filter] = useState(false)
  function review() {
    filter(true)
    const target = document.getElementById('frequent-mistakes')
    target?.focus({preventScroll: true})
    target?.scrollIntoView({block: 'start'})
  }
  const data = useMemo(() => buildStats(load), [load])
  const practice = scope === 'practice'
  const sections = scope === 'sections'
  const groups = sections ? data.sections : data.topics
  const stats = [data.general, ...data.topics, ...data.sections].find(s => s.test?.id === scope)
    ?? (sections ? data.short : data.overall)
  const selected = stats.test
  const isShort = selected && sectionTests.includes(selected)
  const isTopic = selected && topicTests.includes(selected)
  const target = selected ?? fullTest
  const started = stats.total > 0
  return <div className="testing test-stats">
    {selected && <a className="textlink ts-back" href={isShort ? sectionsHash : statsHash()}><ArrowLeft size={16}/>{isShort ? 'Все разделы' : 'Вся статистика'}</a>}
    <div className="split ts-head">
      <div>
        <h2>{selected?.title ?? (practice ? 'Работа над ошибками' : sections ? 'Короткие тесты' : 'Мой прогресс')}</h2>
        <p>{practice ? 'Здесь собраны все завершённые тренировки. «Пока не знаю» считается ошибкой.' :
          isTopic ? 'Здесь учтены только вопросы этой темы из всех завершённых тестов.' :
          selected ? 'Результаты завершённых попыток по этому тесту.' :
            sections ? 'Только проверки в конце учебных разделов.' : 'Общий тест, тесты по темам и короткие проверки по разделам.'}</p>
      </div>
      {selected ? <a className="primary" href={testHash(target)}>К тесту<ArrowRight size={16}/></a> :
        <div className="test-pages ts-scope">
          <a href={statsHash()} aria-current={!sections && !practice ? 'page' : undefined}>По темам</a>
          <a href={sectionsHash} aria-current={sections ? 'page' : undefined}>По разделам</a>
          <a href={practiceStatsHash} aria-current={practice ? 'page' : undefined}>Работа над ошибками</a>
        </div>}
    </div>
    {temporary && <p role="status">Браузер не смог сохранить часть результатов. Они доступны до перезагрузки страницы.</p>}
    {practice && <PracticeProgress load={load} ranked={data.overall.mistakes} initialTopic={initialTopic}/>}
    {data.overall.mistakes.length > 0 && <PracticeInvite ranked={data.overall.mistakes} scope={scope}/>}
    {!practice && <>
    {started ? <Totals stats={stats} review={review}/> :
      <section className="card test-box ts-empty">
        <ChartColumn size={28}/><div><h2>Пока нет завершённых попыток</h2>
          <p>Заверши тест, чтобы увидеть долю верных ответов, ошибки и рекомендации.</p></div>
        {!selected && <a href={sections ? '#testing' : testHash(fullTest)} className="primary">{sections ? 'Выбрать тест' : 'К общему тесту'}<ArrowRight size={16}/></a>}
      </section>}
    {data.incomplete && stats.history.some(point => !point.at) &&
      <p className="ts-note">Из старых попыток в статистику вошёл только последний сохранённый разбор каждого теста.</p>}
    {!selected && <div className="test-grid">
      <Breakdown groups={groups} sections={sections}/>
      <div className="card test-box ts-side">
        <Recommendations groups={groups} started={started} sections={sections}/>
        {!sections && <a className="textlink" href={statsHash(fullTest)}>Статистика общего теста<ArrowRight size={15}/></a>}
      </div>
    </div>}
    {started && <>
      {selected && <AttemptHistory stats={stats}/>}
      <CommonMistakes stats={stats} unresolved={unresolved} filter={filter}/>
      {!selected && <AttemptHistory stats={stats}/>}
    </>}
    <p className="ts-note">{!data.overall.mistakes.length && 'Тест по частым ошибкам появится после первой ошибки. '}Здесь учитываются только завершённые обычные тесты. «Пока не знаю» считается ошибкой.</p>
    </>}
  </div>
}
