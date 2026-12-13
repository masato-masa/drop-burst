import { type Board, type TapResult, bubblesLeft, isClear, tap } from '../../engine.ts';
import bubbleIcon from '../../assets/bubble1.webp';
import { boardOf, getLevel, nextLevelId, starsFor, ALL_LEVELS, WORLDS } from '../../levels.ts';
import { solve } from '../../solver.ts';
import { iconBack, iconGear, iconHelp, iconHint, iconReset, iconUndo } from '../icons.ts';
import { type Kind, isSheetOpen, openHelpSheet, openIntroSheet, openSettingsSheet } from '../sheets.ts';
import { sfx } from '../sfx.ts';
import { markSeen, seen, settings } from '../storage.ts';
import type { Deps } from '../types.ts';

/** 画面の見出し用: 全ステージを通した番号（1 始まり） */
export const stageNo = (id: string): number => ALL_LEVELS.findIndex((l) => l.id === id) + 1;
const worldOf = (id: string): string => WORLDS.find((w) => w.levels.some((l) => l.id === id))?.name ?? '';
// しずくが 1 マス進む時間（ms）。設定の「しずくを ゆっくり」で約 2 倍。確認用に ?slow=6 でもっとゆっくりにできる。
const tickMs = (): number => {
  const q = Number(new URLSearchParams(location.search).get('slow')) || 0;
  return 80 * Math.max(1, q || (settings.slow() ? 2.2 : 1));
};

const pips = (): string => '<i class="p1"></i><i class="p2"></i><i class="p3"></i>';

