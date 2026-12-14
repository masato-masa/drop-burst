// 遊びかた・しかけの紹介・設定・開発者メニュー。素の DOM で、開くときに作って body に足し、閉じるときに外す。
import { isBgmOn, isOn, setBgmOn, setOn, sfx } from './sfx.ts';
import { WORLDS } from '../levels.ts';
import { type Progress, seen, settings } from './storage.ts';

let openCount = 0;
/** シートが開いているか（開いているあいだは盤のキー操作を受けない） */
export const isSheetOpen = (): boolean => openCount > 0;

interface SheetOpts {
  /** 外側を押しても閉じない（しかけの紹介など、読んでほしいもの） */
  modal?: boolean;
  onClose?: () => void;
}

/** シートを開く。返り値の関数で閉じる（画面を離れるときに呼ぶ）。 */
function openSheet(body: string, wire?: (root: HTMLElement, close: () => void) => void, opts: SheetOpts = {}): () => void {
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${body}</div>`;
  document.body.appendChild(overlay);
  openCount++;
  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    openCount--;
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    opts.onClose?.();
  };
  const onKey = (ev: KeyboardEvent): void => {
    if (ev.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);
  overlay.addEventListener('click', (ev) => {
    const t = ev.target as HTMLElement;
    if ((t === overlay && !opts.modal) || t.closest('.sheet-close')) close();
  });
  wire?.(overlay, close);
  overlay.querySelector<HTMLElement>('.sheet-btn')?.focus({ preventScroll: true });
  return close;
}

const PIPS = '<i class="p1"></i><i class="p2"></i><i class="p3"></i>';
/** 見本の泡（ゲームの絵をそのまま小さく置く。新しい絵は描かない） */
const chip = (cls: string, n?: number, size: 'help' | 'intro' = 'help'): string =>
  `<span class="${size}-chip" aria-hidden="true"><b class="bubble ${cls}"${n !== undefined ? ` data-n="${n}"` : ''}>${PIPS}</b></span>`;

export type Kind = 'stone' | 'mirror' | 'big';
const KINDS: Record<Kind, { name: string; chip: (s: 'help' | 'intro') => string; help: string; intro: string }> = {
  stone: {
    name: '石',
    chip: (s) => chip('vS', undefined, s),
    help: 'しずくを止めます。石はタップできず、はじけません。',
    intro: '石は しずくを止めます。タップはできません。',
  },
  mirror: {
    name: 'かがみ',
    chip: (s) => chip('vM1', undefined, s),
    help: 'しずくの向きを 90 度変えます。かがみはタップできません。',
    intro: 'かがみに当たった しずくは、向きを 90 度変えて進みます。',
  },
  big: {
    name: '大きい泡',
    chip: (s) => chip('vL', 5, s),
    help: '8 つぶではじけます。中の数字が、いまのつぶ数です。',
    intro: '大きい泡は 8 つぶで はじけます。中の数字が いまのつぶ数です。',
  },
};

/**
 * 遊び方。アプリとして出すので画面の中でスクロールさせない（2026-12-13 の要望）。
 * ページ送りにして、どのページも 320×568 の画面に収まる長さにする。ページは重ねて置き、いちばん高いページに
 * シートの高さを合わせる（ページをめくってもボタンの位置が動かない）。
 */
export function openHelpSheet(): () => void {
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => seen(k));
  const items = kinds.map((k) => `<li>${KINDS[k].chip('help')}<b>${KINDS[k].name}</b>：${KINDS[k].help}</li>`).join('');
  const pages: { title: string; body: string }[] = [
    {
      title: 'ルール',
      body: `<ul class="help-list">
        <li>泡をタップすると、水が 1 つぶ増えます。白い点が、いまのつぶ数です。<span class="help-chips">${chip('v1')}${chip('v2')}${chip('v3')}</span></li>
        <li>4 つぶで泡がはじけて、上下左右にしずくが飛びます。</li>
        <li>しずくは空のマスを通り抜け、泡に当たると 1 つぶ足して消えます。</li>
      </ul>`,
    },
    {
      title: 'こつ',
      body: `<ul class="help-list">
        <li>同じときに同じ泡へ着いたしずくは、全部足してから はじけるかが決まります。</li>
        <li>すぐはじけない泡を先に押して、水をためておくのも作戦です。</li>
        <li>泡を全部消すとクリアです。</li>
      </ul>`,
    },
  ];
  if (kinds.length) pages.push({ title: 'しかけ', body: `<ul class="help-list help-items">${items}</ul>` });
  pages.push({
    title: '道具と ★',
    body: `<ul class="help-list">
      <li>戻す：1 手前に戻します。やり直し：最初に戻します。</li>
      <li>ヒント：次に押すとよい泡を輪で教えます。★は減りません。</li>
      <li>最短の手数で解くと ★3、1 手多いと ★2、それより多いと ★1。「タップ 2 / 3」の右が最短です。</li>
    </ul>`,
  });
  const n = pages.length;
  return openSheet(
    `<h2 class="sheet-title">遊び方</h2>
     <div class="help-pages">
       ${pages.map((pg, i) => `<section class="help-page${i === 0 ? ' on' : ''}" aria-hidden="${i !== 0}"><h3 class="sheet-subtitle">${pg.title}</h3>${pg.body}</section>`).join('')}
     </div>
     <div class="help-dots" aria-hidden="true">${pages.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>
     <div class="help-nav">
       <button class="sheet-btn quiet help-prev" type="button">前へ</button>
       <button class="sheet-btn help-next" type="button">次へ</button>
     </div>`,
    (root, close) => {
      let at = 0;
      const pgs = Array.from(root.querySelectorAll<HTMLElement>('.help-page'));
      const dots = Array.from(root.querySelectorAll<HTMLElement>('.help-dots i'));
      const prev = root.querySelector<HTMLButtonElement>('.help-prev')!;
      const nextB = root.querySelector<HTMLButtonElement>('.help-next')!;
      const show = (i: number): void => {
        at = Math.max(0, Math.min(n - 1, i));
        pgs.forEach((p, j) => {
          p.classList.toggle('on', j === at);
          p.setAttribute('aria-hidden', String(j !== at));
        });
        dots.forEach((d, j) => d.classList.toggle('on', j === at));
        prev.disabled = at === 0;
        nextB.textContent = at === n - 1 ? '閉じる' : `次へ（${at + 1} / ${n}）`;
      };
      show(0);
      prev.addEventListener('click', () => show(at - 1));
      nextB.addEventListener('click', () => (at === n - 1 ? close() : show(at + 1)));
      // 左右のスワイプでもめくれる
      let x0: number | null = null;
      const box = root.querySelector<HTMLElement>('.help-pages')!;
      box.addEventListener('pointerdown', (e) => (x0 = e.clientX));
      box.addEventListener('pointerup', (e) => {
        if (x0 === null) return;
        const dx = e.clientX - x0;
        x0 = null;
        if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1));
      });
      root.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') show(at + 1);
        else if (e.key === 'ArrowLeft') show(at - 1);
      });
    },
  );
}

/** 新しいしかけが初めて出た面で、触る前に見せる。閉じたら onDone。 */
export function openIntroSheet(kind: Kind, onDone: () => void): () => void {
  const k = KINDS[kind];
  return openSheet(
    `<h2 class="sheet-title">あたらしい しかけ</h2>
     <div class="intro">${k.chip('intro')}<p class="intro-name">${k.name}</p><p class="intro-text">${k.intro}</p></div>
     <button class="sheet-btn sheet-close" type="button">わかった</button>`,
    undefined,
    { modal: true, onClose: onDone },
  );
}

export function openSettingsSheet(): () => void {
  return openSheet(
    `<h2 class="sheet-title">設定</h2>
     <div class="sheet-row static">
       <span>BGM</span>
       <button class="switch bgm-toggle" type="button" role="switch" aria-checked="${isBgmOn()}" aria-label="BGM の入切"></button>
     </div>
     <div class="sheet-row static">
       <span>効果音</span>
       <button class="switch mute-toggle" type="button" role="switch" aria-checked="${isOn()}" aria-label="効果音の入切"></button>
     </div>
     <div class="sheet-row static">
       <span>しずくを ゆっくり</span>
       <button class="switch slow-toggle" type="button" role="switch" aria-checked="${settings.slow()}" aria-label="しずくを ゆっくり飛ばす"></button>
     </div>
     <button class="sheet-btn sheet-close" type="button">閉じる</button>`,
    (root) => {
      const t = root.querySelector<HTMLButtonElement>('.mute-toggle')!;
      t.addEventListener('click', () => {
        const next = !isOn();
        setOn(next);
        t.setAttribute('aria-checked', String(next));
        if (next) sfx.add(2);
      });
      const b = root.querySelector<HTMLButtonElement>('.bgm-toggle')!;
      b.addEventListener('click', () => {
        const next = !isBgmOn();
        setBgmOn(next);
        b.setAttribute('aria-checked', String(next));
      });
      const sl = root.querySelector<HTMLButtonElement>('.slow-toggle')!;
      sl.addEventListener('click', () => {
        const next = !settings.slow();
        settings.setSlow(next);
        sl.setAttribute('aria-checked', String(next));
      });
    },
  );
}

export function openDevSheet(store: Progress, refresh: () => void): () => void {
  return openSheet(
    `<h2 class="sheet-title">テストツール</h2>
     <p class="dev-note">本番では使わない、動作確認用のボタンです。</p>
     <button class="sheet-row unlock-all" type="button">全ステージ開放</button>
     <button class="sheet-row danger clear-all" type="button">記録を全部消す</button>
     <p class="dev-status"></p>
     <button class="sheet-link sheet-close" type="button">閉じる</button>`,
    (root) => {
      const status = root.querySelector<HTMLElement>('.dev-status')!;
      root.querySelector('.unlock-all')!.addEventListener('click', () => {
        store.unlockAll();
        status.textContent = '全ステージを開放しました。';
        refresh();
      });
      root.querySelector('.clear-all')!.addEventListener('click', () => {
        if (!window.confirm('記録を全部消しますか？')) return;
        store.clear();
        status.textContent = '記録を消しました。';
        refresh();
      });
    },
  );
}

/**
 * ステージ選択。見た目はにゃんどくのステージシート（.sheet-row / .stage-row）のまま、
 * 画面の中でスクロールさせないためにワールドごとのページ送りにし、各面に取った ★ を出す（2026-12-14 の要望）。
 * 共通の shared/stage-list.ts は ★ を出さず一覧をスクロールさせるので、このゲームでは使わない。
 */
export function openStageSelectSheet(o: {
  store: Progress;
  onPick: (id: string) => void;
  onClose: () => void;
}): () => void {
  const { store } = o;
  let no = 0;
  const worlds = WORLDS.map((w, wi) => ({
    wi,
    name: w.name,
    levels: w.levels.map((l) => ({ id: l.id, no: ++no, open: store.isUnlocked(l.id), stars: store.stars(l.id) })),
  })).filter((w) => w.levels.some((l) => l.open));
  const open = worlds.flatMap((w) => w.levels.filter((l) => l.open));
  const current = open.find((l) => l.stars === 0)?.id ?? open[open.length - 1]?.id;
  const startAt = Math.max(0, worlds.findIndex((w) => w.levels.some((l) => l.id === current)));
  const starRow = (n: number): string =>
    [0, 1, 2].map((i) => `<span class="star${i < n ? ' on' : ''}">★</span>`).join('');
  const pages = worlds.map((w, i) => {
    const got = w.levels.reduce((a, l) => a + l.stars, 0);
    const rows = w.levels
      .filter((l) => l.open)
      .map(
        (l) =>
          `<button type="button" class="sheet-row stage-row" data-stage="${l.id}" data-current="${l.id === current}" data-cleared="${l.stars > 0}" aria-label="ステージ ${l.no}、${l.stars > 0 ? `★${l.stars}` : 'まだ'}"><span class="stage-no">${l.no}</span><span class="stage-stars" aria-hidden="true">${starRow(l.stars)}</span></button>`,
      )
      .join('');
    return `<section class="help-page stage-page${i === startAt ? ' on' : ''}" aria-hidden="${i !== startAt}">
      <h3 class="sheet-subtitle stage-world"><span>${w.wi + 1}. ${w.name}</span><span class="stage-world-stars"><span class="star on" aria-hidden="true">★</span>${got} / ${w.levels.length * 3}</span></h3>
      <div class="stage-rows">${rows}</div></section>`;
  });
  const n = pages.length;
  let picked = false;
  let leaving = false;
  const close = openSheet(
    `<h2 class="sheet-title">ステージ</h2>
     <div class="help-pages">${pages.join('')}</div>
     <div class="help-dots" aria-hidden="true">${pages.map((_, i) => `<i class="${i === startAt ? 'on' : ''}"></i>`).join('')}</div>
     <div class="help-nav stage-nav">
       <button class="sheet-btn quiet help-prev" type="button" aria-label="前のワールド">前へ</button>
       <button class="sheet-btn quiet sheet-close" type="button">とじる</button>
       <button class="sheet-btn quiet help-next" type="button" aria-label="次のワールド">次へ</button>
     </div>`,
    (root) => {
      let at = startAt;
      const pgs = Array.from(root.querySelectorAll<HTMLElement>('.help-page'));
      const dots = Array.from(root.querySelectorAll<HTMLElement>('.help-dots i'));
      const prev = root.querySelector<HTMLButtonElement>('.help-prev')!;
      const nextB = root.querySelector<HTMLButtonElement>('.help-next')!;
      const show = (i: number): void => {
        at = Math.max(0, Math.min(n - 1, i));
        pgs.forEach((p, j) => {
          p.classList.toggle('on', j === at);
          p.setAttribute('aria-hidden', String(j !== at));
        });
        dots.forEach((d, j) => d.classList.toggle('on', j === at));
        prev.disabled = at === 0;
        nextB.disabled = at === n - 1;
      };
      show(at);
      prev.addEventListener('click', () => show(at - 1));
      nextB.addEventListener('click', () => show(at + 1));
      root.addEventListener('click', (ev) => {
        const row = (ev.target as HTMLElement).closest<HTMLElement>('[data-stage]');
        if (!row || row.closest('.help-page')?.getAttribute('aria-hidden') === 'true') return;
        picked = true;
        close();
        o.onPick(row.dataset.stage!);
      });
      let x0: number | null = null;
      const box = root.querySelector<HTMLElement>('.help-pages')!;
      box.addEventListener('pointerdown', (e) => (x0 = e.clientX));
      box.addEventListener('pointerup', (e) => {
        if (x0 === null) return;
        const dx = e.clientX - x0;
        x0 = null;
        if (Math.abs(dx) > 40) show(at + (dx < 0 ? 1 : -1));
      });
      root.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowRight') show(at + 1);
        else if (e.key === 'ArrowLeft') show(at - 1);
      });
      root.querySelector<HTMLElement>('.help-page.on [data-current="true"]')?.focus({ preventScroll: true });
    },
    { onClose: () => (picked || leaving ? undefined : o.onClose()) },
  );
  return () => {
    leaving = true;
    close();
  };
}
