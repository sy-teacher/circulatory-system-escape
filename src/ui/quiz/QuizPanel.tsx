// 추론 문항(오른쪽 패널, 좁은 화면에서는 아래쪽 시트).
// 선택지는 표시 순서가 아니라 id로 제출한다. 제출 전에는 자유롭게 바꿀 수 있다.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { getQuestion } from '../../data/questions';
import { CORE_STEPS } from '../../data/route';
import type { Choice, Question, RouteStep } from '../../data/types';
import { optionOrder, stepAt } from '../../state/selectors';
import { useApp } from '../../state/store';
import { Icon } from '../controls/Icon';
import './Quiz.css';

/** 선택지 앞 표시(순서 표시일 뿐 채점과 무관) */
const MARKS = ['가', '나', '다', '라', '마', '바', '사', '아'];

/** 접거나 단서를 다시 보러 가도 고른 답을 기억해 둔다(같은 시도 안에서만) */
const drafts = new Map<string, { answer: string | null; reason: string | null }>();

export function QuizPanel() {
  const game = useApp((s) => s.game);
  if (!game || game.phase !== 'question') return null;
  const step = stepAt(game);
  const q = getQuestion(step.questionId);
  const attempt = (game.latest[q.id]?.attempts ?? 0) + 1;
  const formKey = `${game.sessionId}|${q.id}|${game.runId}|${attempt}`;
  const order = optionOrder(game, q.id);
  return <QuizForm key={formKey} formKey={formKey} q={q} step={step} answerIds={order.answers} reasonIds={order.reasons} />;
}

interface FormProps {
  formKey: string;
  q: Question;
  step: RouteStep;
  answerIds: string[];
  reasonIds: string[];
}

