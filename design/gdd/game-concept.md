# Game Concept: しずくバースト（drop-burst）

> **Reverse-documented from implementation** — `/reverse-document design src` で `src/` から
> 2026-12-13、コミット `4e3505a` の時点で書き起こした。
> この文書はコードが**していること**を記録したもの。`（推測）` や `INTENT UNKNOWN` と書いた所は推測で、
> 作者にはまだ確かめていない。文書とコードが食い違うときに、文書の側を正しいと決めつけないこと。

*Created: 2026-12-13*
*Status: Draft（作者の確認待ち）*

---

## Elevator Pitch

> 泡をタップして水を足し、4 つぶではじけた泡のしずくで次々に連鎖させて、**いちばん少ないタップ**で盤を空にするパズル。

10 秒テスト: 1-1 は泡が脈打つので、押せば 1 タップで盤じゅうがはじけて終わる。ここまでは文字なしで伝わる。
ただし「少ないタップほど★が多い」はクリアカードを見るまで分からない（推測ではなく実装からの事実）。

---

## Core Identity

| Aspect | Detail |
| ---- | ---- |
| **Genre** | 最少手数の連鎖パズル（1 画面・ターン制・運なし） |
| **Platform** | ブラウザ（スマホ縦持ち優先）。GitHub Pages で公開。PWA の manifest あり |
| **Target Audience** | 下の「Target Player Profile」（推測） |
| **Player Count** | 1 人 |
| **Session Length** | 1 面 20 秒〜2 分（推測）。全 36 面で 30〜60 分（推測） |
| **Monetization** | なし |
| **Estimated Scope** | 小（すでに遊べる完成品。磨き込みの段階） |
| **Comparable Titles** | 「Splash Back」系・「Bubble Blast」系の、はじけて 4 方向に飛ぶ連鎖パズル（記憶による。売上などは調べていない） |

---

## Core Fantasy

ためにためた泡を最後の 1 タップではじけさせ、しずくが盤じゅうを駆けて全部が一気に消える ——
その 1 手を**自分で読みきった**という気持ち（推測）。

## Unique Hook

「連鎖パズル、**しかも**全面に“これ以上は縮められない最短手数”があり、その解は手の組み合わせとして 1 通りしかない」。
面はすべて機械で検証され（`scripts/audit.ts`）、最短の解き方がただ 1 つに決まる。
石・鏡・大きい泡は「しずくの進み方」だけを変える要素なので、規則は増えても読み方は 1 つのまま。

---

## Player Experience Analysis (MDA Framework)

### Target Aesthetics

| Aesthetic | Priority | How We Deliver It |
| ---- | ---- | ---- |
| **Challenge** | 1 | 面ごとの最短（par）と★。最短の手の集合は 1 通り |
| **Sensation** | 2 | しずくが 80 ms ごとに 1 マス進む連鎖の見た目と、ぽた・ぱちんの音。最後の 1 手で全部はじける面が多い（36 面中 19 面） |
| **Discovery** | 3 | ワールド 5〜7 で石・鏡・大きい泡が順に出てくる |
| **Submission** | 4 | 時間制限なし・失敗なし・戻す無制限 |
| Fantasy / Narrative / Fellowship / Expression | N/A | 物語・対戦・作る要素はない |

### Key Dynamics（出てきてほしい遊び方・推測）
- 押す前に「この泡がはじけたら、しずくはどこへ行くか」を目で追う。
- すぐはじけない泡をわざと押して**ためておき**、最後に引き金の 1 手を押す。
- ★2 で終わった面に戻って、最短を探し直す。

### Core Mechanics
1. しずく連鎖（`design/gdd/drop-chain.md`）— タップで 1 つぶ、4 つぶではじけて 4 方向へしずく。
2. 盤の要素 — 石（止める）、鏡（90 度曲げる）、大きい泡（8 つぶではじける）。
3. 最短と★ — par 以内で★3、+1 で★2、それ以上は★1。
4. 戻す・やり直し・ヒント — 何度でも試せる。

---

## Player Motivation Profile

| Need | How This Game Satisfies It | Strength |
| ---- | ---- | ---- |
| **Autonomy** | どの泡から押すか、何回ためるかは自由。ただし最短の解は 1 通り | Supporting |
| **Competence** | 最短ぴったりで★3。連鎖が予想どおりに走る | Core |
| **Relatedness** | なし | Minimal |

- [x] **Achievers** — ★の合計（ホームに「★ N / 108」）。
- [x] **Explorers** — 新しい要素としずくの動きの組み合わせを試す。
- [ ] Socializers / Competitors — 対象外。

### Flow State Design
- **Onboarding curve**: 1-1 は泡を脈打たせるだけで文字なし。要素は初めての面で 1 行だけ紹介。遊び方は 1 文。
  → 詳しくは `design/difficulty-curve.md`。「ためる」操作と★の決まりは、どこでも説明されていない。
- **Difficulty scaling**: 最短が 1 → 5 まで上がる（3-4 で 5 に届き、以降は 5 が上限）。
- **Feedback clarity**: 1 手ごとに連鎖が目で追える。手数は「タップ N　最短 par」で常に見える。
- **Recovery from failure**: 失敗はない。戻す・やり直しは一瞬。

---

## Core Loop

### Moment-to-Moment (30 seconds)
泡を見る → しずくの行き先を想像する → 押す（ためる／はじけさせる）→ 連鎖を見る → 必要なら戻す。

