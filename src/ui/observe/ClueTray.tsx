// 관찰 단서 목록(왼쪽, 좁은 화면에서는 위쪽). 관찰·추론 단계에서만 보인다.
// 안 본 단서: 번호 + 제목 → 누르면 카메라가 그 지점을 바라보며 단서를 확인한다.
// 본 단서: 번호 자리에 ✓, 제목 아래에 내용 전체.

import { useEffect, useState } from 'react';
import { canInfer, observedCount } from '../../state/logic';
import { stepAt } from '../../state/selectors';
import { useApp } from '../../state/store';
import { Icon } from '../controls/Icon';
import { COMPACT_QUERY, useMediaQuery } from '../controls/useMediaQuery';
import './Observe.css';

/** 단서 목록 항목의 DOM id(단서 카드를 닫을 때 포커스를 돌려줄 곳) */
export function clueItemId(clueId: string): string {
  return `clue-item-${clueId}`;
}

export function ClueTray() {
  const game = useApp((s) => s.game);
  const focusedClueId = useApp((s) => s.focusedClueId);
  const focusClue = useApp((s) => s.focusClue);
  const openQuestion = useApp((s) => s.openQuestion);
  const compactScreen = useMediaQuery(COMPACT_QUERY);
  // 사용자가 직접 접거나 편 상태(단계·국면이 바뀌면 기본값으로 돌아간다)
  const [override, setOverride] = useState<{ key: string; open: boolean } | null>(null);

  // 대화를 넘기고 관찰이 시작되면 포커스가 갈 곳이 없어진다. 첫 단서로 옮겨 키보드로도 바로 이어 갈 수 있게 한다.
  const observing = game?.phase === 'observe' ? `${game.runId}|${game.stepIndex}` : null;
  useEffect(() => {
    if (!observing || (document.activeElement && document.activeElement !== document.body)) return;
    const first = document.querySelector<HTMLElement>('.clue-item:not(.is-observed) .clue-row') ?? document.querySelector<HTMLElement>('.clue-row');
    first?.focus({ preventScroll: true });
  }, [observing]);

  if (!game || (game.phase !== 'observe' && game.phase !== 'question')) return null;
  const step = stepAt(game);
  const seen = game.observedClues[step.id] ?? [];
  const n = observedCount(game);
  const min = step.clues.length;
  const ready = canInfer(game);
  const isReview = step.kind === 'review';

  // 휴대폰에서 단서를 확대해서 보는 동안에는 목록을 접어 장면을 넓게 보여 주고, 카드를 닫으면 다시 편다.
  const looking = compactScreen && focusedClueId !== null;
  const key = `${game.runId}|${step.id}|${game.phase}|${looking}`;
  // 좁은 화면에서 추론 중에는 퀴즈가 아래를 차지하므로 이때도 목록을 기본으로 접는다.
  const defaultOpen = !(looking || (compactScreen && game.phase === 'question'));
  const open = override?.key === key ? override.open : defaultOpen;
  const toggle = () => setOverride({ key, open: !open });

  return (
    <section className={`clue-tray panel${open ? '' : ' is-collapsed'}`} aria-labelledby="clue-tray-title">
      <div className="clue-tray-head">
        <h2 id="clue-tray-title" className="clue-tray-title">
          <Icon name="search" size={20} />
          관찰 단서{' '}
          <strong className={n >= min ? 'is-enough' : undefined}>
            {n}/{min}
          </strong>
          <span className="visually-hidden">{n >= min ? ' (모든 단서를 확인했어요)' : ''}</span>
        </h2>
        <button
          type="button"
          className="btn btn-ghost btn-icon clue-tray-toggle"
          aria-expanded={open}
          aria-controls="clue-tray-body"
          aria-label={open ? '관찰 단서 목록 접기' : '관찰 단서 목록 펼치기'}
          onClick={toggle}
        >
          <Icon name={open ? 'up' : 'down'} />
        </button>
      </div>

      {isReview && (
        <p className="badge-bonus">
          <Icon name="star" size={16} filled />
          보너스 복습 · 오답 수에 영향 없음
        </p>
      )}

      <div id="clue-tray-body" className="clue-tray-body" hidden={!open}>
        <ol className="clue-list">
          {step.clues.map((c, i) => {
            const observed = seen.includes(c.id);
            const current = c.id === focusedClueId;
            return (
              <li key={c.id} className={`clue-item${observed ? ' is-observed' : ''}${current ? ' is-current' : ''}`}>
                <button
                  type="button"
                  id={clueItemId(c.id)}
                  className="clue-row"
                  onClick={() => focusClue(c.id)}
                  aria-label={observed ? `관찰 지점 ${i + 1} 다시 보기: ${c.title} (확인함)` : `관찰 지점 ${i + 1} 보기: ${c.title}`}
                >
                  <span className="clue-mark" aria-hidden="true">
                    {observed ? <Icon name="check" size={18} /> : i + 1}
                  </span>
                  <span className="clue-title">{c.title}</span>
                  <span className="clue-go" aria-hidden="true">
                    {observed ? '다시 보기' : '보기'}
                  </span>
                </button>
                {observed && <p className="clue-text">{c.text}</p>}
              </li>
            );
          })}
        </ol>
      </div>

      {game.phase === 'observe' && !(looking && !open) && (
        <div className="clue-infer">
          <button
            type="button"
            className="btn btn-primary clue-infer-btn"
            disabled={!ready}
            aria-describedby="clue-infer-help"
            onClick={openQuestion}
          >
            <Icon name="hint" />
            추론하기
          </button>
          <p id="clue-infer-help" className="clue-help">
            {ready ? '단서가 모였어요! 위치와 근거를 골라 볼까요?' : `단서 ${min - n}개를 더 확인하면 추론할 수 있어요.`}
          </p>
        </div>
      )}
    </section>
  );
}
