// 全レッスンの課題の模範解答を実際に実行し、エラーなく結果が出ることを確かめる。
// 使い方: node scripts/check-tasks.mjs
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import initSqlJs from 'sql.js';
import { runUserCode } from '../src/lib/jsrun-core.js';
import { runPython } from '../src/lib/pyrun-core.js';
import { runApp, judgeApp, parseAppAnswer } from '../src/lib/sqlapp-core.js';
import { loadPyodide } from 'pyodide';
import { runCCode, replaceMain } from '../src/lib/crun-core.js';
import { runBitsAnswer, judgeBits, fromString } from '../src/lib/bits-core.js';
import { judgeRegex } from '../src/lib/regex-core.js';
import { preparePicoc, generated as picocPath } from './prepare-picoc.mjs';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { createTsChecker, libClosure, TS_ROOT_LIB } from '../src/lib/ts-core.js';
import { runBash, toLines } from '../src/lib/bashrun-core.js';
import { prepareJustBash, generated as justBashPath } from './prepare-justbash.mjs';

/** 練習場と同じ bashrun-core.js を、Node で just-bash(justbash.gen.js)を使って動かす */
let BashClass = null;
async function runSh(job) {
  if (!BashClass) {
    prepareJustBash();
    BashClass = (await import(pathToFileURL(justBashPath).href)).Bash;
  }
  return runBash(BashClass, job);
}
/** シェルスクリプトの判定(bashrunner.ts の compareRun と同じ比べ方)。合っていれば null、違えば理由 */
function compareSh(out, exp, where) {
  if (exp.expectOutput) {
    const g = toLines(out.stdout).map((l) => l.trimEnd());
    const e = exp.expectOutput.map((l) => l.trimEnd());
    if (JSON.stringify(g) !== JSON.stringify(e)) return `${where}出力が違います\n     期待 ${JSON.stringify(e)}\n     実際 ${JSON.stringify(g)}\n     stderr ${JSON.stringify(out.stderr)}`;
  }
  if (exp.exitCode !== undefined && out.exitCode !== exp.exitCode) return `${where}終了コードが違います(期待 ${exp.exitCode}、実際 ${out.exitCode})。stderr ${JSON.stringify(out.stderr)}`;
  if (exp.expectStderr && !out.stderr.trim()) return `${where}stderr に何も出ていません`;
  for (const [path, want] of Object.entries(exp.expectFiles ?? {})) {
    const got = out.files[path];
    if (want === null) { if (got !== undefined) return `${where}${path} が残っています`; continue; }
    if (path.endsWith('/')) { if (!Object.keys(out.files).some((p) => p.startsWith(path))) return `${where}ディレクトリ ${path} がありません`; continue; }
    if (typeof got !== 'string' || got.replace(/\s+$/, '') !== want.replace(/\s+$/, '')) return `${where}${path} の中身が違います\n     期待 ${JSON.stringify(want)}\n     実際 ${JSON.stringify(got)}`;
  }
  return null;
}

/** 練習場と同じ ts-core.js で型チェックする(TypeScript は node_modules のもの。エラーの文は練習場と同じ日本語) */
let tsCheck = null;
function checkTs(code) {
  if (!tsCheck) {
    const require = createRequire(import.meta.url);
    const ts = require('typescript');
    const libDir = join(require.resolve('typescript'), '..');
    ts.setLocalizedDiagnosticMessages(JSON.parse(readFileSync(join(libDir, 'ja', 'diagnosticMessages.generated.json'), 'utf8')));
    tsCheck = createTsChecker(ts, libClosure((name) => readFileSync(join(libDir, name), 'utf8'), TS_ROOT_LIB));
  }
  return tsCheck(code);
}

