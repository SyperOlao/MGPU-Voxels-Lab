import {useEffect, useMemo, useRef, useState, type ReactNode} from 'react'
import {useStudy} from './study'
import {
  ArrowLeft, ArrowRight, BookOpen, Boxes, ChevronRight, CircleCheck, CircleHelp, CircleX,
  ChartNoAxesCombined, Columns2, Grid3x3, Layers, ListChecks, Mountain, RotateCcw,
} from 'lucide-react'
import {Statistics, practiceStatsHash, practiceSuffix, statsHash} from './statistics'
import {buildStats, type QuestionStat} from './testStats'
import {errorTest, learningTest, nextBatch, readPractice, retryMissed, stageTests, startBatch, type Practice, type StageTest} from './errorPractice'
import {practiceReport, practiceScope, saveStage, stageSelection} from './practiceStats'
import {withUnit} from './assembly'
import {questions, topics, type Topic} from './testQuestions'
import {
  correct, currentSeries, finishPractice, finishTest, forTopic, fullTest, grade, gradeScale, mistakes, poolSize, restoreProgress,
  sectionTests, startTest, testFor, testHash, topicIds, topicTests, total, unsure,
  type Entry, type Progress, type Run, type Test,
} from './testModel'
import './testing.css'

const icons = {blocks: Boxes, world: Mountain, mesh: Grid3x3, frame: Layers, dual: Columns2}
const unknownLabel = 'Пока не знаю'
const questionCount = (n: number) => withUnit(n, 'вопрос', 'вопроса', 'вопросов')
const topicBank = (test: Test) => test.bank === errorTest.bank ? errorTest.bank : questions
const hasTopics = (test: Test) => test === fullTest || test.bank === errorTest.bank
const questionLabel = (test: Test, id: string) => hasTopics(test)
  ? topics[topicBank(test)[id].topic] : test.title

function GradeScale({size, score}: {size: number, score?: number}) {
  const grades = gradeScale(size)
  return <div className="test-scale">
    <span>Оценка по числу верных ответов</span>
    <div>{grades.map(({mark, min}, i) => {
      const max = i ? grades[i-1].min - 1 : size
      return <span key={mark} data-current={score !== undefined && grade(score, size).mark === mark}>
        <b>«{mark}»</b>{min === max ? min : min + '–' + max}
      </span>
    })}</div>
  </div>
}

function Topics({test, items}: {test: Test, items: Entry[]}) {
  return <section className="card test-box test-topics">
    <h2>Результаты по темам</h2>
    {topicIds.map(topic => {
      const Icon = icons[topic]
      const group = forTopic(items, topic, topicBank(test))
      if (!group.length) return null
      const score = group.filter(correct).length
      return <a className="test-topic" key={topic} href={testHash(testFor(topic)!)}
        aria-label={topics[topic] + ' · верно ' + score + ' из ' + group.length + ' · открыть тест по теме'}>
        <Icon size={19}/><span>{topics[topic]}</span>
        {group.length <= 3 && <div className="test-meter" aria-hidden="true">
          {group.map(item => <i key={item.id} data-ok={correct(item)}/>)}
        </div>}
        <b>{score} из {group.length}</b><ChevronRight size={16}/>
      </a>
    })}
    <small>Выбери тему, чтобы пройти её отдельно.</small>
  </section>
}

function testStatus(test: Test, {run, result}: Progress) {
  if (run && run.index < run.items.length) {
    const done = run.items.filter(item => item.answer !== null).length
    return {started: true, action: 'Продолжить', info: (run.practice ? 'Тренировка' : 'В процессе') + ' · ' + done + ' из ' + run.items.length}
  }
  if (result) {
    const score = result.filter(correct).length
    return {started: true, action: 'Результат и повтор', info: 'Верно ' + score + ' из ' + test.size + ' · оценка ' + grade(score, test.size).mark}
  }
  return {started: false, action: 'Начать тест', info: questionCount(test.size) + ' из ' + poolSize(test)}
}

