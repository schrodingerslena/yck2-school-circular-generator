# 通告工作室手機試用版

[部署至 Cloudflare Workers](https://deploy.workers.cloudflare.com/?url=https://github.com/schrodingerslena/yck2-school-circular-generator)

1. 先到阿里雲 Model Studio 新加坡區刪除曾分享的金鑰，檢查用量，再建立新金鑰，記下所屬 Workspace ID。
2. 登入 Cloudflare 並連接 GitHub。如要求建立副本，使用新名稱 yck2-circular-trial。只在 Cloudflare Worker 的 Secrets 填寫以下三項。若部署頁沒有提示，在 Workers & Pages 選取該 Worker，進入 Settings → Variables and Secrets，逐項選 Secret 並儲存部署。
   - DASHSCOPE_API_KEY 填新金鑰。
   - QWEN_WORKSPACE 填新加坡 Workspace ID，不用填網址或名稱。
   - TRIAL_PASSWORD 使用密碼管理器產生 20 位英數混合密碼。請勿重用其他帳戶密碼。
3. 用 Safari 打開部署後的 workers.dev 網址，輸入 teacher 和試用密碼。請只供個人測試，使用私人瀏覽視窗，測試完關閉所有私人分頁。
4. 選 Qwen-MT Plus，以虛構內容測試中英互譯。詞庫未完全匹配的欄位會經 Cloudflare 傳送到阿里雲新加坡端點，可能多次計費。請勿輸入個人資料或校內機密。正式推廣前請確認校方授權、存取及費用控制。

原有 GitHub Pages 不會連接此 Worker。若使用副本部署，之後需另行同步程式更新。
