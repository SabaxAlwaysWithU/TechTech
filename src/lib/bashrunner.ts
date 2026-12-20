// シェルスクリプト練習場の実行と判定(ページ側)。
// 実際の実行は bashworker.ts(Web Worker)の中の just-bash が行う。ここは作業者の用意、打ち切り、判定。
import { toLines } from './bashrun-core.js';
import type { Task } from './content';

export interface BashJob {
  script: string;
  args?: string[];
  files?: Record<string, string>;
  stdin?: string;
  display?: boolean; // 画面に出す順番どおりの行(lines)もほしい
}

export interface BashOutcome {
  stdout: string;
  stderr: string;
  exitCode: number;
  files: Record<string, string | null>; // 実行後のホームのファイル(相対パス → 中身。空のディレクトリは「名前/」→ null)
  timeout?: boolean;
  lines?: { text: string; err: boolean }[]; // display を付けたとき: 出力とエラーを、出た順番に
}

let worker: Worker | null = null;
let ready: Promise<void> | null = null;
let seq = 0;

/** bash を用意する。何度呼んでもよい */
export function prepareBash(): Promise<void> {
  if (ready) return ready;
  const w = new Worker(new URL('./bashworker.ts', import.meta.url), { type: 'module' });
  worker = w;
  ready = new Promise<void>((resolve, reject) => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.data?.type === 'ready') { w.removeEventListener('message', onMessage); resolve(); }
    };
    w.addEventListener('message', onMessage);
    w.addEventListener('error', (e) => reject(new Error(e.message)), { once: true });
  });
  ready.catch(() => { worker?.terminate(); worker = null; ready = null; });
  return ready;
}

/** スクリプトを動かす。timeoutMs を超えたら作業者ごと止める(次の実行の前に作り直す) */
export async function runScript(job: BashJob, timeoutMs = 5000): Promise<BashOutcome> {
  await prepareBash();
  const w = worker!;
  const id = ++seq;
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      w.removeEventListener('message', onMessage);
      w.terminate();
      if (worker === w) { worker = null; ready = null; }
      resolve({ stdout: '', stderr: `${timeoutMs / 1000}秒たっても終わりませんでした\n`, exitCode: 124, files: {}, timeout: true });
    }, timeoutMs);
    const onMessage = (ev: MessageEvent) => {
      const d = ev.data || {};
      if (d.type !== 'result' || d.id !== id) return;
      clearTimeout(timer);
      w.removeEventListener('message', onMessage);
      resolve({ stdout: d.stdout ?? '', stderr: d.stderr ?? '', exitCode: d.exitCode ?? 0, files: d.files ?? {}, lines: d.lines });
    };
    w.addEventListener('message', onMessage);
    w.postMessage({ type: 'run', id, job });
  });
}

/** 引数の欄の文字を、引数の配列にする(空白で区切る。" " か ' ' で囲むと空白を含められる) */
export function parseArgs(text: string): string[] {
  const out: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(m[1] ?? m[2] ?? m[3]);
  return out;
}

/** 引数の配列を、引数の欄に入れる文字にする */
export function formatArgs(args: string[] = []): string {
  return args.map((a) => (a === '' || /[\s"']/.test(a) ? `"${a}"` : a)).join(' ');
}

export interface BashJudgement {
  correct: boolean;
  message: string;
}

/** 1回分の結果を、期待(出力・終了コード・ファイル)と比べる。合っていれば null、違えば理由 */
export function compareRun(
  out: BashOutcome,
  exp: { expectOutput?: string[]; exitCode?: number; expectFiles?: Record<string, string | null>; expectStderr?: boolean },
  where = '',
): string | null {
  if (out.timeout) return `${where}時間内に終わりませんでした。無限ループになっていないか確かめてください。`;
  if (out.exitCode === 126 && /too many|limit/i.test(out.stderr)) return `${where}繰り返しが多すぎて止まりました。無限ループになっていないか確かめてください。`;
  if (exp.expectOutput) {
    const g = toLines(out.stdout).map((l) => l.trimEnd());
    const e = exp.expectOutput.map((l) => l.trimEnd());
    if (g.length !== e.length) return `${where}出力の行数が違います(あなた: ${g.length}行、期待: ${e.length}行)。`;
    for (let i = 0; i < e.length; i++) if (g[i] !== e[i]) return `${where}出力の${i + 1}行目が違います(あなた: 「${g[i]}」、期待: 「${e[i]}」)。`;
  }
  if (exp.exitCode !== undefined && out.exitCode !== exp.exitCode) return `${where}終了コードが違います(あなた: ${out.exitCode}、期待: ${exp.exitCode})。`;
  if (exp.expectStderr && !out.stderr.trim()) return `${where}エラーの出力(>&2)に何も出ていません。`;
  for (const [path, want] of Object.entries(exp.expectFiles ?? {})) {
    const got = out.files[path];
    if (want === null) {
      if (got !== undefined) return `${where}${path} が残っています(なくなっているはずです)。`;
      continue;
    }
    if (path.endsWith('/')) {
      if (!Object.keys(out.files).some((p) => p.startsWith(path))) return `${where}ディレクトリ ${path} がありません。`;
      continue;
    }
    if (got === undefined || got === null) return `${where}${path} がありません。`;
    if (got.replace(/\s+$/, '') !== want.replace(/\s+$/, '')) return `${where}${path} の中身が違います。`;
  }
  return null;
}

/**
 * 判定。課題の args(と stdin)で動かした結果を expectOutput / exitCode / expectFiles と比べ、
 * さらに runs(別の引数や入力での実行)を1つずつ動かして比べる。first は課題の args で動かした結果(あれば使い回す)
 */
export async function judgeBash(script: string, t: Task, first?: BashOutcome): Promise<BashJudgement> {
  const base = first ?? (await runScript({ script, args: t.args, files: t.files, stdin: t.stdin }));
  const bad = compareRun(base, t, t.args?.length ? `引数「${formatArgs(t.args)}」で、` : '');
  if (bad) return { correct: false, message: bad };
  for (const r of t.runs ?? []) {
    const out = await runScript({ script, args: r.args, files: { ...(t.files ?? {}), ...(r.files ?? {}) }, stdin: r.stdin });
    const msg = compareRun(out, r, `確かめ(${r.label})で、`);
    if (msg) return { correct: false, message: msg };
  }
  return { correct: true, message: '' };
}