export function renderGame(root: HTMLElement, levelId: string, deps: Deps): () => void {
  const def = getLevel(levelId);
  if (!def) {
    deps.go({ screen: 'home' });
    return () => {};
  }
  // まだ開いていない面を URL から直接開いたときは、ステージ選択へ（記録が飛び越えて付かないように）
  if (!deps.store.isUnlocked(def.id)) {
    deps.go({ screen: 'select' });
    return () => {};
  }
  const TICK = tickMs();
  const level = def;
  const init = boardOf(level);
  const { w, h } = init;
  let board: Board = init;
  let shown: number[] = init.cells.slice();
  const history: Board[] = [];
  let taps = 0;
  let animating = false;
  let finish: (() => void) | null = null;
  let winTimer = 0;
  let toastTimer = 0;
  let disposed = false;
  let starTimers: number[] = [];
  let closeSheet: (() => void) | null = null;
  const sheet = (close: () => void): void => {
    closeSheet?.();
    closeSheet = close;
  };

  let cells = '';
  for (let i = 0; i < w * h; i++) cells += `<div class="cell" role="button" data-i="${i}"><b class="bubble v0">${pips()}</b></div>`;
  const next = nextLevelId(level.id);

  root.innerHTML = `
    <div class="app app-game game-screen">
      <header class="header">
        <div class="header-row">
          <div class="header-left"><button class="icon-btn back-btn" type="button" aria-label="戻る">${iconBack()}</button></div>
          <h1 class="title"><span class="title-sub">${worldOf(level.id)}</span>ステージ ${stageNo(level.id)}</h1>
          <div class="header-actions">
            <button class="icon-btn help-btn" type="button" aria-label="遊び方">${iconHelp()}</button>
            <button class="icon-btn settings-btn" type="button" aria-label="設定">${iconGear()}</button>
          </div>
        </div>
        <div class="status-bar">
          <span class="stat stat-taps"><span class="stat-label">タップ</span><span class="stat-num taps">0</span><span class="stat-slash">/</span><span class="stat-num stat-total">${level.par}</span><span class="stat-stars" aria-hidden="true"></span></span>
          <span class="stat stat-left"><img class="stat-icon" src="${bubbleIcon}" alt="" draggable="false" /><span class="stat-label">あわ</span><span class="stat-num left">${bubblesLeft(init)}</span></span>
          <div class="toast" role="status" aria-live="polite" hidden></div>
        </div>
      </header>
      <main class="play">
        <div class="board-wrap">
          <div class="board" style="--cols:${w};--rows:${h}">${cells}<div class="drops"></div></div>
        </div>
        <footer class="footer">
          <button class="tool undo-btn" type="button" aria-label="戻す" disabled>${iconUndo()}</button>
          <button class="tool retry-btn" type="button" aria-label="やり直し">${iconReset()}</button>
          <button class="tool hint-btn" type="button" aria-label="ヒント">${iconHint()}</button>
        </footer>
      </main>
      <div class="overlay game-message" hidden>
        <div class="sheet message-card" role="dialog" aria-modal="true" aria-labelledby="clear-title">
          <p class="message-title" id="clear-title">${next ? 'クリア！' : '全ステージクリア！'}</p>
          <div class="stars" role="img"></div>
          <p class="message-moves"></p>
          <p class="message-next" hidden></p>
          <div class="message-buttons">
            ${next ? '<button class="sheet-btn next-btn" type="button">次へ</button>' : '<button class="sheet-btn home-btn-go" type="button">ホームへ</button>'}
            <button class="sheet-btn quiet again-btn" type="button">もう一度</button>
            <button class="sheet-link select-btn" type="button">ステージを選ぶ</button>
          </div>
        </div>
      </div>
    </div>`;

  const q = <T extends HTMLElement>(sel: string): T => root.querySelector<T>(sel)!;
  const boardEl = q('.board');
  const dropsEl = q('.drops');
  const toastEl = q('.toast');
  const tapsEl = q('.taps');
  const tapStat = q('.stat-taps');
  const starsLive = q('.stat-stars');
  const leftEl = q('.left');
  const undoBtn = q<HTMLButtonElement>('.undo-btn');
  const msg = q('.game-message');
  const cellEls = Array.from(boardEl.querySelectorAll<HTMLElement>('.cell'));
  const bubbleEls = cellEls.map((c) => c.querySelector<HTMLElement>('.bubble')!);
  /** タップの数と、いまのままなら取れる ★ を見せる（最短を超えた瞬間に ★ が 1 つ灰色になる） */
  const showTaps = (): void => {
    tapsEl.textContent = String(taps);
    const st = starsFor(taps, level.par);
    starsLive.innerHTML = [0, 1, 2].map((i) => `<span class="star${i < st ? ' on' : ''}">★</span>`).join('');
    tapStat.setAttribute('aria-label', `タップ ${taps} 回、最短 ${level.par} 回、いまなら ★${st}`);
  };
  showTaps();

  const setBubble = (i: number, v: number, bump = false): void => {
    const el = bubbleEls[i]!;
    el.className = v === -1 ? 'bubble vS' : v === -2 ? 'bubble vM1' : v === -3 ? 'bubble vM2' : v >= 10 ? 'bubble vL' : `bubble v${v}`;
    if (v >= 10) el.dataset.n = String(v - 10);
    // 読み上げ用の名前（列は A〜、行は 1〜）
    const name = `${String.fromCharCode(65 + (i % w))}${Math.floor(i / w) + 1}`;
    const what = v === -1 ? '石' : v < -1 ? 'かがみ' : v >= 10 ? `大きい泡 ${v - 10}つぶ` : v > 0 ? `泡 ${v}つぶ` : '空き';
    cellEls[i]!.setAttribute('aria-label', `${name} ${what}`);
    if (bump && v > 0) {
      void el.offsetWidth;
      el.classList.add('bump');
    }
  };
  const renderAll = (cs: number[]): void => {
    shown = cs.slice();
    for (let i = 0; i < cs.length; i++) setBubble(i, cs[i]!);
    const left = cs.filter((v) => v > 0).length;
    leftEl.textContent = String(left);
    leftEl.parentElement?.setAttribute('aria-label', `残りの泡 ${left}`);
  };
  renderAll(init.cells);

  const toast = (t: string, ms = 1800): void => {
    toastEl.textContent = t;
    toastEl.hidden = false;
    window.clearTimeout(toastTimer);
    if (ms > 0) toastTimer = window.setTimeout(() => (toastEl.hidden = true), ms);
  };

  // 最初の面は「★3 になる最初の 1 手」だけを脈打たせる（説明文なしで「押す」と分かり、そのまま最短で解ける）。
  // 1-3 は「ためる」（すぐはじけない泡を先に押す）が初めて要る面なので、初回だけ最初の 1 手を見せて 1 行添える。
  const teachSave = level.id === '1-3' && !seen('save');
  const firstCells = level.id === '1-1' || teachSave ? solve(init, level.par).firstMoves.slice(0, 1) : [];
  const markFirst = (on: boolean): void => firstCells.forEach((i) => cellEls[i]!.classList.toggle('hint', on));
  markFirst(true);
  if (teachSave) {
    markSeen('save');
    toast('すぐはじけない泡も押せる。水をためてから はじけさせよう', 6000);
  }

  // 新しいしかけは、初めて出る面で触る前に紹介する（読み返しは遊び方シートで）
  const kind: Kind | null =
    init.cells.some((v) => v === -1) && !seen('stone')
      ? 'stone'
      : init.cells.some((v) => v >= 10) && !seen('big')
        ? 'big'
        : init.cells.some((v) => v < -1) && !seen('mirror')
          ? 'mirror'
          : null;
  if (kind) {
    const k = kind;
    const kindCells = init.cells.flatMap((v, i) => ((k === 'stone' ? v === -1 : k === 'big' ? v >= 10 : v < -1) ? [i] : []));
    kindCells.forEach((i) => cellEls[i]!.classList.add('intro'));
    // 開いた瞬間に出すと画面の切り替えと重なるので、少し待つ
    window.setTimeout(() => {
      if (disposed) return;
      sheet(
        openIntroSheet(k, () => {
          markSeen(k);
          window.setTimeout(() => kindCells.forEach((i) => cellEls[i]?.classList.remove('intro')), 1800);
        }),
      );
    }, 250);
  }

  const cellSize = (): number => boardEl.getBoundingClientRect().width / w;
  const center = (i: number, cs: number): { x: number; y: number } => ({ x: ((i % w) + 0.5) * cs, y: (Math.floor(i / w) + 0.5) * cs });

  const popFx = (i: number): void => {
    const el = cellEls[i]!;
    el.classList.remove('burst');
    void el.offsetWidth;
    el.classList.add('burst');
    window.setTimeout(() => el.classList.remove('burst'), 260);
  };

  /** 1 回のタップの結果を、しずくの飛ぶ様子つきで見せる。途中で次の操作が来たら finish() で最後まで飛ばす。 */
  function animate(res: TapResult, tapped: number, onDone: () => void): void {
    animating = true;
    const cs = cellSize();
    const timers: number[] = [];
    let ended = false;
    const end = (): void => {
      if (ended) return;
      ended = true;
      timers.forEach((t) => window.clearTimeout(t));
      dropsEl.replaceChildren();
      renderAll(res.board.cells);
      animating = false;
      finish = null;
      onDone();
    };
    finish = end;
    renderAll(res.first);
    if (res.popped) {
      popFx(tapped);
      sfx.pop(0);
    }
    let t = 0;
    res.ticks.forEach((tick, ti) => {
      timers.push(
        window.setTimeout(() => {
          if (ended) return;
          for (const f of tick.flights) {
            const a = center(f.from, cs);
            const to = f.to >= 0 ? center(f.to, cs) : { x: a.x + [0, 0, -1, 1][f.dir]! * cs, y: a.y + [-1, 1, 0, 0][f.dir]! * cs };
            const d = document.createElement('i');
            d.className = 'drop';
            dropsEl.appendChild(d);
            const rot = [0, 180, -90, 90][f.dir]!; // しずくの尖った先を飛ぶ向きへ
            d.animate([{ transform: `translate(${a.x}px, ${a.y}px) rotate(${rot}deg)` }, { transform: `translate(${to.x}px, ${to.y}px) rotate(${rot}deg)` }], { duration: TICK, easing: 'linear', fill: 'forwards' });
          }
        }, t),
      );
      t += TICK;
      timers.push(
        window.setTimeout(() => {
          if (ended) return;
          dropsEl.replaceChildren();
          for (const f of tick.flights) {
            if (f.hit >= 0) sfx.land();
            else if (f.hit === -2) sfx.plink();
            else if (f.hit === -3) sfx.bounce();
          }
          for (let i = 0; i < tick.cells.length; i++) {
            const v = tick.cells[i]!;
            if (tick.pops.includes(i)) {
              popFx(i);
              setBubble(i, 0);
              sfx.pop(ti + 1);
            } else if (v !== shown[i]) {
              setBubble(i, v, true);
            }
          }
          shown = tick.cells.slice();
          leftEl.textContent = String(shown.filter((x) => x > 0).length);
        }, t),
      );
    });
    timers.push(window.setTimeout(end, t + 40));
  }

  const afterTap = (): void => {
    if (!isClear(board)) return;
    window.clearTimeout(winTimer);
    winTimer = window.setTimeout(showClear, 420);
  };

  const clearStarTimers = (): void => {
    starTimers.forEach((t) => window.clearTimeout(t));
    starTimers = [];
  };

  function showClear(): void {
    // 戻す・やり直しと重なっても、解けていない盤でクリアにしない
    if (disposed || !isClear(board) || !msg.hidden) return;
    const stars = starsFor(taps, level.par);
    deps.store.record(level.id, stars, taps);
    sfx.clear();
    const starsEl = q('.stars');
    starsEl.innerHTML = [0, 1, 2].map((i) => `<span class="star${i < stars ? ' on' : ''}" style="--i:${i}">★</span>`).join('');
    starsEl.setAttribute('aria-label', `★ ${stars} / 3`);
    q('.message-moves').textContent = taps <= level.par ? `${taps} タップ — 最短！` : `${taps} タップ（最短 ${level.par}）`;
    const nx = q('.message-next');
    nx.hidden = stars === 3;
    nx.textContent = `あと ${taps - level.par} タップ少なく解くと ★3`;
    msg.hidden = false;
    msg.querySelector<HTMLElement>('.sheet-btn')?.focus({ preventScroll: true });
    clearStarTimers();
    for (let i = 0; i < stars; i++) starTimers.push(window.setTimeout(() => sfx.star(i), 260 + i * 320));
  }

  const doTap = (i: number): void => {
    if (!msg.hidden) return;
    if (animating) finish?.();
    const res = tap(board, i);
    if (!res) {
      sfx.nope();
      const c = cellEls[i]!;
      c.classList.remove('nope');
      void c.offsetWidth;
      c.classList.add('nope');
      return;
    }
    markFirst(false);
    history.push(board);
    board = res.board;
    taps++;
    showTaps();
    undoBtn.disabled = false;
    clearHint();
    if (!res.popped) sfx.add(res.first[i]!);
    animate(res, i, afterTap);
  };

  const reset = (): void => {
    // 飛んでいるしずくを先に最後まで飛ばしてから、クリアの予約を消す（逆だと、解けていない盤でクリアが出る）
    if (animating) finish?.();
    window.clearTimeout(winTimer);
    clearStarTimers();
    board = init;
    history.length = 0;
    taps = 0;
    showTaps();
    undoBtn.disabled = true;
    msg.hidden = true;
    clearHint();
    renderAll(init.cells);
    markFirst(true);
  };

  const undo = (): void => {
    if (!history.length || !msg.hidden) return;
    if (animating) finish?.();
    window.clearTimeout(winTimer);
    board = history.pop()!;
    taps--;
    showTaps();
    undoBtn.disabled = history.length === 0;
    sfx.undo();
    clearHint();
    renderAll(board.cells);
  };

  // ---- ヒント（ソルバーは Worker で動かす） ----
  let worker: Worker | null = null;
  let reqId = 0;
  let hintCell = -1;
  let hintTimer = 0;
  let waiting = false;
  function clearHint(): void {
    if (hintCell >= 0) cellEls[hintCell]?.classList.remove('hint');
    hintCell = -1;
    window.clearTimeout(hintTimer);
    reqId++; // 返事待ちを無効にする
    if (waiting) toastEl.hidden = true;
    waiting = false;
  }
  const killWorker = (): void => {
    worker?.terminate();
    worker = null;
  };
  const hint = (): void => {
    if (isClear(board) || !msg.hidden) return;
    if (animating) finish?.();
    clearHint();
    const id = ++reqId;
    waiting = true;
    toast('考えています…', 0); // 答えが来るまで出しておく
    worker ??= new Worker(new URL('../../hint.worker.ts', import.meta.url), { type: 'module' });
    worker.onerror = () => {
      killWorker();
      if (id !== reqId || disposed) return;
      waiting = false;
      toast('ヒントを出せませんでした。もう一度押してみてね', 3000);
    };
    worker.onmessage = (e: MessageEvent<{ id: number; par: number | null; first: number[] }>) => {
      if (e.data.id !== reqId || disposed) return;
      waiting = false;
      if (e.data.par === null || e.data.first.length === 0) {
        toast('ここからは難しそう。一つ戻してみよう', 4000);
        return;
      }
      hintCell = e.data.first[0]!;
      cellEls[hintCell]!.classList.add('hint');
      hintTimer = window.setTimeout(clearHint, 4000);
      // ここからだと ★3 に届かないときは、それも伝える（黙って届かない続きを示さない）
      if (taps + e.data.par > level.par) toast('ここからだと ★3 は届かない。最初からなら ★3 がねらえるよ', 4000);
      else toastEl.hidden = true;
    };
    worker.postMessage({ board, maxDepth: 10, id });
  };

  // ---- 入力（指を置いた瞬間に反応する） ----
  const onPointerDown = (ev: PointerEvent): void => {
    if (ev.button !== 0 || !ev.isPrimary) return; // 右クリック・2 本目の指は数えない
    const c = (ev.target as HTMLElement).closest<HTMLElement>('.cell');
    if (!c || !boardEl.contains(c)) return;
    ev.preventDefault();
    doTap(Number(c.dataset.i));
  };
  boardEl.addEventListener('pointerdown', onPointerDown);

  const onClick = (ev: Event): void => {
    const t = ev.target as HTMLElement;
    if (t.closest('.back-btn')) deps.go({ screen: 'select' });
    else if (t.closest('.help-btn')) sheet(openHelpSheet());
    else if (t.closest('.settings-btn')) sheet(openSettingsSheet());
    else if (t.closest('.undo-btn')) undo();
    else if (t.closest('.retry-btn')) reset();
    else if (t.closest('.hint-btn')) hint();
    else if (t.closest('.next-btn') && next) deps.go({ screen: 'play', levelId: next });
    else if (t.closest('.home-btn-go')) deps.go({ screen: 'home' });
    else if (t.closest('.again-btn')) reset();
    else if (t.closest('.select-btn')) deps.go({ screen: 'select' });
  };
  root.addEventListener('click', onClick);
  const onKey = (ev: KeyboardEvent): void => {
    if (isSheetOpen()) return;
    if (ev.key === 'z' || ev.key === 'Backspace') undo();
  };
  window.addEventListener('keydown', onKey);

  return () => {
    disposed = true;
    finish?.();
    window.clearTimeout(winTimer);
    window.clearTimeout(toastTimer);
    window.clearTimeout(hintTimer);
    clearStarTimers();
    closeSheet?.();
    killWorker();
    boardEl.removeEventListener('pointerdown', onPointerDown);
    root.removeEventListener('click', onClick);
    window.removeEventListener('keydown', onKey);
  };
}
