---
title: ジェネリクスと便利な型
description: 型を引数のように受け取るジェネリクス。Record、Partial、Pick、keyof
---

## サイズの決まっていない保存容器

保存容器は、カレーを入れればカレーの容器、サラダを入れればサラダの容器になります。容器の作りは同じで、何を入れるかはあとで決まります。

TypeScript にも、こういう「中身の型をあとで決める」書き方があります。これを**ジェネリクス**と呼びます。

## `Array<T>`: 実はもう使っている

配列の型 `number[]` は、`Array<number>` とも書けます。

```ts
const scores: Array<number> = [80, 65, 92];
const names: Array<string> = ["さば", "たら"];
console.log(scores.length + names.length);
```

`Array` という「配列の作り」に、`< >` で中身の型を渡しています。`< >` の中に書く型を**型引数**と呼びます。関数に値を渡すのと同じように、型に型を渡すイメージです。

## ジェネリクスの関数を作る

配列の最初の要素を返す関数を考えます。数の配列用、文字列の配列用と分けて作るのは無駄です。`any` を使うと、戻り値の型がわからなくなります。

```ts
function first<T>(items: T[]): T | undefined {
  return items[0];
}

const n = first([10, 20, 30]);
const s = first(["さば", "たら"]);
console.log(n, s);
```

関数名のあとの `<T>` が「型の引数」です。`T` は仮の名前で、呼ぶときに決まります。`first([10, 20, 30])` では `T` が number になり、`n` は `number | undefined` と推論されます。空の配列のときは何もないので、`| undefined` を付けています。

`T` という名前は習慣で、Type の頭文字です。

## Record: 名前と値の一覧

「どんなキーが来るかはわからないが、値はすべて number」というオブジェクトは `Record<キーの型, 値の型>` で表します。

```ts
const stock: Record<string, number> = {};
stock["マウス"] = 40;
stock["キーボード"] = 25;
console.log(stock["マウス"]);
```

カテゴリごとの数を数えるような場面でよく使います。

## Partial と Pick: 型から型を作る

すでにある型から、少し違う型を作る道具があります。

```ts
type Settings = {
  theme: string;
  fontSize: number;
  sound: boolean;
};

type SettingsChange = Partial<Settings>;
type Font = Pick<Settings, "fontSize">;

const change: SettingsChange = { fontSize: 20 };
const font: Font = { fontSize: 16 };
console.log(change.fontSize, font.fontSize);
```

- `Partial<Settings>` は、全部のプロパティを省略できる(`?` 付き)にした型。「変えたいところだけ」を渡すときに使う
- `Pick<Settings, "fontSize">` は、指定したプロパティだけを取り出した型

元の `Settings` にプロパティを足せば、`Partial` や `Pick` で作った型も自動でついてきます。同じ形を何度も書かずに済みます。

オブジェクトを一部だけ変えるときは、`...`(スプレッド構文)が便利です。`{ ...a, ...b }` は、`a` のプロパティを並べたあと、`b` のプロパティで上書きした新しいオブジェクトです。

```ts
type Settings = { theme: string; fontSize: number; sound: boolean };

const now: Settings = { theme: "白", fontSize: 16, sound: true };
const next: Settings = { ...now, fontSize: 20 };
console.log(next.theme, next.fontSize);
```

## keyof: プロパティ名の型

`keyof 型` は、その型のプロパティ名を全部並べたユニオン型です。

```ts
type Product = { name: string; price: number; stock: number };
type Key = keyof Product;

function show(p: Product, key: Key): string {
  return key + ": " + p[key];
}

const mouse: Product = { name: "マウス", price: 2500, stock: 40 };
console.log(show(mouse, "price"));
```

`Key` は `"name" | "price" | "stock"` と同じです。`show(mouse, "color")` は型エラーになり、つづり間違いも見つかります。`key` をただの `string` にすると、`p[key]` の時点で「そんな名前があるかわからない」と型エラー(TS7053)になります。

## まとめ

- `Array<number>` の `< >` は型引数。型に型を渡す
- `function first<T>(items: T[]): T | undefined` のように、関数も型引数を受け取れる
- `Record<string, number>` はキーが文字列、値が数のオブジェクト
- `Partial<T>` は全部省略できる型、`Pick<T, "a">` は一部だけの型
- `keyof T` はプロパティ名のユニオン型
