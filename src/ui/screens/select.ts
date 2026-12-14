import { openStageSelectSheet } from '../sheets.ts';
import type { Deps } from '../types.ts';
import { renderHome } from './home.ts';

/**
 * ステージ選択。にゃんどくと同じポップアップの見た目で、ホームの上に重ねて開く。
 * スクロールさせないためワールドごとのページ送りにし、取った ★ を出す（sheets.ts の openStageSelectSheet）。
 */
export function renderSelect(root: HTMLElement, deps: Deps): () => void {
  const cleanupHome = renderHome(root, deps);
  const closeSheet = openStageSelectSheet({
    store: deps.store,
    onPick: (id) => deps.go({ screen: 'play', levelId: id }),
    onClose: () => deps.go({ screen: 'home' }),
  });
  return () => {
    closeSheet();
    cleanupHome();
  };
}
