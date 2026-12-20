// TypeScript の型チェックと、JavaScript への変換。練習場の Web Worker(lib/tsworker.ts)と check-tasks.mjs で共通。
// TypeScript コンパイラ(ts)と標準の型のファイルは、呼ぶ側が渡す(ブラウザでは public/typescript/、Node では node_modules から)。
// 変換した JavaScript は、JavaScript の練習場と同じ jsrun-core.js で動かす。

/** 練習場で使う標準の型の入口。ES2022 まで(画面の DOM は使わないので lib.dom は入れない) */
export const TS_ROOT_LIB = 'lib.es2022.d.ts';

/** 練習場にある関数の型(DOM の型の代わり)。console、setTimeout、練習用の fetch(https://shop.example) */
export const PRACTICE_DTS = `declare const console: {
  log(...data: any[]): void;
  error(...data: any[]): void;
};
declare function setTimeout(handler: (...args: any[]) => void, timeout?: number): number;
declare function clearTimeout(id: number | undefined): void;
interface Response {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<any>;
  text(): Promise<string>;
}
declare function fetch(url: string, init?: { method?: string; headers?: Record<string, string>; body?: string }): Promise<Response>;
`;

/** root から /// <reference lib="..." /> をたどって、必要な標準の型のファイルを全部集める。read(ファイル名) → 中身 */
export function libClosure(read, root) {
  const out = {};
  const queue = [root];
  while (queue.length) {
    const name = queue.shift();
    if (out[name]) continue;
    const text = read(name);
    out[name] = text;
    for (const m of text.matchAll(/\/\/\/\s*<reference\s+lib="([^"]+)"/g)) queue.push(`lib.${m[1].toLowerCase()}.d.ts`);
  }
  return out;
}

/**
 * 型チェックをする関数を作る。標準の型は一度読んだら使い回す(2回目からは速い)。
 * 戻り値の check(code) は { diagnostics: [{ line, col, code, message }], js } を返す。
 * line / col は 1 から。message は ts に設定した言語(練習場では日本語)。js は型エラーがあっても作る。
 */
export function createTsChecker(ts, libFiles) {
  const MAIN = 'main.ts';
  const PRACTICE = 'practice.d.ts';
  const options = {
    strict: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleDetection: ts.ModuleDetectionKind.Force, // 1つのファイルを部品(module)として扱う。トップレベルで await が書ける
    lib: [TS_ROOT_LIB],
    types: [],
    skipLibCheck: true,
    noEmitOnError: false,
    newLine: ts.NewLineKind.LineFeed,
  };
  const cache = new Map(); // 標準の型と practice.d.ts の SourceFile
  const files = { ...libFiles, [PRACTICE]: PRACTICE_DTS };
  let oldProgram;

  return function check(code) {
    let js = '';
    const host = {
      getSourceFile(name, languageVersion) {
        if (name === MAIN) return ts.createSourceFile(name, code, languageVersion, true);
        if (!(name in files)) return undefined;
        if (!cache.has(name)) cache.set(name, ts.createSourceFile(name, files[name], languageVersion, true));
        return cache.get(name);
      },
      getDefaultLibFileName: () => TS_ROOT_LIB,
      getDefaultLibLocation: () => '',
      writeFile(name, text) { if (name.endsWith('.js')) js = text; },
      getCurrentDirectory: () => '',
      getDirectories: () => [],
      fileExists: (name) => name === MAIN || name in files,
      readFile: (name) => (name === MAIN ? code : files[name]),
      getCanonicalFileName: (name) => name,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
    };
    const program = ts.createProgram({ rootNames: [MAIN, PRACTICE], options, host, oldProgram });
    oldProgram = program;
    const main = program.getSourceFile(MAIN);
    const diagnostics = ts.getPreEmitDiagnostics(program, main)
      .filter((d) => d.category === ts.DiagnosticCategory.Error)
      .map((d) => {
        const pos = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start) : { line: 0, character: 0 };
        return { line: pos.line + 1, col: pos.character + 1, code: d.code, message: ts.flattenDiagnosticMessageText(d.messageText, '\n') };
      });
    program.emit(main);
    // 部品(module)として変換すると最後に export {}; が付くが、練習場では関数の中で動かすので消す
    js = js.replace(/^export \{\};\s*$/m, '');
    return { diagnostics, js };
  };
}

/** よく出る型エラーの番号 → 初心者向けの補足(TypeScript の文に足して出す) */
export const TS_HINTS = {
  2322: '型が合わない値を入れようとしています。入れる値か、型注釈のどちらかを直します。',
  2345: '関数に渡す値の型が、引数の型と合っていません。',
  2339: 'その型には、そのプロパティ(名前)がありません。つづりか、型の定義を確かめます。',
  2304: 'その名前の変数や型が見つかりません。つづりや、宣言したかを確かめます。',
  2554: '関数に渡す引数の数が、定義と合っていません。',
  2741: 'オブジェクトに、型で決めたプロパティが足りません。',
  2353: '型で決めていないプロパティを書いています。つづりか、型の定義を確かめます。',
  7006: '引数に型が付いていません。(name: string) のように型注釈を付けます。',
  18047: 'null かもしれない値を、そのまま使っています。if で null でないことを確かめてから使います。',
  18048: 'undefined かもしれない値を、そのまま使っています。if で確かめるか、?? で代わりの値を決めます。',
  2366: '最後まで行ったときに return がない道があります。すべての場合で値を返します。',
  2367: 'この比べ方は、型から見て必ず false になります。比べる値か型を確かめます。',
  2551: 'その名前のプロパティはありません。似た名前と間違えていないか確かめます。',
  1005: '文法の誤りです。カッコや記号が足りないかもしれません。',
  2355: '戻り値の型を決めた関数なのに、return がありません。値を返す return を書きます。',
  2540: 'readonly(読み取り専用)のプロパティは、あとから書き換えられません。',
  7053: 'そのキーで取り出せるかが、型からはわかりません。キーの型を keyof などで絞ります。',
  18046: 'unknown 型の値は、確かめるまで使えません。typeof や instanceof で確かめます。',
};
