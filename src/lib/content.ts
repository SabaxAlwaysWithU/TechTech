// コンテンツの読み込み(ビルド時)。
// content/<分野>/field.json          分野の名前と説明、練習場の種類
// content/<分野>/<レッスン>/article.md 記事(記事本体は content collection で扱う)
// content/<分野>/<レッスン>/quiz.json  クイズ
// content/<分野>/<レッスン>/tasks.json 練習場の課題
// content/<分野>/schema.sql           分野共通の練習用データ(SQLのみ)
import { getCollection } from 'astro:content';

export type PracticeKind = 'sql' | 'html' | 'js' | 'ts' | 'bash' | 'python' | 'c' | 'bits' | 'regex' | 'shell' | 'stack' | 'net';

export interface Field {
  id: string;
  title: string;
  description: string;
  order: number;
  group: string; // トップページのまとまり(content/groups.json の id)
  practice: PracticeKind;
  languages: string[]; // 記事中でこの言語のコード例に「練習場で試す」を付ける
  renamed?: Record<string, string>; // 古いレッスンのフォルダ名 → 新しい名前。進捗を引き継ぐ(lib/progress.ts)
}

export interface QuizQuestion {
  question: string;
  options: string[]; // 4つ。先頭が正解(表示時にシャッフルする)
  explanation: string;
}

/** HTML練習場の判定条件。すべて満たせば正解 */
export interface HtmlCheck {
  selector: string;
  count?: number; // 指定がなければ1つ以上
  text?: string; // textContent(前後の空白を除く)と完全一致
  textIncludes?: string; // textContent に含まれる
  attr?: Record<string, string>; // 属性の値が一致
  css?: Record<string, string>; // getComputedStyle の値が一致
  message: string; // 満たさないときに出す1行
}

/** JavaScript練習場の画面の課題で、判定の前に行う操作。{ click: "#add" } か { fill: "#name", value: "牛乳" } */
export interface DomAction {
  click?: string;
  fill?: string;
  value?: string;
}

/** JavaScript練習場の判定: 利用者のコードを実行したあとに call を評価し、expect と比べる */
export interface JsCall {
  call: string; // 例: "add(2, 3)"
  expect: unknown; // 例: 5
}

