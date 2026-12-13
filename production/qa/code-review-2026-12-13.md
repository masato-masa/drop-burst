# コードレビュー: しずくバースト（src/ 全体 + scripts/audit.ts・deploy-pages.mjs）

- 日付: 2026-12-13
- 担当: lead-programmer（テストの観点は qa-lead を兼ねる）
- 手順: `.claude/skills/code-review/SKILL.md` を手で実施（rigor: standard / automation: autonomous → 質問せず記録して進めた）
- 対象: `src/engine.ts` `src/solver.ts` `src/optimal.ts` `src/hint.worker.ts` `src/levels.ts` `src/main.ts` `src/ui/*.ts` `src/ui/screens/*.ts` `scripts/audit.ts` `scripts/deploy-pages.mjs`
- 対象外: `src/ui/shared/` `src/styles/shared/`（shared-ui の生成物。読むだけにした）
- ソースは一切変更していない。この Markdown だけを書いた。

## 入力の有無

| 入力 | 状態 |
|---|---|
| 対象ソース | FOUND |
| CLAUDE.md（ゲームの決まり） | FOUND |
| project.yaml（engine: Web 7.0.0 / TypeScript、specialists はすべて lead-programmer） | FOUND |
| ストーリーファイル | ABSENT（指定なし）→ ストーリー基準の Testability は N/A |
| ADR | ABSENT（`docs/architecture/` は `tr-registry.yaml` だけ。ソース・コミットにも ADR 参照なし） |
| 自動テスト（`tests/`） | ABSENT（`tests/` ディレクトリが無い。`npm test` は面の監査だけ） |
| node_modules | ABSENT（インストール禁止のため、型チェックは不足パッケージ分のノイズを分けて判断） |

## 実行した確認

### 型チェック（`tsc --noEmit -p tsconfig.json`、グローバル TypeScript 6.0.2）

- そのまま実行すると `error TS2688: Cannot find type definition file for 'node'` の 1 件で止まる（exit 2）。
  これは `@types/node` が入っていないためのノイズ。
- `types: []` と `*.webp` の宣言だけを足した一時 tsconfig（リポジトリ外の /tmp）で全体を見直した結果、
  出たのは次だけで、**すべて未インストールのパッケージ由来**:
  - `scripts/*.ts` の `process` / `node:fs`（@types/node が無い）
  - `src/main.ts` の `*.css` の副作用 import（vite/client の型が無い。TS 6 で新しく出る TS2882）
- **本物の型エラーは 0 件。**
- 補足: package.json は `typescript ^5.9`、ここで使ったのは 6.0.2。`npm run build` は package 側の 5.9 で走る。

### 面の監査（`node --experimental-strip-types scripts/audit.ts`）

- パッケージなしで動いた。**36 面中 NG 0（158ms）**。全面で「解ける・par が最少手数と一致・最短の手の集合が 1 通り・5×6・再生でクリア」。
- 追加で（/tmp のスクリプトで）ヒントと同じ条件 `solve(盤, 10, 400_000)` を全 36 面の初期盤で回した:
  par は全面で一致、最悪でも 6.5ms・165 状態（3-2）。ヒント用ソルバーが重くなる心配は今の面ではほぼ無い。
