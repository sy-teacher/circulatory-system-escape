// 단서를 확대해서 볼 때 카메라가 무엇을 화면 어디에 담을지 계산한다.
// 단서 목록과 단서 카드가 장면 위에 떠 있으므로, 그 사이의 빈 자리에 관찰 대상이 온전히 들어오게 맞춘다.

import { Vector3, type PerspectiveCamera } from 'three';
import { runtime, type FocusTarget } from './runtime';

/** 관찰 지점마다 정해 두는 '확대해서 볼 대상' */
export interface FocusSpec {
  /** 대상의 가운데(관찰 고리와 같은 좌표계). 없으면 고리가 있는 곳을 본다. */
  at?: [number, number, number];
  /** 화면에 담을 크기의 절반(가로 w, 세로 h) */
  w: number;
  h: number;
  /** 대상까지의 거리 중 앞을 가리는 적혈구를 치울 비율(0이면 그대로 둔다) */
  clear?: number;
}

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** 화면 좌표(-1~1)로 나타낸 빈 자리: 가운데(x, y)와 반너비 w·반높이 h */
export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 평소 화각과, 단서를 확대해서 볼 때 쓰는 화각의 범위(도) */
export const DEFAULT_FOV = 62;
export const FOCUS_MIN_FOV = 30;
export const FOCUS_MAX_FOV = 80;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const RAD = Math.PI / 180;

/** 기준 화면비보다 좁은 화면(휴대폰 세로)에서는 같은 좌우 시야가 나오도록 세로 화각을 넓힌다(최대 92°) */
const REF_ASPECT = 1.2;
export function fovForAspect(fov: number, aspect: number): number {
  if (!(aspect > 0) || aspect >= REF_ASPECT) return fov;
  return Math.min(92, (2 * Math.atan((Math.tan((fov * RAD) / 2) * REF_ASPECT) / aspect)) / RAD);
}

/** 지금 화면에 떠 있는 패널들의 자리 */
export function overlayRects(): Rect[] {
  if (typeof document === 'undefined') return [];
  const out: Rect[] = [];
  document.querySelectorAll('.ov-region > *').forEach((el) => {
    const r = el.getBoundingClientRect();
    // 스크롤되는 영역 안의 패널은 실제로 보이는 부분만 센다
    const box = el.parentElement ? el.parentElement.getBoundingClientRect() : r;
    const rect = {
      left: Math.max(r.left, box.left),
      top: Math.max(r.top, box.top),
      right: Math.min(r.right, box.right),
      bottom: Math.min(r.bottom, box.bottom),
    };
    if (rect.right > rect.left && rect.bottom > rect.top) out.push(rect);
  });
  return out;
}

/** 패널에 가리지 않는 사각형 중, 가로세로 비율이 ratio인 대상을 가장 크게 담을 수 있는 자리(같으면 더 넓은 쪽) */
export function freeArea(screen: Rect, panels: Rect[], ratio: number): Area {
  const W = screen.right - screen.left;
  const H = screen.bottom - screen.top;
  if (!(W > 0) || !(H > 0)) return { x: 0, y: 0, w: 1, h: 1 };
  const xs = [screen.left, screen.right];
  const ys = [screen.top, screen.bottom];
  for (const p of panels) {
    xs.push(clamp(p.left, screen.left, screen.right), clamp(p.right, screen.left, screen.right));
    ys.push(clamp(p.top, screen.top, screen.bottom), clamp(p.bottom, screen.top, screen.bottom));
  }
  let best: Rect = screen;
  let bestFit = 0;
  let bestSize = 0;
  for (const left of xs) {
    for (const right of xs) {
      if (right <= left) continue;
      for (const top of ys) {
        for (const bottom of ys) {
          const fit = Math.min((right - left) / ratio, bottom - top);
          const size = (right - left) * (bottom - top);
          if (fit < bestFit || (fit === bestFit && size <= bestSize)) continue;
          if (panels.some((p) => p.left < right && p.right > left && p.top < bottom && p.bottom > top)) continue;
          best = { left, top, right, bottom };
          bestFit = fit;
          bestSize = size;
        }
      }
    }
  }
  return {
    x: (best.left + best.right - screen.left - screen.right) / W,
    y: (screen.top + screen.bottom - best.top - best.bottom) / H,
    w: (best.right - best.left) / W,
    h: (best.bottom - best.top) / H,
  };
}

/** 대상이 빈 자리에 꽉 차게 들어오는 화각(화면비로 넓히기 전의 값) */
export function focusFov(w: number, h: number, distance: number, area: Area, aspect: number): number {
  const tan = Math.max(w / (distance * area.w * aspect), h / (distance * area.h), Math.tan((FOCUS_MIN_FOV * RAD) / 2));
  return Math.min(FOCUS_MAX_FOV, (2 * Math.atan(tan * Math.min(1, aspect / REF_ASPECT))) / RAD);
}

/** 화면 한가운데 보이던 것이 (x, y) 자리에 오도록 화면을 옮긴다. 카메라는 대상을 똑바로 보므로 모양이 일그러지지 않는다. */
export function shiftView(camera: PerspectiveCamera, x: number, y: number): void {
  if (Math.abs(x) < 1e-3 && Math.abs(y) < 1e-3) camera.clearViewOffset();
  else camera.setViewOffset(camera.aspect, 1, (-x / 2) * camera.aspect, y / 2, camera.aspect, 1);
}

// ── 시선을 가리는 적혈구 치우기 ──────────────────────────────

const sight = { on: 0, eye: new Vector3(), dir: new Vector3(0, 0, -1), reach: 0, slope: 0 };

/** 매 프레임 카메라가 부른다. 확대해서 보는 동안 눈과 대상 사이를 서서히 비운다. */
export function updateSight(target: FocusTarget | undefined, eye: Vector3, dt: number): void {
  const goal = target && target.clear > 0 ? 1 : 0;
  sight.on += (goal - sight.on) * (1 - Math.exp(-6 * dt));
  if (!target || goal === 0) return;
  sight.eye.copy(eye);
  sight.dir.copy(target.at).sub(eye);
  const distance = Math.max(0.001, sight.dir.length());
  sight.dir.multiplyScalar(1 / distance);
  sight.reach = distance * target.clear;
  sight.slope = Math.min(2, Math.max(target.w, target.h)) / distance;
}

/** 적혈구 크기 배율: 눈과 대상 사이에 있으면 0에 가까워진다 */
export function sightScale(p: Vector3): number {
  if (sight.on < 0.01) return 1;
  const x = p.x - sight.eye.x;
  const y = p.y - sight.eye.y;
  const z = p.z - sight.eye.z;
  const along = x * sight.dir.x + y * sight.dir.y + z * sight.dir.z;
  if (along <= 0) return 1;
  const off = Math.sqrt(Math.max(0, x * x + y * y + z * z - along * along));
  const k = clamp(Math.max((off - sight.slope * along - 0.3) / 0.5, (along - sight.reach) / 0.6), 0, 1);
  return 1 - sight.on * (1 - k * k * (3 - 2 * k));
}

/** 지금 확대해서 보고 있는 관찰 지점인가 */
export function isFocused(anchor: string): boolean {
  return runtime.focusAnchor === anchor;
}
