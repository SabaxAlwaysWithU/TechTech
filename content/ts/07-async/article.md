---
title: 非同期と API の型
description: Promise の型、fetch で受け取ったデータに型を付ける、unknown とエラー
---

## 宅配便の伝票

宅配便の伝票には「品名: 食品」と書いてあります。届いた箱を開ける前から、冷蔵庫に入れればいいとわかります。ただし、伝票はあくまで送り主が書いたものです。本当に食品かどうかは、開けてみるまで保証されません。

API から届くデータも同じです。TypeScript は、届くデータに「伝票」(型)を付けられます。ただし、その伝票が正しいかどうかは、書いた人の責任になります。

## async 関数の戻り値: `Promise<T>`

`async` を付けた関数は、Promise を返します。戻り値の型は `Promise<中身の型>` と書きます。

```ts
async function productCount(): Promise<number> {
  const res = await fetch("https://shop.example/api/products");
  const items = await res.json();
  return items.length;
}

console.log(await productCount());
```

`Promise<number>` は「あとで number が届く引換券」です。`await productCount()` で受け取った値は number になります。

この練習場の `fetch` は、JavaScript の分野と同じ練習用のにせ API(`https://shop.example`)につながります。商品の一覧は `/api/products`、1つの商品は `/api/products/番号`、注文は `/api/orders` に POST です。

## json() の結果は any

`res.json()` が返すのは `any` です。届くまで中身がわからないので、TypeScript は型を決められません。any のままだと、つづりを間違えても型エラーになりません。

```ts
const res = await fetch("https://shop.example/api/products");
const items = await res.json();
console.log(items[0].nmae);
```

`nmae` は `name` の間違いですが、型エラーにならず `undefined` が表示されます。

そこで、受け取る変数に型注釈を付けて、伝票を貼ります。

```ts
type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  stock: number;
};

const res = await fetch("https://shop.example/api/products");
const items: Product[] = await res.json();
console.log(items[0].name);
```

これで `items[0].nmae` は型エラーになり、`map` や `filter` でも型が効きます。ただし、API が本当にこの形で返すかは確かめていません。型は伝票なので、API の説明書(仕様)を見て、正しく書く必要があります。

## unknown: 確かめるまで使えない型

`any` に似た型に `unknown` があります。何でも入るのは同じですが、`unknown` の値は**確かめるまで使えません**。

```ts
const data: unknown = JSON.parse('{"name":"マウス"}');
if (typeof data === "object" && data !== null && "name" in data) {
  console.log(data.name);
}
```

確かめずに `data.name` と書くと型エラーです。面倒ですが、そのぶん安全です。

## catch の e は unknown

`try...catch` の `catch (e)` の `e` は、この練習場の設定(`strict`)では `unknown` です。`throw` にはどんな値でも渡せるので、Error オブジェクトとは限らないからです。

```ts
async function productName(id: number): Promise<string> {
  try {
    const res = await fetch("https://shop.example/api/products/" + id);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error);
    }
    return data.name;
  } catch (e) {
    if (e instanceof Error) {
      return "エラー: " + e.message;
    }
    return "エラー: " + String(e);
  }
}

console.log(await productName(4));
console.log(await productName(99));
```

`e instanceof Error` で「Error オブジェクトか」を確かめると、その中では `e.message` が使えます。確かめずに `e.message` と書くと、「e は unknown 型です」という型エラー(TS18046)になります。

## 送るデータにも型を

POST で送るデータにも型を付けておくと、送り忘れや打ち間違いを防げます。

```ts
type OrderRequest = { productId: number; quantity: number };

const body: OrderRequest = { productId: 4, quantity: 2 };
const res = await fetch("https://shop.example/api/orders", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});
console.log(res.status);
```

## まとめ

- async 関数の戻り値は `Promise<number>` のように書く
- `res.json()` は any。受け取る変数に型注釈を付けて伝票を貼る
- 型は伝票。API の仕様に合わせて正しく書くのは自分の責任
- `unknown` は確かめるまで使えない、安全な「何でも」
- `catch (e)` の e は unknown。`e instanceof Error` で確かめてから `e.message`
