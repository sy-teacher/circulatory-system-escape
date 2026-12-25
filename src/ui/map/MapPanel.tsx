// 지도 창(모달): 탐험 지도(왼쪽) + 단계별 학습 상태와 지도 읽는 법(오른쪽, 따로 스크롤).
// 아직 해결하지 않은 핵심 단계는 번호와 이름 모두 '?'로 둔다. 복습은 응답한 뒤에만 이름을 보여 준다.

import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { STEP_MAP } from '../../data/route';
import { buildReport } from '../../report/buildReport';
import { locationLabel, mapCurrentNode, progressCounts, stepAt } from '../../state/selectors';
import { useApp } from '../../state/store';
import type { GameState, Phase, QuestionStatus } from '../../state/types';
import { Icon } from '../controls/Icon';
import { useDialogA11y } from '../settings/SettingsPanel';
import { CirculationMap, MapLegend, StatusBadge } from './CirculationMap';
import './MapPanel.css';

export function MapPanel() {
  const open = useApp((s) => s.mapOpen);
  const game = useApp((s) => s.game);
  if (!open || !game) return null;
  return <MapDialog game={game} />;
}

/** '지금 여기' 표시를 할 국면(단계 안에 있을 때) */
const STEP_PHASES: Phase[] = ['travel', 'arrival', 'remembered', 'observe', 'question', 'feedback', 'stepOutro'];

function StepRow({ known, here, status, children }: { known: boolean; here: boolean; status: QuestionStatus; children: ReactNode }) {
  return (
    <li className={`map-step${known ? ' is-known' : ''}${here ? ' is-here' : ''}`}>
      <span className="map-step-name">{children}</span>
      {here && (
        <span className="map-here">
          <Icon name="pin" size={16} />
          지금 여기
        </span>
      )}
      {/* '아직 확인하지 않음'은 이름만으로 알 수 있어 배지를 붙이지 않는다 */}
      {(known || status !== 'unchecked') && <StatusBadge status={status} />}
    </li>
  );
}

function MapDialog({ game }: { game: GameState }) {
  const setMapOpen = useApp((s) => s.setMapOpen);
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const close = () => setMapOpen(false);
  useDialogA11y(ref, close, closeRef);

  const [now] = useState(() => Date.now());
  const report = useMemo(() => buildReport(game, now), [game, now]);
  const counts = progressCounts(game);
  const currentStepId = STEP_PHASES.includes(game.phase) ? stepAt(game).id : null;
  const complete = game.escaped;

  // 밝혀냈거나, 지금 있거나, 응답한 적이 있는 단계만 한 줄씩. 나머지는 몇 곳인지만 한 줄로 알려 준다.
  const zones = report.zones.map((z) => ({ ...z, known: complete || !!game.latest[STEP_MAP[z.stepId].questionId]?.solved }));
  const shownZones = zones.filter((z) => z.known || z.stepId === currentStepId || z.status !== 'unchecked');
  const hiddenZones = zones.length - shownZones.length;
  const shownReviews = report.reviewRows.filter((r) => r.status !== 'unchecked' || r.stepId === currentStepId);
  const hiddenReviews = report.reviewRows.length - shownReviews.length;

  return (
    <div
      className="modal-backdrop map-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div ref={ref} className="map-dialog panel" role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}>
        <header className="map-head">
          <h2 id={titleId} className="map-title">
            <Icon name="map" />
            순환계 지도
          </h2>
          <button ref={closeRef} type="button" className="btn map-close" title="닫기 (M 또는 Esc)" onClick={close}>
            <Icon name="close" size={20} />
            닫기
          </button>
        </header>

        <div className="map-body">
          <div className="map-col-map">
            <CirculationMap
              record={game}
              currentNode={mapCurrentNode(game)}
              currentLabel={locationLabel(game)}
              mode={complete ? 'complete' : 'play'}
              showCirculation={complete}
              legend="none"
            />
          </div>

          <div className="map-col-list">
            <section className="map-section" aria-labelledby={`${titleId}-core`}>
              <h3 id={`${titleId}-core`} className="map-section-title">
                핵심 단계{' '}
                <span className="chip">
                  {counts.coreSolved}/{counts.coreTotal}
                </span>
              </h3>
              <ol className="map-steps">
                {shownZones.map((z) => (
                  <StepRow key={z.stepId} known={z.known} here={currentStepId === z.stepId} status={z.status}>
                    {z.known ? `${z.order}단계 · ${z.name}` : '?단계 · 아직 밝혀내지 못한 구역'}
                  </StepRow>
                ))}
              </ol>
              {hiddenZones > 0 && (
                <p className="map-rest">
                  <span aria-hidden="true">?</span> 아직 밝혀내지 못한 구역 {hiddenZones}곳
                </p>
              )}
            </section>

            <section className="map-section" aria-labelledby={`${titleId}-review`}>
              <h3 id={`${titleId}-review`} className="map-section-title">
                복습(보너스 관찰){' '}
                <span className="chip">
                  {counts.reviewDone}/{counts.reviewTotal}
                </span>
              </h3>
              {shownReviews.length > 0 && (
                <ol className="map-steps">
                  {shownReviews.map((r) => {
                    const answered = r.status !== 'unchecked';
                    return (
                      <StepRow key={r.stepId} known={answered} here={currentStepId === r.stepId} status={r.status}>
                        {answered ? r.name : `복습 ${r.order} · 아직 만나지 않은 관찰`}
                      </StepRow>
                    );
                  })}
                </ol>
              )}
              {hiddenReviews > 0 && (
                <p className="map-rest">
                  <span aria-hidden="true">?</span> 아직 만나지 않은 관찰 {hiddenReviews}개
                </p>
              )}
              <p className="map-tip">복습 문제는 틀려도 오답 수가 늘지 않아요.</p>
            </section>

            <section className="map-section" aria-labelledby={`${titleId}-legend`}>
              <h3 id={`${titleId}-legend`} className="map-section-title">
                지도 읽는 법
              </h3>
              <MapLegend as="div" className="is-standalone" showCirculation={complete} />
              <p className="map-tip">문제를 해결할 때마다 지도에 새 구역과 연결선이 나타나요. 틀린 답은 지도에 그려지지 않고, 학습 상태로만 기록돼요.</p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
