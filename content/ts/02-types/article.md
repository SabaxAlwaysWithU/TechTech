---
title: 基本の型と配列
description: number、string、boolean と、配列の型。any を避ける理由
---

## 仕切りのある道具箱

道具箱に「ドライバー用」「ネジ用」と仕切りがあれば、ネジの場所にドライバーが紛れ込むことはありません。配列にも、「数だけを入れる配列」「文字列だけを入れる配列」という仕切りを付けられます。

## 3つの基本の型

まずは前のレッスンの3つです。

```ts
const title: string = "TypeScript 入門";
const pages: number = 240;
const isEbook: boolean = false;

console.log(title + "(" + pages + "ページ)");
```

`number` は整数も小数も同じ型です。`3` も `2.5` も `-10` も number です。

型が合わない計算も見つけてくれます。

```ts
const pages: number = 240;
console.log(pages.toUpperCase());
```

`toUpperCase` は文字列を大文字にする命令なので、数にはありません。JavaScript なら実行したときにエラーになりますが、TypeScript は動かす前に「型 'number' にプロパティ 'toUpperCase' は存在しません。」と教えてくれます。

## 配列の型

配列は、中身の型のあとに `[]` を付けます。

```ts
const scores: number[] = [80, 65, 92];
const names: string[] = ["さば", "たら", "あじ"];

scores.push(70);
console.log(scores.length);
```

`number[]` は「数だけが入る配列」です。`scores.push("70")` と文字列を入れようとすると型エラーになります。配列から取り出した値も number だとわかっているので、足し算などに安心して使えます。

```ts
const scores: number[] = [80, 65, 92];
let total = 0;
for (const s of scores) {
  total += s;
}
console.log(total);
```

`for...of` で取り出した `s` は、型注釈を書かなくても number と推論されます。

配列も、最初に中身を入れるなら型推論が効きます。`const scores = [80, 65, 92];` と書けば `number[]` です。空の配列から始めるときは、型注釈を書いておきます。

```ts
const tags: string[] = [];
tags.push("新着");
tags.push("セール");
console.log(tags.join("、"));
```

## 型の付いた配列の便利な点

配列の命令も、型を知っています。`filter` で取り出した結果は同じ型の配列、`map` で変換した結果は変換後の型の配列です。

```ts
const names: string[] = ["さば", "たら", "かつお"];
const lengths = names.map((n) => n.length);
const long = names.filter((n) => n.length >= 3);

console.log(lengths);
console.log(long);
```

`lengths` は `number[]`、`long` は `string[]` と推論されます。カーソルを合わせると型が見えるエディタ(VS Code など)では、こうした推論の結果をその場で確かめられます。

## any: 型チェックをやめる型

`any` は「何でも入る」型です。

```ts
let anything: any = 100;
anything = "百";
anything.foo.bar();
```

これは型エラーになりません。その代わり、3行目は実行したときにエラーになります。`any` を使うと、その変数は型チェックの外に出てしまい、TypeScript を使う意味がなくなります。

この練習場の設定(`strict`)では、引数に型を書き忘れると、勝手に any にはならず型エラーになります。迷ったら `any` に逃げず、正しい型を書きましょう。

## まとめ

- 基本の型は `number`、`string`、`boolean`
- 配列は `number[]` のように、中身の型 + `[]`
- 空の配列から始めるときは型注釈を書く
- `map` や `filter` の結果の型も推論される
- `any` は型チェックをやめてしまうので避ける
