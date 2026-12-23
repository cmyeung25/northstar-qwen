[Phase 26 正式開發入口](DEVELOPMENT.md) 已成為 Goal 預設控制器。正常開發請使用工作台或 goal.mjs。

# Phase 26  自主開發能力實驗

## 查看及控制

用專案根目錄啟動 `node tools/agile/workbench.mjs 9`。之前開啟的舊版請先按 Q 退出再開。第 9 頁最上方顯示 Phase 26，下面的原有 Goal 在交接前維持 waiting。兩條收件箱紀錄是對照組，實驗期間不要手動提交。終端指令如下。

```powershell
node tools/agent26/runtime.mjs status northstar-core
node tools/agent26/runtime.mjs pause northstar-core
node --use-system-ca tools/agent26/runtime.mjs resume northstar-core
```

pause 會等到模型回合邊界，避免中斷生成。第 9 頁僅觀察。原有工作台 P/S/A/R 控制的是舊版 Goal。實驗鎖與 Goal 共用，不同時執行兩個模型 Worker。完成交接後使用原有工作台繼續管理。status 顯示最近一次持久化紀錄，應與進程及最新事件核對。

## 盲測原則

在 waiting 且有 blocked Sprint 的既有 Goal 上使用。先核對 Portless 的模型路由健康及沒有其他 Worker。純隔離模式為 `node --use-system-ca tools/agent26/runtime.mjs start northstar-core`。只有啟動時明確加上 `--handoff` 才會在閘門通過後嘗試交接。不要在同一個未完成實驗再使用 start，使用 resume。

任務僅提供原始產品目標、通用恢復要求、工具清單及授權界線。Agent 可自行讀取原專案中已有的錯誤原因及決策紀錄。這是無額外提示的調查，並未遮蔽原有診斷。執行時使用同一台本地 Qwen4，單工推理。Chief 和專業 Agent 以原生工具調用工作。初始推理強度 low，獨立評估 high。首輪生成預算 8192，遇到截斷逐步增加至 32768。主回合 36 次，專業諮詢每次最多 6 回合，不能再委派。連續無進度、遇到預算上限或服務故障，保留失敗原因。未經重新設計的超額實驗不能靠 resume 重置計分。

MCP 使用獨立 stdio 子程序，僅提供本地 skill_catalog。工具可閱讀副本中的專案證據、搜尋字串、載入 Skill、執行已列入 Sprint 的核准 Node 測試及委派讀取型專家。無任意 shell、任意寫檔或跳過驗收。案例使用檔案副本，不是作業系統級隔離。只對信任的本機專案使用。

## 評估與交接

每個 run 保留在 `.agile/agent26/<goal>/<run>/`。manifest.json 記錄原始指紋，copy 保存副本，actions.jsonl 是按時間排列的模型請求結果、工具輸入輸出及評估紀錄，state.json 保存對話和 checkpoint。客戶資料不應放入測試。接近 85% 時以 UTF-8 位元組保守估算，保留原始目標、近期完整工具回合及模型主動寫下的摘要。原始證據可重新讀取，無法在單次生成中途壓縮。

- running 正在處理。owner 表示有問題保存在該次 run 的 inbox.json。error 或 paused 請查看最後事件。
- verified 表示獨立模型在新的對話中批准重新驗證的建議。尚未證明產品合格。
- handed-off 表示原 Goal 控制器已收到重試及啟動請求。查看 Goal 與 Sprint 記錄確認實際進度。
- 交接前必須涵蓋所有受阻 Sprint、直接查證及重跑可信檢查、獨立模型評估通過、快照指紋不變、無額外待決策，且原任務已完成。只會提交對應 issue 的 retry。保留原 QA、Review、Alignment、Live Acceptance 和 Owner 最終簽收。模型讀過且屬該任務的產品檔案會附於覆核資料。
- 檢視工具成功數、失敗數、被檢查的 Sprint、測試、Skill、委派及 token。零次使用代表未觀察到該能力。模型自主選擇與 Runtime 強制執行的覆核要分開計算。只有一個案例不能估算一般成功率。

## 驗證

在開發副本執行 `node --test tools/agent26/runtime.test.mjs` 和 `node --test --test-concurrency=1 tools/agile/*.test.mjs`。前者模擬原生工具、越界拒絕、記憶壓縮、委派、獨立駁回再提交、檔案變動及 Owner 延後處理。原有產品修復只由本地模型透過 Goal controller 和 Runner 進行。

在專案根目錄執行 node tools/agent26/report.mjs northstar-core 可以對照首次提交前自行選擇的操作、整輪操作和獨立評估。附加 run UUID 可讀取舊實驗。
