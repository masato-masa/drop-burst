# Accessibility Requirements

> **Status**: Committed
> **Author**: user + ux-designer（accessibility-specialist の基準で作成。autonomous モードで tier を決めて記録）
> **Last Updated**: 2026-12-13
> **Accessibility Tier Target**: Basic（＋ Standard の一部を範囲に入れる）
> **Platform(s)**: Web（スマホのブラウザが主、PWA）。のちに iOS
> **External Standards Targeted**:
> - WCAG 2.1 Level AA（このゲームが自分で持つ CSS・文言・マークアップに対して）
> - AbleGamers CVAA Guidelines — 対象外（通話・チャット機能なし）
> - Xbox Accessibility Guidelines (XAG) No
> - PlayStation Accessibility (Sony Guidelines) No
> - Apple / Google Accessibility Guidelines — iOS 版を出すときに Partial（VoiceOver はメニューのみ）
> **Accessibility Consultant**: None engaged
> **Linked Documents**: `design/ux/interaction-patterns.md`、`design/ux/game-screen.md`、`design/ux/ux-review-2026-12-13.md`、規則の正本 `src/engine.ts`
> **Template**: Accessibility Requirements

> このゲームには `design/gdd/systems-index.md` が無い。規則の正本は `src/engine.ts` 冒頭のコメント（CLAUDE.md の取り決め）。下の機能表は「システム」の代わりに画面としかけ単位で書く。

---

## Accessibility Tier Definition

### This Project's Commitment

**Target Tier**: Basic

**Rationale**: しずくバーストはターン制の 1 画面パズルで、時間制限・同時押し・長押し・連打が一つも無い。運動面の壁はもともと低く、Standard の大きな工数（入力の割り当て直し、字幕など）は、このゲームでは当てはまる対象が無い。いっぽう、情報の多くが「絵の濃さ・点の数・しずくの動き」で出るので、色だけに頼らないこと、文字が読めること、説明を読み返せることは手を抜けない。作り手は 1 人で、共通の UI（にゃんどく基準の shared-ui）をほかの 3 本と共有している。共通部分の色や寸法は shared-ui で直すのが筋なので、このリポジトリで約束するのは自分が持つ部分に限る。Basic を下回ると、色の淡い所（ヒントの輪・★ の進み具合）でつまずく人が出る。

**Features explicitly in scope (beyond tier baseline)**:
- 説明の常設（Standard の Tutorial persistence）— 初めて出るしかけの説明を、遊び方シートでいつでも読み返せるようにする。今は 4.5 秒のトーストで二度と出ない
- 自分が持つ文字・UI 部品のコントラスト WCAG AA（文字 4.5:1、部品 3:1）
- 動きを減らす設定（OS の `prefers-reduced-motion`）に従う — 共通 CSS が既に対応。しずくの飛行だけは規則を見せる動きなので残す
- 押す的 44px（プロジェクト基準 `--hit`）
- クリアの結果と案内文を読み上げに伝える（`aria-live`・ダイアログの役割）

**Features explicitly out of scope**:
- 盤のキーボード・読み上げ操作（「Known Intentional Limitations」に記録。iOS 版の前に見直す）
- 入力の割り当て直し（操作がタップ 1 種類＋戻すキーのみ）
- 色覚モードの切り替え（水の量は点の数で伝えるので、切り替えなしで足りる）
- 字幕（せりふ・ナレーションが無い）

---

## Visual Accessibility

