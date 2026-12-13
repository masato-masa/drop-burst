## Design Review: しずく連鎖（コア規則）— `design/gdd/drop-chain.md`

> `/design-review design/gdd/drop-chain.md` を 2026-12-13 に実施。
> **Review mode: lean**（rigor: standard から解決。専門エージェントは呼ばない単独の分析）
> **Workflow tier: standard**　**Automation: autonomous**（質問せず、判断は末尾に記録）
> 合わせて `design/gdd/game-concept.md`（柱の確認）と `design/difficulty-curve.md`（面データとの照合）を読んだ。

Specialists consulted: なし（lean のため）
Re-review: No — first review（freshness check: `RECEIPT: NONE`、対象・レジストリ・スキルとも NEW）

---

### Completeness: 6/6 sections present（standard で必須の 5 節＋Formulas）

`gdd-structure-check.sh` の結果: `PRESENT: Overview, Player Fantasy, Detailed Rules, Formulas, Edge Cases, Dependencies, Tuning Knobs, Acceptance Criteria`。
- 必須（standard）: Overview ✓ / Detailed Design ✓ / Edge Cases ✓ / Dependencies ✓ / Acceptance Criteria ✓
- Formulas: この仕組みは数の決まり（上限 4・8、★の境目）を持つので **必須** → ✓
- 参考（standard では必須でない）: Player Fantasy ✓、Tuning Knobs ✓

中身の確認（判定に効く節を読んだ）: どの節も見出しだけではなく、実装と照らせる中身がある。

---

### Dependency Graph

- ✓ `design/gdd/game-concept.md` — exists
- ✓ `design/difficulty-curve.md` — exists（`design/gdd/` の外。テンプレートの指定どおり）
- ✗ 導入と説明（onboarding）の設計書 — NOT FOUND（まだない。`systems-index.md` で次に書く 1 番）
- ✗ ゲーム画面の表示（HUD）の設計書 — NOT FOUND
- ✗ ステージ進行の設計書 — NOT FOUND

（3 つの ✗ はどれも `drop-chain.md` 自身が「まだない」と書いているもので、壊れた参照ではない。ただしこの GDD の Edge Cases にある
見せ方の問題は、これらの設計書が受け持つべきもの。）

### Registry Values

`design/registry/entities.yaml` は登録 0 件。レジストリとの照合はできない。
代わりに 3 文書の間で、面数（36）・ワールド数（7）・盤（5×6）・★の上限（108）・上限（4／8）・ティック（80 ms）・
par の範囲（1〜5）・「最後の 1 手で全部はじける面 19 面」を突き合わせた。**食い違いなし**。

---

### コア規則そのものの評価

規則は少なく、決定的で、読みやすい。**変える必要はない**（作者の指定どおり、変えるなら作者に聞く）。
- 同時着弾の足し算・あふれた水を捨てる・しずく同士はぶつからない、の 3 つが曖昧さなく決まっていて、最短がひとつに決まる前提を支えている。
- 「失敗がない」（どの盤も D タップ以内で必ず空になる）性質が、柱 3「試すのは自由」とよく合っている。
- 石は「邪魔」、鏡は「近道」として、どちらも面の中で実際に効いている（外すと最短が変わる — `difficulty-curve.md`）。

問題はすべて**規則の伝え方**の側にある。

---

### Required Before Implementation（磨き込みの実装に入る前に）

1. **★3（最短）を本当の目標として扱うかを作者に確かめる。** [game-designer]
   GDD の Open Questions 1。失敗がない以上、★が唯一の評価になる。ここが決まらないと、ゲーム画面の表示・クリアカード・
   ヒントの直し方が決まらない。（autonomous のため「目標として扱う」を仮定に置いて下の提案を書いたが、作者の確認が要る。）
2. **1-1 の脈打ちを、★3 になる泡（D3）だけにする。** [game-designer]
   今は 3 つ脈打ち、そのうち 2 つは★3 を逃す（E2 → ★1、E3 → ★2）。柱 3「説明は少なく」で文字の代わりに置いた案内が、
   最初の面で間違った答えを示している。規則には触れない（`game.ts` の `firstCells` の選び方だけ）。

