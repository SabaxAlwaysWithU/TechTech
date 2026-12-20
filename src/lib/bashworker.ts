// シェルスクリプト練習場の裏で動く作業者(Web Worker)。ページから届いたスクリプトを just-bash で動かして結果を返す。
// 別の作業者にしておくと、重い処理でもページは固まらず、ページ側から作業者ごと止められる。
// justbash.gen.js は scripts/prepare-justbash.mjs が node_modules/just-bash から作る(npm run dev / build の前に自動で走る)。
import { Bash } from './justbash.gen.js';
import { runBash } from './bashrun-core.js';

self.onmessage = async (ev: MessageEvent) => {
  const d = ev.data || {};
  if (d.type !== 'run') return;
  try {
    postMessage({ type: 'result', id: d.id, ...(await runBash(Bash, d.job)) });
  } catch (e) {
    postMessage({ type: 'result', id: d.id, stdout: '', stderr: `bash: ${String((e as Error)?.message ?? e)}\n`, exitCode: 1, files: {} });
  }
};
postMessage({ type: 'ready' });