| Feature | Target Tier | Scope | Status | Implementation Notes |
|---------|-------------|-------|--------|---------------------|
| 最小の文字の大きさ — メニュー・シート | Basic | ホーム・遊び方・設定・クリア | Partial | 本文 14px 以上。共通の `.stat-label` 12px と `.dev-note` 12px は補助情報として許す |
| 最小の文字の大きさ — プレイ中の案内 | Basic | トースト | Not Started | 今は 13px（背の低い画面 12px）→ 14px に。案内はシートへ移すので、トーストに残るのは短い一言だけ |
| 文字のコントラスト | Basic（AA） | このゲームの CSS | Not Started | `.home-progress` 1.49:1 → `var(--pill-fg)`（5.21:1）。共通トークンの `--muted`（2.98:1）と主ボタン（3.58:1）は shared-ui へ |
| 部品のコントラスト | Basic（AA） | ヒントの輪・盤 | Not Started | ヒントの輪 1.38:1 → `#b7791f`（3.1:1）。盤と地（1.07:1）は影（`--shadow-lg`）で縁が出るので可 |
| 色だけに頼らない | Basic | 盤・HUD・クリア | Done | 下の監査表 |
| 色覚モード（P / D / T） | — | — | N/A | 色の切り替えではなく、形と数で伝える設計で代える |
| UI の拡大 | — | — | N/A | `user-scalable=no`（盤の誤操作を防ぐため）。代わりに文字の最小値を守る。既知の限界に記録 |
| ハイコントラスト | — | — | N/A | Basic の範囲外 |
| 明るさ調整 | — | — | N/A | 暗い場面が無い |
| 点滅の警告 | Basic | はじけの演出 | Done | はじけの輪は 260ms・小さく・淡い青。画面の大部分が 1 秒に 3 回以上光ることは無い |
| 動きを減らす | Basic（範囲に入れた） | 全 CSS アニメーション、ステージ選択の出入り | Done（共通）／ Partial | 共通 CSS が 1ms に縮める。しずくの飛行（WAAPI）は規則そのものなので残す。脈打つヒントは静止した輪になる |
| 字幕 | — | — | N/A | せりふ無し |

### Color-as-Only-Indicator Audit

| Location | Color Signal | What It Communicates | Non-Color Backup | Status |
|----------|-------------|---------------------|-----------------|--------|
| 泡（1〜3 つぶ） | 水色 → 青 → 濃い青 | 水の量 | 白い点の数（サイコロの目の並び） | Resolved |
| 大きい泡 | 一回り大きい濃い青 | 8 つぶではじける泡 | 大きさ＋中の数字（いまのつぶ数） | Resolved |
| 石 | 灰色 | しずくを止める | 角丸の四角・茶の縁・泡の点が無い | Resolved |
| かがみ | 白っぽいガラス | しずくの向きを変える | 四角＋斜めの線（向きが形で分かる） | Resolved |
| ヒント | 黄色の輪 | 次に押すとよい泡 | 輪の形＋脈打つ動き（動きを減らす設定では静止した輪）。色は `#b7791f` に濃くする | Open（色の濃さのみ） |
| ★（クリア） | 金 / 灰色 | 取れた ★ の数 | 「N タップ — 最短!」の文字。読み上げ用に `aria-label="★ N / 3"` を足す | Open（読み上げのみ） |
| ★（HUD、新規） | 点いた ★ / 灰色 | いまのタップ数で取れる ★ | 「タップ 0 / 1」の数字 | 新規（game-screen.md） |
| 戻すボタンの無効 | 薄く（opacity 0.35） | まだ戻せない | `disabled` 属性（読み上げで「使用不可」） | Resolved |

---

## Motor Accessibility

| Feature | Target Tier | Scope | Status | Implementation Notes |
|---------|-------------|-------|--------|---------------------|
| 入力の割り当て直し | — | — | N/A | 操作はタップ 1 種類。キーは Z / Backspace（戻す）だけ |
| 片手で遊べる | Basic | 全体 | Done | すべて 1 本指のタップ。縦持ちの片手で届く（ツール行は画面の下半分） |
| 長押し・連打・同時押し | Basic | 全体 | Done（無し） | — |
| 時間制限 | Basic | 全体 | Done（無し） | しずくの演出中に次をタップすると、演出を最後まで飛ばして受け付ける |
| 押す的の大きさ | Basic（範囲に入れた） | 全ボタン・盤 | Partial | ボタンは 44px 以上で達成。盤のマスは 320×568 で約 50px、Safari のツールバー表示（高さ約 460px）では約 32px → 式を直して約 42px。6 行ある以上、表示高さ約 470px 未満では 44px を守れない |
| 誤タップからの回復 | Basic | 盤 | Done | 戻す（回数無制限）・やり直し |
| HUD の位置の変更 | — | — | N/A | Basic の範囲外 |

---

## Cognitive Accessibility