function QuizForm({ formKey, q, step, answerIds, reasonIds }: FormProps) {
  const hintsRevealed = useApp((s) => s.game?.hintsRevealed[q.id] ?? 0);
  const collapsed = useApp((s) => s.quizCollapsed);
  const setQuizCollapsed = useApp((s) => s.setQuizCollapsed);
  const revealHint = useApp((s) => s.revealHint);
  const backToObserve = useApp((s) => s.backToObserve);
  const submitAnswer = useApp((s) => s.submitAnswer);

  const draft = drafts.get(formKey);
  const [answer, setAnswer] = useState<string | null>(draft?.answer ?? null);
  const [reason, setReason] = useState<string | null>(draft?.reason ?? null);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const titleRef = useRef<HTMLHeadingElement>(null);
  const reopenRef = useRef<HTMLButtonElement>(null);
  const lastHintRef = useRef<HTMLLIElement>(null);
  const hintsBefore = useRef(hintsRevealed);

  useEffect(() => {
    drafts.set(formKey, { answer, reason });
  }, [formKey, answer, reason]);

  // 처음 열릴 때는 질문으로, 접고 펼 때는 해당 버튼·질문으로 포커스를 옮긴다.
  useEffect(() => {
    if (collapsed) reopenRef.current?.focus({ preventScroll: true });
    else titleRef.current?.focus({ preventScroll: true });
  }, [collapsed]);

  // 새로 연 힌트가 아래 버튼 줄에 가리지 않게 보이는 곳까지 스크롤한다.
  useEffect(() => {
    if (hintsRevealed > hintsBefore.current) lastHintRef.current?.scrollIntoView({ block: 'nearest' });
    hintsBefore.current = hintsRevealed;
  }, [hintsRevealed]);

  const [question, ...details] = q.prompt.split('\n');
  const isReview = q.kind === 'review';
  const ready = !!answer && !!reason;
  const totalHints = q.hints.length;
  // 제출 버튼이 다음에 할 일을 직접 알려 준다
  const submitLabel = submitting ? '제출 중…' : ready ? '제출' : answer || reason ? '하나 더 골라요' : '하나씩 골라요';

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!answer || !reason || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    drafts.delete(formKey);
    submitAnswer({ questionId: q.id, answerId: answer, reasonId: reason });
  };

  return (
    <section className={`quiz panel${collapsed ? ' is-collapsed' : ''}`} aria-labelledby="quiz-title">
      {collapsed && (
        <div className="quiz-mini">
          <p className="quiz-mini-status">
            <span>추론 중</span>
            <span>
              {answer ? '✓' : '○'} {q.answerLabel}
            </span>
            <span>
              {reason ? '✓' : '○'} {q.reasonLabel}
            </span>
          </p>
          <button ref={reopenRef} type="button" className="btn btn-primary" onClick={() => setQuizCollapsed(false)}>
            <Icon name="up" />
            추론 이어서 하기
          </button>
        </div>
      )}

      <div className="quiz-inner" hidden={collapsed}>
        <div className="quiz-head">
          <p className={`quiz-kind${isReview ? ' is-review' : ''}`}>
            <Icon name={isReview ? 'star' : 'hint'} size={18} filled={isReview} />
            {isReview ? '보너스 복습 · 오답 수에 영향 없음' : `핵심 추론 ${step.order}/${CORE_STEPS.length}`}
          </p>
          <button type="button" className="btn btn-ghost btn-small quiz-collapse" onClick={() => setQuizCollapsed(true)}>
            <Icon name="down" size={18} />
            잠시 접기
          </button>
        </div>

        <h2 id="quiz-title" ref={titleRef} tabIndex={-1} className="quiz-prompt">
          {question}
        </h2>
        {details.length > 0 && (
          <ul className="quiz-details">
            {details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        )}

        <form className="quiz-form" onSubmit={onSubmit}>
          <ChoiceGroup name={`${formKey}|a`} legend={q.answerLabel} ids={answerIds} choices={q.options} value={answer} onChange={setAnswer} />
          <ChoiceGroup name={`${formKey}|r`} legend={q.reasonLabel} ids={reasonIds} choices={q.reasonOptions} value={reason} onChange={setReason} />

          <div className="quiz-hints">
            <p className="quiz-hint-note">힌트를 써도 오답 수는 늘지 않아요.</p>
            <ol className="quiz-hint-list" aria-live="polite">
              {q.hints.slice(0, hintsRevealed).map((h, i) => (
                <li key={i} ref={i === hintsRevealed - 1 ? lastHintRef : undefined}>
                  <strong>힌트 {i + 1}</strong> {h}
                </li>
              ))}
            </ol>
          </div>

          <div className="quiz-actions">
            <button
              type="button"
              className="btn btn-ghost quiz-hint-btn"
              disabled={hintsRevealed >= totalHints}
              aria-label={`힌트 ${hintsRevealed}/${totalHints}${hintsRevealed >= totalHints ? ', 모두 열었어요' : ', 하나 더 보기'}`}
              title="힌트를 써도 오답 수는 늘지 않아요"
              onClick={() => revealHint(q.id)}
            >
              <Icon name="hint" size={20} />
              힌트 {hintsRevealed}/{totalHints}
            </button>
            <button type="button" className="btn btn-ghost" onClick={backToObserve}>
              <Icon name="search" size={20} />
              단서 다시 보기
            </button>
            <button type="submit" className="btn btn-primary quiz-submit" disabled={!ready || submitting}>
              {submitLabel}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}

interface GroupProps {
  name: string;
  legend: string;
  ids: string[];
  choices: Choice[];
  value: string | null;
  onChange: (id: string) => void;
}

/** 짧은 선택지는 두 줄로 나란히 놓아 한 화면에 담는다(아주 짧으면 항상, 조금 길면 패널이 넓을 때만) */
function columnsClass(choices: Choice[]): string {
  const longest = Math.max(...choices.map((c) => c.text.length));
  if (longest <= 6) return ' is-pairs';
  if (longest <= 10) return ' is-pairs-wide';
  return '';
}

function ChoiceGroup({ name, legend, ids, choices, value, onChange }: GroupProps) {
  return (
    <fieldset className="quiz-group">
      <legend className="quiz-legend">
        {legend}
        <span className="quiz-legend-state">{value ? '✓ 골랐어요' : '하나를 골라요'}</span>
      </legend>
      <div className={`quiz-options${columnsClass(choices)}`}>
        {ids.map((id, i) => {
          const c = choices.find((o) => o.id === id);
          if (!c) return null;
          const checked = value === id;
          return (
            <label key={id} className={`quiz-option${checked ? ' is-checked' : ''}`}>
              <input type="radio" name={name} value={id} checked={checked} onChange={() => onChange(id)} />
              <span className="quiz-option-mark" aria-hidden="true">
                {MARKS[i] ?? i + 1}
              </span>
              <span className="quiz-option-text">{c.text}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
