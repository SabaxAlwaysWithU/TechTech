---
title: テキストを処理する
description: grep、cut、sort、uniq、sed をパイプでつなぎ、ログを集計してファイルに書き出す
---

## 流れ作業の工場

工場のベルトコンベアでは、1人目が部品を選び、2人目が並べ、3人目が箱に詰めます。1人ひとりの仕事は単純でも、つなげると複雑なことができます。

Linux の分野で使ったパイプ(`|`)は、このベルトコンベアです。シェルスクリプトの本領は、小さなコマンドをパイプでつないだ流れ作業を、ファイルにして何度でも動かせることにあります。

## 練習用のログ

この練習場の `logs/app.log` は、1行に「日付 時刻 種類 メッセージ」が空白で区切られて並んでいます。

```bash
#!/bin/bash
cat logs/app.log
```

## 数える: grep -c と wc -l

```bash
#!/bin/bash
echo "ERROR: $(grep -c ERROR logs/app.log)件"
echo "WARN: $(grep -c WARN logs/app.log)件"
echo "全部: $(wc -l < logs/app.log)行"
```

`grep -c` は、見つかった行の数を出します。

## 切り出す: cut

`cut` は、区切り文字で行を分けて、欲しい部分だけを取り出します。

```bash
#!/bin/bash
grep ERROR logs/app.log | cut -d " " -f 4-
cut -d , -f 1 scores.csv
```

- `-d " "` で区切り文字(空白)を、`-f 4-` で「4つ目から最後まで」を指定する
- `-d , -f 1` なら、カンマで区切った1つ目(CSV の1列目)

## 並べる、まとめる: sort と uniq

```bash
#!/bin/bash
tail -n +2 scores.csv | sort -t , -k 2 -n -r | head -n 1
```

- `tail -n +2` は2行目から(見出しを飛ばす)
- `sort -t , -k 2 -n -r` は、カンマ区切りの2列目を数として(`-n`)大きい順に(`-r`)並べる
- `head -n 1` で先頭の1行。つまり最高点の人です

`uniq` は、となり合った同じ行を1つにまとめます。先に `sort` で同じものを並べておくのが決まりです。`uniq -c` なら、いくつあったかも数えます。

```bash
#!/bin/bash
cut -d " " -f 3 logs/app.log | sort | uniq -c
```

ログの種類(3つ目)ごとの件数が出ます。

## 置き換える: sed

`sed 's/前/後/'` は、各行の「前」を「後」に置き換えて出力します。

```bash
#!/bin/bash
sed 's/牛乳/豆乳/' memo.txt
sed 's/ERROR/【エラー】/' logs/app.log | grep エラー
```

1行に何度も出てくるものを全部置き換えるなら、最後に `g` を付けて `s/前/後/g` と書きます。元のファイルは変わりません。

## ファイルに書き出す: > と >>

結果はファイルに残すと、あとで見返したり、ほかの人に渡したりできます。

```bash
#!/bin/bash
grep ERROR logs/app.log > errors.txt
echo "--- ここまで ---" >> errors.txt
cat errors.txt
```

`>` は上書き、`>>` は書き足しです。何行もまとめて書くなら、**ヒアドキュメント**が便利です。

```bash
#!/bin/bash
cat <<EOF > report.txt
ログの集計
ERROR: $(grep -c ERROR logs/app.log)件
WARN: $(grep -c WARN logs/app.log)件
EOF
cat report.txt
```

`<<EOF` から `EOF` だけの行までが、そのまま `cat` に渡されます。中の `$( )` や変数は置き換わります。

## まとめ

- `grep -c` で数える、`cut -d 区切り -f 番号` で切り出す
- `sort` で並べ、`uniq -c` で同じものを数える(先に sort)
- `sed 's/前/後/g'` で置き換える
- `>` は上書き、`>>` は書き足し。まとめて書くならヒアドキュメント `<<EOF`
- 小さなコマンドをパイプでつないだ流れ作業を、スクリプトにして何度でも動かす
