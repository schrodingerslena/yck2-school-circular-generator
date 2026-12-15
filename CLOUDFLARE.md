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

## 已有 Worker

先核對 Workers & Pages → yck2-circular-trial → Settings → Builds 所連接的 GitHub repository 及 production branch。若已存在，請勿使用上面的複製部署按鈕。使用原庫 main，根目錄，建置 npm run build，部署 npx wrangler@latest deploy。三項 Secret 都要設在 Worker 執行環境，不能只設在 Builds。wrangler.jsonc 已宣告所需名稱，缺少時可能阻止部署。使用新加坡標準按量 API Key 及其 API Host 第一段作為 Workspace ID，勿用 Token Plan 金鑰。以阿里雲控制台的用量與額度為準。

每個 Cloudflare 節點共用每分鐘約 30 次上游請求，每段最多 2,000 個 UTF-16 單位。限流不是全域帳單上限。完全匹配詞庫不呼叫模型。姓名相關欄位（負責老師、署名、回條收件人、查詢）需自行填寫雙語。自由文字仍須事先去除所有個人資料。數字、地點檢查無法保證語意正確，發出前須逐項校對。

本機使用 Node 22 或以上執行 npm test，測試只會模擬上游。實測時請在已登入的 Worker 分別建立兩份新稿，選 Qwen-MT Plus，各只輸入一個首段。可用「請於 09:30 到學校圖書館集合。」和「Please meet at the School Library at 09:30.」。確認兩次均成功、語言正確、時間與場地一致，並在 Model Studio 核對模型用量。只測試完整詞條不能驗證 API。