| Feature | Target Tier | Scope | Status | Implementation Notes |
|---------|-------------|-------|--------|---------------------|
| 難しさの調整 | Basic | 全面 | Partial | 難しさの段階は無い。代わりにヒント（回数無制限）・戻す・面を選んで飛ばす（解放済みの面のみ）。設計として固定 |
| いつでも止められる | Basic | 全体 | Done | ターン制。時間で進むものが無い |
| 説明の常設 | Standard（範囲に入れた） | しかけの紹介・遊び方 | Not Started | 今は一度きりのトースト。紹介はシートにして「わかった」で閉じる。遊び方シートに、見たしかけを常に並べる |
| 目的がいつでも分かる | Basic | HUD | Done | 「あわ N」で残りが常に見える。★ の境目は HUD に足す |
| 自動で消える案内 | Standard（範囲に入れた） | トースト | Not Started | 行動に必要な情報を自動で消さない。残すトーストは「考えています…」「ここからは難しそう…」など、読み逃しても困らないものだけ。後者は 4 秒以上出す |
| 画面の決まりが一貫している | Basic | 全画面 | Done | にゃんどくと同じクローム（右上は ? が左・設定が右、ツール行は 戻す・やり直し・ヒント） |
| 一度に覚えること | Basic | 面の並び | Done | 新しいしかけはワールドごとに 1 つずつ（5: 石、6: かがみ、7: 大きい泡） |

---

## Auditory Accessibility

| Feature | Target Tier | Scope | Status | Implementation Notes |
|---------|-------------|-------|--------|---------------------|
| 字幕 | — | — | N/A | せりふ無し |
| 音量の調整 | Basic | 効果音 | Partial | 入切のみ（設定シート、`?mute`）。BGM は無い。音量のつまみは Basic では入切で足りるとする |
| 音だけの情報が無いこと | Basic | 全効果音 | Done | 下の表 |

### Gameplay-Critical SFX Audit

| Sound Effect | What It Communicates | Visual Backup | Caption Required | Status |
|-------------|---------------------|--------------|-----------------|--------|
| `sfx.add` | 水が 1 つぶ増えた | 点が 1 つ増え、泡が少し膨らむ（bump） | No | Resolved |
| `sfx.pop` | 泡がはじけた（連鎖で音程が上がる） | 輪が広がって泡が消える | No | Resolved |
| `sfx.land` / `plink` / `bounce` | しずくが泡・石・かがみに当たった | しずくの絵が動いて消える／向きが変わる | No | Resolved |
| `sfx.nope` | 空のマスを押した（手数は増えない） | マスが小さく揺れる（動きを減らす設定では揺れない） | No | Resolved（揺れが消えても手数が変わらないので害なし） |
| `sfx.clear` / `star` | クリア・★ の数 | クリアのカードと ★ | No | Resolved |

---

## Platform Accessibility API Integration

| Platform | API / Standard | Features Planned | Status | Notes |
|----------|---------------|-----------------|--------|-------|
| Web | WAI-ARIA | ボタンの `aria-label`（済み）、トーストの `role="status"`、クリアの `role="dialog"`、★ の `aria-label` | Partial | 盤の `role="grid"` は範囲外（既知の限界） |
| iOS | UIAccessibility / VoiceOver | メニューの読み上げ | N/A | iOS 版を作るときに見直す |
| Android | TalkBack | — | N/A | — |

---

## Per-Feature Accessibility Matrix

| System | Visual Concerns | Motor Concerns | Cognitive Concerns | Auditory Concerns | Addressed | Notes |
|--------|----------------|---------------|-------------------|------------------|-----------|-------|
| 泡と水の量 | 点が小さい（320 幅で約 8px） | — | 4 つぶではじける | — | Yes | 点に濃い縁（白に対して 4.11:1） |
| しずくの飛行・連鎖 | 動きが速い（1 マス 80ms） | — | 同時に着くと足してから判定 | 音が重なる | Partial | 遊び方に明記。演出中のタップで最後まで飛ばせる |
| 石・かがみ・大きい泡 | 形で区別 | — | 説明が一度きり | — | No → 説明の常設で Yes | game-screen.md |
| HUD（タップ・あわ） | `--muted` のラベル 2.98:1（共通） | — | ★ の境目が見えない | — | Partial | ★ を HUD に。共通色は shared-ui |
| ヒント | 輪の色が淡い | — | — | — | No → `#b7791f` で Yes | |
| クリアのカード | — | ボタン 3 つが同じ重さ | ★3 までの距離が分からない | — | Partial | game-screen.md |
| ホーム | ★ 進み具合 1.49:1 | — | 「続きから」の行き先が見えない | — | No | |

