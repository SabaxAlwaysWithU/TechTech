# TechTech

「記事を読む → クイズに答える → 練習場で打つ」の3段階で学ぶ静的サイト。仕様は `PC基礎学習サイト 仕様書.md` を参照。

## 開発

```
npm install
npm run dev                   # http://localhost:4321(先に Pyodide を public/pyodide/、TypeScript を public/typescript/ にコピーし、just-bash を直して src/lib/justbash.gen.js を作る)
npm run build                 # dist/ に静的HTMLを出力(同上)。続けて Pagefind が検索の索引を dist/pagefind/ に作る
npm run preview               # dist/ を確認
node scripts/check-tasks.mjs  # 全課題の模範解答を実行して確かめる(SQL、JavaScript、TypeScript、Python、シェルスクリプト など)、ほかは形を確かめる
node scripts/browser-check.mjs # ビルド後に、全課題をブラウザで解いて確かめる、全ページのスマホ幅も見る
```

## 構成

```
content/
  sql/
    field.json          分野の名前・説明・並び順
    schema.sql          分野共通の練習用データ(ネットショップ)
    01-database/
      article.md        記事(frontmatter に title, description)
      quiz.json         4択クイズ。options の先頭が正解(表示時にシャッフル)
      tasks.json        課題。answer(模範解答)、hints(2つ)、ordered / mutation
    02-select/ ...
src/
  pages/
    index.astro                      トップ(分野と達成率)
    [field]/index.astro              分野ページ(レッスン一覧と進捗)
    [field]/practice.astro           フリーモードの練習場
    [field]/[lesson]/index.astro     記事
    [field]/[lesson]/quiz.astro      クイズ
    [field]/[lesson]/practice.astro  課題付き練習場
    settings.astro                   表示切替、進捗の書き出し・読み込み・リセット
    routes.astro                     おすすめの順番(目的別に、分野を進める順番。中身は content/routes.json。選ぶとトップページに「続き」が出る)
    review/index.astro               復習(どのレッスンでも、クイズで間違えたままの問題を集めて解き直す。正解すると消える)
    review/questions.json.ts         復習が読み込む全部のクイズの問題(ビルド時に1つの JSON にする)
    search.astro                     サイト内検索(Pagefind。索引に入るのは記事ページの data-pagefind-body の中=記事の本文だけ。npm run dev では索引がないので使えない)
  components/Practice.astro  練習場の画面と動作
  lib/sqldb.ts               sql.js の初期化、実行、エラーの日本語補足
  lib/judge.ts               正誤判定(実行結果の比較)
  lib/routes.ts              おすすめの順番の進み具合と、次にやるレッスン(ブラウザで計算。選んだ順番は localStorage の route)
  lib/quiz-runner.ts         クイズの出題(クイズのページと復習のページで共通)
  lib/quizkey.ts             クイズの問題を見分ける印(問題文から作る。問題文を書き換えると別の問題になる)
  lib/progress.ts            進捗の記録(localStorage)。間違えたままのクイズの問題(missed)もここ。書き出し・読み込み(読み込みは今の進捗に足し合わせる)
  lib/content.ts             コンテンツの読み込み
public/og.png                SNS でリンクを貼ったときのカードの画像(1200×630)。元は scripts/og-image.html(作り直し方はファイルの先頭)
public/sql-wasm-browser.wasm sql.js 本体(node_modules/sql.js/dist/ からコピー)
public/pyodide/              Python 本体(Pyodide)。ビルドのたびに scripts/copy-pyodide.mjs が node_modules からコピーする。git には入れない
public/typescript/           TypeScript コンパイラ(typescript.js)、標準の型(libs.json)、エラーの日本語訳(ja.json)。ビルドのたびに scripts/copy-typescript.mjs が node_modules から用意する。git には入れない
src/lib/picoc.gen.js         C のインタプリタ(picoc-js、MIT)。scripts/prepare-picoc.mjs が node_modules から3か所だけ書き換えて作る。git には入れない
src/lib/justbash.gen.js      シェルスクリプトの練習場の bash(just-bash、Apache-2.0)。scripts/prepare-justbash.mjs が node_modules から2か所だけ書き換えて作る。git には入れない
```

### レッスンを足す

`content/<分野>/<番号>-<名前>/` に `article.md`、`quiz.json`、`tasks.json` を置くだけ。番号順に並ぶ。

総合演習(`<番号>-final`)の前にレッスンを差し込むときは、総合演習のフォルダ名の番号を上げ、`field.json` の `renamed` に `"古いフォルダ名": "新しいフォルダ名"` を足す。利用者の進捗(localStorage のキーはフォルダ名)が新しい名前に引き継がれる([progress.ts](src/lib/progress.ts))。`check-tasks.mjs` が行き先の有無を確かめる。

### 分野を足す

`content/<分野>/` に `field.json` とレッスンのフォルダを置く。`field.json` の `group` で、トップページのどのまとまりに入れるかを決める(まとまりの名前・説明・並び順は `content/groups.json`。まとまりの中は `order` の順)。`practice` で練習場の種類を選ぶ:

- `"sql"`: [Practice.astro](src/components/Practice.astro)。`schema.sql` が必要
- `"html"`: [HtmlPractice.astro](src/components/HtmlPractice.astro)。入力欄の横にプレビュー
- `"js"`: [JsPractice.astro](src/components/JsPractice.astro)。sandbox 付き iframe でコードを実行し、出力を表示
- `"regex"`: [RegexPractice.astro](src/components/RegexPractice.astro)。パターンを打つたびに、確かめ用の文字列で一致したところに色が付く。判定は [regex-core.js](src/lib/regex-core.js)
- `"bits"`: [BitsPractice.astro](src/components/BitsPractice.astro)。ビットのボタンを押して 0 / 1 を切り替え、10進・16進・8進・文字・符号あり・小数での値を見る。計算と判定は [bits-core.js](src/lib/bits-core.js)
- `"c"`: [CPractice.astro](src/components/CPractice.astro)。ブラウザの中の C のインタプリタ(picoc)でコードを実行し、出力を表示する
- `"bash"`: [BashPractice.astro](src/components/BashPractice.astro)。script.sh を書き、引数・標準入力を付けて、ブラウザの中の bash(just-bash)で実行する。ホームのファイルの欄で、実行でできた・変わった・消えたファイルが分かる
- `"python"`: [PyPractice.astro](src/components/PyPractice.astro)。ブラウザの中の本物の Python(Pyodide)でコードを実行し、出力を表示
- `"shell"`: [ShellPractice.astro](src/components/ShellPractice.astro)。疑似ターミナル。仮想のファイル・プロセス・ユーザー・Gitリポジトリは [shell.ts](src/lib/shell.ts)。OS分野と Git分野で共用
- `"stack"`: [StackPractice.astro](src/components/StackPractice.astro)。要件に合わせて層ごとに道具を選ぶ。選択肢は `content/<分野>/catalog.json`
- `"net"`: [NetPractice.astro](src/components/NetPractice.astro)。ネットワーク図の部品をクリックで壊す/直し、`ping` `curl` `nslookup` `traceroute` `ip addr` で確かめる。シミュレータは [netsim.ts](src/lib/netsim.ts)。課題は `netChecks`(`parts`、`healthy`、`usedCommand`、`lastCommandIncludes`、`lastOutputIncludes`)、`faults`(開始時に壊す部品)、`hideStatus`(図に状態を出さない診断型)

別の種類(コマンド操作など)を足すときは、コンポーネントを1つ作って `[field]/practice.astro` と `[field]/[lesson]/practice.astro` の分岐に加える。

### 課題の判定

SQL(`tasks.json` の `answer` を同じ初期状態で実行して比べる):

- `ordered: true` のときだけ行の順番を比べる
- `mutation: true` のときは実行後の全表の中身を比べる(INSERT / UPDATE / DELETE / CREATE TABLE 用)
- 列名は比べない。列数、行数、各セルの値が一致すれば正解
- `setup`: 共通のデータ(`schema.sql`)のあとに実行する SQL。その課題だけの表を足す(08 の `users` 表)
- `app`: SQL 入力欄の代わりに「アプリの画面」(ログインや検索)を出す。入力は `query` の `{欄id}` にそのまま埋め込まれ(`safe: true` ならプレースホルダ `?` で値として渡す)、組み立てた SQL を画面に見せる。判定は `expectApp`(`loginAs`、`bypass`=本当のパスワードを使っていない、`unknownName`=名前の欄に実在の名前がない、`error`、`fail`、`success`、`inputIncludes`、`leaks`=この SELECT の値が全部結果に出た)。仕組みは [sqlapp-core.js](src/lib/sqlapp-core.js) の1か所で、練習場と `check-tasks.mjs` の両方が使う。`answer` は「ラベル: 値」を1行ずつ書く(`browser-check.mjs` がそれを入れて送信する)

HTML(プレビューにできたページを `checks` で調べる。すべて満たせば正解):

- `selector`: 調べる要素。`count` を指定しなければ1つ以上あればよい
- `text` / `textIncludes`: 文字の一致、`attr`: 属性の値、`css`: `getComputedStyle` の値(色は `rgb(255, 0, 0)` 形式)
- `message`: 満たさないときに出す1行
- `answer` は「模範解答を見る」用。模範解答が実際に正解になるかは `browser-check.mjs` が確かめる

JavaScript(利用者のコードを隔離された iframe で実行し、[jsrunner.ts](src/lib/jsrunner.ts) で判定):