/** 練習場と同じ crun-core.js を、Node の picoc で動かす(初めて使うときに picoc.gen.js を作って読み込む) */
let picocFactory = null;
async function runC(code) {
  if (!picocFactory) {
    preparePicoc();
    process.setMaxListeners(0); // picoc は作るたびに process に後片付けの関数を足すので、警告を出さない
    picocFactory = (await import(pathToFileURL(picocPath).href)).picoc;
  }
  return runCCode(picocFactory, code);
}
/** C の判定(crunner.ts の judgeC と同じ比べ方)。正解なら null、違えば理由 */
async function judgeCTask(code, t) {
  const out = await runC(code);
  if (!out.ok) return `エラー: ${out.error}${out.line ? `(${out.line}行目)` : ''}`;
  const same = (got, exp) => JSON.stringify(got.map((s) => s.trimEnd())) === JSON.stringify(exp.map((s) => s.trimEnd()));
  if (t.expectOutput && !same(out.logs, t.expectOutput)) return `出力が違います
     期待 ${JSON.stringify(t.expectOutput)}
     実際 ${JSON.stringify(out.logs)}`;
  for (const test of t.tests ?? []) {
    const r = await runC(replaceMain(code, test.main));
    if (!r.ok) return `確かめ用の main(${test.label})でエラー: ${r.error}`;
    if (!same(r.logs, test.expectOutput)) return `確かめ用の main(${test.label})の出力が違います
     期待 ${JSON.stringify(test.expectOutput)}
     実際 ${JSON.stringify(r.logs)}`;
  }
  return null;
}

/** 練習場と同じ jsrun-core.js の関数を、vm の別環境で動かす(await、setTimeout、練習用の fetch が使える) */
function runJsInVm(code, calls, storage) {
  const run = vm.runInNewContext(`(${runUserCode.toString()})`, { setTimeout, clearTimeout });
  const timeout = new Promise((resolve) => setTimeout(() => resolve({ ok: false, logs: [], error: '5秒たっても終わりませんでした' }), 5000).unref());
  return Promise.race([run(code, calls, { storage: { ...storage } }), timeout]);
}

/** 練習場と同じ pyrun-core.js を、Node の Pyodide で動かす(初めて使うときに読み込む) */
let pyodide = null;
async function runPy(code, calls, files) {
  pyodide ??= await loadPyodide();
  return runPython(pyodide, code, calls, files);
}

/** Python の判定と同じく、辞書のキーの順番は問わずに比べる(pyrunner.ts の samePy と同じ) */
function samePy(a, b) {
  if (Array.isArray(a) || Array.isArray(b)) return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => samePy(x, b[i]));
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => k in b && samePy(a[k], b[k]));
  }
  return a === b;
}

const SQL = await initSqlJs();
const root = join(import.meta.dirname, '..', 'content');
let failures = 0;
const groupIds = JSON.parse(readFileSync(join(root, 'groups.json'), 'utf8')).map((g) => g.id);
// おすすめの順番(content/routes.json): 分野があるか、同じ順番に同じ分野が2回ないか、理由が書いてあるか
{
  const routes = JSON.parse(readFileSync(join(root, 'routes.json'), 'utf8'));
  const ids = new Set();
  for (const r of routes) {
    if (ids.has(r.id)) { console.log(`!! routes.json: id「${r.id}」が2つあります`); failures++; }
    ids.add(r.id);
    const seen = new Set();
    for (const st of r.steps) {
      if (!existsSync(join(root, st.field, 'field.json'))) { console.log(`!! routes.json の「${r.title}」: 分野「${st.field}」がありません`); failures++; }
      if (seen.has(st.field)) { console.log(`!! routes.json の「${r.title}」: 分野「${st.field}」が2回あります`); failures++; }
      if (!st.why?.trim()) { console.log(`!! routes.json の「${r.title}」: 分野「${st.field}」の why が空です`); failures++; }
      seen.add(st.field);
    }
  }
  console.log(`おすすめの順番: ${routes.length}つ`);
}