export interface Task {
  id: string;
  title: string;
  text: string;
  hints: string[];
  answer?: string; // 模範解答
  starter?: string; // 入力欄の初期内容(HTML / JS)
  // SQL用
  ordered?: boolean; // 行の順番も比べる
  mutation?: boolean; // 実行後の表の中身で比べる
  setup?: string; // 共通のデータ(schema.sql)のあとに実行する SQL。この課題だけの表やデータ
  app?: SqlApp; // SQL を使うアプリの画面(ログインや検索)。SQL の代わりに画面に入力する(lib/sqlapp-core.js)
  expectApp?: Record<string, unknown>; // app の判定条件(lib/sqlapp-core.js の judgeApp)
  // HTML用
  checks?: HtmlCheck[];
  // JS / Python 用
  expectOutput?: string[]; // console.log(Python は print)の出力がこの通りなら正解
  calls?: JsCall[]; // 関数を呼んだ結果がこの通りなら正解
  dom?: boolean; // JS: 見本のページ(jsrunner.ts の SAMPLE_PAGE)の上で実行し、checks(HTML と同じ書き方)で画面を調べる
  actions?: DomAction[]; // JS の画面の課題: コードを実行したあと、判定の前に行う操作
  page?: string; // JS の画面の課題: 見本のページ(SAMPLE_PAGE)の代わりに使う HTML
  storage?: Record<string, string>; // JS: 実行を始めるときの localStorage の中身(課題では実行のたびにここから始める)
  expectStorage?: Record<string, string | null>; // JS: 実行後の localStorage の中身がこの通りなら正解(null は「ない」)
  expectTypeErrors?: number[]; // TS: わざと型エラーを出させる課題。型エラーの番号(2345 など)がちょうどこれなら正解(calls / expectOutput があれば、そのあと実行して比べる)
  // 正規表現用。仕組みは lib/regex-core.js。answer はパターン、starter は最初のパターン
  regex?: { match?: string[]; noMatch?: string[]; full?: boolean; flags?: string; extract?: { text: string; expect: string[]; group?: number }; replace?: { text: string; with: string; expect: string } };
  // ビット(コンピュータの中の数)用。仕組みは lib/bits-core.js
  bits?: { width?: number; fraction?: number; start?: string; ops?: string[] }; // 練習場の設定
  bitChecks?: { value?: number; signed?: number; fixed?: number; usedOp?: string; ones?: number; message: string }[];
  bytesTool?: boolean; // 「文字のバイト」の欄を出す
  // C: 関数の課題で、利用者の main を取り除いて差し替える確かめ用の main と、その出力(lib/crunner.ts)
  tests?: CTest[];
  // Python: 練習用のファイル(名前 → 中身)。pyrun-core.js の SAMPLE_FILES に足して、実行のたびに作り直す
  files?: Record<string, string>;
  // シェルスクリプト用(lib/bashrunner.ts)。files は Python と同じく、練習用のファイル(bashrun-core.js の SAMPLE_FILES)に足す
  args?: string[]; // スクリプトに渡す引数(引数の欄の最初の値にもなる)。expectOutput / exitCode / expectFiles はこの引数で動かした結果と比べる
  stdin?: string; // スクリプトの標準入力(read で読む)
  exitCode?: number; // 終了コードがこの値なら正解
  expectStderr?: boolean; // エラーの出力(>&2)に何か出ていれば正解
  expectFiles?: Record<string, string | null>; // 実行後のファイル(ホームからの相対パス → 中身。null は「ない」、「名前/」はディレクトリがある)
  runs?: BashRun[]; // 別の引数・入力でも動かして確かめる
  // シェル(OS)用。ShellCheck は lib/shell.ts
  shellChecks?: ShellCheckLike[];
  // ネットワーク用。NetCheck は lib/netsim.ts
  netChecks?: NetCheckLike[];
  faults?: string[]; // 課題を開いたときに壊しておく部品(診断型の課題)
  hideStatus?: boolean; // 図の上に正常/故障を表示しない(自分で調べる)
  netConfig?: Record<string, string | boolean>; // 課題を開いたときの PC の設定(設定ミスの課題)
  // 構成(Webアプリの道具)用
  picks?: Record<string, string[]>; // 層ごとに正解とする選択肢id。どれか1つ選べばよい
  why?: Record<string, string>; // 層ごとの「なぜそれか」(正解・不正解どちらでも表示)
  rejects?: Record<string, Record<string, string>>; // 層 → 選択肢id → その選択肢が合わない理由
}

export interface SqlApp {
  kind: 'login' | 'search';
  title: string;
  button: string;
  query: string; // {欄id} に入力が入る
  safe?: boolean; // プレースホルダ(?)で値として渡す
  fields: { id: string; label: string; type?: string }[];
}

/** C の課題の確かめ。利用者の main の代わりに main を付けて実行し、出力を expectOutput と比べる */
export interface BashRun {
  label: string; // 判定のメッセージに出す名前(例: "引数なし")
  args?: string[];
  stdin?: string;
  files?: Record<string, string>; // 課題の files に足す
  expectOutput?: string[];
  exitCode?: number;
  expectStderr?: boolean;
  expectFiles?: Record<string, string | null>;
}

export interface CTest {
  label: string; // 判定のメッセージに出す名前(例: "add(2, 3)")
  main: string; // 例: int main() { printf("%d\n", add(2, 3)); return 0; }
  expectOutput: string[];
}

export interface NetCheckLike {
  parts?: Record<string, boolean>;
  healthy?: boolean;
  lastCommandIncludes?: string;
  lastOutputIncludes?: string;
  usedCommand?: string;
  config?: Record<string, string | boolean>;
  message: string;
}

export interface CatalogOption {
  id: string;
  name: string;
  desc: string;
}
export interface CatalogLayer {
  id: string;
  label: string;
  question: string;
  options: CatalogOption[];
}
export interface Catalog {
  layers: CatalogLayer[];
}

