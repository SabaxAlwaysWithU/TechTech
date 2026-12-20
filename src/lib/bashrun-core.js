// シェルスクリプト練習場の実行部分。Web Worker(bashworker.ts)と check-tasks.mjs で共通。
// 動かすのは just-bash(TypeScript で書かれた bash。ファイルはメモリの中だけにあり、本物のパソコンには触らない)。
// 1回の実行ごとに、まっさらな環境を作る: ホーム(/home/saba)に練習用のファイルと課題の files を置き、
// 利用者のスクリプトを script.sh として保存して `bash script.sh 引数…` で動かす。

export const HOME = '/home/saba';
export const SCRIPT = 'script.sh';

/** 練習用のファイル(ホームからの相対パス → 中身)。課題の files で足したり上書きしたりできる */
export const SAMPLE_FILES = {
  'memo.txt': '買うもの: 牛乳、卵、食パン\n',
  'scores.csv': 'name,score\nさば,82\nたら,95\nあじ,70\nいわし,58\n',
  'logs/app.log': [
    '2026-12-01 09:00:01 INFO サーバーを起動しました',
    '2026-12-01 09:05:12 INFO ログイン: saba',
    '2026-12-01 09:12:40 WARN 応答が遅れています(2.1秒)',
    '2026-12-01 09:13:02 ERROR データベースにつながりません',
    '2026-12-01 09:13:30 INFO 再接続しました',
    '2026-12-01 10:02:11 ERROR ディスクの空きが少なくなっています',
    '2026-12-01 10:30:45 INFO ログイン: tara',
    '',
  ].join('\n'),
  'photos/IMG_0001.jpg': '(画像データ)\n',
  'photos/IMG_0002.jpg': '(画像データ)\n',
  'photos/cat.png': '(画像データ)\n',
};

/** 1回の実行の上限(無限ループなどで止まらないように。超えると終了コード 126) */
const LIMITS = { maxCommandCount: 20000, maxLoopIterations: 5000, maxCallDepth: 50, maxOutputSize: 200000 };

