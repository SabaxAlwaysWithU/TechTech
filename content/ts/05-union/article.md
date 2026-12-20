---
title: ユニオン型と絞り込み
description: 「A または B」の型。if で型を絞り込む、null と undefined を安全に扱う
---

## 「現金またはカード」のレジ

お店のレジは「現金またはカード」で支払えます。現金ならおつりを数え、カードなら端末に通します。どちらかを確かめてから、それに合った処理をするわけです。

TypeScript でも「A または B」という型を作れます。これを**ユニオン型**と呼びます。使うときは、レジと同じように、どちらなのかを確かめてから扱います。

## ユニオン型: A | B

型を `|` でつなぐと「どれか」という型になります。

```ts
function showId(id: string | number): void {
  console.log("番号: " + id);
}

showId(12);
showId("A-3");
```

`id` には数も文字列も渡せます。ただし、片方にしかない命令は、そのままでは使えません。

```ts
function formatId(id: string | number): string {
  return id.toUpperCase();
}
```

`id` が数のときもあるので、`toUpperCase` は型エラー(TS2339)です。

## typeof で絞り込む

`typeof` で、どちらなのかを確かめます。

```ts
function formatId(id: string | number): string {
  if (typeof id === "number") {
    return "#" + id;
  }
  return id.toUpperCase();
}

console.log(formatId(12));
console.log(formatId("ab-3"));
```

`if` の中では `id` は number として扱われます。`if` で `return` したあとは、残りは string しかありえないので、`toUpperCase` が使えます。このように、条件分岐で型を狭めていくことを**絞り込み**と呼びます。

## 決まった値だけの型

文字列そのものを型にすることもできます。

```ts
type Size = "S" | "M" | "L";

function price(size: Size): number {
  if (size === "S") return 300;
  if (size === "M") return 400;
  return 500;
}

console.log(price("M"));
```

`Size` は「"S" か "M" か "L"」の3つだけの型です。`price("XL")` は型エラー(TS2345)になり、打ち間違いの `price("m")` も見つかります。選択肢が決まっている値(サイズ、状態、曜日など)に便利です。

## null と undefined

「ない」ことを表す値 `null` と `undefined` も、ユニオン型で扱います。この練習場の設定(`strict`)では、`string` 型の変数に null は入りません。「ないかもしれない」なら、`string | null` と型に書きます。

よく出会うのは、配列の `find` です。見つからないと `undefined` を返すので、結果の型は「`Product` または `undefined`」です。

```ts
type Product = { name: string; price: number };
const items: Product[] = [
  { name: "マウス", price: 2500 },
  { name: "キーボード", price: 6800 },
];

const item = items.find((p) => p.name === "モニター");
console.log(item.price);
```

最後の行は「'item' は 'undefined' の可能性があります。」(TS18048)になります。JavaScript なら、実行したときに初めて「undefined のプロパティは読めません」と止まるところです。

`if` で確かめれば、その先では `Product` として使えます。

```ts
type Product = { name: string; price: number };
const items: Product[] = [{ name: "マウス", price: 2500 }];

const item = items.find((p) => p.name === "マウス");
if (item === undefined) {
  console.log("見つかりません");
} else {
  console.log(item.price);
}
```

## ?? と ?.

null や undefined を扱う、短い書き方が2つあります。

```ts
type User = {
  name: string;
  nickname?: string;
  address?: { city: string };
};

const u: User = { name: "佐藤" };
console.log(u.nickname ?? u.name);
console.log(u.address?.city ?? "未登録");
```

- `a ?? b` は、`a` が null か undefined なら `b`、そうでなければ `a`
- `a?.b` は、`a` が null か undefined なら、そこで止めて undefined。そうでなければ `a.b`

`u.address?.city` は、住所がなければ undefined になり、`?? "未登録"` で「未登録」が表示されます。

## 種類を表すプロパティで分ける

形の違うオブジェクトをまとめるときは、`kind` のような「種類」のプロパティを持たせます。

```ts
type Shape =
  | { kind: "square"; size: number }
  | { kind: "rect"; width: number; height: number };

function area(s: Shape): number {
  if (s.kind === "square") {
    return s.size * s.size;
  }
  return s.width * s.height;
}

console.log(area({ kind: "square", size: 3 }));
console.log(area({ kind: "rect", width: 2, height: 5 }));
```

`s.kind === "square"` の中では `size` が、それ以外では `width` と `height` が使えます。

## まとめ

- `string | number` は「どちらか」の型。片方にしかない命令は、そのままでは使えない
- `typeof` や `===` で確かめると、型が絞り込まれる
- `"S" | "M" | "L"` のように、決まった値だけの型も作れる
- `find` の結果のように undefined かもしれない値は、確かめてから使う
- `??` で代わりの値、`?.` で途中が無くても止まらずにたどれる
