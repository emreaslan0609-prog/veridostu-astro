import { categoryPath, isScenarioPath, isToolPath, matchToolPath } from '../domain/routes';

type HomeState = { seed: number; query: string; draft: string; category: string; scrollX: number; scrollY: number };
type HistoryState = { aigoHome?: HomeState; aigoScene?: SceneState | null };
type DetailKind = 'scenario' | 'tool';
type SceneState = { baseId: string; key: string; path: string; depth: number; kind: DetailKind };
type PageData = {
  article: Element;
  title: string;
  description: string;
  canonical: string;
  styles: string[];
  inlineStyles: string[];
  scripts: string[];
};
type SceneEntry = SceneState &
  Partial<Omit<PageData, 'article'>> & {
    cover?: string;
    scrollTop: number;
    scrollLeft: number;
    node: HTMLElement | null;
    visited?: boolean;
  };
type DragState = { id: number; x: number; y: number; active: boolean };

export function homeStateForEntry(
  previous: Partial<HomeState> | undefined,
  params: URLSearchParams,
  seed: number,
  reload = false,
): HomeState {
  const fresh = {
    seed,
    query: params.get('guide') || '',
    draft: params.get('guide') || '',
    category: params.get('category') || 'all',
    scrollX: 0,
    scrollY: 0,
  };
  return previous && !reload ? { ...fresh, ...previous } : fresh;
}
export function createPageLoader<T>(read: (path: string) => T | Promise<T>) {
  const cache = new Map<string, Promise<T>>();
  return (path: string) => {
    if (!cache.has(path))
      cache.set(
        path,
        Promise.resolve()
          .then(() => read(path))
          .catch((error) => {
            cache.delete(path);
            throw error;
          }),
      );
    return cache.get(path)!;
  };
}

