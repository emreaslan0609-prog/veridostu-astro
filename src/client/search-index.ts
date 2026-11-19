import { searchAssetBase, searchEntryUrl } from '../domain/search-assets';

type PagefindModule = {
  options: (options: { basePath: string }) => Promise<void>;
  init: () => Promise<void>;
};

let loaded: PagefindModule | undefined;
let pending: Promise<PagefindModule> | undefined;
let attempt = 0;

export function loadSearchIndex<T extends PagefindModule = PagefindModule>() {
  if (loaded) return Promise.resolve(loaded as T);
  if (!pending) {
    const url = `${searchEntryUrl}?retry=${attempt}`;
    pending = import(/* @vite-ignore */ url)
      .then(async (pagefind: PagefindModule) => {
        await pagefind.options({ basePath: searchAssetBase });
        await pagefind.init();
        loaded = pagefind;
        return pagefind;
      })
      .catch((error: unknown) => {
        pending = undefined;
        attempt += 1;
        throw error;
      });
  }
  return pending as Promise<T>;
}

export function warmSearchIndexAfterLoad() {
  const warm = () => {
    const start = () => void loadSearchIndex().catch(() => {});
    const idleWindow = window as Window & { requestIdleCallback?: Window['requestIdleCallback'] };
    if (idleWindow.requestIdleCallback) idleWindow.requestIdleCallback(start, { timeout: 2_000 });
    else window.setTimeout(start, 0);
  };

  if (document.readyState === 'complete') warm();
  else window.addEventListener('load', warm, { once: true });
}
