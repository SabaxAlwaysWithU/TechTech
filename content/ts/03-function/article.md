---
title: 関数の型
description: 引数と戻り値に型を付ける。省略できる引数、関数を受け取る関数
---

## 自動販売機の投入口

自動販売機のお金の投入口は、硬貨の形をしています。ボタンを入れようとしても入りません。出てくるのも飲み物と決まっています。

関数も同じです。**何を受け取るか**(引数)と**何を返すか**(戻り値)に型を付けておくと、違う物を渡したときに型エラーで止めてくれます。

## 引数と戻り値の型

引数は `名前: 型`、戻り値は `)` のあとに `: 型` と書きます。

```ts
function withTax(price: number): number {
  return Math.floor(price * 1.1);
}

console.log(withTax(1000));
```

`withTax("1000")` と文字列を渡すと型エラー(TS2345)です。戻り値の `: number` は、関数の中で文字列を返してしまったときに型エラーにしてくれます。

引数の型は省略できません。この練習場の設定(`strict`)では、書き忘れると「パラメーター 'price' の型は暗黙的に 'any' になります。」(TS7006)になります。一方、戻り値の型は `return` の値から推論されるので、省略しても構いません。

## 何も返さない関数: void

表示するだけで値を返さない関数の戻り値は `void` です。

```ts
function greet(name: string): void {
  console.log("こんにちは、" + name + "さん");
}

greet("さば");
```

## 引数の数もチェックされる

```ts
function area(width: number, height: number): number {
  return width * height;
}

console.log(area(3));
```

引数が足りないと「2 個の引数が必要ですが、1 個指定されました。」(TS2554)になります。JavaScript では足りない引数が `undefined` になって、`NaN` が返るだけでした。

## 省略できる引数

あってもなくてもよい引数は、名前のあとに `?` を付けます。

```ts
function greet(name: string, title?: string): string {
  if (title === undefined) {
    return "こんにちは、" + name + "さん";
  }
  return "こんにちは、" + name + title;
}

console.log(greet("さば"));
console.log(greet("たら", "先生"));
```

省略されたときの `title` は `undefined` です。そのため `title` の型は「`string` または `undefined`」になります。最初から決まった値を使いたいなら、`title = "さん"` のように既定値を書く方法もあります。

## 最後まで return があるか

戻り値の型を書いた関数では、どの道を通っても `return` があるかを調べてくれます。

```ts
function half(n: number): number {
  if (n % 2 === 0) {
    return n / 2;
  }
}
```

奇数のときに何も返さないので、型エラー(TS2366)になります。JavaScript なら `undefined` が返って、ずっとあとで変なことが起きるところです。

## アロー関数と、関数を受け取る関数

アロー関数も書き方は同じです。

```ts
const double = (n: number): number => n * 2;
console.log(double(21));
```

関数を引数で受け取るときは、その引数に「関数の型」を書きます。`(n: number) => number` は「数を1つ受け取って数を返す関数」という型です。

```ts
function applyAll(nums: number[], f: (n: number) => number): number[] {
  return nums.map(f);
}

console.log(applyAll([1, 2, 3], (n) => n * 10));
```

呼ぶ側のアロー関数 `(n) => n * 10` には型を書いていませんが、`f` の型から `n` は number とわかるので、型エラーにはなりません。

## まとめ

- 引数は `(price: number)`、戻り値は `): number` と書く
- 引数の型は必ず書く。戻り値の型は推論されるが、書くと return の書き忘れも見つかる
- 何も返さない関数は `void`
- 引数の数も型チェックされる。省略できる引数は `title?: string`
- 関数の型は `(n: number) => number` と書く