function initNavigation() {
  const preview = window.AigoPreview;
  const routeURL = () =>
    new URL(preview?.path || location.href, location.origin === 'null' ? 'https://preview.example' : location.origin);
  const push = (state: HistoryState, path: string) =>
    preview ? preview.push(state, path) : history.pushState(state, '', path);
  const replace = (state: HistoryState, path: string) =>
    preview ? preview.replace(state, path) : history.replaceState(state, '', path);
  const readState = () => ((preview ? preview.state : history.state) ?? {}) as HistoryState;
  const go = (delta: number) => (preview ? preview.go(delta) : history.go(delta));
  const initialURL = routeURL(),
    baseShell = document.querySelector<HTMLElement>('.page-shell'),
    inheritedScene = readState().aigoScene;
  if (!baseShell) return;
  const shell = baseShell;
  const sameOriginReferrer = (() => {
    try {
      return Boolean(document.referrer) && new URL(document.referrer).origin === initialURL.origin;
    } catch {
      return false;
    }
  })();
  const hasPreviousPage = Boolean(inheritedScene?.depth || sameOriginReferrer);
  document.querySelectorAll<HTMLElement>('[data-route-back]').forEach((back) => {
    back.hidden = !hasPreviousPage;
  });
  const newSeed = crypto.getRandomValues(new Uint32Array(1))[0]!;
  const isHome = document.body.dataset.page === 'home' && Boolean(document.querySelector('#categories'));
  const reload =
    (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload';
  let homeState = isHome
    ? homeStateForEntry(readState().aigoHome, initialURL.searchParams, newSeed, reload)
    : readState().aigoHome;
  const baseId = String(Date.now()) + '-' + newSeed;
  preview?.registerBase(baseId, initialURL.pathname);
  const base = {
    title: document.title,
    url: initialURL.pathname + initialURL.search + initialURL.hash,
    scrollX,
    scrollY,
    focus: null as HTMLElement | null,
    description: document.querySelector<HTMLMetaElement>('meta[name=description]')?.content || '',
    canonical: document.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href || '',
  };
  replace({ ...readState(), aigoHome: homeState, aigoScene: null }, base.url);
  if ('scrollRestoration' in history) history.scrollRestoration = isHome ? 'manual' : 'auto';
  let layer: HTMLDivElement | null = null,
    backdrop: HTMLButtonElement | null = null,
    closeControl: HTMLButtonElement | null = null,
    current: SceneEntry | null = null,
    sequence = 0,
    animation: Animation | null = null,
    backdropAnimation: Animation | null = null,
    controlAnimation: Animation | null = null,
    afterHome: (() => void) | null = null,
    gestureDismissed = false;
  const entries = new Map<string, SceneEntry>(),
    motion = matchMedia('(prefers-reduced-motion: reduce)');
  function captureHome() {
    if (!isHome) return;
    homeState = { ...homeState!, scrollX: window.scrollX, scrollY: window.scrollY };
    replace({ ...readState(), aigoHome: homeState }, routeURL().pathname + routeURL().search + routeURL().hash);
  }
  if (isHome && homeState) {
    const restoredHome = homeState;
    document.addEventListener(
      'aigo:masonry',
      () => {
        if (initialURL.hash && !restoredHome.scrollX && !restoredHome.scrollY) {
          let id;
          try {
            id = decodeURIComponent(initialURL.hash.slice(1));
          } catch {
            id = '';
          }
          const anchor = document.getElementById(id);
          if (anchor) {
            anchor.scrollIntoView({ block: 'start', behavior: 'instant' });
            return;
          }
        }
        window.scrollTo({ left: restoredHome.scrollX, top: restoredHome.scrollY, behavior: 'instant' });
      },
      { once: true },
    );
  }
  const loadPage = createPageLoader(async (path) => {
    let html;
    if (preview) html = preview.readPage(path);
    else {
      const response = await fetch(path, { credentials: 'same-origin', headers: { Accept: 'text/html' } });
      if (!response.ok) throw Error('Page unavailable');
      html = await response.text();
    }
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const article = parsed.querySelector('[data-scenario-detail], [data-tool-detail]');
    if (!article) throw Error('Detail unavailable');
    const assetUrl = (value: string) => {
      const url = new URL(value, initialURL);
      return url.origin === initialURL.origin ? url.href : '';
    };
    return {
      article,
      title: parsed.title,
      description: parsed.querySelector<HTMLMetaElement>('meta[name=description]')?.content || '',
      canonical: parsed.querySelector<HTMLLinkElement>('link[rel=canonical]')?.href || '',
      styles: [...parsed.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"][href]')]
        .map((link) => assetUrl(link.getAttribute('href') || ''))
        .filter(Boolean),
      inlineStyles: [...parsed.querySelectorAll('head style')].map((style) => style.textContent ?? ''),
      scripts: [...parsed.querySelectorAll<HTMLScriptElement>('script[type="module"][src]')]
        .map((script) => assetUrl(script.getAttribute('src') || ''))
        .filter(Boolean),
    };
  });
  const routeStyleLoads = new Map<string, Promise<void>>();
  const routeScriptLoads = new Map<string, Promise<unknown>>();
  function loadRouteStyle(href: string) {
    const pending = routeStyleLoads.get(href);
    if (pending) return pending;
    const existing = [...document.querySelectorAll<HTMLLinkElement>('link[rel~="stylesheet"][href]')].find(
      (link) => link.href === href,
    );
    if (existing) return Promise.resolve();
    const request = new Promise<void>((resolve, reject) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.dataset.routeAsset = '';
      link.addEventListener('load', () => resolve(), { once: true });
      link.addEventListener(
        'error',
        () => {
          routeStyleLoads.delete(href);
          link.remove();
          reject(Error(`Unable to load route style: ${href}`));
        },
        { once: true },
      );
      document.head.append(link);
    });
    routeStyleLoads.set(href, request);
    return request;
  }
  function loadRouteScript(src: string) {
    if (!routeScriptLoads.has(src)) {
      routeScriptLoads.set(
        src,
        import(/* @vite-ignore */ src).catch((error) => {
          routeScriptLoads.delete(src);
          throw error;
        }),
      );
    }
    return routeScriptLoads.get(src)!;
  }
  const inlineStyles = new Set([...document.querySelectorAll('head style')].map((style) => style.textContent));
  async function loadRouteStyles(page: PageData) {
    for (const css of page.inlineStyles) {
      if (inlineStyles.has(css)) continue;
      const style = document.createElement('style');
      style.textContent = css;
      style.dataset.routeAsset = '';
      document.head.append(style);
      inlineStyles.add(css);
    }
    await Promise.all(page.styles.map(loadRouteStyle));
  }
  async function loadRouteScripts(page: PageData) {
    await Promise.all(page.scripts.map(loadRouteScript));
  }
  function signalContentMount() {
    if (!layer) return;
    document.dispatchEvent(new CustomEvent('aigo:contentmount', { detail: { root: layer } }));
  }
  function signalContentUnmount() {
    if (!layer) return;
    document.dispatchEvent(new CustomEvent('aigo:contentunmount', { detail: { root: layer } }));
  }
  function metadata(entry: { title?: string; description?: string; canonical?: string }) {
    if (entry.title) document.title = entry.title;
    const description = document.querySelector<HTMLMetaElement>('meta[name=description]'),
      canonical = document.querySelector<HTMLLinkElement>('link[rel=canonical]');
    if (description && entry.description !== undefined) description.content = entry.description;
    if (canonical && entry.canonical !== undefined) canonical.href = entry.canonical;
  }
  const originalSelection = [...document.querySelectorAll('#site-nav .nav-item')].map((node) => ({
    node,
    active: node.classList.contains('active'),
    current: node.getAttribute('aria-current'),
  }));
  function selectDetailNavigation(node: ParentNode | null, kind: DetailKind) {
    if (kind === 'tool') {
      const toolRoute = matchToolPath(new URL(current?.path ?? routeURL().pathname, initialURL).pathname);
      const categoryRoute = toolRoute ? `/tools/${toolRoute.category}` : undefined;
      document.querySelectorAll('#site-nav .nav-item').forEach((link) => {
        const href = link.getAttribute('href')?.replace(/\/+$/, '') || '/';
        const active = href === '/tools' || href === categoryRoute;
        link.classList.toggle('active', active);
        if (href === categoryRoute || (!categoryRoute && href === '/tools')) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
      return;
    }
    const category = node?.querySelector<HTMLElement>('[data-scenario-category]')?.dataset.scenarioCategory;
    if (!category) return;
    document.querySelectorAll('#site-nav .nav-item').forEach((link) => {
      const active = link.getAttribute('href') === categoryPath(category);
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }
  function signal(open: boolean) {
    document.dispatchEvent(new CustomEvent('aigo:scenechange', { detail: { open } }));
  }
  function animate(open: boolean): Promise<unknown> {
    animation?.cancel();
    backdropAnimation?.cancel();
    controlAnimation?.cancel();
    if (!layer?.animate || motion.matches) return Promise.resolve();
    const frames = open
      ? [
          { transform: 'translateY(32%)', opacity: 0.72 },
          { transform: 'translateY(0)', opacity: 1 },
        ]
      : [
          { transform: 'translateY(0)', opacity: 1 },
          { transform: 'translateY(38%)', opacity: 0 },
        ];
    const duration = open ? 320 : 220;
    const easing = open ? 'cubic-bezier(.16,1,.3,1)' : 'cubic-bezier(.4,0,1,1)';
    const travel = `${layer.getBoundingClientRect().height * (open ? 0.32 : 0.38)}px`;
    animation = layer.animate(frames, { duration, easing, fill: 'both' });
    if (backdrop?.animate)
      backdropAnimation = backdrop.animate(open ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], {
        duration: open ? 260 : 210,
        easing,
        fill: 'both',
      });
    if (closeControl?.animate)
      controlAnimation = closeControl.animate(
        open
          ? [
              { opacity: 0, transform: `translateY(${travel})` },
              { opacity: 1, transform: 'translateY(0)' },
            ]
          : [
              { opacity: 1, transform: 'translateY(0)' },
              { opacity: 0, transform: `translateY(${travel})` },
            ],
        { duration, easing, fill: 'both' },
      );
    return Promise.all([
      animation.finished.catch(() => {}),
      backdropAnimation?.finished.catch(() => {}),
      controlAnimation?.finished.catch(() => {}),
    ]);
  }
  function lockBase() {
    shell.inert = true;
    shell.setAttribute('aria-hidden', 'true');
    document.body.classList.add('scene-route-open');
    signal(true);
  }
  function createLayer() {
    if (layer) return;
    backdrop = document.createElement('button');
    backdrop.type = 'button';
    backdrop.className = 'scene-route-backdrop';
    backdrop.dataset.sheetBackdrop = '';
    backdrop.setAttribute('aria-label', `Close ${current?.kind ?? 'detail'}`);
    closeControl = sheetClose();
    layer = document.createElement('div');
    layer.className = 'scene-route';
    layer.setAttribute('role', 'dialog');
    layer.setAttribute('aria-modal', 'true');
    layer.setAttribute('aria-label', current?.kind === 'tool' ? 'Tool details' : 'Scenario details');
    bindSwipeDismiss(layer);
    document.body.append(backdrop, layer, closeControl);
    lockBase();
  }
  function sheetClose() {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'scene-route-close';
    button.dataset.sheetClose = '';
    button.setAttribute('aria-label', `Close ${current?.kind ?? 'detail'}`);
    button.innerHTML =
      '<span aria-hidden="true"></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 6 8 8m0-8-8 8"/></svg>';
    return button;
  }
  function bindSwipeDismiss(node: HTMLDivElement) {
    let drag: DragState | null = null,
      wheelTravel = 0,
      wheelTimer: ReturnType<typeof setTimeout> | undefined,
      dismissing = false;
    const progress = (travel: number) => Math.min(1, travel / Math.max(240, innerWidth * 0.55));
    const offset = (travel: number) => Math.min(innerHeight * 0.72, travel * (0.72 + 0.18 * progress(travel)));
    const render = (travel: number) => {
      const amount = progress(travel),
        y = offset(travel);
      node.style.transform = `translateY(${y}px)`;
      node.style.opacity = String(1 - amount * 0.72);
      if (backdrop) backdrop.style.opacity = String(1 - amount * 0.82);
      if (closeControl) {
        closeControl.style.transform = `translateY(${y}px)`;
        closeControl.style.opacity = String(1 - amount);
      }
    };
    const clear = () => {
      node.style.transform = '';
      node.style.opacity = '';
      if (backdrop) backdrop.style.opacity = '';
      if (closeControl) {
        closeControl.style.transform = '';
        closeControl.style.opacity = '';
      }
    };
    const dismiss = () => {
      if (dismissing || !current) return;
      const dismissed = current;
      dismissing = true;
      gestureDismissed = true;
      if (wheelTimer) clearTimeout(wheelTimer);
      const style = getComputedStyle(node),
        exits = [
          node
            .animate(
              [
                { transform: style.transform, opacity: style.opacity },
                { transform: 'translateY(100dvh)', opacity: 0 },
              ],
              { duration: 220, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' },
            )
            .finished.catch(() => {}),
        ];
      if (backdrop)
        exits.push(
          backdrop
            .animate([{ opacity: getComputedStyle(backdrop).opacity }, { opacity: 0 }], {
              duration: 180,
              easing: 'ease-out',
              fill: 'forwards',
            })
            .finished.catch(() => {}),
        );
      if (closeControl)
        exits.push(
          closeControl
            .animate(
              [
                {
                  transform: getComputedStyle(closeControl).transform,
                  opacity: getComputedStyle(closeControl).opacity,
                },
                { transform: 'translateY(100dvh)', opacity: 0 },
              ],
              { duration: 220, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' },
            )
            .finished.catch(() => {}),
        );
      Promise.all(exits).then(() => {
        if (current !== dismissed) return;
        const depth = dismissed.depth;
        void close().then(() => go(-depth));
      });
    };
    const restore = () => {
      if (!node.isConnected) return;
      const style = getComputedStyle(node);
      node
        .animate(
          [
            { transform: style.transform, opacity: style.opacity },
            { transform: 'translateY(0)', opacity: 1 },
          ],
          { duration: 260, easing: 'cubic-bezier(.2,.9,.2,1)' },
        )
        .finished.then(() => {
          if (node.isConnected) clear();
        })
        .catch(() => {});
      if (backdrop)
        backdrop
          .animate([{ opacity: getComputedStyle(backdrop).opacity }, { opacity: 1 }], {
            duration: 180,
            easing: 'ease-out',
          })
          .finished.catch(() => {});
      if (closeControl)
        closeControl
          .animate(
            [
              { transform: getComputedStyle(closeControl).transform, opacity: getComputedStyle(closeControl).opacity },
              { transform: 'translateY(0)', opacity: 1 },
            ],
            { duration: 260, easing: 'cubic-bezier(.2,.9,.2,1)' },
          )
          .finished.catch(() => {});
    };
    node.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || animation || !current) return;
      if ((event.target as Element).closest('a,button,input,textarea,select,[contenteditable],[data-no-swipe-dismiss]'))
        return;
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false };
    });
    node.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x,
        dy = event.clientY - drag.y;
      if (!drag.active) {
        if (Math.hypot(dx, dy) < 10) return;
        if (dx >= 0 || Math.abs(dx) <= Math.abs(dy) * 1.2) {
          drag = null;
          return;
        }
        drag.active = true;
        node.setPointerCapture?.(event.pointerId);
      }
      event.preventDefault();
      const travel = Math.max(0, -dx);
      render(travel);
      if (travel >= 110) dismiss();
    });
    const finish = (event: PointerEvent) => {
      if (!drag || event.pointerId !== drag.id) return;
      const state = drag;
      drag = null;
      if (!state.active) return;
      const distance = Math.max(0, state.x - event.clientX);
      if (distance < 110) {
        restore();
        return;
      }
      dismiss();
    };
    node.addEventListener('pointerup', finish);
    node.addEventListener('pointercancel', () => {
      drag = null;
      restore();
    });
    node.addEventListener(
      'wheel',
      (event) => {
        if (dismissing || animation || !current || Math.abs(event.deltaX) <= Math.abs(event.deltaY) * 1.15) return;
        if (event.deltaX > 0) {
          wheelTravel = 0;
          return;
        }
        event.preventDefault();
        wheelTravel -= event.deltaX;
        const travel = Math.min(innerWidth * 0.7, wheelTravel * 0.72);
        render(travel);
        if (wheelTimer) clearTimeout(wheelTimer);
        if (wheelTravel >= 110) {
          dismiss();
          return;
        }
        wheelTimer = setTimeout(() => {
          wheelTravel = 0;
          restore();
        }, 420);
      },
      { passive: false },
    );
  }
  function mount(node: Node) {
    if (!layer) return;
    if (layer.firstChild) signalContentUnmount();
    layer.replaceChildren(node);
  }
  async function reveal(node: HTMLElement, mounted: () => void) {
    if (!layer) return;
    const loading = layer.querySelector<HTMLElement>(':scope > .scene-route-loading');
    if (!loading || motion.matches || !node.animate || !loading.animate) {
      mount(node);
      mounted();
      return;
    }
    layer.append(node);
    const duration = 180;
    const contentAnimation = node.animate(
      [
        { opacity: 0, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' },
    );
    const loadingAnimation = loading.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration,
      easing: 'ease-out',
      fill: 'both',
    });
    mounted();
    await Promise.all([contentAnimation.finished.catch(() => {}), loadingAnimation.finished.catch(() => {})]);
    loading.remove();
    contentAnimation.cancel();
    loadingAnimation.cancel();
  }
  function saveCurrent() {
    if (current && layer) {
      current.scrollTop = layer.scrollTop;
      current.scrollLeft = layer.scrollLeft;
    }
  }
  function moveToAnchor(hash: string) {
    if (!hash || !layer) return;
    let id;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      return;
    }
    const target = layer.querySelector('#' + CSS.escape(id));
    if (target) {
      const details = target.closest('details');
      if (details) details.open = true;
      target.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  }
  async function fill(entry: SceneEntry) {
    const ticket = ++sequence;
    try {
      const page = await loadPage(new URL(entry.path, initialURL).pathname);
      if (ticket !== sequence || current !== entry || !layer) return;
      if (!entry.node) {
        entry.node = document.createElement('main');
        entry.node.className = 'scene-route-main';
        entry.node.append(document.importNode(page.article, true));
        Object.assign(entry, { title: page.title, description: page.description, canonical: page.canonical });
      }
      if (ticket !== sequence || current !== entry || !layer) return;
      await Promise.all([loadRouteStyles(page), loadRouteScripts(page)]);
      if (ticket !== sequence || current !== entry || !layer) return;
      await reveal(entry.node, () => {
        signalContentMount();
        selectDetailNavigation(entry.node, entry.kind);
      });
      if (ticket !== sequence || current !== entry || !layer) return;
      layer.querySelectorAll<HTMLElement>('[data-route-back]').forEach((back) => {
        back.hidden = false;
      });
      layer.removeAttribute('aria-busy');
      metadata(entry);
      layer.scrollTo({ left: entry.scrollLeft || 0, top: entry.scrollTop || 0, behavior: 'instant' });
      if (!entry.visited) {
        moveToAnchor(new URL(entry.path, initialURL).hash);
        entry.visited = true;
      }
      closeControl?.focus({ preventScroll: true });
    } catch {
      if (ticket !== sequence || current !== entry || !layer) return;
      layer.removeAttribute('aria-busy');
      const error = document.createElement('main');
      error.className = 'scene-route-error';
      error.innerHTML = `<h1>This ${entry.kind} could not load.</h1><p>Your place is saved.</p><button type="button" data-route-retry>Try again</button><a href="${entry.kind === 'tool' ? '/tools' : '/'}" title="Go back to the ${entry.kind === 'tool' ? 'tool directory' : 'scenario directory'}" data-route-back>Go back</a>`;
      mount(error);
    }
  }
  function show(entry: SceneEntry, { opening = false }: { opening?: boolean } = {}) {
    if (entry.node) selectDetailNavigation(entry.node, entry.kind);
    animation?.cancel();
    animation = null;
    saveCurrent();
    current = entry;
    createLayer();
    const activeLayer = layer!;
    if (entry.node) {
      ++sequence;
      mount(entry.node);
      signalContentMount();
      activeLayer.removeAttribute('aria-busy');
      metadata(entry);
      activeLayer.scrollTo({ left: entry.scrollLeft || 0, top: entry.scrollTop || 0, behavior: 'instant' });
      closeControl?.focus({ preventScroll: true });
    } else {
      const loading = document.createElement('div');
      loading.className = 'scene-route-loading';
      loading.setAttribute('role', 'status');
      loading.textContent = entry.kind === 'tool' ? 'Opening tool…' : 'Opening scenario…';
      if (entry.cover) loading.style.backgroundImage = entry.cover;
      mount(loading);
      activeLayer.setAttribute('aria-busy', 'true');
      fill(entry);
    }
    if (opening)
      animate(true).then(() => {
        if (animation?.playState === 'finished') {
          animation.cancel();
          animation = null;
        }
        if (backdropAnimation?.playState === 'finished') {
          backdropAnimation.cancel();
          backdropAnimation = null;
        }
        if (controlAnimation?.playState === 'finished') {
          controlAnimation.cancel();
          controlAnimation = null;
        }
      });
  }
  function open(url: URL, trigger: HTMLAnchorElement, kind: DetailKind) {
    captureHome();
    saveCurrent();
    if (!layer) {
      base.scrollX = window.scrollX;
      base.scrollY = window.scrollY;
      base.focus = trigger;
      base.url = routeURL().pathname + routeURL().search + routeURL().hash;
    }
    const key = baseId + '-' + entries.size,
      path = url.pathname + url.search + url.hash;
    const card = trigger?.closest('[data-guide]') || trigger;
    const visual = card?.querySelector?.('.topic-card-main') || card;
    const entry: SceneEntry = {
      baseId,
      key,
      path,
      depth: (current?.depth || 0) + 1,
      kind,
      cover: visual ? getComputedStyle(visual).backgroundImage : '',
      scrollTop: 0,
      scrollLeft: 0,
      node: null,
    };
    entries.set(key, entry);
    push({ ...readState(), aigoScene: { baseId, key, path, depth: entry.depth, kind } }, path);
    show(entry, { opening: true });
  }
  async function close() {
    ++sequence;
    saveCurrent();
    const closing = layer;
    current = null;
    if (!gestureDismissed) await animate(false);
    if (current || layer !== closing) return;
    gestureDismissed = false;
    animation?.cancel();
    animation = null;
    backdropAnimation?.cancel();
    backdropAnimation = null;
    controlAnimation?.cancel();
    controlAnimation = null;
    signalContentUnmount();
    layer?.remove();
    layer = null;
    backdrop?.remove();
    backdrop = null;
    closeControl?.remove();
    closeControl = null;
    shell.inert = false;
    shell.removeAttribute('aria-hidden');
    document.body.classList.remove('scene-route-open');
    signal(false);
    metadata(base);
    originalSelection.forEach(({ node, active, current }) => {
      node.classList.toggle('active', active);
      if (current) node.setAttribute('aria-current', current);
      else node.removeAttribute('aria-current');
    });
    window.scrollTo({ left: base.scrollX, top: base.scrollY, behavior: 'instant' });
    base.focus?.focus({ preventScroll: true });
    if (afterHome) {
      const action = afterHome;
      afterHome = null;
      action();
    }
  }
  function returnHome(action?: () => void) {
    afterHome = action || null;
    if (current) go(-current.depth);
    else action?.();
  }
  function onPop() {
    const state = readState()?.aigoScene;
    if (state?.baseId === baseId) {
      let entry = entries.get(state.key);
      if (!entry) {
        entry = { ...state, node: null, scrollTop: 0, scrollLeft: 0 };
        entries.set(state.key, entry);
      }
      show(entry, { opening: !layer });
    } else if (layer) close();
    else {
      const destination = routeURL();
      const baseURL = new URL(base.url, initialURL);
      if (destination.pathname !== baseURL.pathname || destination.search !== baseURL.search) {
        const path = destination.pathname + destination.search + destination.hash;
        if (preview) preview.navigate(path);
        else location.reload();
      }
    }
  }
  window.addEventListener('popstate', onPop);
  document.addEventListener('aigo:previewpop', onPop);
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && layer && current) {
      event.preventDefault();
      returnHome();
    }
  });
  document.addEventListener(
    'click',
    (event) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (target.closest('[data-sheet-close],[data-sheet-backdrop]') && current) {
        event.preventDefault();
        returnHome();
        return;
      }
      if (target.closest('[data-route-retry]') && current) {
        event.preventDefault();
        fill(current);
        return;
      }
      const category = target.closest<HTMLElement>('#site-nav [data-home-category]');
      if (category && layer) {
        event.preventDefault();
        event.stopImmediatePropagation();
        returnHome(() => category.click());
        return;
      }
      const anchor = target.closest<HTMLAnchorElement>('a');
      if (!anchor || anchor.target === '_blank' || anchor.hasAttribute('download')) return;
      const raw = anchor.getAttribute('href');
      if (!raw) return;
      if (layer && raw.startsWith('#')) {
        event.preventDefault();
        if (raw === '#main') {
          layer.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
          return;
        }
        moveToAnchor(raw);
        return;
      }
      const url = new URL(raw, routeURL());
      if (url.origin !== initialURL.origin) return;
      if (!layer && anchor.hasAttribute('data-route-back') && hasPreviousPage) {
        event.preventDefault();
        go(inheritedScene?.depth ? -inheritedScene.depth : -1);
        return;
      }
      if (
        layer &&
        (anchor.hasAttribute('data-route-back') || anchor.hasAttribute('data-home-return') || url.pathname === '/')
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (anchor.hasAttribute('data-route-back')) go(-1);
        else returnHome();
        return;
      }
      const kind: DetailKind | undefined = isScenarioPath(url.pathname)
        ? 'scenario'
        : isToolPath(url.pathname)
          ? 'tool'
          : undefined;
      if (!kind) {
        captureHome();
        return;
      }
      if (kind === 'tool' && anchor.closest('[data-scenario-detail]')) {
        captureHome();
        return;
      }
      if (url.pathname === routeURL().pathname) {
        if (layer && url.hash) {
          event.preventDefault();
          moveToAnchor(url.hash);
        }
        return;
      }
      if (matchMedia('(max-width: 740px)').matches) {
        captureHome();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      open(url, anchor, kind);
    },
    true,
  );
  const prefetchTimers = new WeakMap<HTMLAnchorElement, number>();
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
    .connection;
  function prefetch(event: PointerEvent | FocusEvent) {
    const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
    if (!anchor) return;
    if (event instanceof PointerEvent && event.pointerType === 'touch') return;
    if (connection?.saveData || connection?.effectiveType?.includes('2g')) return;
    const href = anchor.getAttribute('href');
    if (!href) return;
    const url = new URL(href, routeURL());
    if (url.origin === initialURL.origin && (isScenarioPath(url.pathname) || isToolPath(url.pathname))) {
      if (prefetchTimers.has(anchor)) return;
      prefetchTimers.set(
        anchor,
        window.setTimeout(() => {
          prefetchTimers.delete(anchor);
          loadPage(url.pathname)
            .then((page) => Promise.all([loadRouteStyles(page), loadRouteScripts(page)]))
            .catch(() => {});
        }, 120),
      );
    }
  }
  function cancelPrefetch(event: PointerEvent | FocusEvent) {
    const anchor = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
    if (!anchor || anchor.contains(event.relatedTarget as Node | null)) return;
    const timer = prefetchTimers.get(anchor);
    if (timer === undefined) return;
    clearTimeout(timer);
    prefetchTimers.delete(anchor);
  }
  document.addEventListener('pointerover', prefetch, { passive: true });
  document.addEventListener('pointerout', cancelPrefetch, { passive: true });
  document.addEventListener('focusin', prefetch);
  document.addEventListener('focusout', cancelPrefetch);
  document.addEventListener('click', (event) => {
    const raw = (event.target as Element | null)?.closest('a[href^="#source-"]')?.getAttribute('href');
    if (raw && !layer) {
      const target = document.getElementById(raw.slice(1));
      const details = target?.closest('details');
      if (details) details.open = true;
    }
  });
  window.addEventListener('pagehide', () => {
    captureHome();
    saveCurrent();
  });
}

if (typeof document !== 'undefined') initNavigation();