- `expectOutput`: `console.log` の出力がこの通り(1行ずつ、前後の空白は無視)なら正解
- `calls`: コード実行後に `call` を評価し、`expect` と一致すれば正解(`[{ "call": "add(2, 3)", "expect": 5 }]`)。両方書いたら両方満たす必要がある
- 3秒で打ち切る(無限ループ対策)。`check-tasks.mjs` が `answer` を Node の vm で実行して検証する
- 実際に動かす部分は [jsrun-core.js](src/lib/jsrun-core.js) の1か所で、ブラウザ(iframe に文字列で埋め込む)と `check-tasks.mjs` の両方が使う。コードは async 関数として動かすので、いちばん外側でも `await` が使える。`calls` の結果が Promise なら待ってから比べる
- `setTimeout` と `fetch` がすべて終わるまで待ってから判定する(`setTimeout` の待ちは最大2秒)
- `fetch` は本物のネットワークにつながず、練習用のにせ API が 0.2秒後に答える。`https://shop.example` の `GET /api/products`(SQL 分野と同じ12商品に `stock` を足したもの)、`GET /api/products/番号`(ない番号は 404)、`POST /api/orders`(`{ productId, quantity }`、成功は 201 で `total` を返す。数量や在庫の誤りは 400)、`GET /api/broken`(500)。ほかのホストは `TypeError: Failed to fetch`
- iframe は `display:none` にしない(ブラウザがタイマーを1秒単位に間引き、待ちがのびるため)。1px・透明で置く
- 画面の課題(`"dom": true`): 見本のページ([jsrunner.ts](src/lib/jsrunner.ts) の `SAMPLE_PAGE`。`#title` `#message` `#btn` `#count` `#name` `#add` `#list`)を入れた iframe を「画面」の欄に見えるように置いて実行する。コードと待ちが終わったら `actions`(`{ "click": "#add" }`、`{ "fill": "#name", "value": "牛乳" }`)を順に行い、`checks`(HTML の課題と同じ書き方)でページを調べる。ボタンの処理が fetch などで遅れても間に合うよう、1.5秒までは調べ直す。フリーモードにも同じ画面がある。記事の例もこの画面の要素を使う
- ページを調べる判定と操作は [dom-core.js](src/lib/dom-core.js) の1か所で、HTML の練習場(`htmljudge.ts`)と共通。iframe には文字列で埋め込む
- 画面の課題は Node では動かせないので、`check-tasks.mjs` は形だけ確かめ、正解になるかは `browser-check.mjs` が確かめる
- 実行が終わったあとに出た `console.log` やエラー(画面のボタンを自分で押したときなど)も、出力に足していく
- 画面の課題に `page`(HTML)を書くと、見本のページの代わりにそれを使う(11 フォームの注文フォーム)。記事の「練習場で試す」から開いたときも、レッスンの課題に `page` があればそれを画面に出す
- フォーム: iframe は `allow-forms` 付き(ないと submit イベントが起きない)。`preventDefault` を忘れた送信は、練習場が止めてエラーとして知らせる(本物ならページが読み込み直される)
- `localStorage` は練習用の保存場所([jsrun-core.js](src/lib/jsrun-core.js) の `fakeStorage`。iframe が別オリジンのため本物は使えない)。中身は練習場の「ブラウザに保存されているデータ」の欄に出る。課題では実行のたびに `storage`(最初の中身)から始め、`expectStorage`(キー → 値、`null` は「ない」)で判定する。フリーモードと記事の例では、実行をまたいで残る
- 記事の「練習場で試す」(`?code=` があって `?task=` がない)から開いたときは、課題を選ばない「記事の例を試す」状態になり、判定しない

TypeScript(Web Worker の中の本物の TypeScript で型チェックし、変換した JavaScript を JavaScript の練習場と同じ仕組みで動かす。[tsrunner.ts](src/lib/tsrunner.ts)):

- 練習場は JavaScript のもの(`JsPractice.astro`)に `lang="ts"` を付けたもの。field.json の `practice` は `ts`
- 型チェックと変換は [ts-core.js](src/lib/ts-core.js) の1か所で、ブラウザ([tsworker.ts](src/lib/tsworker.ts))と `check-tasks.mjs`(node_modules の typescript)の両方が使う。設定は `strict`、ES2022、1つのファイルを部品(module)として扱うので、いちばん外側で `await` が使える。標準の型は ES2022 までで、画面(DOM)の型はない。代わりに練習場にある `console`、`setTimeout`、練習用の `fetch` の型だけを足している(`PRACTICE_DTS`)
- 型エラーがあると実行しない。何行目・何文字目、TypeScript の日本語の文、番号(TS2322 など)を出し、よく出る番号には補足を足す(`TS_HINTS`)
- 型エラーがなければ、`expectOutput` と `calls` は JavaScript と同じ書き方で判定する(`calls` の式は変換後の JavaScript の中で評価するので、型は見ない)
- `expectTypeErrors`(番号の配列): わざと型エラーを出させる課題。型エラーの番号の集まりがちょうどこれなら正解。`calls` / `expectOutput` もあれば、そのあと実行して比べる。`check-tasks.mjs` は、模範解答の型エラーがこの通りか、starter のままでは同じにならないかを確かめる
- TypeScript は 6.0(JavaScript で書かれた最後の版。7 からは Go で書かれていてブラウザでは動かしにくい)。package.json で固定(`typescript`)。初回は約10MB(圧縮して約2MB)を読み込み、終わるまで「実行」は押せない。2回目からの型チェックは数十ミリ秒。10秒たっても返事がなければ Web Worker を作り直す