const catalogFiles = import.meta.glob<Catalog>(['/content/*/catalog.json', '/content/*/*/catalog.json'], { eager: true, import: 'default' });

/** 構成の練習場の選択肢。レッスンのフォルダに catalog.json があれば、分野のものの代わりにそれを使う */
export function getCatalog(field: string, lesson?: string): Catalog | undefined {
  return (lesson && catalogFiles[`/content/${field}/${lesson}/catalog.json`]) || catalogFiles[`/content/${field}/catalog.json`];
}

export interface ShellCheckLike {
  cwd?: string;
  exists?: string;
  notExists?: string;
  isDir?: string;
  content?: { path: string; includes?: string; equals?: string };
  executable?: string;
  notExecutable?: string;
  processGone?: number;
  processExists?: number;
  lastOutputIncludes?: string;
  lastCommandIncludes?: string;
  git?: Record<string, unknown>; // GitCheck(lib/shell.ts)
  linux?: Record<string, unknown>; // LinuxCheck(lib/shell.ts)
  mode?: { path: string; mode: string };
  message: string;
}

export interface Lesson {
  field: string;
  slug: string; // 例: 02-select
  id: string; // 例: sql/02-select
  number: number;
  title: string;
  description: string;
  quiz: QuizQuestion[];
  tasks: Task[];
}

/** おすすめの順番(content/routes.json)。ページに渡すときは、各分野のレッスンの一覧も付ける(lib/routes.ts が進み具合を計算する) */
export interface RouteLesson { id: string; number: number; title: string; href: string; quiz: number; tasks: number }
export interface RouteStep { field: string; fieldTitle: string; why: string; href: string; lessons: RouteLesson[] }
export interface Route { id: string; title: string; description: string; steps: RouteStep[] }
import routeList from '../../content/routes.json';
export async function getRoutes(): Promise<Route[]> {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const lessons = await getLessons();
  return (routeList as { id: string; title: string; description: string; steps: { field: string; why: string }[] }[]).map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    steps: r.steps.map((s) => ({
      field: s.field,
      fieldTitle: getField(s.field)?.title ?? s.field,
      why: s.why,
      href: `${base}/${s.field}/`,
      lessons: lessons
        .filter((l) => l.field === s.field)
        .map((l) => ({ id: l.id, number: l.number, title: l.title, href: `${base}/${l.field}/${l.slug}/`, quiz: l.quiz.length, tasks: l.tasks.length })),
    })),
  }));
}

/** トップページの分野のまとまり。content/groups.json の並び順で出す */
export interface FieldGroup {
  id: string;
  title: string;
  description: string;
}
import groupList from '../../content/groups.json';
export function getGroups(): FieldGroup[] {
  return groupList as FieldGroup[];
}

const fieldFiles = import.meta.glob<Omit<Field, 'id'>>('/content/*/field.json', { eager: true, import: 'default' });
const quizFiles = import.meta.glob<QuizQuestion[]>('/content/*/*/quiz.json', { eager: true, import: 'default' });
const taskFiles = import.meta.glob<Task[]>('/content/*/*/tasks.json', { eager: true, import: 'default' });

export function getFields(): Field[] {
  return Object.entries(fieldFiles)
    .map(([path, f]) => ({ id: path.split('/')[2], ...f }))
    .sort((a, b) => a.order - b.order);
}

export function getField(id: string): Field | undefined {
  return getFields().find((f) => f.id === id);
}

export async function getLessons(field?: string): Promise<Lesson[]> {
  const articles = await getCollection('articles');
  const lessons = articles
    .filter((a) => !field || a.id.startsWith(field + '/'))
    .map((a) => {
      const [f, slug] = a.id.split('/');
      return {
        field: f,
        slug,
        id: a.id,
        number: parseInt(slug, 10) || 0,
        title: a.data.title,
        description: a.data.description,
        quiz: quizFiles[`/content/${a.id}/quiz.json`] ?? [],
        tasks: taskFiles[`/content/${a.id}/tasks.json`] ?? [],
      };
    });
  return lessons.sort((a, b) => a.field.localeCompare(b.field) || a.number - b.number);
}