- 鏡の輪の確認: 3×3 の輪（`/3\` `...` `\./`）で、輪に入ったしずくは **41 ティック**（41 マス）進んで消えた。

## Engine Specialist Findings: NOT ASSESSED（別コンテキストの helper は起動できず）

この実行環境にはサブエージェントを起動する道具が無いため、スキルが求める「書いた人と別コンテキストの
lead-programmer helper」は起動していない。Web / DOM 面の確認は下記のとおり自分で行い、各指摘はすべて
コードを読んで入力と状態を追って確かめた（VERIFIED）もの。検証できなかったものは UNVERIFIED と明記した。

## Testability: N/A — ストーリー指定なし（参考として qa-lead 所見を下に記載）

## ADR Compliance: NO ADRS FOUND

## Standards Compliance: 3/6

- [x] 公開 API の doc comment: engine / solver / levels / storage はおおむねあり。`renderGame` `renderHome` `renderSelect` `Progress` の各メソッド、`Router` の各メソッドは無い（軽微）。
- [ ] 1 関数 40 行以内: `renderGame`（game.ts:17–342、約 325 行）が大きく超える。`animate`（:141–204）も 60 行強。
- [ ] 依存の注入: `sfx`（モジュール単位のシングルトン）、`seen/markSeen/settings`（localStorage 直読み）、`ALL_LEVELS` を `Progress` が直接参照。
- [x] 設定値はデータから: 面は levels.json。`TICK` `CAP` などの定数は名前付き。
- [ ] インターフェースで公開: ゲーム画面の状態（board / history / taps）がクロージャに閉じていて外から触れない。
- [x] 循環依存なし。

## Architecture: MINOR ISSUES

- 規則（engine.ts）は DOM を import しない純関数で、UI と分かれているのは良い。
- 一方でゲーム画面の「状態遷移（タップ・戻す・やり直し・クリア判定・記録）」と「表示・アニメ・音」が
  `renderGame` 1 つのクロージャに混ざっている。下の重大バグ（#1）はこの混在から起きている。
  `GameSession`（board / history / taps / tap() / undo() / reset() / isClear()）を純粋なクラスに切り出すと、
  テストもできてタイマー競合も起きにくくなる。

## SOLID: ISSUES FOUND（軽微）

- SRP: `renderGame` がマークアップ生成・入力・アニメ・ヒント Worker・保存の 5 役。
- DIP: `Progress` が `ALL_LEVELS` と localStorage に直接依存（テスト時に差し替えられない）。

## Game-Specific Concerns（プレイヤーが当たる不具合を中心に）

### [重大] 1. 最後の一手のアニメ中に「やり直し」「戻す」を押すと、解いていないのにクリア扱いで記録される — VERIFIED

- 場所: `src/ui/screens/game.ts:245–247`（reset）、`:259–262`（undo）、`:146–155`（end）、`:206–209`（afterTap）
- 流れ: 盤が空になる最後のタップ → しずくが飛んでいる間に「やり直し」 →
  `reset()` はまず `clearTimeout(winTimer)`（この時点ではまだ何も入っていない）→ 次に `finish()` →
  `end()` → `onDone` = `afterTap()` → この瞬間の `board` はまだ「解けた盤」なので `isClear` が true →
  `winTimer = setTimeout(showClear, 420)` が**新しく**セットされる → その後 `board = init`、`taps = 0`。
  420ms 後に `showClear()` が走り、**初期盤のまま「クリア!」が出て `record(id, 3, 0)`** が保存される
  （★3・最少 0 タップで記録が永久に固定され、次の面も開く）。
- 「戻す」（ボタンでも `z` / Backspace でも）でも同じ。`taps - 1` 手で★3 が付くことがある。
- 鏡の輪があると最後のアニメは 3 秒以上続くので、実際に当たりやすい。
- 最小の直し: reset / undo で `if (animating) finish?.();` を **`clearTimeout(winTimer)` より前**に移す。
  念のため `showClear()` の先頭にも `if (!isClear(board)) return;` を足す（二重の守り）。
  破棄時（:331–336）も同じ順にしておくと、余計なタイマーが残らない。

### [中] 2. 星の効果音のタイマーが止まらない — VERIFIED

- 場所: game.ts:219。`showClear` の `setTimeout(() => sfx.star(i))` を記録していないので、
  「もう一度」「次へ」をすぐ押しても前の星の音が鳴る。画面を出たあとにも鳴る。
- 直し: タイマー ID を配列に入れ、reset と cleanup で clear する。

### [中] 3. 右クリック・中クリック・2 本目の指でもタップになる — VERIFIED（挙動）

- 場所: game.ts:305–310。`pointerdown` をボタンや `isPrimary` で絞っていない。
  PC の右クリックで泡が 1 つぶ増えて手数を使う。2 本指で触ると 2 タップ同時に入る。
- 直し: 先頭に `if (ev.button !== 0 || !ev.isPrimary) return;`。
- なお pointerdown と click の二重発火は**起きない**ことを確認した（click 側の分岐に `.cell` が無い。
  `.drops` `.toast` `.cell.hint::after` は `pointer-events: none`、盤は `touch-action: none`）。

### [中] 4. ヒント Worker の取りこぼし（エラー時に「考えています…」のまま）— VERIFIED（コード上）

- 場所: game.ts:289–301。`worker.onerror` が無いので、Worker の読み込み失敗・メモリ不足で落ちたときに返事が来ず、
  何度押しても反応しない（落ちた Worker を作り直さない）。
- 古い返事は `reqId` で正しく捨てている（`clearHint` が毎回 `reqId++`）。
- 直し: `onerror` で `worker.terminate(); worker = null;` とし、トーストで知らせる。
  前の依頼が返事待ちのまま次を頼むときも terminate → 作り直しにすると、待ち行列が伸びない。
- 補足: `solve` の `stateCap` は 1 段（深さ）を全部広げてから判定するので、最悪は上限の数十倍まで膨らみうる
  （solver.ts:185）。今の面では最悪 165 状態なので実害は無い。

### [低] 5. シート（遊び方・設定・テスト用）が画面遷移で残る — VERIFIED

- 場所: `src/ui/sheets.ts:5–23`。`openSheet` は body に足すだけで、画面の cleanup に渡していない。
  シートを開いたままブラウザの「戻る」をすると、次の画面の上にシートが残る。
  シートが開いている間も game.ts:326 の Backspace / z で裏の盤が「戻す」される。
- 直し: `openSheet` が `close` を返し、画面側の cleanup で呼ぶ。キー入力はシートが開いている間は無視する。

### [低] 6. 鏡の輪のしずくは 41 マス進む（規則の文は「40 マス」）— VERIFIED

- 場所: engine.ts:93（`life: 40`）と :117 / :124（`life > 0` で継続、`life - 1`）。最初の 1 歩で life を減らさないので 41 歩。
- 実害: 輪に入ったしずくは結果に影響しない（可逆な動きなので輪の中で泡に当たることは無い）。差はアニメが 80ms 長いだけ。
- 規則（コア規則）に当たるので**直さずに作者確認**。コメントを「41」に直すか、`life: 39` にするかを決めてもらう（後者なら `npm test` で再確認）。
- 関連（手ざわり）: 盤が空になったあとも輪のしずくが 3 秒ほど飛び続け、クリア表示が待たされる。泡が 0 になったらアニメを切り上げる案あり。

### [低] 7. ロック中の面を URL で直接遊べる — VERIFIED

- 場所: game.ts:17–22。`#/play/7-4` で `isUnlocked` を見ずに開く。記録も付く。意図的なら問題なし。

