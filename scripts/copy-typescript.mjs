// TypeScript 練習場で使う TypeScript コンパイラ(6.0、JavaScript で書かれた最後の版)を、node_modules から public/typescript/ に用意する。
// npm run dev / npm run build の前に自動で走る(package.json の predev / prebuild)。約9MBあるので git には入れない(.gitignore)。
//   typescript.js  コンパイラ本体(Web Worker が読み込む。lib/tsworker.ts)
//   libs.json      練習場で使う標準の型(lib.es2022.d.ts と、そこから参照されるもの全部)。ファイル名 → 中身
//   ja.json        エラーの文の日本語訳(TypeScript 公式)
import { copyFileSync, mkdirSync, existsSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { TS_ROOT_LIB, libClosure } from '../src/lib/ts-core.js';

const from = join(import.meta.dirname, '..', 'node_modules', 'typescript', 'lib');
const to = join(import.meta.dirname, '..', 'public', 'typescript');
if (!existsSync(join(from, 'typescript.js'))) {
  console.error(`${from} に typescript.js がありません。npm install(npm ci)を先に実行してください。`);
  process.exit(1);
}
mkdirSync(to, { recursive: true });

function copyIfNewer(src, dst) {
  if (existsSync(dst) && statSync(dst).size === statSync(src).size && statSync(dst).mtimeMs >= statSync(src).mtimeMs) return;
  copyFileSync(src, dst);
}
copyIfNewer(join(from, 'typescript.js'), join(to, 'typescript.js'));
copyIfNewer(join(from, 'ja', 'diagnosticMessages.generated.json'), join(to, 'ja.json'));

const libs = libClosure((name) => readFileSync(join(from, name), 'utf8'), TS_ROOT_LIB);
writeFileSync(join(to, 'libs.json'), JSON.stringify(libs));
console.log(`TypeScript を public/typescript/ に用意しました(標準の型 ${Object.keys(libs).length} ファイル)`);
