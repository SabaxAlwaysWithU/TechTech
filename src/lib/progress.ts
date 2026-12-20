// 進捗の記録。ブラウザの localStorage にだけ保存する。
const KEY = 'progress:v1';

export interface LessonProgress {
  read?: boolean;
  quizBest?: number; // 最高正答数
  quizTotal?: number;
  tasks?: Record<string, boolean>; // 課題id → クリア
  missed?: string[]; // 間違えたままのクイズの問題(lib/quizkey.ts の印)。正解すると消える。復習ページで使う
}

type Store = Record<string, LessonProgress>; // "sql/02-select" → 進捗

// レッスンのフォルダ名を変えたとき(総合演習の番号を後ろにずらしたときなど)に、前の名前の進捗を引き継ぐ。
// field.json の "renamed": { "古いフォルダ名": "新しいフォルダ名" } を読む。
const fieldFiles = import.meta.glob<{ renamed?: Record<string, string> }>('/content/*/field.json', { eager: true, import: 'default' });
const RENAMED: [string, string][] = Object.entries(fieldFiles).flatMap(([path, f]) => {
  const field = path.split('/')[2];
  return Object.entries(f.renamed ?? {}).map(([from, to]) => [`${field}/${from}`, `${field}/${to}`] as [string, string]);
});

/** 2つの進捗を合わせる(読んだ・クリアはどちらかで済んでいれば済み、クイズは良いほう) */
function merge(a: LessonProgress, b: LessonProgress): LessonProgress {
  const best = Math.max(a.quizBest ?? -1, b.quizBest ?? -1);
  return {
    ...(a.read || b.read ? { read: true } : {}),
    ...(best >= 0 ? { quizBest: best, quizTotal: b.quizTotal ?? a.quizTotal } : {}),
    ...(a.tasks || b.tasks ? { tasks: { ...a.tasks, ...b.tasks } } : {}),
    // 間違えた問題は、どちらかに残っていれば残す(もう一度解けば消える)
    ...(a.missed?.length || b.missed?.length ? { missed: [...new Set([...(a.missed ?? []), ...(b.missed ?? [])])] } : {}),
  };
}

function migrate(s: Store): boolean {
  let changed = false;
  for (const [from, to] of RENAMED) {
    if (!s[from]) continue;
    s[to] = merge(s[from], s[to] ?? {});
    delete s[from];
    changed = true;
  }
  return changed;
}

function load(): Store {
  try {
    const s: Store = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (migrate(s)) localStorage.setItem(KEY, JSON.stringify(s));
    return s;
  } catch {
    return {};
  }
}

function save(s: Store) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
  // 同じページ内の表示(ステップバーなど)に知らせる
  try {
    window.dispatchEvent(new CustomEvent('progress-change'));
  } catch {}
}

export function getProgress(lessonId: string): LessonProgress {
  return load()[lessonId] ?? {};
}

export function markRead(lessonId: string) {
  const s = load();
  s[lessonId] = { ...s[lessonId], read: true };
  save(s);
}

export function recordQuiz(lessonId: string, correct: number, total: number) {
  const s = load();
  const p = s[lessonId] ?? {};
  s[lessonId] = { ...p, quizBest: Math.max(p.quizBest ?? 0, correct), quizTotal: total };
  save(s);
}

export function markTaskCleared(lessonId: string, taskId: string) {
  const s = load();
  const p = s[lessonId] ?? {};
  s[lessonId] = { ...p, tasks: { ...p.tasks, [taskId]: true } };
  save(s);
}

/** クイズの1問に答えたことを記録する。間違えたら「間違えたまま」に入れ、正解したら外す */
export function recordAnswer(lessonId: string, key: string, correct: boolean) {
  const s = load();
  const p = s[lessonId] ?? {};
  const missed = new Set(p.missed ?? []);
  if (correct) missed.delete(key); else missed.add(key);
  const { missed: _, ...rest } = p;
  s[lessonId] = missed.size ? { ...rest, missed: [...missed] } : rest;
  save(s);
}