function TestChoice({test}: {test: Test}) {
  const Icon = icons[test.id as Topic]
  const {answers} = useStudy()
  const {info, action} = testStatus(test, restoreProgress(answers.get(test.key), test))
  return <a className="test-choice" href={testHash(test)} aria-label={test.title + ' · ' + info + ' · ' + action}>
    {Icon && <Icon size={19}/>}
    <span><b>{test.title}</b><small>{info}</small></span><ChevronRight size={17}/>
  </a>
}

export function LessonTest({section}: {section: string}) {
  const {answers} = useStudy()
  const test = sectionTests.find(t => t.id === section)
  if (!test) return null
  const progress = restoreProgress(answers.get(test.key), test)
  const {action, info} = testStatus(test, progress)
  return <section className="card test-invite">
    <div><h2><ListChecks/>Тест по разделу «{test.title}»</h2><small>{info}</small></div>
    <div className="test-invite-actions">
      {progress.result && <a className="textlink" href={statsHash(test)}><ChartNoAxesCombined size={17}/>Статистика</a>}
      <a className="primary" href={testHash(test)}>{action}<ArrowRight size={16}/></a>
    </div>
  </section>
}

function TopicPicker({current}: {current?: Test}) {
  return <section className="card test-box test-picker">
    <h2>{current && topicTests.includes(current) ? 'Другие темы' : 'Тесты по темам'}</h2>
    {topicTests.filter(test => test !== current).map(test => <TestChoice key={test.id} test={test}/>)}
  </section>
}

function TestIndex() {
  const {answers} = useStudy()
  const {started, action, info} = testStatus(fullTest, restoreProgress(answers.get(fullTest.key)))
  return <div className="testing">
    <div className="test-grid">
      <section className="card test-box test-intro">
        <h2><ListChecks/>Общий тест</h2>
        <strong>{questionCount(total)} · все пять тем</strong>
        <p>В каждой попытке по три вопроса на тему. Задания не повторяются, пока не пройдёшь все {poolSize(fullTest)}. Если сомневаешься, выбери «{unknownLabel}». В конце увидишь оценку и разбор.</p>
        <GradeScale size={total}/>
        <div className="test-actions">
          <a className="primary" href={testHash(fullTest)}>{action}<ArrowRight size={17}/></a>
          {started && <span>{info}</span>}
        </div>
      </section>
      <TopicPicker/>
    </div>
    <section className="card test-box test-sections">
      <h2>Короткие тесты по разделам</h2>
      <p>Проверь себя сразу после урока. В каждом разделе можно пройти три теста подряд без повторения вопросов.</p>
      <div>{sectionTests.map(test => <TestChoice key={test.id} test={test}/>)}</div>
    </section>
  </div>
}