### Short-Term (5-15 minutes)
1 面を解く → クリアカードで★とタップ数を見る → 次へ。★が足りなければもう一度。1 ワールドは 4〜6 面。

### Session-Level
ホームの「続きから」で最初の未クリア面へ。数面から 1 ワールド遊んで閉じる（推測）。

### Long-Term Progression
36 面を順に解放（前の面をクリアで次が開く）。★ 108 個集め。それ以上の長期要素はない。

### Retention Hooks
- **Curiosity**: 次のワールドの新しい要素（ただし今はワールド名が画面に出ないので、予告にならない）。
- **Mastery**: ★2 の面を★3 にする。
- **Investment / Social**: なし。

---

## Game Pillars（実装から推測。作者の確認待ち）

### Pillar 1: 一手で、ぜんぶはじける
最後の 1 タップで連鎖が盤を走りきる気持ちよさを、どの面でも味わえるようにする。
*Design test*: 「途中で少しずつ消す面」と「最後に一気に消える面」で迷ったら、一気に消えるほうを選ぶ。

### Pillar 2: 最短はひとつ、読めば届く
どの面にも検証済みの最短があり、運も反射神経もいらない。考えればたどり着ける。
*Design test*: 運の要素やタイミング操作を足す案は採らない。最短の解が 2 通り以上になる面は直す。

### Pillar 3: 説明は少なく、試すのは自由
文字で教えるより、盤と動きで分からせる。間違えても戻すで何度でも試せる。
*Design test*: 説明文を足すか、面と見せ方で教えるかで迷ったら、見せ方を選ぶ。ただし、見せ方で伝わらないことは短い言葉で補う。

### Anti-Pillars（このゲームではないもの）
- **NOT 時間制限・アクション**: 読みの手ごたえが消える。
- **NOT ゲームオーバー**: 気楽に試せる良さが消える。★だけが評価。
- **NOT ランダム**: 最短がひとつに決まらなくなる。
- **NOT 課金・広告**: 今の公開形（ゲーム棚の 1 本）と合わない（推測）。

---

## Inspiration and References

| Reference | What We Take From It | What We Do Differently | Why It Matters |
| ---- | ---- | ---- | ---- |
| Splash Back 系（記憶による） | 4 つぶではじけて 4 方向へ飛ぶ | 手数の上限ではなく「最短」を★で評価。面は全部機械で検証 | 仕組みが古くから通じることの裏付け（未調査） |
| にゃんどく（作者の別作品） | 共通 UI（ステージ選択のポップアップ・設定・トークン） | 遊びの中身は別 | 作者の「ゲーム棚」で手ざわりをそろえる |

---

## Target Player Profile（推測）

| Attribute | Detail |
| ---- | ---- |
| **Age range** | 子どもから大人まで（ひらがな多めの文言から推測） |
| **Gaming experience** | カジュアル |
| **Time availability** | すき間時間に数面 |
| **Platform preference** | スマホのブラウザ |
| **What they're looking for** | すぐ遊べて、少し考えさせる 1 画面パズル |
| **What would turn them away** | 何をすればいいか分からない、★の理由が分からない |

---

## Technical Considerations

| Consideration | Assessment |
| ---- | ---- |
| **Engine** | Web（Vite + TypeScript、DOM/CSS。canvas は使わない） |
| **Key Technical Challenges** | ヒント用ソルバーを Worker で回して画面を止めない（済） |
| **Art Style** | 生成画像（ChatGPT 製 webp）の泡・しずく・盤。石と鏡は今は CSS 描画 |
| **Audio Needs** | 効果音のみ（今は WebAudio 合成。CLAUDE.md の「生成した音源を使う」と食い違う） |
| **Networking** | なし |
| **Content Volume** | 7 ワールド 36 面、5×6 固定 |

---

## Risks and Open Questions

### Design Risks
- ★の決まり（最短＝★3）がクリアカードまで分からず、「クリアした＝勝った」と受け取られて★3 を目指す動機が生まれない。
- 最短に必須の「ためる」操作が 1-3 から要るのに、どこにも説明がない。
- 終盤（ワールド 7）の 4 面はどれも「1 つのマスを繰り返し押す」解で、最後の面が山場にならない（`design/difficulty-curve.md`）。
- 要素を組み合わせる面がない。最短 5 に 16 面目で届いたあと、難しさがそれ以上上がらない。

### Technical / Scope Risks
- 共通 UI（ステージ選択）は shared-ui の生成物で、ここでは直せない。★をステージ選択に出すには shared-ui 側の変更と作者の判断が要る。

### Open Questions（INTENT UNKNOWN）
- ★3 を本当の目標にするのか（`drop-chain.md` の Open Questions 1）。
- 面数・ワールド数を増やす予定はあるか。

---

## MVP Definition

**Core hypothesis**: 「1 手で全部はじける連鎖」と「最短を読む」組み合わせが、36 面遊び続けたくなるほど面白い。
→ すでに実装済み。いまの段階は「伝え方と手ざわりの磨き込み」。

---

## Next Steps
- [ ] 作者に Pillars と Open Questions を確かめる
- [ ] 導入・説明（onboarding）の設計書を書く（`systems-index.md` で最優先）
- [ ] `design/difficulty-curve.md` の提案のうち、面の差し替えを作者と相談する

### 判断ログ（autonomous）
- 作者への質問はせず、推測は `（推測）`・`INTENT UNKNOWN` と書いて進めた。比較タイトルは記憶によるもので調べていない。
