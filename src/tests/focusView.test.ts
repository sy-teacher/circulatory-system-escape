import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { FOCUS_MAX_FOV, FOCUS_MIN_FOV, focusFov, fovForAspect, freeArea, shiftView, type Rect } from '../scene/focusView';

const rect = (left: number, top: number, right: number, bottom: number): Rect => ({ left, top, right, bottom });

describe('단서를 확대해서 볼 때의 화면 맞춤', () => {
  it('노트북: 왼쪽 단서 목록과 위쪽 단서 카드를 피한 자리를 고른다', () => {
    const area = freeArea(rect(0, 0, 1366, 640), [rect(8, 8, 368, 78), rect(8, 86, 368, 490), rect(638, 72, 1096, 266), rect(958, 8, 1358, 64)], 1.27);
    // 목록 오른쪽(368~1366), 카드 아래(266~640)
    expect(area.x).toBeCloseTo((368 + 1366) / 1366 - 1, 3);
    expect(area.y).toBeCloseTo(1 - (266 + 640) / 640, 3);
    expect(area.w).toBeCloseTo((1366 - 368) / 1366, 3);
    expect(area.h).toBeCloseTo((640 - 266) / 640, 3);
  });

  it('세로 휴대폰: 위쪽 목록과 아래쪽 카드 사이를 고른다', () => {
    const area = freeArea(rect(0, 0, 390, 780), [rect(8, 8, 382, 64), rect(8, 72, 382, 180), rect(8, 470, 382, 688)], 1);
    expect(area.y).toBeCloseTo(1 - (180 + 470) / 780, 3);
    expect(area.h).toBeCloseTo((470 - 180) / 780, 3);
  });

  it('패널이 없으면 화면 전체를 쓴다', () => {
    expect(freeArea(rect(0, 0, 800, 600), [], 1)).toEqual({ x: 0, y: 0, w: 1, h: 1 });
  });

  it('똑바로 바라본 대상이 고른 자리에 그대로의 모양으로 보인다', () => {
    const camera = new PerspectiveCamera(45, 2.13, 0.05, 500);
    camera.updateMatrixWorld();
    const see = (x: number, y: number) => new Vector3(x, y, -5).project(camera);
    const width = see(1, 0).x - see(-1, 0).x;
    const height = see(0, 1).y - see(0, -1).y;
    shiftView(camera, 0.27, -0.42);
    expect(see(0, 0).x).toBeCloseTo(0.27, 5);
    expect(see(0, 0).y).toBeCloseTo(-0.42, 5);
    // 자리만 옮길 뿐 좌우·위아래 크기는 달라지지 않는다
    expect(see(1, 1).x - see(-1, 1).x).toBeCloseTo(width, 5);
    expect(see(1, 1).y - see(1, -1).y).toBeCloseTo(height, 5);
    shiftView(camera, 0, 0);
    expect(see(0, 0).x).toBeCloseTo(0, 5);
    expect(see(0, 0).y).toBeCloseTo(0, 5);
  });

  it('대상이 빈 자리 안에 모두 들어오는 화각을 고르고, 너무 좁거나 넓어지지 않는다', () => {
    const area = { x: 0.27, y: -0.42, w: 0.73, h: 0.58 };
    const fov = focusFov(1.65, 1.3, 4.85, area, 2.13);
    // 세로 절반(1.3)이 빈 자리 반높이(0.58)와 같은 비율로 보인다
    expect(1.3 / (4.85 * Math.tan((fov * Math.PI) / 360))).toBeCloseTo(0.58, 3);
    expect(focusFov(0.05, 0.05, 5, area, 2.13)).toBeCloseTo(FOCUS_MIN_FOV, 6);
    expect(focusFov(20, 20, 5, area, 2.13)).toBe(FOCUS_MAX_FOV);
    // 세로 화면에서는 화면비로 넓힌 뒤의 화각이 대상에 맞는다
    const tall = { x: 0, y: 0.2, w: 1, h: 0.37 };
    const v = fovForAspect(focusFov(1.65, 1.3, 4.85, tall, 0.5), 0.5);
    expect(1.3 / (4.85 * Math.tan((v * Math.PI) / 360))).toBeCloseTo(0.37, 3);
  });
});