function TestRun({test, run, attempt, update, finish, back, previous}: {
  test: Test, run: Run, attempt?: number, update: (value: Run) => void, finish: () => void,
  back?: () => void, previous?: Pick<QuestionStat, 'times' | 'missed'>,
}) {
  const {items, index, practice} = run
  const item = items[index], question = test.bank[item.id]
  const count = items.filter(q => q.answer !== null).length
  const complete = count === items.length
  const jump = (index: number) => update({...run, index})
  const choose = (answer: number) => update({...run, items: items.map(q => q === item ? {...q, answer} : q)})
  const last = index === items.length - 1
  return <div className="test-grid">
    <section className="card test-box test-question" key={item.id}>
      <div className="test-meta"><b>Вопрос {index + 1} из {items.length}</b><span>{questionLabel(test, item.id)}</span></div>
      <h2 id="test-prompt">{question.text}</h2>
      <div className="test-options" role="radiogroup" aria-labelledby="test-prompt">
        {[...item.order, unsure].map(choice =>
          <label key={choice} data-selected={item.answer === choice} data-unsure={choice === unsure}>
            <input type="radio" name="test-answer" checked={item.answer === choice} onChange={() => choose(choice)}/>
            {choice === unsure ? unknownLabel : question.choices[choice]}
          </label>
        )}
      </div>
      <div className="test-actions">
        <button className="secondary" disabled={!index} onClick={() => jump(index - 1)}><ArrowLeft size={16}/>Назад</button>
        <button className="primary" disabled={item.answer === null}
          onClick={complete ? finish : () => jump(last ? items.findIndex(q => q.answer === null) : index + 1)}>
          {complete ? 'Показать результат' : last ? 'К пропущенному' : 'Далее'}<ArrowRight size={16}/>
        </button>
      </div>
    </section>
    <section className="card test-box test-progress">
      <h2>{practice ? 'Работа над ошибками' : 'Попытка №' + attempt}</h2>
      <p aria-live="polite">Ответов дано {count} из {items.length}</p>
      <div className="bar"><i style={{width: count / items.length * 100 + '%'}}/></div>
      <div className="test-numbers" data-short={items.length <= 6}>{items.map((q, i) =>
        <button key={q.id} aria-current={index === i ? 'step' : undefined} data-filled={q.answer !== null}
          aria-label={'Вопрос ' + (i + 1) + (q.answer === null ? ', без ответа' : ', есть ответ')}
          onClick={() => jump(i)}>{i + 1}</button>
      )}</div>
      <p>Нажми на номер, чтобы перейти к вопросу. До завершения можно поменять любой ответ.</p>
      {previous && <p>{test === errorTest ? 'В обычных тестах' : 'На тренировках'} этот вопрос встречался {withUnit(previous.times, 'раз', 'раза', 'раз')}. <strong>Ошибок — {previous.missed}.</strong></p>}
      {test === learningTest && <p>В прошлый раз ты ответила верно. Ещё один верный ответ переведёт вопрос в «Усвоено».</p>}
      {practice ? <><p>После завершения ответы попадут в статистику тренировок. Оценки не изменятся.</p>{back && <button className="textlink" onClick={back}>К результату теста</button>}</> :
        <GradeScale size={test.size}/>}
    </section>
  </div>
}

function Review({test, items}: {test: Test, items: Entry[]}) {
  const missed = mistakes(items).length
  const [onlyErrors, filter] = useState(missed > 0)
  return <section className="card test-box test-review">
    <div className="split">
      <h2><BookOpen/>Разбор ответов</h2>
      {missed > 0 && <div className="tabs">
        <button aria-pressed={onlyErrors} className={onlyErrors ? 'on' : ''} onClick={() => filter(true)}>Ошибки ({missed})</button>
        <button aria-pressed={!onlyErrors} className={onlyErrors ? '' : 'on'} onClick={() => filter(false)}>Все ответы ({items.length})</button>
      </div>}
    </div>
    {items.map((item, i) => {
      const ok = correct(item), unknown = item.answer === unsure
      if (onlyErrors && ok) return null
      const {text, choices, why, lesson} = test.bank[item.id]
      const Icon = ok ? CircleCheck : unknown ? CircleHelp : CircleX
      return <article key={item.id} data-ok={ok} id={'review-' + item.id} tabIndex={-1}>
        <div className="test-meta">
          <b><Icon size={18}/>{ok ? (test === learningTest ? 'Усвоено' : 'Верно') : unknown ? 'Без ответа' : 'Ошибка'}</b><span>{questionLabel(test, item.id)}</span>
        </div>
        <h3>{i + 1}. {text}</h3>
        {!ok && <p>Твой ответ — {unknown ? '«' + unknownLabel + '»' : choices[item.answer!]}</p>}
        <p><strong>{ok ? 'Твой ответ' : 'Верный ответ'} — {choices[0]}</strong></p>
        <p>{why}</p>
        <a className="textlink" href={'#' + lesson} aria-label={'Открыть урок к вопросу ' + (i + 1)}>Открыть урок<ArrowRight size={16}/></a>
      </article>
    })}
  </section>
}

