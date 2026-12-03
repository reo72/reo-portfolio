# Cloudflare公開設定

## 現在の構成

- Worker: `reo-portfolio`
- 公開URL: https://reo-portfolio.reo7220126.workers.dev/
- GitHub: `reo72/reo-portfolio` / 本番ブランチ `main`（管理画面で自動ビルド・公開済みを確認）
- 静的ファイルは `npm run build` で `dist/` にコピー。サーバーコード・設定・テストは公開アセットに含めません。
- `/api/contact` は入力検証、送信回数制限、Turnstileのサーバー検証後にFormspreeへ渡します。
- 設定が不足している場合はフォームを表示せず、従来のメールリンクを維持します。

## 一度だけ必要な設定

1. Formspreeでフォームを作成。通知先を `rt.reo.crafttale@gmail.com` にし、確認メールで有効化。フォームのURL（`https://formspree.io/f/…`）を取得します。Formspree側の追加CAPTCHAがサーバー経由の送信を妨げないことも実送信で確認します。
2. Cloudflare TurnstileでManagedウィジェットを作成。許可ホストは `reo-portfolio.reo7220126.workers.dev`。サイトキー・シークレットを取得します。
3. Cloudflare Web Analyticsに公開ホストを登録し、手動設置用の公開トークンを取得。ビーコンの二重設置を避けます。
4. 対象Workerの変数・シークレットを設定：

| 名前 | 種別 | 値 |
|---|---|---|
| `TURNSTILE_SITE_KEY` | 変数 | ウィジェットの公開サイトキー |
| `TURNSTILE_SECRET_KEY` | Secret | ウィジェットの秘密キー |
| `FORMSPREE_ENDPOINT` | Secret | 上で取得したフォームURL |
| `WEB_ANALYTICS_TOKEN` | 変数 | Web Analyticsの公開トークン |

`SITE_ORIGIN`はwrangler.jsoncに設定済み。ダッシュボードで登録した変数を今後のデプロイで保持するには、wrangler.jsoncの `keep_vars: true` を利用しています。キーやフォームURLをGitへコミットしないでください。

5. Git連携設定のデプロイコマンドは `npx wrangler deploy`。旧設定に `--assets .` があれば削除してください。ビルドはWranglerのbuild.commandから実行されます。
6. 公開後にフォームの認証・1件のテスト送信・Gmailへの到着を確認し、Analyticsのデータ受信も確認します。ローカルのモックテストはメール配送確認の代わりにはなりません。

## 検証・開発

`npm ci` → `npm test` → `npm run build`。
ローカルWorker確認は `npm run dev`。`.dev.vars` に開発用の設定を置けます（Git対象外）。本番キーをテストで流用しないでください。
ブラウザー向け `/api/config` には公開キー・公開解析トークンだけを返し、秘密キーとFormspree URLは返しません。
FormspreeやCloudflareの利用枠・受信側迷惑メール判定により受付・配送が制限される可能性があるため、メールリンクも残しています。
