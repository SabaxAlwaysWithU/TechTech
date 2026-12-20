// TypeScript 練習場のページ側。作業者(lib/tsworker.ts)に型チェックを頼み、結果を受け取る。
// 型エラーがなければ、変換した JavaScript を JavaScript の練習場と同じ仕組み(lib/jsrunner.ts)で動かす。
import { TS_HINTS } from './ts-core.js';

export interface TsDiagnostic { line: number; col: number; code: number; message: string }
export interface TsResult { diagnostics: TsDiagnostic[]; js: string }

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let seq = 0;
const waiting = new Map<number, (r: TsResult) => void>();

/** コンパイラの読み込みを始める(練習場を開いたらすぐ呼ぶ)。読み込み終わると解決する */
export function startTs(): Promise<void> {
  if (ready) return ready;
  const base = `${import.meta.env.BASE_URL.replace(/\/$/, '')}/typescript/`;
  worker = new Worker(new URL('./tsworker.ts', import.meta.url), { type: 'module' });
  ready = new Promise((resolve, reject) => {
    worker!.onmessage = (ev: MessageEvent) => {
      const d = ev.data || {};
      if (d.type === 'ready') resolve();
      else if (d.type === 'failed') reject(new Error(d.error));
      else if (d.type === 'result') { waiting.get(d.id)?.({ diagnostics: d.diagnostics, js: d.js }); waiting.delete(d.id); }
    };
  });
  worker.postMessage({ type: 'init', base });
  return ready;
}

/** 型チェックと変換。10秒たっても返事がなければ、作業者を作り直してエラーにする */
export async function checkTs(code: string): Promise<TsResult> {
  await startTs();
  const id = ++seq;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      waiting.delete(id);
      worker?.terminate();
      worker = null;
      ready = null;
      resolve({ diagnostics: [{ line: 0, col: 0, code: 0, message: '型チェックが10秒たっても終わりませんでした。もう一度実行してください。' }], js: '' });
    }, 10000);
    waiting.set(id, (r) => { clearTimeout(timer); resolve(r); });
    worker!.postMessage({ type: 'check', id, code });
  });
}

/** 型エラー1つ分の補足(よく出るものだけ) */
export function tsHint(code: number): string | undefined {
  return (TS_HINTS as Record<number, string>)[code];
}

/** 課題の expectTypeErrors(わざと出してほしい型エラーの番号)と比べる。合っていれば null、違えば理由 */
export function judgeTypeErrors(diagnostics: TsDiagnostic[], expected: number[]): string | null {
  const got = [...new Set(diagnostics.map((d) => d.code))].sort();
  const exp = [...new Set(expected)].sort();
  if (JSON.stringify(got) === JSON.stringify(exp)) return null;
  if (!got.length) return '型エラーが出ていません。課題の呼び出しがエラーになるように、型を付けてください。';
  const extra = got.filter((c) => !exp.includes(c));
  if (extra.length) return `ほかの型エラーが出ています(TS${extra.join(', TS')})。出力欄のエラーを見て直してください。`;
  return `出てほしい型エラー(TS${exp.join(', TS')})が出ていません。`;
}