### [低] 8. 保存の逃がし先（mem）が読みで使われないことがある — VERIFIED（コード上）

- 場所: `src/ui/storage.ts:8–15`。`setItem` だけが例外を投げる環境（古い Safari のプライベート）では、
  書き込みは mem へ行くのに読みは localStorage から null を返すので、`seen()` の初回説明が毎回出る・効果音設定が戻る。
  進行度は `Progress` が自分のメモリに持つので、そのセッション中は失われない。
- 直し: `get` で `localStorage` が null を返したら `mem.get(k)` も見る。

### [低] 9. iOS で最初のタップの音が鳴らないかもしれない — UNVERIFIED（実機未確認）

- 場所: `src/ui/sfx.ts:15–35`。AudioContext を初めて作るのが盤の `pointerdown` の中。仕様上、タッチの pointerdown は
  ユーザー操作の扱い（transient activation）にならないので、iOS Safari では `resume()` が効かない可能性がある。
- 直すなら: ホームの「始める」の click で一度 `audio()` を呼んでおく。

### CLAUDE.md の決まりとの食い違い（作者判断）

- `src/ui/sfx.ts:1` は「効果音は WebAudio で合成する（音声ファイルを持たない）」。CLAUDE.md の
  「素材はコードで描かない・合成しない。効果音・BGM も生成した音源を使う」に反する。
  ただし同じ決まりに「今ある絵と音はなるべくそのまま使う」ともあるので、差し替えるかは作者に確認。
  （直前のコミット ec872ba の題に「効果音を録音に差し替え」とあるが、このリポジトリの sfx.ts は合成のまま。）

