// 확대 관찰 카드(화면 위쪽 가운데, 좁은 화면에서는 아래쪽). 화면 가운데를 가리지 않는 작은 카드.
// 관찰 중에는 카드에서 바로 다음 단서로 넘어가고, 단서를 다 모으면 추론으로 이어진다.
// '확인' 또는 Esc(키보드 훅)로 닫는다.

import { useEffect, useRef } from 'react';
import type { Clue } from '../../data/types';
import { canInfer } from '../../state/logic';
import { stepAt } from '../../state/selectors';
import { useApp } from '../../state/store';
import { Icon } from '../controls/Icon';
import { clueItemId } from './ClueTray';
import './Observe.css';

export function ClueCard() {
  const game = useApp((s) => s.game);
  const focusedClueId = useApp((s) => s.focusedClueId);
  if (!game || !focusedClueId || (game.phase !== 'observe' && game.phase !== 'question')) return null;
  const { clues, id } = stepAt(game);
  const index = clues.findIndex((c) => c.id === focusedClueId);
  if (index < 0) return null;

  // 다음에 볼 단서: 뒤쪽에서 먼저 찾고, 없으면 앞에서 건너뛴 단서로
  const seen = game.observedClues[id] ?? [];
  const unseen = [...clues.slice(index + 1), ...clues.slice(0, index)].find((c) => !seen.includes(c.id));
  const next: NextStep = game.phase !== 'observe' ? null : unseen ? { clueId: unseen.id } : canInfer(game) ? 'infer' : null;
  // 추론하다가 다시 열어 본 단서라면, 닫는 버튼이 문항으로 돌아간다는 것을 알려 준다
  const closeLabel = game.phase === 'question' ? '추론 이어서 하기' : '확인';
  return <ClueCardInner key={focusedClueId} clue={clues[index]} index={index} next={next} closeLabel={closeLabel} />;
}

type NextStep = { clueId: string } | 'infer' | null;

function ClueCardInner({ clue, index, next, closeLabel }: { clue: Clue; index: number; next: NextStep; closeLabel: string }) {
  const focusClue = useApp((s) => s.focusClue);
  const openQuestion = useApp((s) => s.openQuestion);
  const mainRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement;
    mainRef.current?.focus({ preventScroll: true });
    return () => {
      // 카드가 닫히며 포커스를 잃었으면(키보드 사용) 단서 목록의 같은 항목으로 돌려준다.
      const active = document.activeElement;
      if (active && active !== document.body) return;
      const target = document.getElementById(clueItemId(clue.id)) ?? (opener instanceof HTMLElement && opener.isConnected ? opener : null);
      target?.focus();
    };
  }, [clue.id]);

  return (
    <aside className="clue-card panel" role="dialog" aria-modal="false" aria-labelledby="clue-card-title" aria-describedby="clue-card-text">
      <p className="clue-card-kicker">
        <Icon name="search" size={18} />
        관찰 지점 {index + 1}
      </p>
      <h3 id="clue-card-title" className="clue-card-title">
        {clue.title}
      </h3>
      <p id="clue-card-text" className="clue-card-text">
        {clue.text}
      </p>
      <div className="clue-card-actions">
        <span className="clue-card-saved">
          <Icon name="check" size={18} />
          단서 목록에 기록했어요
        </span>
        <button ref={next ? undefined : mainRef} type="button" className={next ? 'btn btn-ghost' : 'btn btn-primary'} onClick={() => focusClue(null)}>
          {closeLabel}
        </button>
        {next === 'infer' && (
          <button ref={mainRef} type="button" className="btn btn-primary" onClick={openQuestion}>
            <Icon name="hint" />
            추론하기
          </button>
        )}
        {next && next !== 'infer' && (
          <button ref={mainRef} type="button" className="btn btn-primary" onClick={() => focusClue(next.clueId)}>
            다음 단서
            <Icon name="right" size={18} />
          </button>
        )}
      </div>
    </aside>
  );
}
