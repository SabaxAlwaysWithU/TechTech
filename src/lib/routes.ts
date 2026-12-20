// おすすめの順番の進み具合(ブラウザで使う)。順番の中身は content/routes.json、ページへは lib/content.ts の getRoutes で渡す。
// 選んだ順番は localStorage の route に保存する(進捗の書き出しには入れない。表示の好みと同じ扱い)。
import type { Route, RouteLesson } from './content';
import { getProgress, lessonScore } from './progress';

const KEY = 'route';

export function getChosenRoute(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

export function setChosenRoute(id: string | null) {
  try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY); } catch {}
}

/** レッスンを終えたか(記事・クイズ・練習の3ステップすべて) */
export function lessonDone(l: RouteLesson): boolean {
  return lessonScore(getProgress(l.id), l.quiz, l.tasks) === 3;
}

export interface StepStatus {
  done: number; // 終えたレッスンの数
  total: number;
  complete: boolean;
}

export interface RouteStatus {
  steps: StepStatus[];
  completeSteps: number;
  current: number; // 次に進める分野の番号(0から)。全部終えていたら -1
  next: (RouteLesson & { fieldTitle: string }) | null; // 次にやるレッスン(順番の中で、まだ終えていない最初のレッスン)
}

export function routeStatus(route: Route): RouteStatus {
  const steps = route.steps.map((s) => {
    const done = s.lessons.filter(lessonDone).length;
    return { done, total: s.lessons.length, complete: s.lessons.length > 0 && done === s.lessons.length };
  });
  const current = steps.findIndex((s) => !s.complete);
  let next: RouteStatus['next'] = null;
  if (current >= 0) {
    const step = route.steps[current];
    const l = step.lessons.find((x) => !lessonDone(x));
    if (l) next = { ...l, fieldTitle: step.fieldTitle };
  }
  return { steps, completeSteps: steps.filter((s) => s.complete).length, current, next };
}