### Recommended Revisions

1. **「ためる」を見せて教える。** 1-3 の初回で、最短の 1 手目（C5）を脈打たせ、短い 1 行を出す。33/36 面の最短に必要な操作なのに説明がない。[game-designer]
2. **★3 の目標を画面に出す。** 「タップ N　最短 par」に加え、par を超えた瞬間に表示の色を変え、戻すを軽く光らせる（「★3 はここまで」が分かる）。[game-designer]
3. **大きい泡の表示を「あと何つぶ」に。** 普通の泡は点で「満タンまであと何つぶ」が読めるのに、大きい泡は今の量の数字だけで上限 8 が見えない。[game-designer]
4. **ヒントの言い方。** 今の盤からの最短（par から逆算）が★3 に届かないときは「最初からなら★3 がねらえる」と伝え、やり直しへ誘う。[game-designer]
5. **要素の説明を見返せる場所に。** 遊び方シートを 1 文から、4 つぶ・しずくの進み方・同時着弾・★の決まり・出会った要素（石・鏡・大きい泡）を絵つきで並べるものに。[game-designer]
6. **自動テストを足す。** Acceptance Criteria の機能項目のうち、audit 以外はテストがない（`tests/` がない）。規則が「変えない」ものだからこそ、回帰テストで守る。[game-designer → qa]
7. **素材の決まりとの食い違いを担当に回す。** 石と鏡が CSS 描画、効果音が WebAudio 合成で、CLAUDE.md の「素材はコードで描かない・合成しない」と合わない。見た目・音の担当の判断。[game-designer]

### Specialist Disagreements

なし（lean のため専門エージェントを呼んでいない）。full で回すなら、ux-designer（表示）と level-designer（W7）の意見を取りたい。

### Nice-to-Have

1. しずくの寿命: `engine.ts` の冒頭コメントは「40 マス進んだら消える」だが、実装では 41 マス目で消える。今の面では起きないので、コメントの言い回しだけの話。
2. Player Fantasy は推測のまま。作者の言葉で 1 行あるとよい。
3. Tuning Knobs の「★2 の幅（par + 1）」は★の価値を左右するので、作者の確認があると安心。

### Senior Verdict

（lean のため creative-director は呼んでいない。以下は game-designer としての総括。）
コア規則は良くできていて、柱 1「一手で、ぜんぶはじける」・柱 2「最短はひとつ」をそのまま支えている。
弱いのは「その良さをプレイヤーに伝える層」で、とくに 1-1 の案内が★の決まりと矛盾している点は、最初の 1 分の体験を損ねる。
規則を変えずに、導入・表示・クリアカード・ヒントの言い方を直せば、同じ 36 面のままで手ごたえがはっきり上がる見込み。

### Scope Signal

Rough scope signal: **S**（規則の変更なし。表示と導入まわりの直しが中心。新しい ADR は不要）— producer should verify before sprint planning.
（W7 の面の差し替えを入れるなら、面づくりと `npm test` の検証が加わって M。）

### Verdict: NEEDS REVISION

- コア規則: そのまま承認できる（変更不要）。
- 文書として: Required の 1（作者の意図の確認）が残っているため NEEDS REVISION。
- Required の 2（1-1 の脈打ち）は設計上の欠陥で、規則に触れずに直せる。

---

### 判断ログ（autonomous）
- review mode は rigor から `lean` に解決。専門エージェントは呼ばずに進めた。
- Phase 5 の閉じの質問（直す／止める）は出さず、推奨の「次の段階で直す」を選んだことにして記録のみ。
- `design/gdd/reviews/drop-chain-review-log.md`（受領印）は今回作っていない。次に `/design-review` を回すときは freshness check が `RECEIPT: NONE` になる。
- 決まりで `production/session-logs/decision-log.md` に書く判断は、design/ 以外に書かない指示のためこの節に記した。
