# North Star 單工 Sprint

在 Z:\northstar-qwen 用 PowerShell 執行。需要 Node 22.17+、現有 Portless HTTPS Qwen4 服務。先確認 portless list 及 curl.exe -fsS https://qwen4.localhost:1355/health。服務未就緒時按專案 Portless 規則處理。Runner 不會啟動服務或切換雲端模型。

## 重播已驗證範例

    node --use-system-ca tools/agile/runner.mjs init demo replay-one
    node --use-system-ca tools/agile/runner.mjs step replay-one
    node --use-system-ca tools/agile/runner.mjs run replay-one
    node tools/agile/runner.mjs status replay-one

每次用新 ID。demo 只改 .agile/runs/<id>/sample，先對錯誤版本執行 QA。真實任務則先由 Developer 實作。

## 真實任務

    node --use-system-ca tools/agile/runner.mjs plan savings-v1 "Monthly savings equals monthly income minus annual costs divided by 12. Allow deficits. Do not round."

審閱 .agile/drafts/savings-v1.json。刪除模型自行加入的假設，解決 TBD，檢查路徑，填入已信任的 checks。參照 tools/agile/demo.json 的格式，按真實專案調整路徑。亦可直接手寫規格。

- goal 是總目標。stories 各有唯一小寫 id、criteria、files、depends、checks。priority 數字較高優先，可選 context 陣列列出需要讀取的相關原始碼或測試。只有列明的內容會作為程式碼上下文。
- 每個檔案只能由一個 story 寫入。保持小任務，模型回傳完整檔案。大檔案先拆細。勿加入密鑰、客戶資料或真實家庭檔案。
- checks 是 argv 陣列的清單，例如 [["node","--check","src/savings.mjs"],["node","--test","test/savings.test.mjs"]]。支援 node、python、git，無 shell，每條限 180 秒。加入獨立預期值、回歸測試及需要的 E2E 檢查。工具沒有內置 UI 測試。只填語法檢查無法證明功能正確。
- 只在可信、隔離、已有備份或可還原的工作副本執行。真實 run 直接覆寫 files 並以目前使用者權限執行檢查及生成的程式，沒有 OS 沙箱。請勿執行未審閱的規格、測試或外來 board。需要人工審碼時用 step，在 dev 完成後先檢查差異才進入 qa。
- 使用專案原有 Portless 流程處理網頁服務。不要把服務啟動放入 checks。

    node --use-system-ca tools/agile/runner.mjs init .agile/drafts/savings-v1.json
    node --use-system-ca tools/agile/runner.mjs run savings-v1
    node tools/agile/runner.mjs status savings-v1

## 派工及恢復

OpenCode 可選 ns-chief、ns-ba、ns-designer、ns-lead、ns-dev、ns-qa、ns-review。七個角色均只提出方案，禁止直接 edit、shell、subagent。用預設 Build 角色操作 Runner。Runner 讀取同一批角色的 Markdown 正文及對應 Skill，透過本機 HTTPS API 開獨立請求，沒有另建 OpenCode 子對話。單一專案鎖不控制其他程式對模型的請求。

依賴完成後，優先處理 Bug，再按下游數量、priority、輸入次序選工作。Chief → BA → Designer → Lead → Dev → QA → Review。QA 及 Review 各自執行檢查，兩者都需要 PASS，最後全 Sprint 再做回歸。模型相同，沒有外部獨立審核。三次修復後仍失敗由 Lead 分析，狀態 escalated，其他無依賴任務可繼續。run 結束碼 0 表示全部 done，2 表示尚有未完成工作，1 表示執行錯誤。

- .agile/runs/<id>/board.json 保存狀態、修改前內容、角色報告、測試輸出尾段、雜湊及 Bug 歷史。report.md 和 .opencode/state/sprint-<id>.md 為摘要。保留在本機，勿提交。status 會提示檔案漂移，run 會重新驗證。
- 中斷後重新 run 同一 ID。已寫入的檢查點會保留，未完成的推理會重跑。recover <id> 只恢復 pending 寫入。外部修改衝突會停止，先核對原檔和 pending。若強制終止留下 .agile/runs/worker.lock，先核對 PID 和所有 runner 程序，確認沒有工作在跑才移除該鎖。
- 升級問題經人工處理後用 retry <id> <story-id> 回到 Lead，再 run。不要直接改 done。要修改驗收規格請用新 Sprint。
- 離線檢查可執行 node tools/agile/runner.mjs test 及 node tools/agile/recovery.test.mjs。