### 問題なしと確かめたもの

- アニメ中の連打: `doTap` が `finish()` で前のアニメを最後まで進めてから次のタップを処理する。history と taps は 1 タップ 1 件で一致。
- 戻すの手数: `taps--` で戻した手は数えない（設計どおり）。`starsFor` は par 以内 ★3、+1 で ★2、それ以上 ★1 で正しい。
- `Progress.record` は★の最大・手数の最小をそれぞれ保持。`isUnlocked` は直前の面のクリアで開く。
- 同じティックに着いたしずくは全部足してから判定（engine.ts:128–130）。普通の泡が 1 ティックで受けるのは最大 4 つぶ
  （上下左右から 1 つずつ）なので、`capOf` が値で大小を見分けても普通の泡が 10 以上になって「大きい泡」と誤判定されることは無い。
- UI スレッドでの重い計算は無い（ソルバーは Worker、`optimalSets` は監査スクリプトのみ）。
- 画面遷移の cleanup: ゲーム画面はリスナー 3 つを外し、Worker を terminate、タイマーを止めている。

## scripts の所見

- `scripts/audit.ts`: 良い。追加するなら「ヒントの条件（maxDepth 10・stateCap 40 万）で各面が解ける」も確かめると安心。
- `scripts/deploy-pages.mjs`:
  - 作業ツリーが汚れていても `HEAD` の短い SHA を付けて公開する（:63）。公開物と SHA がずれることがある。`git status --porcelain` が空でなければ警告を出すとよい。
  - push 失敗時に `.gh-pages` の worktree が残る（try/finally なし）。次回の実行で掃除されるので実害は小さい。

## qa-lead 所見（テスト）

- 自動テストは面の監査だけで、`tests/` が無い。
- すぐ書けて効果が大きいもの（engine は純関数なのでそのまま書ける）:
  1. engine: 同時着弾の合算、石で消える、鏡の向き（`/` `\` × 4 方向）、大きい泡は 8 つぶ、輪の寿命（今は 41 ティック）。
  2. `starsFor` の境界（par、par+1、par+2）。
  3. `Progress`: 保存先を注入できるようにして、record の最大/最小保持と isUnlocked。
  4. **#1 の回帰テスト**: ゲームの状態を `GameSession` に切り出せば「最後の一手 → アニメ中に reset → クリアにならない」を単体で書ける。
     切り出さない場合は Playwright で `?slow=6` を付けて最後の一手の直後にやり直しを押す手動手順を残す。

## Positive Observations

- 規則が engine.ts の冒頭に日本語で明記され、コードと監査スクリプトが同じ関数を使っている。
- 面の監査が「par = 最少手数」「最短の手の集合が 1 通り」まで見ていて、面の品質が機械的に保証されている。
- ヒントを Worker に出し、古い返事を ID で捨てている。
- 保存は localStorage が使えなくても落ちない作り。破棄処理もほぼ揃っている。

## Required Changes

1. #1（reset / undo とクリア判定の競合）— 進行度が壊れる。

## Suggestions

#2〜#5、#7〜#9、deploy の警告、テストの追加。#6 と効果音の件は作者確認。

## Verdict: CHANGES REQUIRED

（別コンテキストの engine helper を起動できなかったため、その部分は NOT ASSESSED。CHANGES REQUIRED が優先する。）
