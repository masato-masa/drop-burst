// 遊びかた・しかけの紹介・設定・開発者メニュー。素の DOM で、開くときに作って body に足し、閉じるときに外す。
import { isBgmOn, isOn, setBgmOn, setOn, sfx } from './sfx.ts';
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

export function openHelpSheet(): () => void {
  const kinds = (Object.keys(KINDS) as Kind[]).filter((k) => seen(k));
  const items = kinds.map((k) => `<li>${KINDS[k].chip('help')}<b>${KINDS[k].name}</b>：${KINDS[k].help}</li>`).join('');
  return openSheet(
    `<h2 class="sheet-title">遊び方</h2>
     <div class="help-body">
     <ul class="help-list">
       <li>泡をタップすると、水が 1 つぶ増えます。泡の中の白い点が、いまの水のつぶ数です。<span class="help-chips">${chip('v1')}${chip('v2')}${chip('v3')}</span></li>
       <li>4 つぶになると泡がはじけて、上下左右にしずくが 1 つずつ飛びます。</li>
       <li>しずくは空のマスを通り抜け、泡に当たるとその泡に 1 つぶ足して消えます。盤の外へ出たしずくは消えます。</li>
       <li>同じときに同じ泡へ着いたしずくは、全部足してから、はじけるかどうかが決まります。</li>
       <li>すぐにはじけない泡を先に押して、水をためておくのも作戦です。</li>
       <li>泡を全部消すとクリアです。</li>
     </ul>
     ${kinds.length ? `<h3 class="sheet-subtitle">しかけ</h3><ul class="help-list help-items">${items}</ul>` : ''}
     <h3 class="sheet-subtitle">道具と ★</h3>
     <ul class="help-list">
       <li>戻す：1 手前に戻します。何回でも戻せます。</li>
       <li>やり直し：最初の盤に戻します。</li>
       <li>ヒント：次に押すとよい泡を、輪で教えます。何回使っても ★ は減りません。</li>
       <li>最短の手数以内で解くと ★3、1 手多いと ★2、それより多いと ★1。上の「タップ 2 / 3」の右の数が最短です。</li>
     </ul>
     </div>
     <button class="sheet-btn sheet-close" type="button">閉じる</button>`,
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
