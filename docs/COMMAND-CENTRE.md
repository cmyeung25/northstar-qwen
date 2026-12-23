# North Star · OpenCode Command Centre 操作手冊

**Product Owner 版　｜　專案 `Z:\northstar-qwen`　｜　OpenCode Build + Local Qwen4**

你負責決定「做到甚麼才有價值」及「哪些決定要由你作主」。OpenCode 幫你釐清目標、查看專案、準備驗收及操作控制器。控制器會保存工作板、交給本機 Qwen4 開發、執行測試及記錄問題。你不需要逐個指派角色。

[日常速查](#daily) · [建立 Goal](#new) · [交代授權](#start) · [核實進度](#status) · [批量決策](#decisions) · [改變方向](#change) · [遇到問題](#trouble) · [指令字典](#commands) · [文件與規格](#living)

<a id="daily"></a>
## 1　日常速查

先在 OpenCode 打開 **North Star Qwen** 專案對話，使用 **Build**。不確定位置時可先說「只讀確認目前工作目錄、現用模型和目前選定的 Goal，先不要做任何開發。」正確位置是 `Z:\northstar-qwen`。不要在 `C:\llama`、V4 或驗收副本開正式工作。

| 你想做甚麼 | 輸入 | 你要留意的結果 |
|---|---|---|
| 想傾方向，未想開工 | 「只討論，不改檔、不派工、不啟動 Goal。」 | 留在對話，沒有背景工作 |
| 有新長期目標 | `/goal-new` | 先討論成功條件和授權範圍 |
| 第一次正式開工 | `/goal-start` | 看清 Goal ID，再查狀態 |
| 間中望一望 | `/goal-status` | 目前里程碑、已驗收數目、阻塞 |
| 想知上次之後做過甚麼 | `/goal-report` | 上次讀取後新增的紀錄，會更新閱讀位置 |
| 有空一次過做決定 | `/goal-decisions` | 所有 Goal 的待答問題及已提交答案 |
| 臨時想煞停 | `/goal-stop` | 等到 PAUSED 才當已停 |
| 接續舊工作 | `/goal-resume` | 接續檢查點，不用重新開 Goal |
| 想重新驗收 | `/goal-review` | 會重跑檢查及模型審核，先停 Worker |

**建議節奏**　開工後不用留在對話。得閒先查 status → report → decisions。沒有問題便不用回覆。只有需要更改範圍或作決定才介入。每次一條 Slash Command，等收到執行結果才做下一個依賴它的動作。

<a id="new"></a>
## 2　第一次交代一個 Goal

### 先傾，不執行

把以下文字直接貼入對話。這是普通對話提示，沒有獨立的強制唯讀模式。

> 先只做產品討論，不改任何檔案、不啟動 Worker。閱讀 docs/product-brief.md，從目標客戶出發，列出最值得先驗證的三項能力、你建議的順序，以及有甚麼假設值得我決定。不要把日常技術選擇交回給我。

### 準備正式目標

輸入 `/goal-new`，等 OpenCode 問你想達到甚麼成果。可以直接回覆以下範本。這個範例由 OpenCode 開發產品，Command Centre 只負責管理開發工作。

> 本輪目標是驗證一個 AI Native 財務策劃 CLI 能否在多輪對話理解客戶意圖、主動追問真正缺失的資料、按需要選工具，並根據結果更新回答。以 docs/product-brief.md 為方向。先做能力驗證，不做 HTML。
>
> 成功條件包括有可重播的合成案例、工具選擇及參數紀錄、工具結果對最終回答的影響，以及工具失敗或客戶更正資料時的處理。最少要有一個不應調用工具的反例。分開報告真實模型、模擬工具和未驗證部分。
>
> 由你拆解能力、設計獨立驗收、安排里程碑和 Sprint。日常可逆技術決定自行處理。只可在此專案已確認範圍內工作，不動 V4、不用真實客戶資料、不對外傳送、不接付費服務。重大產品方向、資料出境及重大不可逆改動留給我決定。先給我一頁範圍摘要，等我確認後才初始化。

### 點樣判斷計劃夠唔夠好

確認前問自己三件事：

1. **用戶價值**　測試通過後，客戶實際能完成哪件事？
2. **證據**　如果系統只是說「我用了工具」，測試能否捉到它其實沒用，或者忽略了回傳結果？
3. **權限**　可修改哪些檔案，會跑哪些程式，有沒有碰到真實資料、外部服務或費用？

如果範圍太大，可以回覆「先縮到一條完整客戶流程，保留工具失敗和客戶改口兩個反例。重新列出可驗收結果，不要開始實作。」

<a id="start"></a>
## 3　確認、啟動及離開

**確認計劃**　你可以回覆：

> 確認這版範圍。請準備獨立測試和可執行 charter，核對檔案範圍及檢查命令，初始化後回報 Goal ID 和 READY 狀態。暫時不要開始開發。

規劃階段可能建立草稿和測試檔。自然語言討論沒持久化前，換對話未必保留。收到草稿不等於已經 READY。若草稿還有 TBD、空白測試、模糊檔案範圍，叫 OpenCode 先處理，而非自行把它標成完成。

**開始工作**　輸入 `/goal-start`。確認回報的 ID 是你的目標。若有多個 Goal，直接寫 `/goal-status my-goal`（my-goal 換成實際 ID），或者請 OpenCode「列出所有 Goal，把指定的那個設為目前 Goal，先不開工」。建立新 Goal 會改變目前選擇。指令只會控制指定或目前的 Goal。

**核對開工**　收到 Background goal 和 PID 只代表程序已建立。用 `/goal-status` 確認 RUNNING，再看最近事件有沒有從規劃移到具體工作。電腦及模型要保持運作。可以關閉對話，背景工作不依賴聊天室一直開啟。睡眠、關機、模型停止都會影響執行，並沒有開機自動恢復。

**何時會改程式**　正式啟動或續跑可直接修改授權檔案及執行測試。驗收也會執行專案檢查，檢查程式本身可能寫入測試資料。請用可信、可還原的工作副本。這套系統沒有額外的 OS 沙箱。

<a id="status"></a>
## 4　讀懂工作板

以下只是示例，數字不代表正式產品進度。

```text
client-cli  RUNNING  1/3 sprints accepted
✓ Intent
  client-cli-s1 accepted   intent=done (0 bugs) checks 2/2
· Tools
  client-cli-s2 building   discover=qa (1 bugs)
  client-cli-s3 pending    waiting for storage
Owner decisions: 1
```

第一個 Sprint 已驗收，第二個正測試，第三個等儲存政策。你現在可以不處理第三個，第二個仍會繼續。1/3 是 Sprint 檔數，並不代表剛好完成三分之一工時。checks 2/2 是兩條檢查命令成功，測試案例數要看詳細輸出。bugs 是歷來退回次數，包括已修復的項目。

| 狀態 | 如何理解及處理 |
|---|---|
| READY | 已初始化，首次用 /goal-start |
| RUNNING | 工作中。看最新事件及工作板，避免重複啟動 |
| PAUSED | 已到安全檢查點，準備好再 /goal-resume |
| WAITING | 沒有可立即推進的項目。先讀 /goal-decisions |
| INTERRUPTED / ERROR | 查日誌和模型狀態，處理原因後續跑 |
| STALE | 檔案與舊證據不一致，停止後重新 Review |
| COMPLETED | 已確認範圍通過最後驗收。仍要核對原本產品目的及未覆蓋範圍 |

**驗收時可以追問**

> 請根據實際 board、最後測試輸出及檔案版本，逐項列出原始成功條件、證據、測試數、失敗項目和未驗證部分。只講能證明的事。指出有沒有同一個模型自行開發又自行審核的盲點。

<a id="decisions"></a>
## 5　唔使即時答，得閒先一次過處理

預設靜默。沒有 Windows 彈窗或外部訊息。收到問題時，可獨立進行的工作繼續。若全部被阻塞，系統會記錄 WAITING 並結束今輪背景程序，不會一直消耗模型等待。

1. 輸入 `/goal-decisions`。一次查看全部 Goal。每項都有「Goal ID / 問題代號」、選項及阻塞原因。
2. 可以先問「解釋第 1 題兩個方案的取捨，說明你推薦哪個及可否回退。先不要提交。」
3. 同一對話回覆「第 1 題用中文，第 3 題只保存本機，第 2 題遲啲再講。核對題目代號後一次提交，唔好代我答其餘問題。」不同時間編號可能改變，隔了一段時間請先重新查看或用代號。
4. 再輸入 `/goal-decisions`。**已提交待套用** 代表答案已入隊。RUNNING 會在下一階段讀取；WAITING 要再輸入 `/goal-resume`。若已刻意暫停，不會自動重啟。涉及多個 Goal 時逐個接續，同一時間只跑一個。
5. 核對後續結果有沒有反映你的選擇。例「我揀咗中文，請展示直接驗證輸出為『開／關』的測試結果。」

可以直接看 [決策收件箱](../.agile/goals/INBOX.md)。它是自動生成的摘要，**不要直接改檔交答案**。已提交的決定不接受重複覆蓋；需要改口時先停工作並交代新方向。

<a id="change"></a>
## 6　想改方向或暫停

- **純討論**　「如果把 UI 延後，影響哪些驗收？只分析，不改既有計劃。」討論本身不會暫停已執行的 Worker。
- **追加能力**　先 /goal-stop，核對 PAUSED，再 /goal-adjust。例「保留已驗收結果，追加工具超時後追問及恢復，獨立驗收，不動原功能。」核對範圍後 /goal-resume。
- **推翻原方向**　停止舊 Goal，保留證據，另外 /goal-new 建新版本。adjust 支援追加，不會替你刪除或重寫既有承諾。
- **重新驗收**　停止背景程序後 /goal-review。它會核對已接受項目、重跑檢查並用模型評估能力。若有新失敗，先看決策收件箱。
- **突然要停**　/goal-stop 會等當前階段完成。模型只有一個推理槽，聊天命令可能排隊；要更快登記暫停，可在專案 PowerShell 用 `npm run goal -- stop`，仍要等檢查點。不要隨便終止不明 PID。

<a id="trouble"></a>
## 7　常見問題與救援說法

| 你見到 | 建議你跟 OpenCode 講 |
|---|---|
| 說「已開始」但沒有新進度 | 「讀取最新事件、Worker PID、子程序和日誌，分辨仍在推理、等候決策、模型離線或已中斷。不要重複開工。」 |
| Worker busy / lock | 「核實鎖擁有者及子程序。若有活躍工作就報告，不要刪鎖或殺程序。」 |
| 同一個錯誤不停重試 | 「比較最近嘗試，指出新證據及不同方案。分清真實缺陷與模型自行加的條件，不要降低原始標準。」 |
| 已答過但仍 WAITING | 「核對答案有沒有入隊、是否屬目前 Goal、還有沒有其他依賴，告訴我需要 resume 哪一個。」 |
| 改用新對話 | 「讀目前 Goal、最後驗收紀錄和待決事項。不要另建同名 Goal，先整理我離開後的進度。」 |
| 只有程式測試通過 | 「另外提供直接驗證使用者結果的案例，說明工具有沒有被真實調用。」 |
| 達到本輪預算 | 「先報告已完成項目和卡住原因，再建議是否多跑一輪。」預設每輪最多 60 階段或 4 小時，在檢查點判斷。 |
| 找不到 Slash Command | 「確認目錄是 Z:\northstar-qwen，使用 Build，重新載入專案，查 .opencode/commands。」 |

<a id="commands"></a>
## 8　指令字典

### 長期目標 · 平日用這組

| 指令 | 用途 |
|---|---|
| /goal-new | 建立或討論長期目標 |
| /goal-start | 首次啟動已確認的目標 |
| /goal-status | 查最新狀態，不移動報告閱讀位置 |
| /goal-report | 看增量事件及成果，會更新閱讀位置 |
| /goal-decisions | 集中查看、討論及提交決策 |
| /goal-stop | 請求下一個檢查點暫停 |
| /goal-resume | 恢復暫停、中斷或已取得答案的工作 |
| /goal-adjust | 追加能力和驗收規格 |
| /goal-review | 重驗已接受的成果 |

### 單一 Sprint · 手動獨立任務才用

| 指令 | 用途 |
|---|---|
| /sprint-new | 討論及確認單次範圍 |
| /sprint-auto | 啟動最近已確認的手動 Sprint |
| /sprint-status | 查全部工作板及草稿 |
| /sprint-stop | 暫停手動 Worker |
| /sprint-resume | 接續手動工作 |
| /sprint-qa | 執行現有測試並審核 |
| /sprint-fix | 修復已確認缺陷 |
| /sprint-review | 最終驗收 |

由 Goal 管理的 Sprint 請透過 Goal 指令處理。毋須另外 /sprint-auto，亦不要同時開兩個控制器。

## 9　你需要 OpenCode 嗎？

自然語言討論、探索專案、整理規格、準備測試、把多條答覆對應到正確問題，這些是 OpenCode 的用途。背景排程、檔案檢查、執行測試與保存進度由本機 Node.js 控制器負責。開發角色沿用 .opencode 的角色及 Skills，直接向 Qwen4 35B Low 發出請求。OpenCode 聊天本身的模型變體視該對話設定而定。角色分開不代表有另一個獨立模型驗證。

不想等對話回覆時，可在 `Z:\northstar-qwen` 直接執行：

```powershell
npm run goal -- list
npm run goal -- status
npm run goal -- watch
npm run goal -- inbox
```

watch 每四秒更新。Ctrl+C 只關閉監察。要收起工作才用 stop。以上指令不會自行建立新的產品 Goal。

[Goal 技術操作及檔案格式](../tools/agile/GOALS.md) · [單次 Sprint 操作](../tools/agile/DEVELOPMENT.md) · [產品方向](product-brief.md)

<a id="living"></a>
## 10　Living Documentation · 點樣知道團隊讀過咩、交付咗咩

**從 [docs/INDEX.md](INDEX.md) 開始。** 索引將人手規格同自動記錄分開。未有正式產品 Sprint 時，頁面可能只有 brief、手冊和已安裝的工具。測試 demo 不會當作正式能力。新內容出現後先建立相關頁面。

| 你想做甚麼 | 在 OpenCode 輸入 | 實際作用 |
|---|---|---|
| 睇下邊份文件過期 | `/docs-status` | 讀取快照，列出 STALE、缺頁及來源變更 |
| 同步交付記錄 | `/docs-update` | 重建受管理頁面並核對結果，不會改寫人手 brief |
| 核對一個公開說法 | `/docs-review 工具失敗後會否主動追問？` | 先比對來源與記錄，再由模型按需要讀檔。沒有重新跑測試 |
| 用非技術語言解釋 | `/docs-explain 而家有咩能力已經驗證過？` | 根據文件回覆，應附出處及未知項目 |

### 一個完整例子

1. **討論規格**　「先討論，不要改檔。如果客戶改口說收入用美元，現有設計會點處理？根據哪份文件？」
2. **確認決定**　「確認這條規則。請將已確認內容、適用範圍、例子和仍未決定的部分寫入 docs/reference/currency.md，保留其他規格。用 /docs-update 同步後，告訴我影響哪些已驗收工作。」在對話提過的意見不會自動變成正式規格。
3. **派工**　建立 Goal 或 Sprint 時，把文件相對路徑寫入驗收條件。必讀而且較長的文件要另外列入該項工作的 context，確保完整內容交到 Worker。要求 BA 用具體例子拆解、Developer 實作、QA 以反例驗證。
4. **追溯**　「請讀 docs/living/sources.md 和相關 board.json。列出 BA、Developer 讀到 currency.md 的版本，引用 BA 驗收例子、實作位置同最終測試。缺邊樣直接講。」版本記錄證明資料送入模型，是否正確採用仍要看成果。
5. **交付後**　用 /docs-review 核對使用者指南、程式介面和測試是否相符。若改過規格，/docs-update 只同步現況，不能令過期測試變成通過。要停 Worker，再用 /goal-review 或獨立 Sprint 的 /sprint-qa 重驗。

### 各角色點樣用文件

| 角色 | 優先閱讀 | 你應該見到的結果 |
|---|---|---|
| Chief | 產品 brief、路線圖、決策、能力矩陣 | 下一步對應產品目的，避免重做 |
| BA | 規格、決策、需求及已驗證能力 | 可量度的使用者故事、邊界案例、出處 |
| Designer | 規格、使用指南、需求 | 一致的流程及錯誤處理 |
| Tech Lead | 架構記錄、介面、決策 | 有取捨的設計提案，與批准決策分開 |
| Developer | 人手合約、架構、介面、用法 | 實作及可重現的使用例子 |
| QA、Reviewer | 原始條件、決策、能力矩陣、問題記錄 | 對照實際程式及測試，標示無法證明的說法 |

OpenCode 的角色按規則查閱索引。背景 Runner 會把相關段落直接加入 Qwen4 請求，每次最多五份人手文件及該角色需要的生成頁摘要。長文件會節錄。自動記錄不能推翻已確認決策，發現衝突要先核實。

### 文件由邊個維護

- **你同 OpenCode**　產品方向在 docs/product-brief.md。長期規格放 docs/reference/。重要決定要寫入正式規格或用決策收件箱回答。手寫說明書及詳細架構文檔仍由人手或明確指示 OpenCode 修訂。
- **背景控制器**　Goal 建立、規劃、答覆套用、Sprint 檢查點及交付時同步受影響的頁面。docs/living/ 包含按需要生成的需求、路線圖、決策、架構提案、介面、能力、用法、問題、交付記錄、角色版本及工具清單。工具被發現不代表曾成功執行。介面摘要主要辨認 JS / TS 的具名 export，沒有完整靜態分析。
- **驗收證據**　CURRENT 只表示生成頁與已知來源一致。能力「已驗證」還需要同版本 QA、Review 及回歸，Goal 亦須有驗收結果。過去事件以 .agile/runs/<id>/board.json 和 .agile/goals/<id>/ 的本機記錄為準。
- **改錯與復原**　不要直接改受管理頁。仍有生成標記的異動會在同步前備份至 .agile/docs/backups/。手寫檔與生成路徑撞名會停止覆蓋。Worker 忙碌時請等待下一個檢查點。勿將客戶資料、金鑰或原始私密日誌寫入規格，因為它們可能被提供給模型。

不經 OpenCode 也可以在專案資料夾執行 `npm run docs -- status`、`npm run docs -- update`、`npm run docs -- review` 和 `npm run docs -- explain`。CLI 提供檢查資料及節錄，自然語言解釋由 OpenCode 負責。

## 自主執行與資源上限

在正式目錄 Z:\northstar-qwen 開啟 OpenCode。舊 goal-test/seed 副本只供存檔。用 /goal-status 看進度、/goal-report 看新增紀錄、/goal-decisions 處理收件箱。/goal-stop 會在下一個階段邊界暫停，/goal-resume 才恢復。電腦重啟後需手動恢復。

新 Goal 每輪預設 500 步或 12 小時，先到者生效。當輪有新 Sprint 通過驗收才續期，紀錄為 renewed。沒有新驗收就等候決策。連續三步工作板無變化或修復次數用盡，隔離該 Sprint，繼續其他可做工作。全部完成仍要過整體回歸。
停止後可執行 npm run goal -- budget northstar-core 500 12 auto。把 auto 改為 manual 或省略，就會每輪到限等待。預算是每輪上限，總執行時間可以超過 12 小時。

## Phase 16 — Adaptive Inference & Autonomous Recovery

/goal-status 顯示最近一次推理階段、嘗試、上限、實際用量及逾時秒數。詳細紀錄在 .agile/inference.jsonl，只記元資料，不保存提示或推理文字。started 代表發出請求，stop 代表模型正常結束，驗收以工作板為準。實際用量缺失時顯示 unknown。

| 角色 | 初次 tokens | 截斷重試 tokens |
|---|---:|---:|
| BA、Designer | 12,288 | 24,576 |
| Chief、Lead、QA、Review | 16,384 | 32,768 |
| Developer | 32,768 | 65,536 |

本機 Qwen4 High / xHigh 單工執行。按最近七筆有效速度中位數調整時間，初始每秒 16 tokens，另預留 50% 和 300 秒。模型可提早完成。262,144 上下文扣除保守輸入估算及 8,192 緩衝，剩餘不足會拒絕請求。串流偵測長段完全重複時會中止並換提示重試一次。截斷重試才增加額度。

Developer 仍未完成時按檔案拆分，單檔分為輔助定義和公開入口。只合併完整提案，再經原有測試、QA、Review 和回歸。拆分失敗會交回 Goal 控制器隔離。規劃或審核未完成不能視為驗收通過。/goal-stop 在階段邊界生效，一個階段可有多次推理。

## Phase 17 — Adaptive Reasoning & Quality Optimization

/goal-status 查看最近請求的 high 或 xhigh。/goal-report 查看本 Goal 累計推理用量及驗收表現。純狀態查詢和自動文件同步由本機程式產生，無須額外模型請求。此設定適用於 Harness，OpenCode 一般聊天沿用原設定。

- BA、Designer、Dev、QA 預設 high。多個輸出檔、至少三個直接依賴、至少五份 context、檢查失敗或指定風險關鍵字會提升至 xhigh。關鍵字見 tools/agile/reasoning.mjs。
- Chief、Lead、Review、目標驗收及修復用 xhigh。串流截斷或循環後的重試亦用 xhigh。第一次驗收失敗由 Dev 修復，第二次由 Lead 比較失敗證據再修復，第三次分檔或分段修復。用盡三次修復仍失敗則沿用原有升級機制。所有修復保留原測試及驗收。
- calls 和 avgSeconds 統計有結束紀錄的請求，含失敗及重試。input 和 output 只加總有回報的 tokens，missingUsage 表示缺失筆數。firstPassed / firstJudged 按首次開發提交後的 QA 及 Review 結果計算，修復次數按其後提交的 Dev 版本計。accepted / closed 只計目前已驗收或受阻的 Sprint，按 Dev 最終輸出模式分組，混合用 mixed。舊版無模式標記的樣本不加入相關統計。null 代表未有樣本。角色難度不同，不能單靠比率推斷哪個模式較好。

## Phase 18 — Human-Aware Orchestration

在 OpenCode Desktop 開啟 Z:\northstar-qwen，輸入 /dashboard 或在命令面板找 North Star · dashboard。這是項目插件的原生側欄，沒有另外的網頁服務。若插件未出現，先看 Settings → Extensions → Plugins 的 northstar-centre。Desktop 的本機項目插件可能需要由你批准。workspace-write 用於從面板寫入 .agile/priority/mode.json。GUI 合約為實驗版 1.22。未載入時可以直接使用內置 Terminal。

| Desktop 命令 | Terminal（在正式根目錄執行） | 用途 |
|---|---|---|
| /dashboard | npm run dashboard | 每兩秒刷新，Ctrl+C 只關閉監察 |
| /queue、/mode-status、/goal-progress、/inference-status | npm run dashboard -- once | 查看進度、互動數、推理、決策數 |
| /mode-chat | npm run dashboard -- chat | 由現在起保留 90 秒 |
| /takeover 或 /mode-focus | npm run dashboard -- focus | 等現有生成自然結束，之後保留給你 |
| /takeover-now | npm run dashboard -- takeover-now | 中止目前可識別的背景串流並保留位置，已生成但未提交的內容會丟失 |
| /release 或 /mode-auto | npm run dashboard -- release | 結束保留，等仍在處理的對話完成後恢復 |

只有 Desktop 已註冊的面板命令或直接使用 Terminal 才能確保不佔用模型。原有 /goal-status 等 Build 指令仍可經模型。直接查詢可以用 npm run dashboard -- status 或 npm run dashboard -- inbox。答覆格式為 npm run dashboard -- reply goal-id/decision-id=choice。npm run dashboard -- stop 在安全邊界暫停 Goal，resume 才會重開。release 不會重開刻意停止的 Goal。

### 優先次序與狀態

保留 Parallel 1 和 262144 context。插件在本項目收到前往本機 Qwen4 的 session HTTP 請求時登記互動。背景推理會讓出下一次生成，當前生成預設不打斷。對話 idle 後保留 90 秒，下一次對話重新計時。仍在對話的 session 優先於 release。Focus 保持至 release。緊急接管只針對畫面對應的背景請求，同一段稍後從頭重播，yielded 不計修復。非模型測試、寫入已通過的結果及文件更新仍可繼續。對話數按 session 計，並非 llama.cpp 全域佇列。自動文件同步及面板讀取不使用模型。

Hook offline 表示無近期插件心跳。其他項目、直連 API 或未載入插件的用戶端沒有自動優先權。若外部請求超時，先用 focus 等待當前生成完成。失去插件心跳的對話租約約 45 秒失效，未收到 idle 的活動紀錄最長兩小時。即時 chunks 是收到的串流片段，並非精確 token。完成後以模型回報的 usage 為準。Dashboard 讀取當前工作板，最終驗收及 drift 以 goal status 為準。

### 需求變更

用 npm run dashboard -- suggest "加入退休情境比較" 保存構思，用 npm run dashboard -- changes 查看。純文字只供討論。OpenCode 根據需求準備與原 charter 同格式的增補 JSON，附可信行為測試。明確批准該範圍及測試後，用 npm run dashboard -- queue-change .agile/goals/northstar-core.change.json 登記。切勿排入未審核的程式或測試命令。

執行中的 Goal 到下一個檢查點會再次驗證合約，按依賴順序每項新增能力建立一個 Sprint，保留已有驗收及現有工作。衝突會留下 .held 診斷。已暫停或等待中的 Goal 需要 resume。已完成 Goal 使用原有 /goal-adjust。改寫核心方向另開新 Goal。

啟動串流後，Worker 約每五秒查詢現有 Qwen4 /slots。若單一位置的 token 上限與本次請求相符，顯示解碼數與由請求開始計算的平均速度，否則退回 chunks。只保存數字，查詢失敗不會阻止開發。

## Phase 19 — Autonomous Test Arbitration

每次帶有失敗檢查的修復，先在原來的工作板上重跑可信命令。若檢查恢復正常，直接重新排 QA 和 Review。工作紀錄中的 dev 代表分派階段，不一定發出模型請求。請用 inference.jsonl 核對。

兩次相同的失敗命令、TAP 測試名稱、錯誤類別與預期／實際值會觸發獨立 xHigh Review。已登記的確切算術矛盾可於第一次失敗提早觸發。仲裁使用同一個本地模型的獨立請求，不傳入先前 QA 的結論。確定是實作缺陷時才按修復流程繼續，同一失敗再出現或無法確認時交 /goal-decisions。

自動修正只適用於 src/networth.test.mjs 已登記的零息貸款測試。只接受整數等額月供，按剩餘期數以 BigInt 計算，獨立結果必須吻合實際值且與原預期不同。只有 xHigh 同意測試錯誤、唯一失敗、斷言與需求相符時才可更改該數字。禁止修改條件、容差、測試數目或接受模型指定的路徑。再驗失敗會嘗試還原，偵測到並行修改則停止。其他測試、業務規則及歧義交由負責人處理。

查閱 .agile/runs/<sprint>/board.json 的 tasks[].arbitrations 及同目錄 arbitration.jsonl。原始 S8 手動更正另有 s8-test-correction.json。所有修正仍需通過 QA、Review、Goal Alignment 和回歸。

## Phase 19.5 — 盲算及數字斷言重審

Phase 19 的零息貸款驗算仍然有效。其他重複失敗的數字測試可經通用盲算流程，不需要預先登記每個產品答案。既有仲裁停等可由擁有人指定目標後以 node --use-system-ca tools/agile/goal.mjs resume <goal-id> --reassess=<sprint-id> 重審。系統保留舊紀錄，將原有問題記為重試並標記來源。這個操作不代表驗收成功。新失敗會另開收件箱項目。

1. 重新執行原始命令，核對失敗特徵。Review 以 xHigh 分類實作錯誤、測試錯誤或未能確定。
2. 如果判定測試錯誤，從單一 Node TAP 失敗定位測試。只支援 src 下已列入 context 的 .test.mjs、單行 assert.equal 或 assert.strictEqual、整數預期值及簡單的欄位存取。
3. 另一個獨立 xHigh 請求只接收需求、測試前置定義、當前案例輸入和遮罩斷言。不提供產品實作、原始錯誤輸出、舊預期值、先前結論和歷史文件。兩個請求使用同一個本地模型。
4. 使用 BigInt 重算由模型提出的算式，只接受輸入資料內出現的整數、括號、加減乘及整除。不執行模型提供的程式。算式結果、模型答案、實際輸出須一致。算術檢查不能證明業務規則解讀一定正確。
5. 只換預期值，重跑原本命令，核對通過數目與原測試總數一致。失敗則嘗試還原，檔案衝突則停止。後續仍須完成 QA、Review、Goal Alignment 及回歸。

審計檔案 .agile/runs/<sprint-id>/arbitration.jsonl 會記錄盲算輸入、算式、模型、請求 ID、修改前後雜湊及重新測試結果。當中含測試資料，只限本機查看。非整數、含糊規則、修改容差或移除斷言均不在此自動修正範圍。

## Phase 20 — Executable Living Documentation

在正式目錄用 npm run docs -- examples 查看每項範例的驗證狀態。npm run docs:verify 重新檢查所有已驗收項目，npm run docs:repair 只重建文件與範例證據。兩者都需要 Worker 已停止，運行中的 Worker 在檢查點自動重驗版本有變或上次檢查超過 24 小時的範例。沒有額外常駐排程。未通過的範例不會發布，詳見 .agile/docs/documentation-repair.json 和 docs/living/issues.md。

Developer 的 usageGuide 選用 test:<可信測試名稱>。系統抽出該案例的 imports、必要前置定義和斷言。舊版說明、無效選擇及不受支援的格式會交由文件修復程序，改用同一個可信測試檔的可執行案例。未經驗證的模型文字不當成程式執行。手寫範例優先放 tools/agile/examples/<sprint-id>/<task-id>.mjs，只接受有斷言的可信原始碼。若手寫版本失敗，修復該檔後重驗，不可把問題退回產品 Developer。原始對話與工作板保留。

每個範例在專案根目錄以 Node ESM 語義驗證，先做語法檢查，再用臨時副本執行實際模組和斷言。限制檔案讀寫與執行時間，未提供 OS 級網絡隔離，只用合成資料、離線 transport 及已審核測試。證據在 .agile/docs/examples/。產品驗收和文件驗證分開顯示。可直接執行 node tools/agile/examples/northstar-core-s9/projection.mjs 重現 S9 兩個情境。

## Phase 21 自主產品驗收

只適用於 northstar-core。舊版 COMPLETED 只代表工程驗收。先用 /goal-status 睇 Phase 21 狀態。單槽循序執行，唔需要開第二個模型。沿用現有 Portless 路由，開始前確認 portless list 及 curl.exe -fsS https://qwen4.localhost:1355/health。

- /product-accept 會背景重驗工程、執行本地驗收，失敗時可能自動修改原 charter 內產品程式及重測。用 /goal-status 睇狀態，/goal-stop 在檢查點停。唔好重複啟動。
- 只想驗收並排隊而不開工，可在專案根目錄執行 node --use-system-ca tools/agile/goal.mjs accept-product northstar-core。若已建立 pending 修復，用 /goal-resume 繼續。
- L1 執行原 Sprint 證據與回歸。L2 Low 自選兩題加四題固定案例。L3 High 新請求只睇證據、不接收 L2 判詞，再出兩題及獨立評估。每次使用隔離 session。只使用合成資料。
- 檢查 HTTP、CLI、歷史、跨戶隔離、25% 及 636000 數字、工具呼叫與結果關聯。數字匹配只係初篩，終驗要核對語義、幣別、缺失值、工具結果有冇影響答案。模型任何一方否決都唔簽收。
- 每次只重開一個既有單目標 Sprint，保留舊板和原測試。相同版本同目標再次失敗、超過六次累計修復或無法定位時，去 /goal-decisions 睇原因。檢查原因後才 retry。無彈窗。
- 證據位置見狀態顯示的 qa21 目錄。閱讀 runs.json、trace.jsonl、baseline.json、challenge.json、deep.json、result.json。final-review 時由用戶或獲授權 Codex 做最後覆核。確認後在專案根目錄執行 node --use-system-ca tools/agile/goal.mjs signoff northstar-core DIGEST，將 DIGEST 換成已覆核版本完整摘要。摘要用於防止誤簽舊版，非身份驗證。STALE 必須重驗。


### Phase 21.2 修復驗收
修復 Sprint 保留原有條件與測試，增加目標檔案變更檢查。版本升級後可重開一次舊版未生效的修復，仍計入六次上限。同版本同一產品摘要及目標不可重複派單。Provider 的 Missing tool type 會先用真實工具清單重現，既有格式相容測試與新測試必須同時通過。正式接受前另以隔離 Session 重播第一條受影響的 CLI 請求，證據在 Goal 的 replay-* 目錄，之後再跑完整產品驗收。若重播失敗，查看該目錄及 /goal-decisions。其他缺陷仍需按證據增加對應的專項測試。

## Phase 23

[主要工作台操作手冊](operations/COMMAND-CENTRE-23.md) 涵蓋八頁工作台、背景監察、模型及免 LLM 決策。舊版 2 事件改為 8 事件。
