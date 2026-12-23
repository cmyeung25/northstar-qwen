# North Star Command Centre · Phase 23

雙擊桌面 North Star Command Centre。舊 North Star Workbench 亦使用同一入口。在專案目錄可用 node --use-system-ca tools/agile/workbench.mjs。非互動查詢可用 node --use-system-ca tools/agile/workbench.mjs --once 3，最後一個數字選頁面。管理不發送推理請求。啟動或恢復 Goal 後，開發工作本身會使用 Qwen4。

|鍵|用途|
|---|---|
|1|首頁。工程驗收、產品驗收和修復次數分開計算。|
|2|Controller、Sprint Worker、工作鎖、心跳、推理及受阻項目。|
|3|決策。左右選問題，上下選答案，Enter 預覽，Y 確認，Esc 取消。長問題用 Page Up / Down。|
|4|實機案例、意圖推斷、工具請求和結果、原始回答。|
|5|Sprint Board。|
|6|模型。M 經已有 Portless 啟動器開機；X 只可關閉工作台啟動且核實程序來源、無 Worker 且沒有生成中的模型。|
|7|健康與恢復記錄。W 啟動監察。|
|8|最新事件優先。|
|P、S、A|完成步驟、Sprint 或產品驗收後停，Y 確認。後設定取代前設定。|
|R|確認模型在線後，經原控制器恢復。待處理決策要先答。|
|/|輸入關鍵字篩選，方向鍵選取，再按 Enter。變更操作按 Y。|
|Q|關閉介面，背景監察與 Goal 繼續。|

## 上次主動關閉模型後

先看 6。已在線就不用再開。離線按 M、Y，等待 online。遇路由衝突用 PortKiller 核實擁有者，勿終止未知程序。按 3，確認錯誤原因已解除才選 retry。提交後 Goal 若仍然暫停，按 R、Y。若選 hold，維持受阻。要完成今輪驗收後停，按 A、Y。

## 背景管理

互動工作台開啟時啟動單一 Supervisor，每五秒讀取狀態及本機 /health，不呼叫 chat/completions。按 / 輸入 watch stop 可停止監察。重開工作台會再啟動。不是 Windows 登入服務。記錄在 .agile/centre/health.json、events.jsonl、watch.log 及 model.log。命令列狀態可用 node tools/agile/centre.mjs status。

預設只警示。/ recovery on 經 Y 確認後，准許目前 Goal 在一次意外退出後自動嘗試恢復。要求原本 running、已停止的 PID、鎖與 owner 一致、子程序已退出、模型在線、有進行中 Sprint Board、無未完成提交或決策，且狀態檔至少 30 秒未更新。手動暫停、待決、驗收中斷或不確定狀態不自動重啟。/ recovery off 取消。R 同樣不繞過原控制器的鎖檢查。沒有自動殺程序、代答、開啟已關閉模型或終驗簽收。

## 共用控制層

WorkBench 與 OpenCode 共用 .agile/goals/current、goal.json、answers、pause-after.json 及既有 goal.mjs。提交答案只排隊，等 worker 到檢查點才套用。若 OpenCode 已經排隊，不要重複提交。/ goal start 只啟動已核准且 ready 的 Goal。新增需求及修改 charter 仍使用原有開發流程。
## 滑鼠操作
重開桌面捷徑。頂部按 1 至 8 分頁切換，滾輪捲動內容。按底部指令開啟選單，點選要執行的指令。決策頁點擊答案開啟預覽，確認或取消後才離開預覽。模型頁可點 M 或 X。Q 或「離開」只會關閉介面。Windows 使用原生主控台輸入，其他相容終端可用 SGR 滑鼠。若想使用純鍵盤或恢復終端原有文字選取方式，在專案目錄執行 node --use-system-ca tools/agile/workbench.mjs --no-mouse。
