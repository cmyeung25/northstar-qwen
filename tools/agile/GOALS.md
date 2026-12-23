[Phase 26 正式開發入口](../agent26/DEVELOPMENT.md) 已成為 Goal 預設控制器。正常開發請使用工作台或 goal.mjs。

# North Star · Goal development

## 交畀 OpenCode

在 OpenCode Build 輸入 /goal-new 加成果、限制和成功條件。沒有參數時先討論。OpenCode 負責探索專案、準備 charter 和可信測試。你決定產品方向，毋須逐個 Sprint 指定次序。確認範圍後輸入 /goal-start。之後可用 /goal-status、/goal-report、/goal-review、/goal-stop、/goal-resume、/goal-adjust 和 /goal-decisions。這些指令透過 Build 調用 CLI。產品 brief 不是開始開發的指令。

## 靜默收件箱

- 得閒才輸入 /goal-decisions。全部 Goal 的問題都在 .agile/goals/INBOX.md，不會發出 Windows 彈窗或外部訊息。這份檔案是摘要，請在對話回覆，不要直接改檔。
- 可以答「第 1 題揀中文，第 2 題用本機，其餘遲啲再決定」。Build 應先核對項目及選項，再一次過交給 reply。沒有把握時只問有歧義的項目。
- CLI 例子：npm run goal -- reply monitor/label=zh monitor/storage=local。reply 先驗證整批選項，不會覆蓋舊答案。背景執行中會在階段邊界讀取。已經 waiting 的 Goal 需要 resume。刻意 paused 的工作不會自行重開。
- 技術問題會保留診斷及 retry 選項。修正原因才重試。沒有答案時，獨立 Sprint 照做，無工可做就結束背景程序並保存 waiting。

## PowerShell

    npm run goal -- list
    npm run goal -- draft monitor "Build a local status library with a threshold alarm and localized labels"
    npm run goal -- new .agile/goals/monitor.draft.json
    npm run goal -- start
    npm run goal -- watch
    npm run goal -- inbox
    npm run goal -- stop
    npm run goal -- resume
    npm run goal -- report
    npm run goal -- review
    npm run goal -- budget monitor 500 12 auto

draft 由本機 Qwen4 產生能力建議，**未有可執行檢查**。由 OpenCode 按真實專案完善後才 new。new 代表接受該份授權範圍，不啟動工作。select <id> 轉換目前 Goal。status 和 watch 只讀，Ctrl+C 只退出監察。report 會更新讀取位置。review 在 Worker 停止時重驗已接受的 Sprint。adjust <id> <change.json> 在停止時追加能力和目標補充，原有驗收保持不變。若核心方向改變，保留舊版並 new 另一個 Goal。

## Charter 合約

以下為獨立案例格式，不屬於 North Star 產品功能。先準備測試檔，以及確認執行安全的測試命令。

```json
{
  "id": "monitor",
  "goal": "Detect alarms and provide localized status labels",
  "targets": [
    {
      "id": "alarm",
      "criteria": ["Export alarm(n) returning true for finite numbers at least 80, false otherwise."],
      "files": ["alarm.mjs"],
      "context": ["alarm.test.mjs"],
      "checks": [["node","--check","alarm.mjs"],["node","--test","alarm.test.mjs"]]
    },
    {
      "id": "label",
      "criteria": ["Export label(active) returning the chosen labels for true and false."],
      "files": ["label.mjs"],
      "context": ["label.test.mjs"],
      "decision": {"question":"狀態文字語言？","choices":{"zh":"開 / 關","en":"ON / OFF"}},
      "checks": [["node","--test","label.test.mjs"]]
    }
  ]
}
```