for (const field of readdirSync(root)) {
  if (!statSync(join(root, field)).isDirectory()) continue;
  const fieldJson = join(root, field, 'field.json');
  const fieldInfo = existsSync(fieldJson) ? JSON.parse(readFileSync(fieldJson, 'utf8')) : {};
  const practice = fieldInfo.practice ?? 'sql';
  // トップページのまとまり(content/groups.json)に入っているか
  if (!groupIds.includes(fieldInfo.group)) { console.log(`!! ${field}/field.json の group「${fieldInfo.group}」は content/groups.json にありません`); failures++; }
  // renamed(古いフォルダ名 → 新しい名前)の行き先が、今あるレッスンか
  for (const [from, to] of Object.entries(fieldInfo.renamed ?? {})) {
    if (!existsSync(join(root, field, to, 'article.md'))) { console.log(`!! ${field}/field.json の renamed: ${from} → ${to} の行き先がありません`); failures++; }
    if (existsSync(join(root, field, from))) { console.log(`!! ${field}/field.json の renamed: ${from} はまだあるレッスンです`); failures++; }
  }
  const schemaPath = join(root, field, 'schema.sql');
  const schema = existsSync(schemaPath) ? readFileSync(schemaPath, 'utf8') : '';
  for (const lesson of readdirSync(join(root, field)).filter((d) => statSync(join(root, field, d)).isDirectory())) {
    const dir = join(root, field, lesson);
    const tasksPath = join(dir, 'tasks.json');
    const quizPath = join(dir, 'quiz.json');
    const articlePath = join(dir, 'article.md');
    console.log(`\n== ${field}/${lesson}`);
    if (!existsSync(articlePath)) { console.log('  !! article.md がありません'); failures++; }
    else {
      // frontmatter(--- の間)の値が YAML の特別な記号で始まると、ビルドで読めなくなる(* & ! など)。そのときは " " で囲む
      const fm = readFileSync(articlePath, 'utf8').match(/^---\n([\s\S]*?)\n---/);
      for (const line of (fm ? fm[1] : '').split('\n')) {
        const m = line.match(/^(\w+):\s*(.*)$/);
        const v = m ? m[2] : '';
        if (v && !/^".*"$/.test(v) && (/^[*&!%@`{[|>'"#?:,-]/.test(v) || v.includes(': ') || v.includes(' #'))) {
          console.log(`  !! frontmatter の ${m[1]} は " " で囲んでください(YAML の記号として読まれます): ${v}`);
          failures++;
        }
      }
      const body = readFileSync(articlePath, 'utf8').replace(/^---[\s\S]*?---/, '');
      const chars = body.replace(/```[\s\S]*?```/g, '').replace(/<figure[\s\S]*?<\/figure>/g, '').replace(/\s/g, '').length;
      console.log(`  記事: 約${chars}字(コード除く)`);
    }
    if (existsSync(quizPath)) {
      const quiz = JSON.parse(readFileSync(quizPath, 'utf8'));
      for (const [i, q] of quiz.entries()) {
        if (q.options.length !== 4) { console.log(`  !! クイズ${i + 1}: 選択肢が4つではありません`); failures++; }
        if (new Set(q.options).size !== 4) { console.log(`  !! クイズ${i + 1}: 選択肢に重複があります`); failures++; }
      }
      // 復習の記録は問題文で問題を見分ける(lib/quizkey.ts)ので、同じレッスンに同じ問題文があると区別できない
      if (new Set(quiz.map((q) => q.question)).size !== quiz.length) { console.log('  !! クイズ: 同じ問題文が2つあります'); failures++; }
      console.log(`  クイズ: ${quiz.length}問`);
    }
    if (existsSync(tasksPath) && (practice === 'js' || practice === 'ts' || practice === 'python')) {
      // JavaScript / TypeScript / Python: 模範解答を実行し、期待する出力・戻り値と一致するか確かめる
      // TypeScript は先に型チェック: 型エラーなし(expectTypeErrors の課題は、ちょうどその番号)で、starter のままでは正解にならないこと
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); failures++; }
        if (t.page && !t.dom) { console.log(`  !! 課題 ${t.id}: page は画面の課題("dom": true)でだけ使えます`); failures++; }
        if (t.dom) {
          // JavaScript の画面の課題: Node には画面がないので、形だけ確かめる(正解になるかは browser-check.mjs)
          if (!Array.isArray(t.checks) || t.checks.length === 0) { console.log(`  !! 課題 ${t.id}: 画面の課題には checks が必要です`); failures++; }
          if (!t.answer) { console.log(`  !! 課題 ${t.id}: answer(模範解答)がありません`); failures++; }
          for (const a of t.actions ?? []) if (!a.click && !a.fill) { console.log(`  !! 課題 ${t.id}: actions は click か fill です: ${JSON.stringify(a)}`); failures++; }
          console.log(`  課題 ${t.id}: 画面の判定 ${t.checks?.length ?? 0}件、操作 ${t.actions?.length ?? 0}件(ブラウザで確かめる)`);
          continue;
        }
        let code = t.answer;
        if (practice === 'ts') {
          const r = checkTs(t.answer);
          const got = [...new Set(r.diagnostics.map((d) => d.code))].sort();
          const exp = [...new Set(t.expectTypeErrors ?? [])].sort();
          if (JSON.stringify(got) !== JSON.stringify(exp)) {
            console.log(`  !! 課題 ${t.id}: 模範解答の型エラーが違います(期待 ${JSON.stringify(exp)})`);
            for (const d of r.diagnostics) console.log(`     ${d.line}:${d.col} TS${d.code} ${d.message}`);
            failures++;
            continue;
          }
          if (t.expectTypeErrors && t.starter !== undefined) {
            const st = checkTs(t.starter);
            const sc = [...new Set(st.diagnostics.map((d) => d.code))].sort();
            if (JSON.stringify(sc) === JSON.stringify(exp)) { console.log(`  !! 課題 ${t.id}: starter のままで期待どおりの型エラーになってしまいます`); failures++; continue; }
          }
          if (t.expectTypeErrors && !t.expectOutput && !t.calls) { console.log(`  課題 ${t.id}: OK(型エラー ${exp.map((c) => 'TS' + c).join(', ')})`); continue; }
          code = r.js;
        }
        if (!t.expectOutput && !t.calls && !t.expectStorage) { console.log(`  !! 課題 ${t.id}: expectOutput か calls か expectStorage が必要です`); failures++; continue; }
        const calls = (t.calls ?? []).map((c) => c.call);
        try {
          const out = practice === 'python' ? await runPy(code, calls, t.files) : await runJsInVm(code, calls, t.storage);
          if (!out.ok) throw new Error(out.error);
          const logs = out.logs;
          const results = out.results;
          let ok = true;
          if (t.expectOutput) {
            const exp = t.expectOutput.map((s) => s.trim());
            const got = logs.map((s) => s.trim());
            if (JSON.stringify(exp) !== JSON.stringify(got)) { ok = false; console.log(`  !! 課題 ${t.id}: 出力が違います\n     期待 ${JSON.stringify(exp)}\n     実際 ${JSON.stringify(got)}`); }
          }
          (t.calls ?? []).forEach((c, i) => {
            const r = results[i];
            const same = practice === 'python' ? r && 'v' in r && samePy(r.v, c.expect) : r && !('e' in r) && JSON.stringify(r.v) === JSON.stringify(c.expect);
            if (!same) { ok = false; console.log(`  !! 課題 ${t.id}: ${c.call} → ${JSON.stringify(r)}(期待 ${JSON.stringify(c.expect)})`); }
          });
          for (const [k, v] of Object.entries(t.expectStorage ?? {})) {
            const got = out.storage?.[k] ?? null;
            if (got !== v) { ok = false; console.log(`  !! 課題 ${t.id}: localStorage の ${k} → ${JSON.stringify(got)}(期待 ${JSON.stringify(v)})`); }
          }
          if (ok) console.log(`  課題 ${t.id}: OK(出力${logs.length}行、呼び出し${calls.length}件${t.expectStorage ? '、保存' + Object.keys(t.expectStorage).length + '件' : ''})`); else failures++;
        } catch (e) {
          console.log(`  !! 課題 ${t.id}: ${e.message}`);
          failures++;
        }
      }
    }
    if (existsSync(tasksPath) && practice === 'bash') {
      // シェルスクリプト: 模範解答を課題の引数と runs で動かして期待と比べ、starter のままでは正解にならないことを確かめる
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        let ok = true;
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); ok = false; }
        if (!t.expectOutput && t.exitCode === undefined && !t.expectFiles && !t.runs) { console.log(`  !! 課題 ${t.id}: expectOutput / exitCode / expectFiles / runs のどれかが必要です`); failures++; continue; }
        const judge = async (script) => {
          const base = await runSh({ script, args: t.args, files: t.files, stdin: t.stdin });
          const bad = compareSh(base, t, '');
          if (bad) return bad;
          for (const r of t.runs ?? []) {
            const out = await runSh({ script, args: r.args, files: { ...(t.files ?? {}), ...(r.files ?? {}) }, stdin: r.stdin });
            const msg = compareSh(out, r, `確かめ(${r.label})で、`);
            if (msg) return msg;
          }
          return null;
        };
        const a = await judge(t.answer ?? '');
        if (a) { console.log(`  !! 課題 ${t.id}: 模範解答で正解になりません: ${a}`); ok = false; }
        if (!(await judge(t.starter ?? ''))) { console.log(`  !! 課題 ${t.id}: starter のままで正解になってしまいます`); ok = false; }
        if (ok) console.log(`  課題 ${t.id}: OK(確かめ ${1 + (t.runs?.length ?? 0)}回)`); else failures++;
      }
    }
    if (existsSync(tasksPath) && practice === 'regex') {
      // 正規表現: 模範解答のパターンが正解になり、最初のパターン(starter、なければ空)は正解にならないことを確かめる
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        let ok = true;
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); ok = false; }
        if (!t.regex) { console.log(`  !! 課題 ${t.id}: regex がありません`); failures++; continue; }
        const a = judgeRegex(t.answer ?? '', t);
        if (!a.correct) { console.log(`  !! 課題 ${t.id}: 模範解答 /${t.answer}/ で正解になりません: ${a.message} ${a.error ?? ''}`); ok = false; }
        if (judgeRegex(t.starter ?? '', t).correct) { console.log(`  !! 課題 ${t.id}: 最初のパターンのままで正解になってしまいます`); ok = false; }
        if (ok) console.log(`  課題 ${t.id}: OK /${t.answer}/`); else failures++;
      }
    }
    if (existsSync(tasksPath) && practice === 'bits') {
      // ビット: 模範解答の手順を実行して bitChecks を満たすか、最初の状態では満たさないかを確かめる
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        let ok = true;
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); ok = false; }
        if (!Array.isArray(t.bitChecks) || !t.bitChecks.length) { console.log(`  !! 課題 ${t.id}: bitChecks がありません`); failures++; continue; }
        const r = runBitsAnswer(t.bits ?? {}, t.answer);
        if (r.error) { console.log(`  !! 課題 ${t.id}: ${r.error}`); ok = false; }
        else {
          const j = judgeBits(r.state, t.bits ?? {}, t.bitChecks);
          if (!j.correct) { console.log(`  !! 課題 ${t.id}: 模範解答で正解になりません: ${j.message}`); ok = false; }
        }
        const w = t.bits?.width ?? 8;
        if (judgeBits({ bits: fromString(t.bits?.start ?? '', w), used: {} }, t.bits ?? {}, t.bitChecks).correct) { console.log(`  !! 課題 ${t.id}: 最初の状態のままで正解になってしまいます`); ok = false; }
        if (ok) console.log(`  課題 ${t.id}: OK(${w}ビット、条件 ${t.bitChecks.length}件)`); else failures++;
      }
    }
    if (existsSync(tasksPath) && practice === 'c') {
      // C: 模範解答が正解になり、初期状態(starter)は正解にならないことを、練習場と同じ picoc で確かめる
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); failures++; }
        if (!t.expectOutput && !t.tests) { console.log(`  !! 課題 ${t.id}: expectOutput か tests が必要です`); failures++; continue; }
        const bad = await judgeCTask(t.answer ?? '', t);
        if (bad) { console.log(`  !! 課題 ${t.id}: 模範解答が正解になりません: ${bad}`); failures++; continue; }
        if (t.starter && !(await judgeCTask(t.starter, t))) { console.log(`  !! 課題 ${t.id}: 初期状態(starter)のままで正解になってしまいます`); failures++; continue; }
        console.log(`  課題 ${t.id}: OK(出力${t.expectOutput?.length ?? 0}行、確かめ ${t.tests?.length ?? 0}件)`);
      }
    }
    if (existsSync(tasksPath) && practice === 'stack') {
      // 構成(Webアプリの道具): picks の id がカタログに存在するか、全層に正解があるかを確かめる
      // レッスンのフォルダに catalog.json があれば、分野のものの代わりにそれを使う
      const lessonCatalog = join(dir, 'catalog.json');
      const catalog = JSON.parse(readFileSync(existsSync(lessonCatalog) ? lessonCatalog : join(root, field, 'catalog.json'), 'utf8'));
      if (existsSync(lessonCatalog)) console.log(`  (このレッスンだけの選択肢: ${catalog.layers.map((l) => l.label).join(' / ')})`);
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        let ok = true;
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); ok = false; }
        for (const layer of catalog.layers) {
          const accepted = t.picks?.[layer.id];
          if (!accepted || !accepted.length) { console.log(`  !! 課題 ${t.id}: 層 ${layer.id} の正解(picks)がありません`); ok = false; continue; }
          for (const id of accepted) if (!layer.options.some((o) => o.id === id)) { console.log(`  !! 課題 ${t.id}: 層 ${layer.id} に選択肢 ${id} はありません`); ok = false; }
          for (const id of Object.keys(t.rejects?.[layer.id] ?? {})) if (!layer.options.some((o) => o.id === id)) { console.log(`  !! 課題 ${t.id}: rejects の ${layer.id}/${id} はカタログにありません`); ok = false; }
        }
        for (const layerId of Object.keys(t.picks ?? {})) if (!catalog.layers.some((l) => l.id === layerId)) { console.log(`  !! 課題 ${t.id}: 層 ${layerId} はカタログにありません`); ok = false; }
        if (ok) console.log(`  課題 ${t.id}: OK(${catalog.layers.map((l) => `${l.id}=${t.picks[l.id].join('|')}`).join(', ')})`); else failures++;
      }
    }
    if (existsSync(tasksPath) && practice === 'net') {
      // ネットワーク: 構造だけ確かめる。模範解答の検証は browser-check.mjs で行う
      const PARTS = ['cable', 'ipconfig', 'router', 'wan', 'dns', 'server', 'port', 'cert', 'app', 'db'];
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        let ok = true;
        if (!Array.isArray(t.netChecks) || t.netChecks.length === 0) { console.log(`  !! 課題 ${t.id}: netChecks がありません`); ok = false; }
        if (!t.answer) { console.log(`  !! 課題 ${t.id}: answer(模範解答)がありません`); ok = false; }
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); ok = false; }
        for (const f of t.faults ?? []) if (!PARTS.includes(f)) { console.log(`  !! 課題 ${t.id}: faults の ${f} は部品ではありません`); ok = false; }
        for (const c of t.netChecks ?? []) for (const k of Object.keys(c.parts ?? {})) if (!PARTS.includes(k)) { console.log(`  !! 課題 ${t.id}: parts の ${k} は部品ではありません`); ok = false; }
        if (ok) console.log(`  課題 ${t.id}: 判定条件 ${t.netChecks.length}件${t.faults?.length ? '、故障 ' + t.faults.join('/') : ''}`); else failures++;
      }
    }
    if (existsSync(tasksPath) && practice === 'shell') {
      // シェル(OS): 構造だけ確かめる。模範解答の検証は browser-check.mjs で行う
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        if (!Array.isArray(t.shellChecks) || t.shellChecks.length === 0) { console.log(`  !! 課題 ${t.id}: shellChecks がありません`); failures++; }
        if (!t.answer) { console.log(`  !! 課題 ${t.id}: answer(模範解答)がありません`); failures++; }
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); failures++; }
        console.log(`  課題 ${t.id}: 判定条件 ${t.shellChecks?.length ?? 0}件`);
      }
    }
    if (existsSync(tasksPath) && practice === 'html') {
      // HTML: 構造だけ確かめる。模範解答の検証は browser-check.mjs で行う
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        if (!Array.isArray(t.checks) || t.checks.length === 0) { console.log(`  !! 課題 ${t.id}: checks がありません`); failures++; }
        if (!t.answer) { console.log(`  !! 課題 ${t.id}: answer(模範解答)がありません`); failures++; }
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); failures++; }
        console.log(`  課題 ${t.id}: 判定条件 ${t.checks?.length ?? 0}件`);
      }
    }
    if (existsSync(tasksPath) && practice === 'sql') {
      const tasks = JSON.parse(readFileSync(tasksPath, 'utf8'));
      for (const t of tasks) {
        const fresh = () => { const d = new SQL.Database(); d.run(schema); if (t.setup) d.run(t.setup); return d; };
        if (t.app) {
          // アプリの画面の課題: 模範解答の「ラベル: 値」を画面に入れたとして動かし、expectApp を満たすか確かめる
          const db = fresh(), truth = fresh();
          try {
            const values = parseAppAnswer(t.app, t.answer);
            const missing = t.app.fields.filter((f) => !(f.id in values)).map((f) => f.label);
            if (missing.length) throw new Error(`answer に「${missing.join('」「')}: 値」の行がありません`);
            const r = runApp(db, t.app, values);
            const j = judgeApp(truth, t.app, values, r, t.expectApp ?? {});
            if (!j.correct) throw new Error(`模範解答で正解になりません: ${j.message}\n     SQL: ${r.sql}`);
            console.log(`  課題 ${t.id}: OK(${t.app.title}${t.app.safe ? '・安全' : ''}) ${r.sql}`);
          } catch (e) {
            console.log(`  !! 課題 ${t.id}: ${e.message}`);
            failures++;
          } finally {
            db.close();
            truth.close();
          }
          if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); failures++; }
          continue;
        }
        const db = fresh();
        try {
          const res = db.exec(t.answer);
          if (t.mutation) {
            console.log(`  課題 ${t.id}: OK(変更 ${db.getRowsModified()}行)`);
          } else {
            const last = res.at(-1);
            if (!last) throw new Error('結果が返りませんでした');
            console.log(`  課題 ${t.id}: OK(${last.columns.length}列 × ${last.values.length}行) ${JSON.stringify(last.values.slice(0, 2))}`);
          }
        } catch (e) {
          console.log(`  !! 課題 ${t.id}: ${e.message}`);
          failures++;
        } finally {
          db.close();
        }
        if (!t.hints || t.hints.length !== 2) { console.log(`  !! 課題 ${t.id}: ヒントは2つ必要です`); failures++; }
      }
    }
  }
}
console.log(failures ? `\n${failures}件の問題があります` : '\nすべてOK');
process.exit(failures ? 1 : 0);
