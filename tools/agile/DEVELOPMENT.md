# Development CLI · Phase 6.5 / 7

在 Z:\northstar-qwen 使用 OpenCode Build 或 PowerShell。開發工具沒有產品程式碼，也不啟動網頁服務。docs/product-brief.md 是給 OpenCode 的產品任務。

## 無參數 Sprint 指令

在 OpenCode Build 開啟本專案，輸入 /sprint-new。第一輪會讀取 docs/product-brief.md、最近非 demo 工作及未初始化草稿，提供兩個方向。可用自由文字答覆、要求推薦或修訂。待目標、驗收、檔案及測試明確後再確認。確認後由 Build 建立規格與測試並 init，不會自動開始開發。可在同一對話繼續修改未確認計劃。未儲存的討論不會跨對話自動恢復。

| 指令 | 省略 ID 的規則 |
|---|---|
| /sprint-new | 互動規劃，帶目標時直接討論方案 |
| /sprint-auto | 最近已確認兼尚未啟動的 Sprint |
| /sprint-status | 顯示所有 Sprint 及草稿 |
| /sprint-stop | 唯一活躍的背景 Worker，完成當前階段才停止 |
| /sprint-resume | 最近暫停、中斷或出錯的工作 |
| /sprint-qa | 最近選定的 Sprint，無選定時只接受唯一合資格工作 |
| /sprint-fix | 唯一有待修復 Bug 或未通過審核的 Sprint |
| /sprint-review | 最近完成開發驗收的 Sprint，重新審核不改變完成次序 |

若沒有適合項目或有歧義，不會猜測。可附上 ID 指定工作。舊 demo 預設排除，若確實需要，先用 node tools/agile/control.mjs select <id> 明確確認該份規格。init 與 select 都代表確認，請先審核範圍及可信 checks。規格變更後原確認失效。確認是工作流記錄，不能防止有寫入權限的程式改動記錄。

開發控制器也可直接用 npm run sprint -- auto、stop、resume、qa、fix、review。狀態用 npm run board。單槽模型忙碌時，直接執行 npm run sprint -- stop 可避免等待 OpenCode 模型回覆。若出現殘留鎖，按 README.md 核實擁有者。

## PowerShell

    npm run board
    npm run board -- control-check --watch
    npm run sprint -- new-file first-cli docs/product-brief.md
    npm run sprint -- init first-cli
    npm run sprint -- auto first-cli
    npm run sprint -- stop first-cli
    npm run sprint -- resume first-cli

new-file 與 new 只產生草稿。init 前先讓 OpenCode 審核 .agile/drafts/<id>.json，補上測試及可信 argv，詳見 README.md。請勿直接執行外來檢查。以上為示例，無需重複建立已存在的 Sprint。npm run sprint -- demo <新id> 可另建隔離範例。

- 背景工作由獨立 Node 程序執行。Qwen4 必須保持在線，單一 Worker，避免同時從其他程式佔用模型。程序結束或重開機後不會自動重啟。stop 在階段邊界生效。QA 或 Review 若中斷，resume 會重新進行該輪審核。
- qa 和 review 各自跑現有檢查並向模型索取判斷，不修改產品原始碼。檢查本身必須可信且隔離。fix 處理已確認的失敗，若需人工升級請參閱 README.md。背景啟動成功不等於任務完成。
- board 顯示命令狀態、工作階段、CHECKS 通過的命令數、MODEL 判斷、歷史 Bug 及修復數。REGRESSION PASS 需全部完成且回歸通過。指定 ID 查看事件。--json 提供可機讀輸出。--watch 每三秒刷新，工作狀態變更時響鈴（視終端支援），Ctrl+C 只關閉監察畫面。
- 詳細證據在 .agile/runs/<id>/board.json。job.json 為背景狀態，controller.log 包含歷次輸出及錯誤。這些檔案可能包含程式碼，勿公開。