function Feedback({test, items, training}: {test: Test, items: Entry[], training: boolean}) {
  const missed = mistakes(items)
  if (test === learningTest && !missed.length) return <p>{items.length === 1 ?
    'Вопрос перешёл в «Усвоено». Ты ответила верно дважды подряд.' :
    'Все вопросы перешли в «Усвоено». Ты дважды подряд ответила верно на каждый из них.'}</p>
  if (!missed.length) return <p>{training ? 'Теперь все ответы верны. Попробуй решить эти задачи ещё раз после перерыва.' :
    test === fullTest ? 'Все ответы верны по каждой из пяти тем. Попробуй объяснить решения своими словами и проверь себя на других примерах.' :
      'Все ответы верны. Попробуй изменить условия одного задания и объяснить, как изменится результат.'}</p>

  let first = missed[0]
  let advice = <>Осталось разобрать {questionCount(missed.length)}. Сверь свои ответы с объяснениями и повтори задания с ошибками.</>
  if (test === learningTest) {
    advice = <>В «Усвоено» перешло <strong>{items.length - missed.length} из {items.length}</strong>. Остальные вопросы попали в «Одна ошибка» или «Повторные ошибки».</>
  } else if (hasTopics(test)) {
    const bank = topicBank(test)
    const [weak] = topicIds.slice().sort((a, b) => forTopic(missed, b, bank).length - forTopic(missed, a, bank).length)
    const priority = forTopic(missed, weak, bank)
    const mastered = topicIds.filter(id => forTopic(items, id, bank).length && !forTopic(missed, id, bank).length)
    first = priority[0]
    advice = <>{!training && mastered.length > 0 && <>Без ошибок — {mastered.map(id => '«' + topics[id] + '»').join(', ')}. </>}
      Начни повторение с темы <strong>«{topics[weak]}»</strong>. В ней осталось разобрать {questionCount(priority.length)}.</>
  }
  function showMistake() {
    const target = document.getElementById('review-' + first.id)
    target?.focus({preventScroll: true})
    target?.scrollIntoView({block: 'start'})
  }
  return <p>{advice} <button className="textlink" onClick={showMistake}>К разбору вопроса №{items.indexOf(first) + 1}</button></p>
}

function SeriesSummary({test, progress}: {test: Test, progress: Progress}) {
  const {ids, score} = currentSeries(progress)
  const size = poolSize(test)
  const done = ids.length
  const complete = done === size
  return <div className="test-series">
    <div className="split">
      <b>{complete ? 'Серия завершена' : 'Серия без повторов'}</b>
      <span>{done} из {size} вопросов</span>
    </div>
    <div className="test-series-meter" aria-hidden="true">
      {Array.from({length: size / test.size}, (_, i) => <i key={i} data-done={i * test.size < done}/>)}
    </div>
    <p>Верно за серию — {score} из {done} ({Math.round(score / done * 100)} %).</p>
    <p>{complete ? 'Начнётся новая серия. В её первом тесте не будет заданий из этой попытки.' :
      'В следующей попытке будут другие задания.'}</p>
  </div>
}

type ResultProps = {test: Test, items: Entry[], practice: () => void} & (
  {progress: Progress, back: () => void, retry: () => void} |
  {nextCount: number, retry: () => void} |
  {repeatCount: number, statsUrl: string}
)