Python(Web Worker の中の Pyodide で実行し、[pyrunner.ts](src/lib/pyrunner.ts) で判定):

- `expectOutput` と `calls` は JavaScript と同じ書き方。`print` の出力と、コード実行後に評価した式の値を比べる。値は JSON にして比べるので、タプルはリスト、`None` は `null`。辞書のキーの順番は問わない。整数と小数は区別しない(`80.0` と `80` は同じ)
- 実際に動かす部分は [pyrun-core.js](src/lib/pyrun-core.js) の1か所で、ブラウザ([pyworker.ts](src/lib/pyworker.ts))と `check-tasks.mjs`(Node 版の Pyodide)の両方が使う。毎回まっさらな名前空間で実行し、エラーは「何行目か」と最後の1行だけを返す(`translatePyError` が日本語の補足を付ける)
- 5秒で打ち切る。Web Worker ごと止めて、次の実行の前に作り直す(1秒ほど)
- ファイル: 実行のたびに作業フォルダ(`/home/pyodide/work`)を作り直し、練習用のファイル([pyrun-core.js](src/lib/pyrun-core.js) の `SAMPLE_FILES`: `memo.txt`、`scores.csv`)と課題の `files`(名前 → 中身)を置いてから実行する。`open("memo.txt")` のように名前だけで開ける。実行後のファイルは左の「練習用のファイル」に出る(新しくできた・変わったものに印)。書いたファイルの判定は `calls` で `open("passed.txt", encoding="utf-8").read()` などを評価する。課題に `files` があると(`{}` でも)、ファイルの欄を最初から開く
- `input()` は使えない(呼ぶとエラーで知らせる)。標準ライブラリは使えるが、numpy などの追加パッケージは読み込まない
- Pyodide の版は package.json で固定(`pyodide`)。上げるときは `npm install --save-exact pyodide@版` のあと、check-tasks と browser-check を通す
- 初回は約12MB を読み込む(2回目からはブラウザのキャッシュ)。読み込みが終わるまで「実行」は押せない

正規表現([regex-core.js](src/lib/regex-core.js) の1か所で、画面と `check-tasks.mjs` の両方が使う。JavaScript の RegExp に u フラグを付けて動かす):

- 課題の `regex` をすべて満たせば正解: `match`(どれにも一致する)、`noMatch`(どれにも一致しない)、`full`(全体が一致するかで調べる。`^(?:…)$` で包む)、`extract`(`text` から一致を全部取り出すと `expect` になる。`group` でグループの番号)、`replace`(`text` の一致を全部 `with` に置き換えると `expect` になる。`$1` が使える)、`flags`(`i` など)
- `answer` は模範のパターン、`starter` は最初に入っているパターン。`check-tasks.mjs` が、模範で正解・最初のパターンでは不正解を確かめる。パターンを打つたびに判定し、一度正解したら残る

ビット(コンピュータの中の数。[bits-core.js](src/lib/bits-core.js) の1か所で、画面と `check-tasks.mjs` の両方が使う):

- 課題の `bits` で練習場を決める: `width`(ビットの数、既定 8)、`fraction`(小数点より右のビットの数)、`start`(最初の並び)、`ops`(使える操作のボタン: `inc` +1、`dec` -1、`shl` 左へずらす、`shr` 右へずらす、`not` 反転)。あふれたビットは捨てる(オーバーフロー)
- `bitChecks` をすべて満たせば正解: `value`(符号なしの値)、`signed`(2の補数の値)、`fixed`(小数の値)、`usedOp`(その操作を使った)、`ones`(1 の数)。ボタンを押すたびに判定し、一度正解したら残る
- `bytesTool: true` で「文字のバイト(UTF-8)」の欄を出す(フリーモードではいつも出る)
- `answer` は1行に1つ、`0000 1101` のような並びか、`操作: inc`(または `操作: +1`)。`check-tasks.mjs` が手順を実行して正解になること、最初の状態では正解にならないことを確かめ、`browser-check.mjs` はボタンを押して確かめる
- 区切りは4ビットずつ(16進数の1文字)。9ビットのように3の倍数のときは3ビットずつで、8進数も出す(ファイルの権限)

C(Web Worker の中の picoc で実行し、[crunner.ts](src/lib/crunner.ts) で判定):

