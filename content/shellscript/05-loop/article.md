---
title: 繰り返し
description: for で一覧を1つずつ、while で条件の間ずっと。ファイルを1行ずつ読む
---

## 年賀状の宛名書き

年賀状を100枚書くとき、することは毎回同じです。住所録の1行目を見て書く、2行目を見て書く…。

こういう「一覧の1つずつに同じことをする」作業は、スクリプトのいちばん得意なところです。手で100回打つ代わりに、**繰り返し**を書きます。

## for: 一覧を1つずつ

```bash
#!/bin/bash
for name in さば たら あじ; do
  echo "やあ、${name}さん"
done
```

`for 変数 in 一覧; do … done` の形です。一覧の値が1つずつ `name` に入り、`do` と `done` の間が3回動きます。

一覧には、ファイル名のパターンも使えます。

```bash
#!/bin/bash
for f in photos/*.jpg; do
  echo "写真: $f"
  echo "名前だけ: $(basename "$f")"
done
```

`photos/*.jpg` は「photos の中の、.jpg で終わるファイルぜんぶ」に置き換わります。`basename` は、場所の部分を取り除いてファイル名だけにするコマンドです。

数を順に使うなら `seq` か `{ .. }` を使います。

```bash
#!/bin/bash
for i in $(seq 1 3); do
  echo "${i}回目"
done
for i in {1..3}; do
  echo "番号 $i"
done
```

`seq 5 -1 1` のように真ん中に増え方を書くと、5、4、3、2、1 と減らしていけます。

引数ぜんぶを1つずつ使うなら `"$@"` です。

```bash
#!/bin/bash
for arg in "$@"; do
  echo "受け取った: $arg"
done
```

## ファイル名を一度に変える

繰り返しが本領を発揮するのは、たくさんのファイルを扱うときです。

```bash
#!/bin/bash
for f in photos/*.jpg; do
  mv "$f" "photos/trip_$(basename "$f")"
done
ls photos
```

写真の名前の前に、まとめて `trip_` を付けます。何枚あっても、スクリプトの長さは同じです。ファイル名に空白が入っていても壊れないように、`"$f"` と引用符で囲みます。

## while: 条件の間ずっと

```bash
#!/bin/bash
i=1
while [ "$i" -le 3 ]; do
  echo "i は $i"
  i=$((i + 1))
done
```

`while 条件; do … done` は、条件が成り立つ間、繰り返します。**条件を変える行(`i=$((i + 1))`)を忘れると、永遠に終わりません**(無限ループ)。この練習場では、繰り返しが多すぎると止めて知らせます。

## ファイルを1行ずつ読む

`while read` と `<` を組み合わせると、ファイルを1行ずつ読めます。CSV のように区切り文字があるなら、`IFS=,` で区切りを指定すると、1行を分けて変数に入れられます。

```bash
#!/bin/bash
total=0
while IFS=, read -r name score; do
  if [ "$name" = "name" ]; then
    continue
  fi
  echo "${name}: ${score}点"
  total=$((total + score))
done < scores.csv
echo "合計: ${total}点"
```

- `read -r name score` は、1行を読んで、区切りごとに `name` と `score` に入れる(`-r` は `\` を特別扱いしない、という決まり文句)
- `done < scores.csv` で、繰り返し全体にファイルを読ませる
- `continue` は、残りを飛ばして次の回へ進む。ここでは見出しの行を飛ばしている
- 途中で繰り返しをやめるなら `break`

## まとめ

- `for 変数 in 一覧; do … done`。一覧は値を並べる、`*.jpg`、`$(seq 1 3)`、`"$@"` など
- たくさんのファイルの名前を変える、移す、が数行で書ける
- `while 条件; do … done`。条件を変える行を忘れない
- `while IFS=, read -r a b; do … done < ファイル` で1行ずつ読む
- `continue` で次の回へ、`break` で繰り返しをやめる