/** 引数を ' ' で囲む(空白や記号を含む引数もそのまま1つで渡す) */
function quote(a) {
  return "'" + String(a).replace(/'/g, "'\\''") + "'";
}

function newBash(Bash, files, script) {
  const all = { ...SAMPLE_FILES, ...files, [SCRIPT]: script };
  const init = {};
  for (const [p, c] of Object.entries(all)) init[`${HOME}/${p}`] = c;
  return new Bash({
    files: init,
    cwd: HOME,
    env: { HOME, USER: 'saba', LOGNAME: 'saba', LANG: 'ja_JP.UTF-8' },
    executionLimits: LIMITS,
  });
}

/**
 * スクリプトを動かす。Bash は justbash.gen.js の Bash(呼ぶ側が渡す)。
 * 戻り値: { stdout, stderr, exitCode, files, lines? }。files は実行後のホームのファイル(相対パス → 中身。script.sh は除く)。
 * display を付けると、画面に出す順番どおりの行 lines([{ text, err }])も返す。just-bash は標準出力とエラーの出力を
 * 別々に返すので、もう1回 2>&1(両方を1本にまとめる)で動かして順番を知り、エラーの出力の行に印を付ける
 */
export async function runBash(Bash, { script, args = [], files = {}, stdin, display = false }) {
  const command = `bash ${SCRIPT}${args.map((a) => ' ' + quote(a)).join('')}`;
  const bash = newBash(Bash, files, script);
  const r = await bash.exec(command, { stdin: stdin ?? '', rawScript: true });
  const out = {};
  for (const p of bash.fs.getAllPaths().sort()) {
    if (!p.startsWith(HOME + '/')) continue;
    const rel = p.slice(HOME.length + 1);
    if (rel === SCRIPT) continue;
    const st = await bash.fs.stat(p);
    if (st.isFile) out[rel] = await bash.fs.readFile(p);
    else if (st.isDirectory) out[rel + '/'] = null; // 空のディレクトリも見えるように(中身があれば下のファイルで分かる)
  }
  for (const k of Object.keys(out)) if (k.endsWith('/') && Object.keys(out).some((o) => o !== k && o.startsWith(k))) delete out[k];
  const result = { stdout: r.stdout, stderr: r.stderr, exitCode: r.exitCode, files: out };
  if (display) {
    const errs = toLines(r.stderr);
    let lines = null;
    if (errs.length && r.stdout) {
      // スクリプトの1行目の頭に exec 2>&1; を足す(行の数は変えないので、エラーの行番号はそのまま。外から 2>&1 を付けても順番は保たれない)
      const both = await newBash(Bash, files, 'exec 2>&1; ' + script).exec(command, { stdin: stdin ?? '', rawScript: true });
      const all = toLines(both.stdout);
      // まとめた出力の行を前から見て、次のエラーの行と同じならエラーの印を付ける。数が合わなければ使わない
      let k = 0;
      const marked = all.map((text) => (k < errs.length && text === errs[k] ? (k++, { text, err: true }) : { text, err: false }));
      if (k === errs.length && marked.length === errs.length + toLines(r.stdout).length) lines = marked;
    }
    result.lines = lines ?? [...toLines(r.stdout).map((text) => ({ text, err: false })), ...errs.map((text) => ({ text, err: true }))];
  }
  return result;
}

/** 出力を行に分ける(最後の改行は数えない) */
export function toLines(text) {
  if (!text) return [];
  return text.replace(/\n$/, '').split('\n');
}

/** エラーの出力(stderr)の1行に、初心者向けの補足を付ける。分からないものは undefined */
export function bashHint(line) {
  let m;
  if ((m = line.match(/Expected (FI|DONE|ESAC|THEN|DO|RBRACE|RPAREN), got (\w+)/))) {
    const want = { FI: 'if を閉じる fi', DONE: 'do を閉じる done', ESAC: 'case を閉じる esac', THEN: 'if [ … ] のあとの then', DO: 'for / while の行のあとの do', RBRACE: '関数を閉じる }', RPAREN: '閉じカッコ )' }[m[1]];
    return `${want} が足りません。組になる言葉(if と fi、do と done、case と esac)がそろっているか確かめます。`;
  }
  if (/syntax error|Parse error/.test(line)) return '文法の誤りです。if の [ ] の内側の空白、; や then / do の書き忘れがないか確かめます。';
  if (/unexpected EOF while looking for matching/.test(line)) return '" や \' が閉じていません。引用符の数がそろっているか確かめます。';
  if ((m = line.match(/^bash: \[(\S*): command not found/))) return `[ のあとに空白がありません。[ $x -eq 1 ] のように、[ と ] の内側には空白を入れます。`;
  if ((m = line.match(/^bash: (\S+): command not found/))) {
    return `「${m[1]}」というコマンドはありません。つづりを確かめます。変数に入れるつもりなら、= の前後に空白を入れずに 名前=値 と書きます。関数なら、呼ぶより前の行で定義します。`;
  }
  if (/unary operator expected/.test(line)) return '[ ] の中の変数が空でした。"$x" のように、変数は " " で囲みます。';
  if (/integer expression expected/.test(line)) return '-eq や -gt は数どうしを比べます。文字列を比べるなら = や != を使います。';
  if (/No such file or directory/.test(line)) return 'そのファイルやディレクトリはありません。名前と場所を確かめます(ls で一覧が見られます)。';
  if (/Permission denied/.test(line)) return '許可がありません。';
  if (/too many commands executed|too many iterations|maximum loop iterations|iteration limit/i.test(line)) {
    return '繰り返しが終わりませんでした。while の条件がずっと成り立ったまま(無限ループ)になっていないか確かめます。i=$((i + 1)) のように、条件の変数を変える行を忘れていないか見ます。';
  }
  if (/operand expected|arithmetic|division by 0/.test(line)) return '$(( )) の計算の式が正しくありません。数と記号がそろっているか、変数が空でないか確かめます。';
  return undefined;
}