- picoc は小さな C のインタプリタ(npm の `picoc-js`、約0.8MB。wasm が中に埋め込まれている)。本物の C(gcc / clang)とは違い、`const`、`long long`、構造体の `{ }` での初期化、構造体を値で返す関数、配列の引数へのポインタ渡し(`f(&a[2])`)が使えない。NULL への `*p` は検出するが、`p[i]` や範囲外への書き込みは検出しない。`scanf` は入力なし
- `scripts/prepare-picoc.mjs` が `node_modules/picoc-js/dist/bundle.js` を `src/lib/picoc.gen.js` に書き出す。そのとき3か所だけ書き換える: (1) 中の作り手の関数 `picoc` を export する(出力の受け取り方と終わり方を自分で指定するため。元の `runC` はエラーで Node ごと終了する) (2) TTY にたまった出力を出す `flushTTY` を足す (3) 先頭の Node の import(path / fs / crypto / child_process)を、Node でだけ `process.getBuiltinModule` で取り出す形にする(ブラウザでは読み込めないため)。`npm run dev` / `build` の前と、`check-tasks.mjs` の最初に自動で走る
- 実際に動かす部分は [crun-core.js](src/lib/crun-core.js) の1か所で、ブラウザ([cworker.ts](src/lib/cworker.ts))と `check-tasks.mjs` の両方が使う。実行のたびに新しい picoc を作る。改行で終わらない最後の `printf` が消えないよう、利用者の `main` を `__techtech_main` に改名し、それを呼んでから `fflush(stdout)` する本当の `main` を後ろに足す(行番号はずれない。列は直す)
- picoc のエラーは「ソースの行 / ^ / file.c:行:列 メッセージ」で出るので、出力から取り除いて行・列・メッセージにし、`translateCError` が日本語の補足を付ける。`main` の 0 以外の return や `exit` は終了コードとして表示する
- 判定: `expectOutput`(出力が1行ずつ同じ。行末の空白は無視)と、`tests`(`{ label, main, expectOutput }`。利用者の `main` を取り除いて確かめ用の `main` に差し替え、関数だけを確かめる。`replaceMain` は文字列・コメントの中の `{ }` を数えない)
- 3秒で打ち切り、Web Worker ごと止めて作り直す
- `check-tasks.mjs` は、模範解答が正解になることと、`starter` が正解にならないことを、Node の picoc で確かめる

シェルスクリプト(Web Worker の中の just-bash で実行し、[bashrunner.ts](src/lib/bashrunner.ts) で判定):

- just-bash は Vercel Labs の、TypeScript で書かれた bash(npm の `just-bash`、package.json で固定)。ファイルはメモリの中だけにあり、パソコンには触らない。grep、sed、awk、sort、cut、wc など、よく使う命令は入っている。本物の bash との違い: `mapfile`、`trap`、`bc`、gzip は使えない。存在しないフォルダへの `cp file dir/` がエラーにならない。課題と記事ではこれらを使わない
- 実際に動かす部分は [bashrun-core.js](src/lib/bashrun-core.js) の1か所で、ブラウザ([bashworker.ts](src/lib/bashworker.ts))と `check-tasks.mjs` の両方が使う。実行のたびに、ホーム(`/home/saba`)に練習用のファイル(`SAMPLE_FILES`: `memo.txt`、`scores.csv`、`logs/app.log`、`photos/`)と課題の `files` を置き、利用者のコードを `script.sh` として `bash script.sh 引数…` で動かす。実行後のホームのファイルを集めて返す(空のフォルダは `名前/`)
- 画面の出力では、標準出力と標準エラーを出た順に混ぜて見せたい。just-bash は2つを別々に返すので、表示用にもう1回、先頭に `exec 2>&1; ` を足して動かし、標準エラーの行を赤くする。判定は1回目(別々に受け取ったほう)で行う
- `scripts/prepare-justbash.mjs` が `node_modules/just-bash/dist/bundle/browser.js` を `src/lib/justbash.gen.js` に書き出す。そのとき2か所だけ書き換える: (1) リダイレクトやパイプから `read` した日本語が、バイトのまま(latin1)変数に入って化ける不具合を直す(UTF-8 として読めれば読み直す) (2) 先頭の `node:zlib` の import を、呼ぶとエラーになる代わりの関数にする(ブラウザでは読み込めないため)。`npm run dev` / `build` の前と、`check-tasks.mjs` の最初に自動で走る
- 課題の書き方: `args`(引数の配列)、`stdin`(標準入力)、`files`(課題だけのファイル)、`expectOutput`(標準出力が1行ずつ同じ。行末の空白は無視)、`exitCode`、`expectStderr`(標準エラーに含まれる文字列の配列)、`expectFiles`(パス → 中身。`null` は「ない」、`dir/` は「フォルダがある」)。`runs`(`{ label, args, stdin, files, expectOutput, exitCode, expectStderr, expectFiles }` の配列)で、別の引数・入力でも動くかを続けて確かめる。練習場では、引数と標準入力が課題のままなら、表示用の実行の結果をそのまま判定に使う
- エラーには `bashHint` が日本語の補足を付ける(fi / done の書き忘れ、`[` のあとの空白、閉じていない引用符、ない命令・ファイルなど)
- 5秒で打ち切り、Web Worker ごと止めて作り直す。命令の数(2万)、ループの回数(5千)、関数の深さ(50)、出力の大きさにも上限がある
- `check-tasks.mjs` は、模範解答が課題の引数と `runs` のすべてで正解になることと、`starter` が正解にならないことを、Node の just-bash で確かめる

OS / シェル(コマンドを打つたびに仮想マシンの状態を `shellChecks` で調べる。すべて満たせば正解):