- 只在可信、隔離、可還原的工作副本執行。沒有 OS 級沙箱，測試及生成程式用本機帳戶權限運行。禁止使用真實客戶資料、密鑰、未確認的網絡提交、破壞性命令、付費服務和不受信任的 charter。不要加入任何會常駐的伺服器命令。遵守 AGENTS.md 的 Portless 規則。
- 每個能力指定 criteria、唯一擁有的 files、可選 context、可選 depends 及 checks。模型控制規劃及實作，不能自行變更驗收命令。checks 是 node、python 或 git 的 argv 陣列。必須含真正行為測試，純語法檢查不足。設計涵蓋設定選項的測試。保持小檔案，整個請求按 UTF-8 位元組保守估算，預留 8,192 tokens。最多 50 項能力。
- 依賴引用能力 ID。若有共享檔案，整合為同一能力，或拆成介面清晰的模組。decision 用在必須由產品負責人揀的重大事項，日常可逆決定由模型處理。每條問題會獨立成 Sprint。以 g.id-sN 作 Sprint ID。
- 本機模型固定 qwen4、按 Phase 17 以 high 為預設，規劃、審核及修復用 xhigh，使用原有 HTTPS Portless 路由。開工前確認 portless list 及 curl.exe -fsS https://qwen4.localhost:1355/health。Runner 不啟動模型或雲端後備。
- 共享單一 Worker 鎖。每階段留 checkpoint，三次修復仍失敗交 Lead 分析，暫時性連線問題有限重試。新 Goal 預設每輪最多 500 步或 12 小時，於階段邊界檢查。當輪有新增驗收通過的 Sprint 才自動續期，否則交收件箱。連續三步工作板無變化會隔離該 Sprint。模型請求時間按 Phase 16 動態計算，每條檢查最多 180 秒。異常關閉後用 resume，只有能核對自己嘅鎖且原程序及子程序已不存在時才會封存舊鎖。沒有開機自啟。
- 結果保存於 .agile/goals/<id>/，含 goal.json、worker.log、runner.log、*-regression.json、answers/ 及 inbox/。細節在 .agile/runs/<sprint>/board.json。勿公開。只在原始條件、檔案版本、QA、Review、行為測試、Goal Alignment 及最後回歸一致時接受。各角色共用同一模型，重大決定仍須人手判斷。


## Phase 25 持續 Chief 與產品能力

在專案根目錄執行 `node tools/agile/workbench.mjs 9`。已開啟的舊版工作台可按 Q 退出再開，不會終止 Goal。新版可按 9、點擊「指揮」或經 / 選擇 chief plan。使用方向鍵或滑鼠滾輪查看完整證據。只讀快照可用 `node tools/agile/workbench.mjs 9 --once`。第 4 頁看即時驗收，第 3 頁處理待決策。

### 讀懂畫面

- 首次載入舊 Goal 會在下一個可執行的 Sprint 檢查點評估原始目標、已驗收工作、過往修復與最近一次實機驗收。首次回覆前第 9 頁會顯示等待。第 8 頁的 chief25 和 chief-plan 分別代表開始及已保存。
- ENGINEERING ONLY 表示此能力所連結的模組已通過工程驗收。UNVERIFIED 表示仍有模組未驗證或未能對應。能力描述、缺口和建議由本機模型提出。上輪產品驗收只對記錄的程式版本有效。請以實際驗收原檔及最終簽收為準。
- LOW 和 NORMAL 在一般交付時繼續沿用流程。HIGH 和 RECOVERY 額外在 Lead 交付後審視方案。所有模式均會處理重複失敗、Worker 主動請求和 Sprint 完成事件。Chief 可安排一次專業諮詢、調整待辦優先次序或提請 Owner 決策。依賴、已授權檔案、可信測試、QA 及 Review 由 Harness 執行。
- Worker 可在 report 開頭用 NEED_CONTEXT、NEED_SUPPORT、CHALLENGE、SCOPE_CHANGE、BLOCKED 提出有證據的請求。DEV 可用 CONTINUE 分步重試。這些訊號不授予寫入權。若 DEV 提出請求，該次候選檔案不會寫入。連續三次會轉為原有升級流程。
- 收到 OWNER 請求時，continue 只表示沿用原本授權。涉及更改產品方向時先保留待決策，另行處理合約變更。尚未完全解決的技術阻塞仍可能進入收件箱。

### 記憶及驗收

每個 Goal 的 goal.json 內 chief25 保存當前計劃。chief25/ 下按識別碼保存評估證據及決策。Working Context 達 256K 的 85% 時會優先移除早期經驗摘要，保留原始目標、客戶要求及獨立證據。小型請求以 UTF-8 位元組保守估算，接近門檻時使用本機 tokenizer，無法取得時回退至保守估算。只在發出模型請求前整理，不會截斷正在進行的生成。

Sprint 驗收會重跑當前及相關已接受模組的既有可信檢查，適用時加入已審核的跨對話測試。結果存於 Goal 目錄的 <sprint>-capability.json。完整 Live Product Acceptance 仍在所有工程通過後執行。若要查證，先看第 9 頁的證據路徑，再核對第 4 頁的實機對話和工具結果。

隔離測試可在專案副本執行 `node --test tools/agile/chief25.test.mjs`。驗證共用目標、事件去重、權限、證據與記憶壓縮。
