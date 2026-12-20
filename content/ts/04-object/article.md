---
title: オブジェクトの型
description: type と interface でオブジェクトの形を決める。省略できるプロパティ、readonly
---

## 申込書の記入欄

申込書には「氏名」「住所」「電話番号」と記入欄が決まっています。欄が空いていれば受付の人が気づきますし、決まっていない欄を勝手に作ることもできません。

オブジェクトの型は、この記入欄の一覧です。どんな名前のプロパティがあり、それぞれがどんな型かを決めておきます。

## オブジェクトの型を書く

```ts
const mouse: { name: string; price: number } = {
  name: "マウス",
  price: 2500,
};

console.log(mouse.name + ": " + mouse.price + "円");
```

`{ name: string; price: number }` が「`name` が文字列で、`price` が数のオブジェクト」という型です。毎回これを書くのは長いので、ふつうは名前を付けます。

## type で型に名前を付ける

`type 名前 = 型;` で、型に名前を付けられます。型の名前は大文字で始めるのが習慣です。

```ts
type Product = {
  name: string;
  price: number;
  stock: number;
};

const items: Product[] = [
  { name: "マウス", price: 2500, stock: 40 },
  { name: "キーボード", price: 6800, stock: 25 },
];

function describe(p: Product): string {
  return p.name + "(在庫 " + p.stock + "個)";
}

console.log(describe(items[0]));
```

一度 `Product` を作れば、変数にも配列にも関数の引数にも使えます。

## 足りない、多すぎる、つづりが違う

オブジェクトの型は、記入欄のチェックをしてくれます。

```ts
type Product = { name: string; price: number; stock: number };

const a: Product = { name: "モニター", price: 32000 };
const b: Product = { name: "マウス", price: 2500, stock: 40, color: "黒" };
const c: Product = { name: "LANケーブル", price: 800, stock: 100 };
console.log(c.prise);
```

`a` は `stock` が足りない(TS2741)、`b` は型にない `color` がある(TS2353)、最後の行は `price` のつづり間違い(TS2551)で、それぞれ型エラーになります。JavaScript ではどれもエラーにならず、`undefined` が出てくるだけでした。

## 省略できるプロパティ

あってもなくてもよいプロパティは、名前のあとに `?` を付けます。

```ts
type User = {
  name: string;
  nickname?: string;
};

function displayName(u: User): string {
  if (u.nickname !== undefined) {
    return u.nickname;
  }
  return u.name;
}

console.log(displayName({ name: "佐藤" }));
console.log(displayName({ name: "鈴木", nickname: "すずちゃん" }));
```

`u.nickname` は「`string` または `undefined`」です。`if` で undefined でないことを確かめると、その中では string として使えます。

## readonly: 書き換え禁止

あとから変えてはいけないプロパティには `readonly` を付けます。

```ts
type Member = {
  readonly id: number;
  name: string;
};

const m: Member = { id: 1, name: "さば" };
m.name = "たら";
m.id = 2;
```

名前の変更はできますが、`m.id = 2` は「読み取り専用プロパティであるため、'id' に代入することはできません。」(TS2540)になります。会員番号のように、変わると困る値を守れます。

## interface

オブジェクトの型は `interface` でも書けます。

```ts
interface Score {
  name: string;
  point: number;
}

const s: Score = { name: "さば", point: 82 };
console.log(s.name + " " + s.point + "点");
```

`type` の `=` と最後の `;` がないだけで、オブジェクトの型としてはほぼ同じに使えます。`interface` はオブジェクトの型専用、`type` は次のレッスンのユニオン型など何にでも名前を付けられる、という違いがあります。どちらを使うかはチームの決まりに合わせます。このサイトでは主に `type` を使います。

## まとめ

- `type Product = { name: string; price: number };` でオブジェクトの型に名前を付ける
- 足りない、型にない、つづりが違うプロパティは型エラー
- 省略できるプロパティは `nickname?: string`。使う前に undefined でないか確かめる
- 書き換えを禁止するなら `readonly`
- `interface` でもオブジェクトの型を書ける
