/**
 * クイズの問題を見分ける短い印(問題文から作る。FNV-1a の 32 ビットを 36 進数で)。
 * 問題の順番を入れ替えても変わらない。問題文を書き換えると別の問題として扱われ、前の記録は使われなくなる。
 */
export function quizKey(question: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < question.length; i++) {
    h ^= question.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}