- `cwd`、`exists`、`notExists`、`isDir`、`content: {path, includes|equals}`、`executable`、`notExecutable`、`processGone`、`processExists`、`lastOutputIncludes`、`lastCommandIncludes`
- `git: {...}`: `initialized`、`commits`(以上)、`lastMessageIncludes`、`branch`、`branchExists`、`staged`、`notStaged`、`tracked`、`notTracked`、`clean`、`remote`、`pushed`、`upstream`、`merged`
- `starter`: 課題を開いたときに黙って実行するコマンド(改行区切り)。`cd project` や `git init` 済みの状態を作る
- 使えるコマンドは `shell.ts` の `commands`(`help` で一覧)。仮想ファイルの初期状態は `initialFs()`、プロセスは `initialProcesses()`
- `answer` は改行区切りで複数行可。`browser-check.mjs` が1行ずつ打って検証する

構成(Webアプリの道具。`catalog.json` の層ごとに選択肢を選び、`picks` に含まれていれば正解):

- `picks`: 層id → 正解とする選択肢idの配列(どれか1つ選べばよい)
- `why`: 層id → 考え方(正解でも不正解でも表示)
- `rejects`: 層id → 選択肢id → その選択肢が合わない理由(省略時は汎用メッセージ)
- `check-tasks.mjs` が id の存在と全層の正解の有無を検証する
- レッスンのフォルダに `catalog.json` を置くと、そのレッスンだけ分野の選択肢の代わりにそれを使う(07 の「作り方 / 公開と運用」、08 の「入口 / 証明書 / 動かし続ける / CDN」)

### ブラウザでの確認([browser-check.mjs](scripts/browser-check.mjs))

`npm run build` のあと `node scripts/browser-check.mjs`。`dist/` を自前のサーバーで配り、ヘッドレスの Chrome / Edge を DevTools プロトコルで操作して、次を確かめる。PR と main への push のたびに GitHub Actions でも動き、失敗すると公開しない。

- 全課題の `answer` を練習場に入れて実行し、「正解」になる(SQL / HTML / JavaScript / Python / シェル / ネットワーク / 構成のすべて。構成は `picks` の先頭を選ぶ)
- HTML、JavaScript、Python の課題は、`starter` のままでは正解にならない
- `dist/` の全ページをスマホ幅(375px)で開き、横にはみ出さない
- サイト内検索で、決めた言葉(DNS、ポインタ、主キー)の最初の結果が決めた記事になり、リンク先の記事がある
- sitemap の URL がすべて実在のページで、ページに OGP の画像がある(sitemap は SITE を渡したビルドでだけできる)
- おすすめの順番を選ぶと、そのページに最初のレッスンが出て、トップページに同じレッスンへの「続き」が出る
- クイズでわざと間違えると、トップページと復習ページに出て、復習で正解すると消える(この2つはページをまたいで保存データを使うので、最後に1つのタブだけで行う)

環境変数: `BASE`(ビルドと同じ base)、`CHROME`(ブラウザの場所)、`ONLY`(名前に含む課題・ページだけ。例: `ONLY=js/08`。カンマ区切りで複数)、`SHOTS`(フォルダを渡すと、模範解答で解いたあとの練習場を PC 幅とスマホ幅で撮って保存する)、`WORKERS`(同時に開くタブ数、既定 4)。

ネットワークの `answer` には、コマンドの行のほかに括弧書きの手順を1行に1つ書ける。読み取れない括弧書きは失敗になる。

- `(図でケーブルを壊す)`、`(… なので DNS を直す)`: 部品の一覧から、名前が文中に出てくる部品を押す(「DNSサーバー」は「DNS」、「ケーブル / Wi-Fi」は「ケーブル」でも当たる)
- `(設定画面: 手動 ip=192.168.1.10 mask=255.255.255.0 gateway=192.168.1.1 dns=8.8.8.8)`: 設定画面に入れて適用する

## 公開(GitHub Pages)

1. GitHub にリポジトリを作り、このフォルダを push する(ブランチ名は `main`)
2. リポジトリの Settings → Pages → Source を「GitHub Actions」にする
3. 以後 `main` に push するたびに `.github/workflows/deploy.yml` がビルドして公開する

`site` と `base` はワークフローが自動で設定する(リポジトリ名が `<user>.github.io` なら `/`、それ以外は `/<リポジトリ名>`)。

## 開発の段階

