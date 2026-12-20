// TypeScript 練習場の裏で動く作業者(Web Worker)。TypeScript コンパイラを読み込み、届いたコードの型チェックと JavaScript への変換をする。
// コンパイラは約9MBあるので、ページの外(作業者)で読み込んで、ページが固まらないようにする。
// 読み込むのはビルド時に public/typescript/ へ用意したもの(scripts/copy-typescript.mjs)。
import { createTsChecker } from './ts-core.js';

let check: ((code: string) => unknown) | null = null;

async function init(base: string) {
  const [src, libs, ja] = await Promise.all([
    fetch(`${base}typescript.js`).then((r) => r.text()),
    fetch(`${base}libs.json`).then((r) => r.json()),
    fetch(`${base}ja.json`).then((r) => r.json()),
  ]);
  // typescript.js は「var ts = …」でコンパイラを作るファイル(部品の形ではない)なので、関数として動かして ts を受け取る
  const ts = new Function(`${src}\nreturn ts;`)();
  ts.setLocalizedDiagnosticMessages(ja); // エラーの文を日本語にする
  check = createTsChecker(ts, libs);
  check(''); // 標準の型を先に読んでおく(最初の実行を速くする)
}

self.onmessage = async (ev: MessageEvent) => {
  const d = ev.data || {};
  if (d.type === 'init') {
    try {
      await init(d.base);
      postMessage({ type: 'ready' });
    } catch (e) {
      postMessage({ type: 'failed', error: String(e) });
    }
  } else if (d.type === 'check') {
    try {
      postMessage({ type: 'result', id: d.id, ...(check!(String(d.code)) as object) });
    } catch (e) {
      postMessage({ type: 'result', id: d.id, diagnostics: [{ line: 0, col: 0, code: 0, message: String(e) }], js: '' });
    }
  }
};