/** 間違えたままの問題。レッスンid → 問題の印 */
export function getMissed(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [id, p] of Object.entries(load())) if (p.missed?.length) out[id] = p.missed;
  return out;
}

/** 今はもうない問題(問題文を書き換えた・消した)の印を、間違えたままの記録から外す。valid はレッスンid → 今ある問題の印 */
export function pruneMissed(valid: Record<string, Set<string>>) {
  const s = load();
  let changed = false;
  for (const [id, p] of Object.entries(s)) {
    if (!p.missed?.length) continue;
    const keep = p.missed.filter((k) => valid[id]?.has(k));
    if (keep.length === p.missed.length) continue;
    const { missed: _, ...rest } = p;
    s[id] = keep.length ? { ...rest, missed: keep } : rest;
    changed = true;
  }
  if (changed) save(s);
}

export function resetProgress() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

// ---- 書き出しと読み込み(別の PC やブラウザへ進捗を持っていく) ----
// ファイルの形: { "app": "techtech", "version": 1, "exportedAt": "...", "progress": { "sql/02-select": {...} } }
const FILE_APP = 'techtech';

/** 今の進捗を、ファイルに保存できる文字列にする */
export function exportProgress(): string {
  return JSON.stringify({ app: FILE_APP, version: 1, exportedAt: new Date().toISOString(), progress: load() }, null, 2);
}

/** 1レッスン分を、知っている項目だけ・正しい型のものだけにする(手で書き換えたファイルや壊れたファイルに備える) */
function clean(v: unknown): LessonProgress | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  const p: LessonProgress = {};
  if (o.read === true) p.read = true;
  if (typeof o.quizBest === 'number' && Number.isFinite(o.quizBest) && o.quizBest >= 0) p.quizBest = o.quizBest;
  if (typeof o.quizTotal === 'number' && Number.isFinite(o.quizTotal) && o.quizTotal >= 0) p.quizTotal = o.quizTotal;
  if (o.tasks && typeof o.tasks === 'object' && !Array.isArray(o.tasks)) {
    const tasks = Object.fromEntries(Object.entries(o.tasks).filter(([, done]) => done === true));
    if (Object.keys(tasks).length) p.tasks = tasks;
  }
  if (Array.isArray(o.missed)) {
    const missed = o.missed.filter((k): k is string => typeof k === 'string' && /^[0-9a-z]{1,8}$/.test(k));
    if (missed.length) p.missed = [...new Set(missed)];
  }
  return Object.keys(p).length ? p : null;
}

/**
 * 書き出したファイルの中身を読み込み、今の進捗に足し合わせる(上書きはしない。読んだ・クリアはどちらかで済んでいれば済み、クイズは良いほう)。
 * 読み込んだレッスンの数を返す。TechTech のファイルでなければ Error を投げる。
 */
export function importProgress(text: string): number {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('ファイルを読めませんでした。TechTech の「進捗を書き出す」で作ったファイルを選んでください。');
  }
  const d = data as { app?: unknown; progress?: unknown };
  if (!d || d.app !== FILE_APP || !d.progress || typeof d.progress !== 'object' || Array.isArray(d.progress)) {
    throw new Error('TechTech の進捗ファイルではないようです。「進捗を書き出す」で作ったファイルを選んでください。');
  }
  const s = load();
  let count = 0;
  for (const [id, v] of Object.entries(d.progress)) {
    if (!/^[\w-]+\/[\w-]+$/.test(id)) continue; // "分野/レッスン" の形だけ
    const p = clean(v);
    if (!p) continue;
    s[id] = merge(s[id] ?? {}, p);
    count++;
  }
  migrate(s); // 古いフォルダ名のまま書き出されたファイルも、今の名前へ引き継ぐ
  save(s);
  return count;
}

/** レッスンの3ステップのうち、いくつ終わったか(0〜3) */
export function lessonScore(p: LessonProgress, quizCount: number, taskCount: number): number {
  let n = 0;
  if (p.read) n++;
  if (quizCount > 0 && (p.quizBest ?? 0) >= quizCount) n++;
  if (taskCount > 0 && Object.values(p.tasks ?? {}).filter(Boolean).length >= taskCount) n++;
  return n;
}
