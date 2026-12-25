// 지금은 문제에 나오지 않는 예전 보기.
// 문제를 고치기 전에 탐험한 학생의 기록에는 이 보기의 id가 남아 있다.
// 결과 화면을 다시 열었을 때 그 학생이 실제로 고른 말과 보충할 개념을 그대로 보여 주려고 남겨 둔다.
// 보기의 뜻을 바꿀 때는 id를 새로 짓고, 쓰던 보기를 여기로 옮긴다.

export interface RetiredChoice {
  text: string;
  conceptIds: string[];
}

export const RETIRED_CHOICES: Record<string, RetiredChoice> = {
  's4-r-opposite': {
    text: '왼쪽(좌심실)에서 나갔으니 반대쪽인 오른쪽으로 들어오는 것이 당연하기 때문',
    conceptIds: ['heart-sides'],
  },
  's5-a-pa': { text: '폐동맥', conceptIds: ['heart-chambers'] },
  's7-r-seek': { text: '혈액이 산소를 찾아 스스로 이곳으로 이동해 왔기 때문', conceptIds: ['flow-cause'] },
  's10-r-gravity': { text: '중력 때문에 아래쪽 방으로 내려왔기 때문', conceptIds: ['flow-cause'] },
  'r4-r-exchange': { text: '가는 혈관 벽을 통해 일어나는 정상적인 물질 교환을 돕는다', conceptIds: ['platelet', 'capillary'] },
};
