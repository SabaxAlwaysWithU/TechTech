// シェルスクリプト練習場で使う just-bash(TypeScript で書かれた bash。Apache-2.0)を、
// node_modules から src/lib/justbash.gen.js に書き出す。npm run dev / npm run build / check-tasks の前に自動で走る。
// 元はブラウザ用の1ファイル(dist/bundle/browser.js)。Node(check-tasks)でもそのまま動く。
//
// 2か所だけ書き換える。
// 1. read の不具合を直す。just-bash は標準入力をバイトの並び(1文字 = 1バイト)で持っていて、
//    read はそれを UTF-8 に戻さずに変数へ入れてしまう。すると、ファイルから read した「さば」が
//    [ "$n" = "さば" ] で一致せず、日本語を echo したあとの出力も文字化けする。
//    read が1行を切り出した直後(最後の改行を取る行)に、UTF-8 として読めるなら文字に戻す1行を足す
//    (mapfile は直していないので、記事と課題では使わない)
// 2. 先頭の import "node:zlib"(gzip などで使う)はブラウザでは読み込めないので、呼ぶとエラーになる関数に置き換える
// 生成したファイルは git には入れない(.gitignore)。版は package.json の just-bash で決まる。
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..');
const from = join(root, 'node_modules', 'just-bash', 'dist', 'bundle', 'browser.js');
export const generated = join(root, 'src', 'lib', 'justbash.gen.js');

export function prepareJustBash() {
  if (!existsSync(from)) throw new Error(`${from} がありません。npm install(npm ci)を先に実行してください。`);
  let src = readFileSync(from, 'utf8');

  // 1. read: `delim==="\n" && line.endsWith("\n") && (line = line.slice(0,-1));` のあとに line = 文字に戻す(line)
  const readRe = /(\w)===`\n`&&(\w)\.endsWith\(`\n`\)&&\(\2=\2\.slice\(0,-1\)\);/g;
  const hits = [...src.matchAll(readRe)].length;
  if (hits !== 1) throw new Error(`just-bash の read の「最後の改行を取る行」が ${hits} か所見つかりました(1か所のはず。版が変わった?)。scripts/prepare-justbash.mjs を見直してください。`);
  src = src.replace(readRe, (all, _d, v) => `${all}${v}=__ttUtf8(${v});`);

  // 2. node:zlib
  let zlib = 0;
  src = src.replace(/import\{([^}]*)\}from"node:zlib";?/g, (_all, names) => {
    zlib++;
    return names.split(',').map((n) => {
      const [a, b] = n.split(' as ').map((x) => x.trim());
      return `const ${b ?? a}=${a === 'constants' ? '{}' : '()=>{throw new Error("この練習場では圧縮(gzip など)は使えません")}'};`;
    }).join('');
  });
  if (zlib === 0) throw new Error('just-bash の browser.js に import "node:zlib" が見つかりません(版が変わった?)。');

  const helper = 'function __ttUtf8(t){if(!/[\\x80-\\xff]/.test(t)||/[^\\x00-\\xff]/.test(t))return t;' +
    'try{return new TextDecoder("utf-8",{fatal:true}).decode(Uint8Array.from(t,(c)=>c.charCodeAt(0)))}catch{return t}}\n';
  const out = '// 生成ファイル(scripts/prepare-justbash.mjs)。直接書き換えない。元は node_modules/just-bash/dist/bundle/browser.js(Apache-2.0)\n' + helper + src;
  if (!existsSync(generated) || readFileSync(generated, 'utf8') !== out) writeFileSync(generated, out);
  return generated;
}

// 直接実行されたとき(npm run dev / build の前)
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    prepareJustBash();
    console.log('just-bash を src/lib/justbash.gen.js に用意しました');
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
