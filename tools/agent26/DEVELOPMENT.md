# Phase 26 正式開發入口

Goal 的 start、resume、run 及背景 Worker 預設由持續 Agent 控制。工作台及 OpenCode 的 Goal 指令共用同一個入口。原有 Phase 25 模式僅保留作明確指定的離線對照。請勿在正式 Goal 另外啟動盲測或獨立 Sprint。

在專案根目錄使用以下指令。

```powershell
node --use-system-ca tools/agile/workbench.mjs 9
node tools/agile/goal.mjs status northstar-core
node --use-system-ca tools/agile/goal.mjs resume northstar-core
```

已運行時只需打開工作台。按 9 查看 Chief 的動作與結果，4 看 Live Acceptance，3 處理待決策。P、S、A 分別要求在步驟、Sprint、產品驗收邊界暫停。R 恢復。重新開啟舊版工作台只需按 Q 後再開，不影響 Worker。

## 責任與狀態

- 工作台顯示的 PHASE 26、Goal PID 和目前動作代表正式控制器。過往的 handed-off 狀態只表示舊盲測已結束。下方歷史能力與舊監督策略僅供參考。
- Chief 可以建立符合原合約的 Roadmap，自行讀取資料、使用本地 MCP 技能目錄、查詢專家、執行原有檢查及選擇哪個 Worker 執行下一步。原有 Runner 限制寫入範圍。QA、Review、Alignment、最終回歸及 North Star 的實機驗收不可略過。
- verify_sprint 可在同一次授權內完成缺少的 QA、Review 及 Alignment，已有有效證據則重用。結果回到同一 Chief。finish_goal 通過全工程回歸後執行實機測試。失敗交回 Chief，open_repair 只可對有證據及剩餘額度的目標開修復。final-review 保留人手最後簽收。
- 日常測試、重試和原範圍內可逆工作已獲授權。超出授權時 Chief 可提交兩個不同方案及取捨。選項只提供方向，不會直接擴張寫入權限、開支或對外操作。
- 每次模型回合的工具結果會寫入 `.agile/goals/<goal>/director26/actions.jsonl`，對話及 Checkpoint 存在同目錄的 memory.json。Goal 控制器沿用原工作鎖、單模型排程及既有資源窗口。連續失敗或重複操作會暫停，請查看最後事件。運行中勿修改這些檔案。
- `tools/agent26/runtime.mjs start` 仍是歷史隔離實驗入口，與正常 Goal 共用工作鎖。只用於另開對照實驗。正式 Goal 不需要額外背景程序。

## Phase 27

工作台按 H 可發送提示及查閱回報。參閱 [人手提示、OpenCode 同自主程度記錄](STEERING.md)。

