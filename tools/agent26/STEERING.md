# Phase 27 · 人手提示與自主開發記錄

喺專案根目錄開工作台。按 **H** 或按底部「提示」，輸入一行，按 Enter 預覽，再按 Y 確認。Esc 可退回編輯，再按可退出。用方向鍵或滾輪瀏覽記錄。每次發送先核對頂部 Goal。

```powershell
node --use-system-ca tools/agile/workbench.mjs
```

範例只供示範，未向正式 Goal 發送。

```text
chief hint 請評估現有分工能否處理跨模組問題。
dev hint 可否重用已有工具？請比較方案後自行決定。
qa feedback ! 留意第二輪更正後，有冇重複舊記錄。
all direction 保留原有驗收條件，列明今次改動嘅風險。
```

| 欄位 | 可用值 |
|---|---|
| 角色 | chief、ba、designer、lead、dev、qa、review、all |
| 提示 | hint 建議、feedback 意見 |
| 方向 | direction 方向、correction 更正、requirement 需求提案 |
| 特殊操作 | intervention 於下一個安全步驟後暫停，implemented 登記已有人手修改 |
| 優先 | 類別後加獨立嘅 ! 會行先，唔會打斷現有推理 |

角色名同類別用英文小寫。內容最多 800 字元。intervention 會排程暫停，已有暫停安排時須先核對。由你按 R 確認恢復後，指定角色先會收到內容。implemented 只係你嘅手動聲明，唔會改碼。涉及範圍擴充仍需正式 Goal change，提示唔會修改章程、簽核、權限或測試。

## OpenCode

在支援 Markdown 指令嘅 OpenCode 重新開專案後，可用以下指令。需要 Build agent 讀寫草稿及執行本地提交指令，可能要等模型。只有收到提示 ID 先算提交成功。

```text
/goal-hint dev hint 請檢查現有工具能否重用。
/goal-hint list
```

Desktop 已載入 North Star GUI 插件時，可用另一條不經推理嘅路徑。先在專案 .opencode/state/hint.txt 存低一行，首欄必須係當前 Goal，第二欄係 h 加 11 個小寫英數字，每個新提示使用新 ID。

```text
northstar-core h00000000001 qa feedback 請檢查跨輪狀態。
```

執行 /hint-send，睇 North Star 面板嘅 Queued 或錯誤提示。相同 ID 重送唔會覆蓋。上述兩條 OpenCode 路徑只接受提示同方向類別。若版本未列出指令，可在 OpenCode 終端直接執行下列本地指令，與工作台共用收件箱。

```powershell
node tools/agile/steering.mjs send dev hint '請檢查現有工具能否重用。'
node tools/agile/steering.mjs list
```

## 派送及驗證

- Goal 級別留言，提交時嘅 Sprint 只作記錄。每次對應角色開始新工作先讀一條，急件優先。未再次獲派工作嘅角色會繼續排隊，all 會為七個角色分開記錄。QA 同 Review 角色提示只會進入 Sprint 工作或角色諮詢，獨立驗收、測試證明同仲裁唔接收。
- 已開啟嘅 Workbench 要退出再重開先顯示新按鍵，Q 只關工作台。已運行嘅 Chief 要等 Goal 下次自然啟動先載入新程式。新派嘅 Runner 可以獨立讀取提示。
- 「已送入提示」代表建立咗角色輸入，未確認唔會當成採納。最多送兩次。已採納、不採納、延後由角色回報，原因可用 H 或 list 查閱。延後需以新留言再提出。採納未證明已落實，仍以 QA、Review 同產品驗收結果為準。
- 自主程度按本 Goal 自 Phase 27 起記錄到嘅最高介入程度計算，list 另列收到提示嘅 run。Fully Autonomous 表示未記錄採納，Pending 表示仍有待確認，Human Guided 表示採納提示或回饋，Human Directed 表示採納方向、更正、需求或介入，Human Implemented 表示有人手實作聲明。無法從記錄排除其他渠道嘅協助。
- 事件保存在 .agile/goals/<goal>/guidance27/，包含時間、角色、原文及回覆。請勿輸入密碼或客戶私隱。唔好手改 Goal 或 Board。
