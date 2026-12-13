import logo from '../../assets/logo.webp';
import { ALL_LEVELS } from '../../levels.ts';
import { iconGear, iconHelp } from '../icons.ts';
import { openDevSheet, openHelpSheet, openSettingsSheet } from '../sheets.ts';
import { stageNo } from './game.ts';
import type { Deps } from '../types.ts';

/** ホームの絵（ChatGPT 製）。 */
const art = (): string => `<img class="logo" src="${logo}" alt="" draggable="false" />`;

export function renderHome(root: HTMLElement, deps: Deps): () => void {
  const { store } = deps;
  let closeSheet: (() => void) | null = null;
  const sheet = (close: () => void): void => {
    closeSheet?.();
    closeSheet = close;
  };
  const draw = (): void => {
    const total = store.total();
    const cont = store.firstUncleared();
    root.innerHTML = `
      <div class="app app-home home-screen">
        <div class="home-top">
          <button class="icon-btn help-btn" type="button" aria-label="遊び方">${iconHelp()}</button>
          <button class="icon-btn settings-btn" type="button" aria-label="設定">${iconGear()}</button>
        </div>
        <div class="home">
          <div class="home-art">${art()}</div>
          <h1 class="home-title">しずくバースト</h1>
          <div class="home-buttons">
            <button class="home-btn primary resume-btn" type="button">${total > 0 ? `続きから<span class="home-btn-sub">ステージ ${stageNo(cont)}</span>` : '始める'}</button>
            <button class="home-btn select-btn" type="button">ステージを選ぶ</button>
          </div>
          ${total > 0 ? `<p class="home-progress" aria-label="★ ${total} / ${ALL_LEVELS.length * 3}"><span class="star on">★</span> ${total} / ${ALL_LEVELS.length * 3}</p>` : ''}
        </div>
        <button class="dev-pill" type="button">テスト用</button>
      </div>`;
  };
  draw();
  const onClick = (ev: Event): void => {
    const t = ev.target as HTMLElement;
    if (t.closest('.resume-btn')) deps.go({ screen: 'play', levelId: store.firstUncleared() });
    else if (t.closest('.select-btn')) deps.go({ screen: 'select' });
    else if (t.closest('.help-btn')) sheet(openHelpSheet());
    else if (t.closest('.settings-btn')) sheet(openSettingsSheet());
    else if (t.closest('.dev-pill')) sheet(openDevSheet(store, draw));
  };
  root.addEventListener('click', onClick);
  return () => {
    closeSheet?.();
    root.removeEventListener('click', onClick);
  };
}
