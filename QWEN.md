# Qwen-MT Plus 本機試用

GitHub Pages 只提供本機翻譯與詞庫。試用雲端翻譯請下載最新 ZIP，解壓後在專案目錄執行以下步驟。無須安裝額外套件。

1. 準備 Node.js 22 或以上，以及阿里雲 Model Studio 新加坡區的 Workspace ID 及相同區域的 API Key。確認已開通 Qwen-MT Plus，並獲學校同意使用該端點。
2. 在專案目錄使用以下其一方式啟動。輸入金鑰時畫面不會顯示內容。不要把金鑰寫進程式碼或提交到 GitHub。

### Windows PowerShell

```powershell
$env:QWEN_WORKSPACE = Read-Host "Workspace ID"
$secret = Read-Host "API key" -AsSecureString
$env:DASHSCOPE_API_KEY = [System.Net.NetworkCredential]::new("", $secret).Password
try { node server.mjs } finally { Remove-Item Env:DASHSCOPE_API_KEY }
```

### macOS 或 Linux 的 Bash

```bash
bash -c 'read -rp "Workspace ID: " QWEN_WORKSPACE; read -rsp "API key: " DASHSCOPE_API_KEY; export QWEN_WORKSPACE DASHSCOPE_API_KEY; node server.mjs'
```

3. 開啟 http://127.0.0.1:8787 ，在表格下方選 Qwen-MT Plus。先用虛構通告測試，例如「本校將於星期五在學校有蓋操場舉行簡介會。」確認接收方、時間和地點準確。
4. 詞庫完全匹配時直接使用本機譯文。其餘文字逐行或逐格送至新加坡端點，可能產生多次計費。相關術語隨請求提交。請勿輸入個人或機密資料。
5. Ctrl+C 結束。此版本只限本人電腦測試，不可直接公開伺服器。正式校內使用前需另加身份驗證及用量管理。

[阿里雲 API 文件](https://www.alibabacloud.com/help/en/model-studio/qwen-mt-api)
