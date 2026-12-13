# Systems Index: しずくバースト

> **Status**: Draft
> **Created**: 2026-12-13
> **Last Updated**: 2026-12-13
> **Source Concept**: design/gdd/game-concept.md
>
> 実装（コミット `4e3505a`）から書き起こした一覧。すべての仕組みは**もう動いている**ので、Status は
> 「Implemented」が基本。設計書があるかどうかを Design Doc 列で示す。名前に（推測）とあるものは、コードに
> まとまった単位がなく、こちらで区切ったもの。

---

## Overview

しずくバーストは、1 つのコア規則（しずく連鎖）の上に、面データ・★・進行・説明・画面・音が乗った小さなゲーム。
遊びの面白さはほぼコア規則と面の並び（難易度曲線）で決まり、残りはそれを**伝える**ための仕組み。
今いちばん手が薄いのは「伝える」側（導入・説明・★の見せ方）で、設計書もまだない。

---

## Systems Enumeration

| # | System Name | Category | Priority | Status | Design Doc | Depends On |
|---|-------------|----------|----------|--------|------------|------------|
| 1 | しずく連鎖（コア規則。タップ・はじけ・しずく・石・鏡・大きい泡・クリア） | Gameplay | MVP | Implemented | design/gdd/drop-chain.md | — |
| 2 | 面データと検証（levels.json・solver・optimal・audit・面づくりスクリプト） | Core | MVP | Implemented | design/difficulty-curve.md（並びと難しさのみ） | 1 |
| 3 | 最短と★（starsFor・記録） | Progression | MVP | Implemented | design/gdd/drop-chain.md §3.6・§4 | 1, 2 |
| 4 | 戻す・やり直し | Gameplay | MVP | Implemented | design/gdd/drop-chain.md §3.7 | 1 |
| 5 | ヒント（Worker で最短の 1 手目） | Meta | Vertical Slice | Implemented | design/gdd/drop-chain.md §3.7 | 1, 2 |
| 6 | ステージ進行・解放（前の面クリアで次が開く・続きから） | Progression | MVP | Implemented | — | 3, 9 |
| 7 | 導入と説明（1-1 の脈打ち・要素紹介の 1 行・遊び方シート）（推測） | Meta | Vertical Slice | Implemented（薄い） | — | 1, 2, 9 |
| 8 | ゲーム画面の表示（ヘッダー・タップ/最短/あわ の表示・泡の点・大きい泡の数字） | UI | MVP | Implemented | — | 1, 3 |
| 9 | 保存（localStorage・見た印・効果音設定） | Persistence | MVP | Implemented | — | — |
| 10 | ホーム（ロゴ・始める/続きから・ステージを選ぶ・★合計） | UI | MVP | Implemented | — | 3, 6 |
| 11 | ステージ選択（shared-ui のポップアップ。ここでは直せない） | UI | MVP | Implemented | — | 6（shared-ui リポジトリ） |
| 12 | クリアカード（クリア!・★・タップ数・次へ/もう一度/ステージせんたく） | UI | MVP | Implemented | — | 3 |
| 13 | 連鎖アニメーションと手ざわり（80 ms/ティック・はじけ・揺れ・入力の先送り）（推測） | UI | Vertical Slice | Implemented | — | 1 |
| 14 | 効果音（WebAudio 合成。?mute） | Audio | Vertical Slice | Implemented | — | 13 |
| 15 | 設定（効果音の入切） | Persistence | Alpha | Implemented | — | 9, 14 |
| 16 | テスト用メニュー（全開放・記録消去） | Meta | Alpha | Implemented | — | 9 |

---

## Dependency Map

### Foundation Layer
1. しずく連鎖 — すべての面・★・ヒント・アニメーションがこの結果を読む。
2. 保存 — 進行と見た印の土台。

### Core Layer
1. 面データと検証 — depends on: しずく連鎖
2. 最短と★ — depends on: しずく連鎖, 面データ
3. 戻す・やり直し — depends on: しずく連鎖

### Feature Layer
1. ステージ進行・解放 — depends on: 最短と★, 保存
2. ヒント — depends on: しずく連鎖, 面データ（ソルバー）
3. 導入と説明 — depends on: しずく連鎖, 面データ, 保存

### Presentation Layer
1. ゲーム画面の表示 / クリアカード / ホーム / ステージ選択 — depends on: 上のすべて
2. 連鎖アニメーション・効果音 — depends on: しずく連鎖

### Polish Layer
1. 設定・テスト用メニュー

---

## Recommended Design Order（これから書く設計書）

| Order | System | Priority | Layer | Agent(s) | Est. Effort |
|-------|--------|----------|-------|----------|-------------|
| 1 | 導入と説明（1-1〜1-3・要素の初出面・遊び方） | Vertical Slice | Feature | game-designer, ux-designer | M |
| 2 | ゲーム画面の表示（★3 の目標の見せ方・大きい泡の表示） | MVP | Presentation | ux-designer | S |
| 3 | クリアカード（★<3 のときの次の一歩） | MVP | Presentation | ux-designer | S |
| 4 | ステージ進行（ワールド名の見せ方。ステージ選択の★は shared-ui と作者の判断待ち） | MVP | Feature | game-designer, ux-designer | S |
| 5 | 終盤の面（ワールド 7 と要素の組み合わせ） | Alpha | Core | level-designer | M |

---

## Circular Dependencies

- None found.

---

## High-Risk Systems

| System | Risk Type | Risk Description | Mitigation |
|--------|-----------|-----------------|------------|
| 導入と説明 | Design | 「ためる」と「★＝最短」が伝わらず、★3 を目指す動機が生まれない | 1-1〜1-3 と要素の初出面に絞って見せ方で教える（`design/difficulty-curve.md`） |
| ステージ選択 | Scope | shared-ui の生成物で、作者が「★は使わない」と決めている（2026-12-05 のコメント） | ★を出すかは作者の判断。ここでは直さない |
| しずく連鎖 | Design（変更禁止） | コア規則は作者に聞かずに変えない | 提案はすべて規則の外側に限る |

---

## Progress Tracker

| Metric | Count |
|--------|-------|
| Total systems identified | 16 |
| Design docs started | 2（drop-chain.md、difficulty-curve.md） |
| Design docs reviewed | 1（drop-chain.md — design-review-2026-12-13.md） |
| Design docs approved | 0 |
| MVP systems designed | 3 / 10（1・3・4 を drop-chain.md でカバー） |
| Vertical Slice systems designed | 1 / 4（ヒント） |

---

## Next Steps
- [ ] 作者にこの一覧を見てもらう
- [ ] 導入と説明の設計書を書く（`/design-system onboarding` 相当）
- [ ] `/design-review` を導入と説明の設計書にかける