---

## Accessibility Test Plan

| Feature | Test Method | Test Cases | Pass Criteria | Responsible | Status |
|---------|------------|------------|--------------|-------------|--------|
| 文字のコントラスト | 色値からの計算＋実画面のスクリーンショットを WebAIM などで確認 | ホーム・プレイ・遊び方・クリア | このゲームの CSS の文字 ≥ 4.5:1、部品 ≥ 3:1 | ux-designer | Not Started |
| 色に頼らない | Coblis で 1-1・5-1・6-1・7-1 のスクリーンショットを 3 型で見る | 泡 1〜3・大きい泡・石・かがみ・ヒント | どの型でも水の量が点の数で読める。ヒントの輪が見える | ux-designer | Not Started |
| 押す的 | 390×844・320×568 で各要素の大きさを測る | ボタン全部、盤のマス | ボタン ≥ 44px。盤のマス ≥ 44px（表示高さ 470px 以上） | qa-tester | Not Started |
| 動きを減らす | OS の設定を入れて 1-1〜1-3 を遊ぶ | ステージ選択の出入り・はじけ・ヒント・★ | 繰り返す動きが無い。しずくの飛行は残る | qa-tester | Not Started |
| 説明の常設 | 記録を消して 5-1・6-1・7-1 を遊び、遊び方を開く | しかけの紹介シート | 紹介が「わかった」まで残り、遊び方に同じ説明がある | qa-tester | Not Started |
| 読み上げ（メニュー） | iOS の VoiceOver でホーム・設定・クリア | ボタンの名前・クリアの ★ | すべてのボタンに名前。★ の数が読まれる | ux-designer | Not Started |

---

## Known Intentional Limitations

| Feature | Tier Required | Why Not Included | Risk / Impact | Mitigation |
|---------|--------------|-----------------|--------------|------------|
| 盤のキーボード・読み上げ操作 | Comprehensive（キーボードは WCAG A の SC 2.1.1） | 盤は絵と動きで規則を見せる遊び。読み上げで遊べる形にするには別の表現が要る | 目の見えない人・キーボードだけの人は盤を遊べない | iOS 版の前に `role="grid"`＋矢印キーを再検討 |
| ページの拡大禁止 | WCAG AA（SC 1.4.4） | ダブルタップやピンチで盤が動くと誤タップになる | 弱視の人が拡大できない | 文字の最小値を守る。OS の文字サイズ設定は効かない点も既知 |
| 盤のマス 44px（表示高さ 470px 未満） | プロジェクト基準 | 5×6 の盤を縦に収めるため | iPhone SE（初代）の Safari でツールバー表示時に約 42px | ホーム画面に追加すると全画面になり約 50px |
| 共通トークンのコントラスト | WCAG AA | shared-ui の生成物で、ここでは直せない | 補助ラベル・主ボタンの文字がやや読みにくい | shared-ui に上げる（4 本同時に直る） |

---

## Audit History

| Date | Auditor | Type | Scope | Findings Summary | Status |
|------|---------|------|-------|-----------------|--------|
| 2026-12-13 | ux-designer ＋ accessibility-specialist（ux-review） | 内部・CSS の値からの計算 | 全画面 | BLOCKING 3（★ 進み具合の色、ヒントの輪、説明が一度きり）、ADVISORY 多数 | Open — `design/ux/ux-review-2026-12-13.md` |

---

## External Resources

| Resource | URL | Relevance |
|----------|-----|-----------|
| WCAG 2.1 | https://www.w3.org/TR/WCAG21/ | コントラスト・キーボード・状態の通知 |
| Game Accessibility Guidelines | https://gameaccessibilityguidelines.com | ゲーム向けの一覧 |
| Coblis | https://www.color-blindness.com/coblis-color-blindness-simulator/ | 色覚の見え方の確認 |

---

## Open Questions

| Question | Owner | Deadline | Resolution |
|----------|-------|----------|-----------|
| iOS 版で盤を VoiceOver に対応させるか | 作者 | iOS 版の企画時 | 未定 |
| 効果音の入切だけで足りるか（音量のつまみ） | 作者 | 次の音の差し替え時 | Basic では足りるとして進める |
