// 상단 HUD: 탐험 상태(왼쪽 위: 남은 기회·오답) + 메뉴 버튼(오른쪽 위).

import { GAME_CONFIG } from '../../data/config';
import { resetView } from '../../scene/runtime';
import { useApp } from '../../state/store';
import type { Phase } from '../../state/types';
import { HeartIcon, Icon, type IconName } from '../controls/Icon';
import { HelpPopover } from './HelpPopover';
import './Hud.css';

const MAX_WRONG = GAME_CONFIG.maxWrongPerRun;

/** 오답 수와 상관없는 마지막 단계에서는 탐험 상태를 보여 주지 않는다 */
const NO_LIVES: Phase[] = ['activity', 'recheck', 'escape'];

/** 남은 기회 하트 + 현재 탐험의 오답(아이콘과 글자로 함께 표시) */
export function LivesMeter({ runWrong, pendingReturn = false }: { runWrong: number; pendingReturn?: boolean }) {
  const remaining = Math.max(0, MAX_WRONG - runWrong);
  return (
    <div className="hud-lives">
      <span className="hud-hearts" role="img" aria-label={`남은 기회 ${remaining}개 (최대 ${MAX_WRONG}개)`}>
        {Array.from({ length: MAX_WRONG }, (_, i) => (
          <HeartIcon key={i} full={i < remaining} />
        ))}
      </span>
      <p className="hud-wrong">
        {pendingReturn ? (
          <>
            <span>
              현재 탐험의 오답: <strong>{runWrong}번째</strong>
            </span>{' '}
            <span>출발점으로 돌아가요</span>
          </>
        ) : (
          <>
            <span>
              현재 탐험의 오답:{' '}
              <strong>
                {Math.min(runWrong, MAX_WRONG)}/{MAX_WRONG}
              </strong>
            </span>{' '}
            <span className="hud-remaining">(남은 기회 {remaining})</span>
          </>
        )}
      </p>
    </div>
  );
}

export function HudInfo() {
  const game = useApp((s) => s.game);
  if (!game || NO_LIVES.includes(game.phase) || (game.phase === 'intro' && game.dialogue?.kind === 'introPark')) return null;
  // 마지막 기회이거나 기회를 다 쓴 상태면 좁은 화면에서도 규칙 문장을 보여 준다
  const low = game.runWrong >= MAX_WRONG - 1;
  return (
    <section className={`hud-info panel${low ? ' is-low' : ''}`} aria-label="탐험 상태">
      <LivesMeter runWrong={game.runWrong} pendingReturn={game.pendingReturn} />
      {!game.pendingReturn && <p className="hud-rule">{MAX_WRONG + 1}번째 오답이면 출발점으로 돌아갑니다.</p>}
    </section>
  );
}

interface HudButtonProps {
  icon: IconName;
  /** 버튼에 보이는 짧은 이름 */
  text: string;
  /** 무엇을 하는 버튼인지(보이는 이름을 포함한다) */
  label: string;
  kbd?: string;
  /** 꺼진 상태처럼 눈에 띄어야 할 때 노란색으로 */
  marked?: boolean;
  /** 좁은 화면에서는 숨김(일시정지 메뉴에서 같은 기능 제공) */
  wideOnly?: boolean;
  onClick: () => void;
}

function HudButton({ icon, text, label, kbd, marked, wideOnly, onClick }: HudButtonProps) {
  return (
    <button
      type="button"
      className={['hud-btn', marked && 'is-marked', wideOnly && 'hud-wide-only'].filter(Boolean).join(' ')}
      aria-label={label}
      title={kbd ? `${label} (${kbd})` : label}
      aria-keyshortcuts={kbd}
      onClick={onClick}
    >
      <Icon name={icon} />
      <span className="hud-btn-label" aria-hidden="true">
        {text}
      </span>
    </button>
  );
}

export function HudActions() {
  const muted = useApp((s) => s.settings.muted);
  const simplified = useApp((s) => s.simplified);
  const setMapOpen = useApp((s) => s.setMapOpen);
  const openReport = useApp((s) => s.openReport);
  const setSettings = useApp((s) => s.setSettings);
  const setSettingsOpen = useApp((s) => s.setSettingsOpen);
  const setPaused = useApp((s) => s.setPaused);

  return (
    <nav className="hud-actions panel" aria-label="게임 메뉴">
      <HudButton icon="map" text="지도" label="지도 보기" kbd="M" onClick={() => setMapOpen(true)} />
      <HudButton icon="report" text="결과" label="지금까지 결과 보기" onClick={() => openReport()} />
      {!simplified && <HudButton icon="recenter" text="시점" label="시점 초기화" kbd="R" onClick={resetView} />}
      <HudButton
        icon={muted ? 'mute' : 'volume'}
        text="소리"
        label={muted ? '소리 켜기' : '소리 끄기'}
        marked={muted}
        onClick={() => setSettings({ muted: !muted })}
      />
      <HudButton icon="settings" text="설정" label="설정 열기" wideOnly onClick={() => setSettingsOpen(true)} />
      <HelpPopover className="hud-wide-only" />
      <HudButton icon="pause" text="일시정지" label="일시정지" kbd="P" onClick={() => setPaused(true)} />
    </nav>
  );
}