function Results(props: ResultProps) {
  const {test, items, practice} = props
  const progress = 'progress' in props ? props.progress : undefined
  const training = !progress || !!progress.run?.practice
  const score = items.filter(correct).length
  const percent = Math.round(score / items.length * 100)
  const {mark, label} = grade(score, test.size)
  const missed = mistakes(items)
  return <>
    <div className="test-grid">
      <section className="card test-box test-result">
        <div className="test-summary">
          <div className="test-ring" style={{background: 'conic-gradient(var(--blue) ' + percent + '%, var(--track) 0)'}}>
            <b>{percent}%</b>
          </div>
          <div>
            <span>{test.title}{!training && ' · Попытка №' + progress.count}</span>
            <h2>{training ? 'Результат тренировки' : 'Оценка ' + mark + ' · ' + label}</h2>
            <p>Верно {score} из {items.length}{!training && progress.count > 1 && ' · Лучший результат ' + progress.best + ' из ' + test.size}</p>
          </div>
        </div>
        <Feedback test={test} items={items} training={training}/>
        {training ? <div>
          <p>Оценки и статистика обычных тестов не изменились.</p>
          <a className="textlink" href={'statsUrl' in props ? props.statsUrl : practiceStatsHash}><ChartNoAxesCombined size={16}/>Статистика тренировок</a>
        </div> : <GradeScale size={test.size} score={score}/>}
        {!training && <SeriesSummary test={test} progress={progress}/>}
        {test !== learningTest && <div className="test-actions">
          {'repeatCount' in props ? (props.repeatCount > 0 ?
            <button className="primary" onClick={practice}><RotateCcw size={16}/>Повторить ошибки ({props.repeatCount})</button> :
            <small>В этой подборке больше нет вопросов со статусом «Повторные ошибки».</small>
          ) : 'nextCount' in props ? <>
            {missed.length > 0 && <button className="primary" onClick={practice}><RotateCcw size={16}/>Повторить ошибки ({missed.length})</button>}
            <button className={missed.length ? 'secondary' : 'primary'} onClick={props.retry}>
              {props.nextCount ? 'Следующая подборка (' + props.nextCount + ')' : 'Начать заново'}<ArrowRight size={16}/>
            </button>
          </> : training ? <button className="primary" onClick={props.back}><ArrowLeft size={16}/>К результату теста</button> : <>
            <button className="primary" onClick={props.retry}><RotateCcw size={16}/>Пройти тест ещё раз</button>
            {missed.length > 0 && <button className="secondary" onClick={practice}>Работа над ошибками ({missed.length})</button>}
          </>}
        </div>}
        {!training && missed.length > 0 && <small>Тренировка на ошибках не меняет оценку и результат серии.</small>}
      </section>
      {hasTopics(test) ? <Topics test={test} items={items}/> : <TopicPicker current={test}/>}
    </div>
    <Review key={training ? 'practice' : 'test'} test={test} items={items}/>
  </>
}

function Attempt({test}: {test: Test}) {
  const {answers} = useStudy()
  const raw = answers.get(test.key)
  const progress = useMemo(() => {
    const saved = restoreProgress(raw, test)
    return saved.run || saved.result ? saved : startTest(saved, false, test)
  }, [test, raw])
  const temporary = answers.temporary.has(test.key)
  const root = useRef<HTMLDivElement>(null)
  const {run, result} = progress
  function save(next: Progress) {
    answers.put(test.key, JSON.stringify(next))
    if (run?.index !== next.run?.index) {
      root.current?.focus({preventScroll: true})
      window.scrollTo(0, 0)
    }
  }
  const retry = () => save(startTest(progress, false, test))
  const back = () => save({...progress, run: undefined})
  return <div className="testing" tabIndex={-1} ref={root}>
    <div className="split test-nav">
      <a className="textlink" href="#testing"><ArrowLeft size={16}/>Все тесты</a>
      <span>{test.title} · {questionCount(test.size)}</span>
      <a className="textlink" href={statsHash(test === fullTest ? undefined : test)}><ChartNoAxesCombined size={17}/>Статистика</a>
    </div>
    {temporary && <p role="status">Браузер не смог сохранить попытку. Прогресс доступен до перезагрузки страницы.</p>}
    {run && run.index < run.items.length ?
      <TestRun test={test} run={run} attempt={progress.count + 1} update={run => save({...progress, run})}
        finish={() => save(finishTest(progress))} back={back}/> :
      result && <Results test={test} progress={progress} items={run?.items ?? result} retry={retry}
        practice={() => save(startTest(progress, true, test))} back={back}/>}
  </div>
}

function TrainingPage({test, run, statsUrl, children}: {test: Test, run?: Run, statsUrl: string, children: ReactNode}) {
  const {answers} = useStudy()
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    root.current?.focus({preventScroll: true})
    window.scrollTo(0, 0)
  }, [run?.index])
  return <div className="testing" tabIndex={-1} ref={root}>
    <div className="split test-nav">
      <a className="textlink" href={statsUrl}><ArrowLeft size={16}/>К статистике</a>
      <span>{test.title}{run && ' · ' + questionCount(run.items.length)}</span>
    </div>
    {answers.temporary.has(test.key) && <p role="status">Браузер не смог сохранить тренировку. Прогресс доступен до перезагрузки страницы.</p>}
    {children}
  </div>
}

