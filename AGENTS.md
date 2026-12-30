# 煩悩滅却の一打　除夜の鐘

[ゲームを開く](https://chameleonjp.com/bonnoumekkyaku_joyanokane/)　[カメレオンJPの実験場](https://chameleonjp.com/chameleonjp_lab/)

## 公開先

ゲームの公開、実験場からのリンク、シェア、リンクのプレビューはすべて `https://chameleonjp.com/` を使います。旧アドレスは転送専用です。このリポジトリの `gh-pages` にはゲーム本体を配信しません。

`main` の検査に合格した版を、公開用リポジトリ `chameleonjp-home-pages` の `release/joya.json` で指定します。ゲームの版と配信する各ファイルのハッシュ値を照合し、公開後に新ドメインからの応答も確認します。本人用の演出確認機能は配信対象外です。

## 確認方法

`node --test tests/*.mjs` で判定、表示、共有、プレイ開始の記録を検査します。ブラウザの検査では `tests/result-layout.cjs` が端末内のサーバーで結果を復元し、15言語の画面と保存用画像を確認します。実際のプレイ数には加わりません。WebKit と Chromium の検査結果は実機の確認と区別します。