1. 練習場だけ作る — 完了
2. 正誤判定を付ける — 完了
3. 記事とクイズを付ける — 完了
4. レッスンを増やして公開する — SQL 7レッスン完了、GitHub に push 済み
5. HTMLとCSS分野 — 練習場(プレビュー、要素の判定)と6レッスン完了。のちに 07 フォーム(label、input の type、radio、select、textarea、required、action / method)を追加して7レッスン(2026-11-23)
6. JavaScript分野 — 練習場(隔離実行、出力・戻り値の判定)と6レッスン完了。のちに 07 待つ処理(setTimeout、Promise、async / await、try / catch)と 08 fetch と API(JSON、にせ API、ステータス、POST)を追加して8レッスン(2026-11-23)
7. OSの仕組み分野 — 練習場(疑似ターミナル)と6レッスン完了
8. Webアプリの道具分野 — 練習場(構成を組む)と6レッスン完了
9. レッスン内のステップバー(記事→クイズ→練習の進み具合、次にやること、レッスン完了)とトップの達成率バー
10. GitとGitHub分野 — 疑似ターミナルに git(init/status/add/commit/log/diff/restore/branch/switch/merge/remote/push)を追加、6レッスン完了
12. Linux分野 — 疑似ターミナルにパイプ(`|`)、grep/head/tail/wc/sort、apt、systemctl/journalctl/ss、df/du(ファイルの大きさが実際に増減)、ssh-keygen/ssh-copy-id/ssh を追加。6レッスン(Linuxとは、パイプ、apt、サービス、ログとトラブル、SSH)。課題の `starter` に `__scenario 名前`(nginx-stopped / port-conflict / disk-full / ssh-badperm)を書くと開始状態を作れる。判定は `shellChecks` の `linux`(active / inactive / enabled / installed / diskBelow / sshRegistered)と `mode`
11. ネットワーク分野 — 部品を壊してエラーを見る練習場と9レッスン(全体像、IPとルーター、DNS、TCPとポート、HTTP、故障診断、Webサーバーの裏側(nginx・リバースプロキシ・502)、HTTPSと証明書、設定を間違える(IP・マスク・ゲートウェイ・DNS の設定画面))。課題の `netConfig` で開始時の PC 設定を、`netChecks` の `config` で設定の状態を判定できる
13. 総合演習 — 8分野すべての最後に1レッスンずつ(`<番号>-final`)。依頼の設定を説明する短い記事、振り返りクイズ、習ったことを組み合わせる課題(SQL 5、HTML/CSS 5、JavaScript 5、OS 5、Linux 4、ネットワーク 4、Git 4、Webアプリの道具 4)。課題の `starter` で `__scenario` を2つ重ねたり(Linux)、`faults` と `netConfig` を組み合わせたり(ネットワーク)している(2026-11-23)
14. Python分野 — 練習場(Pyodide を Web Worker で実行、出力・戻り値の判定、エラーの行と日本語の補足、Tab と Enter の字下げの手助け)と7レッスン(Python を動かす、文字列、条件分岐、リストと繰り返し、辞書、関数、エラーと例外)+ 総合演習「成績表を作る」(課題5)。課題は計32(2026-11-23)
15. JavaScript 09 画面を書き換える(DOM)— JavaScript の練習場に「画面」の欄を足し、querySelector、textContent、createElement / append、addEventListener、入力欄の value、fetch したデータを並べる、innerHTML と XSS。課題5。総合演習は 10-final に移した(2026-11-24)
16. Python 08 クラス、09 ファイルとモジュール — Python の練習場でファイルを読み書きできるようにした(練習用のファイル、課題の files)。総合演習は 10-final に移した(2026-11-24)
17. Python 10 内包表記(リスト・辞書の内包表記、enumerate、zip)、11 並べ替え(sorted の key、lambda、タプルで2つの条件、max / min の key)、12 標準ライブラリ(json、Counter、defaultdict)。課題15。総合演習は 13-final に移し、`field.json` の `renamed` で前の 08-final / 10-final の進捗を引き継ぐ(2026-11-24)
18. JavaScript 10 データを保存する(localStorage、文字列だけ、JSON で配列を保存)、11 フォームを受け取る(submit と preventDefault、value、FormData、入力の確認、fetch で送る、二重送信)。練習場に localStorage の欄、課題ごとの画面(page)、フォームの送信を追加。総合演習は 12-final に移した(前の 09-final / 10-final の進捗を引き継ぐ)(2026-11-24)
19. Webアプリの道具 07 コードを書かない選択肢(ノーコード、CMS、ネットショップ作成、フォーム、ノーコードのアプリ。課題6)、08 サーバーの裏側(Web サーバー、証明書、systemd / Docker、CDN、PaaS が肩代わりするもの。課題5)。どちらもレッスン専用の catalog.json を使う。総合演習は 09-final に移した(2026-11-24)
20. SQL 08 SQL インジェクション — ログイン画面と検索画面を練習場に出し、`'` でエラー、`admin' --` で管理者に、`' OR 1=1 --` で名前も知らずに、`UNION` でパスワードを盗む、プレースホルダの画面では防がれる、を体験する(課題6)。他人のサイトで試すのは犯罪であることも明記。総合演習は 09-final に移した(2026-11-24)
21. C 分野 — 練習場(picoc を Web Worker で実行、printf の出力と、確かめ用の main に差し替えた関数の判定、エラーの行・列と日本語の補足)と8レッスン(C を動かす、変数と型、条件と繰り返し、関数、配列と文字列、ポインタ、構造体、メモリの確保)+ 総合演習「図書室の貸し出し係」。課題42(2026-11-25)

## 未決事項