type TrainingProps = {scope?: string, load: (test: Test) => Progress}

function ErrorTraining({scope, load}: TrainingProps) {
  const {answers} = useStudy()
  const ranked = buildStats(load).overall.mistakes
  const {current, log} = readPractice(answers.get(errorTest.key), ranked)
  const statsUrl = statsHash() + (scope ? '/' + scope : '')
  const save = (next: Practice) => answers.put(errorTest.key, JSON.stringify(next))
  const run = current?.run
  const next = nextBatch(ranked, current)
  const start = () => save(startBatch(next.length ? next : nextBatch(ranked), current ?? log))
  return <TrainingPage test={errorTest} run={run} statsUrl={statsUrl}>
    {!current || !run ? <section className="card test-box">
      {ranked.length ? <button className="primary" onClick={start}>Начать тренировку<ArrowRight size={16}/></button> :
        <><p>Пока нет вопросов с ошибками. Они появятся здесь после завершения тестов.</p>
          <a className="textlink" href="#testing">Выбрать тест<ArrowRight size={16}/></a></>}
    </section> : run.index < run.items.length ?
      <TestRun test={errorTest} run={run} update={run => save({...current, run})}
        previous={ranked.find(q => q.key === run.items[run.index].id)}
        finish={() => save(finishPractice(current))}/> :
      <Results test={errorTest} items={run.items} nextCount={next.length} retry={start}
        practice={() => save(retryMissed(current))}/>}
  </TrainingPage>
}

function StageTraining({test, scope, load}: TrainingProps & {test: StageTest}) {
  const {answers} = useStudy()
  const topic = practiceScope(scope)
  const statsUrl = practiceStatsHash + practiceSuffix(topic)
  const {questions, saved} = practiceReport(load, answers.get)
  const {ids, paused, review, missed, start} = stageSelection(test, questions, saved[test.id], topic)
  const previous = paused && questions.find(q => q.key === paused.items[paused.index].id)
  function save(run?: Run, finish = false) {
    if (run) answers.put(test.key, JSON.stringify(saveStage(saved[test.id], topic, run, finish)))
  }
  return <TrainingPage test={test} run={paused ?? review} statsUrl={statsUrl}>
    {paused ? <TestRun test={test} run={paused} update={save} finish={() => save(paused, true)}
      previous={previous && {times: previous.answers.length, missed: previous.missed}}/> :
      review ? <Results test={test} items={review.items} statsUrl={statsUrl}
        repeatCount={missed.length} practice={() => save(start(true))}/> :
      <section className="card test-box">
        {ids.length ? <button className="primary" onClick={() => save(start())}>Пройти тест ({ids.length})<ArrowRight size={16}/></button> :
          test === learningTest ? <p>Вопросов для закрепления пока нет. Они появятся после первого верного ответа на тренировке.</p> :
          <p>Пока нет вопросов со статусом «Повторные ошибки». Они появятся, если ты ошибёшься в одном вопросе на нескольких тренировках.</p>}
      </section>}
  </TrainingPage>
}

export function Testing({path}: {path: string}) {
  const {answers} = useStudy()
  const load = (test: Test) => restoreProgress(answers.get(test.key), test)
  const test = testFor(path)
  if (test) return <Attempt key={test.id} test={test}/>
  const [page, scope, topic] = path.split('/')
  if (page === errorTest.id) return <ErrorTraining scope={scope} load={load}/>
  const stageTest = stageTests.find(t => t.id === page)
  if (stageTest) return <StageTraining key={path} test={stageTest} scope={scope} load={load}/>
  const stats = page === 'stats'
  return <>
    <div className="test-pages" role="navigation" aria-label="Тестирование">
      <a href="#testing" aria-current={!stats ? 'page' : undefined}><ListChecks size={18}/>Тесты</a>
      <a href={statsHash()} aria-current={stats ? 'page' : undefined}><ChartNoAxesCombined size={18}/>Статистика</a>
    </div>
    {stats ? <Statistics key={path} scope={scope} initialTopic={topic} load={load} temporary={answers.temporary.size > 0}/> : <TestIndex/>}
  </>
}
