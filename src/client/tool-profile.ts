const profileControllers = new WeakMap<HTMLElement, AbortController>();

function initializeToolProfile(root: ParentNode = document) {
  const profile = root.querySelector<HTMLElement>('.tool-profile');
  if (!profile || profileControllers.has(profile)) return;
  const controller = new AbortController();
  profileControllers.set(profile, controller);
  profile.dataset.navigationReady = 'true';
  const nav = profile.querySelector<HTMLElement>('.profile-nav');
  const links = [...profile.querySelectorAll<HTMLAnchorElement>('.profile-nav a')];
  const sections = links.flatMap((link) => {
    const section = root.querySelector<HTMLElement>(`#${CSS.escape(link.hash.slice(1))}`);
    return section ? [{ section, link }] : [];
  });
  let scheduled = false;
  function update() {
    scheduled = false;
    if (!nav) return;
    const threshold = Math.max(0, nav.getBoundingClientRect().top) + nav.offsetHeight + 80;
    let active = sections[0];
    for (const item of sections) {
      if (item.section.getBoundingClientRect().top <= threshold) active = item;
    }
    for (const item of sections) {
      if (item === active) item.link.setAttribute('aria-current', 'location');
      else item.link.removeAttribute('aria-current');
    }
  }
  const onScroll = () => {
    if (!scheduled && !controller.signal.aborted) {
      scheduled = true;
      requestAnimationFrame(update);
    }
  };
  const scrollTarget = profile.closest<HTMLElement>('.scene-route') ?? window;
  scrollTarget.addEventListener('scroll', onScroll, { passive: true, signal: controller.signal });
  window.addEventListener('resize', onScroll, { passive: true, signal: controller.signal });
  update();
}

function disposeToolProfiles(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('.tool-profile').forEach((profile) => {
    profileControllers.get(profile)?.abort();
    profileControllers.delete(profile);
    delete profile.dataset.navigationReady;
  });
}

initializeToolProfile();
document.addEventListener('astro:page-load', () => initializeToolProfile());
document.addEventListener('aigo:contentmount', (event) => {
  const root = (event as CustomEvent<{ root?: ParentNode }>).detail?.root;
  initializeToolProfile(root ?? document);
});
document.addEventListener('aigo:contentunmount', (event) => {
  const root = (event as CustomEvent<{ root?: ParentNode }>).detail?.root;
  disposeToolProfiles(root ?? document);
});
document.addEventListener('astro:before-swap', () => disposeToolProfiles(document));