- (なし)サイト名は TechTech に決定(2026-11-15)
22. コンピュータの中の数 — 新しい練習場(ビットのボタン、読み方の表、+1・ずらす・反転、小数、文字のバイト)と6レッスン(2進数とビット、16進数、負の数とオーバーフロー、ビットをずらす・反転する、文字とバイト、小数とその誤差)+ 総合演習「数の係」。課題32(2026-11-25)
23. アルゴリズム — Python の練習場で6レッスン(アルゴリズムと計算量、二分探索、並べ替え、速い並べ替え、スタックとキュー、辞書と集合で速くする)+ 総合演習「注文処理の係」。課題29。O(n²) の書き方が時間切れ(5秒)になるよう、判定に大きなデータを入れた課題もある。期待する値は、模範解答を実際に動かして作った(2026-11-25)
24. 正規表現 — 新しい練習場(パターンを打つと一致したところに色、✓ / ✗、取り出し、置き換え)と6レッスン(正規表現とは、くり返し、位置と入力チェック、グループと取り出し、置き換え、実際に使う)+ 総合演習「データ整理の係」。課題31(2026-11-25)
25. Webのセキュリティ — JavaScript の練習場で6レッスン(安全なWebアプリの考え方、XSS、エスケープ、パスワードの保存、なりすましを防ぐ、秘密の情報の扱い)+ 総合演習「掲示板の安全点検」。XSS の課題は掲示板の画面(課題の page)で、攻撃の書き込みが HTML として動かないことを確かめる。パスワードの課題は練習用の小さなハッシュ関数を使う(本物では bcrypt / Argon2 と記事に明記)。課題27(2026-11-25)
26. トップページの分野を3つのまとまり(Webを作る / プログラミング / コンピュータのしくみ)に分けた。まとまりは `content/groups.json`、各分野の `field.json` の `group` で決める。分野ページのパンくずにもまとまりを出す(2026-11-30)
27. サイト内検索 — 上のバーに「検索」。Pagefind(ビルド時に索引を作り、ブラウザの中だけで探す。サーバー不要)で記事の本文 119 ページから探し、題名・分野・一致したところの抜粋・一致の多い見出しへのリンクを出す。検索した言葉は URL の ?q= に残る。索引は約1.6MB で、検索した言葉に必要な分だけ読み込む(2026-12-20)
28. 復習 — クイズで1問答えるたびに、間違えた問題を進捗の missed に入れ、正解したら外す。`/review/` で全部まとめて、または分野ごとに解き直せる(出題の途中で「記事を読み直す」は新しいタブ)。間違えたままの問題があると、トップページに入口が出る。クイズのページの出題は lib/quiz-runner.ts に移して共通にした。問題は問題文から作る印(lib/quizkey.ts)で見分けるので、`check-tasks.mjs` が同じレッスン内の問題文の重複を止める(2026-12-20)
29. おすすめの順番 — 目的別に3つ(Webサイトを作って公開したい / プログラミングを基礎から / パソコンやサーバーのしくみ)。まとまりをまたいで分野を並べ、それぞれに「なぜこの順か」の一言を付けた。中身は content/routes.json(`check-tasks.mjs` が分野の有無・重複を確かめる)。1つ選ぶと、トップページに「続き: 分野 · レッスン」が出る。終えたレッスン = 記事・クイズ・練習の3ステップすべて(2026-12-20)
30. sitemap と OGP — `@astrojs/sitemap` で sitemap-index.xml(トップ、おすすめの順番、分野、記事の 135 ページ。クイズ・練習場・設定・検索・復習は入れない。site がいるので SITE を渡したビルドでだけできる)。全ページに description、canonical、OGP(og:title / description / image / url、twitter:card)。カードの画像は1枚(public/og.png)。設定・検索・復習は noindex。robots.txt はドメインの直下(<user>.github.io)にしか置けないので作らない(2026-12-20)
31. TypeScript 分野 — JavaScript の練習場を広げ、本物の TypeScript 6.0 を Web Worker で動かす(型エラーは日本語、何行目・何文字目と補足付き)。7レッスン(TypeScript とは、基本の型と配列、関数の型、オブジェクトの型、ユニオン型と絞り込み、ジェネリクスと便利な型、非同期と API の型)+ 総合演習「在庫管理の部品を型で守る」。課題37。わざと型エラーを出させる課題(`expectTypeErrors`)もある。「Webを作る」の JavaScript の次に置き、おすすめの順番の「Webサイトを作って公開したい」の最後にも足した(2026-12-20)
32. シェルスクリプト分野 — 新しい練習場(script.sh を書いて、引数・標準入力を付けて実行。標準エラーは赤、終了コードも出す。ホームのファイルの欄で、できた・変わった・消えたファイルが分かる)。中身は just-bash(TypeScript で書かれた bash、約1.3MB)を Web Worker で動かす。7レッスン(シェルスクリプトとは、変数と引用符、引数と終了コード、条件分岐、繰り返し、関数、テキストを処理する)+ 総合演習「サーバー係の道具箱」。課題39。別の引数でも動くかを `runs` で確かめる課題が多い。「コンピュータのしくみ」の Linux の次に置き、おすすめの順番の「パソコンやサーバーのしくみを知りたい」にも足した(2026-12-20)
