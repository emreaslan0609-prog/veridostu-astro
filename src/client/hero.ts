type HeroFrame = { current: string; cards: string[] };
type HeroRotationOptions = {
  interval?: number;
  schedule?: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>;
  cancel?: (handle: ReturnType<typeof setTimeout>) => void;
  onChange?: (frame: HeroFrame) => void;
};

export function createHeroRotation(scenarios: string[], options: HeroRotationOptions = {}) {
  const schedule = options.schedule ?? ((callback, delay) => setTimeout(callback, delay));
  const cancel = options.cancel ?? clearTimeout;
  const blockers = new Set<string>();
  let index = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let destroyed = false;
  function frame() {
    const length = scenarios.length;
    const current = scenarios[index];
    if (!current) return;
    options.onChange?.({
      current,
      cards: [scenarios[(index + length - 1) % length]!, current, scenarios[(index + 1) % length]!],
    });
  }
  function restart() {
    if (timer !== null) cancel(timer);
    timer = null;
    if (destroyed || blockers.size || scenarios.length < 2) return;
    timer = schedule(() => {
      timer = null;
      index = (index + 1) % scenarios.length;
      frame();
      restart();
    }, options.interval ?? 2500);
  }
  if (scenarios.length) frame();
  restart();
  return {
    setBlocked(reason: string, blocked: boolean) {
      if (destroyed) return;
      if (blocked) blockers.add(reason);
      else blockers.delete(reason);
      restart();
    },
    togglePause() {
      if (destroyed) return true;
      const paused = !blockers.has('manual');
      if (paused) blockers.add('manual');
      else blockers.delete('manual');
      restart();
      return paused;
    },
    destroy() {
      destroyed = true;
      if (timer !== null) cancel(timer);
      timer = null;
    },
  };
}

function initHero() {
  const hero = document.querySelector<HTMLElement>('[data-scenario-hero]');
  if (!hero) return;
  const words = [...hero.querySelectorAll<HTMLElement>('[data-hero-word]')];
  const windows = [...hero.querySelectorAll<HTMLElement>('[data-hero-window]')];
  const search = hero.querySelector<HTMLInputElement>('#guide-search');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const events = new AbortController();
  const rotation = createHeroRotation(
    words.flatMap((word) => (word.dataset.heroWord ? [word.dataset.heroWord] : [])),
    {
      onChange: ({ current, cards }) => {
        words.forEach((word) => word.classList.toggle('is-active', word.dataset.heroWord === current));
        windows.forEach((slot, index) =>
          slot.querySelectorAll<HTMLElement>('[data-hero-scene]').forEach((scene) => {
            const active = scene.dataset.heroScene === cards[index];
            scene.classList.toggle('is-active', active);
            scene.setAttribute('aria-hidden', String(!active));
            scene.tabIndex = active ? 0 : -1;
          }),
        );
      },
    },
  );
  const listen = <K extends keyof WindowEventMap>(
    target: Window,
    name: K,
    handler: (event: WindowEventMap[K]) => void,
  ) => target.addEventListener(name, handler, { signal: events.signal });
  const listenElement = (target: EventTarget | null, name: string, handler: EventListener) =>
    target?.addEventListener(name, handler, { signal: events.signal });
  const updateMotion = () => rotation.setBlocked('reduced-motion', motion.matches);
  hero.addEventListener(
    'pointerenter',
    (event) => {
      if (event.pointerType !== 'touch') rotation.setBlocked('hover', true);
    },
    { signal: events.signal },
  );
  listenElement(hero, 'pointerleave', () => rotation.setBlocked('hover', false));
  listenElement(hero, 'focusin', () => rotation.setBlocked('focus', true));
  hero.addEventListener(
    'focusout',
    (event) => {
      if (!hero.contains(event.relatedTarget as Node | null)) rotation.setBlocked('focus', false);
    },
    { signal: events.signal },
  );
  listenElement(search, 'input', () => rotation.setBlocked('search', Boolean(search?.value.trim())));
  listenElement(document.querySelector('#reset-guide-search'), 'click', () => rotation.setBlocked('search', false));
  listenElement(document, 'visibilitychange', () => rotation.setBlocked('hidden', document.hidden));
  listenElement(document, 'aigo:scenechange', ((event: CustomEvent<{ open: boolean }>) =>
    rotation.setBlocked('route', event.detail.open)) as EventListener);
  listenElement(motion, 'change', updateMotion);
  listen(window, 'pageshow', () => rotation.setBlocked('hidden', document.hidden));
  let observer: IntersectionObserver | undefined;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(([entry]) => rotation.setBlocked('offscreen', !entry?.isIntersecting));
    observer.observe(hero);
  }
  listen(window, 'pagehide', (event) => {
    rotation.setBlocked('hidden', true);
    if (!event.persisted) {
      rotation.destroy();
      observer?.disconnect();
      events.abort();
    }
  });
  rotation.setBlocked('hidden', document.hidden);
  rotation.setBlocked('search', Boolean(search?.value.trim()));
  updateMotion();
}

if (typeof document !== 'undefined') initHero();
