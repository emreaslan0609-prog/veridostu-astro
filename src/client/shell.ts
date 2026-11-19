const one = <T extends Element>(selector: string) => document.querySelector<T>(selector);
const all = <T extends Element>(selector: string) => [...document.querySelectorAll<T>(selector)];

const partnershipDialog = one<HTMLDialogElement>('#partnership-dialog');
let partnershipCloseTimer: ReturnType<typeof setTimeout> | undefined;

function openPartnership() {
  if (!partnershipDialog) return;
  clearTimeout(partnershipCloseTimer);
  partnershipDialog.removeAttribute('data-closing');
  if (!partnershipDialog.open) partnershipDialog.showModal();
}

function closePartnership() {
  if (!partnershipDialog?.open || partnershipDialog.hasAttribute('data-closing')) return;
  partnershipDialog.setAttribute('data-closing', '');
  partnershipCloseTimer = setTimeout(
    () => {
      partnershipDialog.close();
      partnershipDialog.removeAttribute('data-closing');
      one<HTMLElement>('#partnership-open')?.focus();
    },
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 80 : 170,
  );
}

one('#partnership-open')?.addEventListener('click', openPartnership);
one('.partnership-close')?.addEventListener('click', (event) => {
  event.preventDefault();
  closePartnership();
});
partnershipDialog?.addEventListener('cancel', (event) => {
  event.preventDefault();
  closePartnership();
});
partnershipDialog?.addEventListener('click', (event) => {
  if (event.target !== partnershipDialog) return;
  const rect = partnershipDialog.getBoundingClientRect();
  if (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  )
    closePartnership();
});

const menuToggle = one<HTMLButtonElement>('#menu-toggle');
const scrim = one<HTMLElement>('#nav-scrim');
const siteNav = one<HTMLElement>('#site-nav');
const pageShell = one<HTMLElement>('.page-shell');
const sidebarToggle = one<HTMLButtonElement>('#sidebar-toggle');
const sidebarTooltip = one<HTMLElement>('#sidebar-tooltip');
const sideNavigation = one<HTMLElement>('#site-nav .scenario-navigation');
const mediumSidebar = matchMedia('(min-width: 741px) and (max-width: 1100px)');
const mobileSidebar = matchMedia('(max-width: 740px)');
type SidebarState = 'collapsed' | 'expanded';

const sidebarKey = () => (mediumSidebar.matches ? 'aigotools.sidebar.medium' : 'aigotools.sidebar.desktop');
function preferredSidebarState(): SidebarState {
  try {
    const saved = localStorage.getItem(sidebarKey());
    return saved === 'collapsed' || saved === 'expanded' ? saved : mediumSidebar.matches ? 'collapsed' : 'expanded';
  } catch {
    return mediumSidebar.matches ? 'collapsed' : 'expanded';
  }
}

function hideSidebarTooltip() {
  if (sidebarTooltip) sidebarTooltip.hidden = true;
}
function referTooltip(item: HTMLElement | null, label: string | undefined, expanded: boolean) {
  if (!item || !label) return;
  if (expanded) item.removeAttribute('data-sidebar-tip');
  else item.dataset.sidebarTip = label;
}
function updateNavigationScrollHints() {
  if (!sideNavigation) return;
  const maxScroll = Math.max(0, sideNavigation.scrollHeight - sideNavigation.clientHeight);
  sideNavigation.dataset.scrollUp = String(sideNavigation.scrollTop > 1);
  sideNavigation.dataset.scrollDown = String(sideNavigation.scrollTop < maxScroll - 1);
}
function setSidebarState(state: SidebarState, { save = false } = {}) {
  if (mobileSidebar.matches) return;
  document.documentElement.dataset.sidebarState = state;
  const expanded = state === 'expanded';
  sidebarToggle?.setAttribute('aria-expanded', String(expanded));
  sidebarToggle?.setAttribute('aria-label', expanded ? 'Collapse navigation' : 'Expand navigation');
  if (sidebarToggle) sidebarToggle.title = expanded ? 'Collapse navigation' : 'Expand navigation';
  all<HTMLElement>('#site-nav .nav-item').forEach((item) =>
    referTooltip(item, item.querySelector('span')?.textContent?.trim(), expanded),
  );
  referTooltip(sidebarToggle, expanded ? 'Collapse navigation' : 'Expand navigation', expanded);
  if (expanded) hideSidebarTooltip();
  if (save)
    try {
      localStorage.setItem(sidebarKey(), state);
    } catch {}
  requestAnimationFrame(updateNavigationScrollHints);
}
function showSidebarTooltip(item: HTMLElement | null) {
  if (
    mobileSidebar.matches ||
    !sidebarTooltip ||
    document.documentElement.dataset.sidebarState !== 'collapsed' ||
    !item?.dataset.sidebarTip
  )
    return;
  const bounds = item.getBoundingClientRect();
  sidebarTooltip.textContent = item.dataset.sidebarTip;
  sidebarTooltip.hidden = false;
  sidebarTooltip.style.left = `${Math.round(bounds.right + 12)}px`;
  sidebarTooltip.style.top = `${Math.round(bounds.top + bounds.height / 2)}px`;
}

let shellWasInert = false;
function closeMenu({ restoreFocus = false } = {}) {
  document.body.classList.remove('nav-open');
  menuToggle?.setAttribute('aria-expanded', 'false');
  menuToggle?.setAttribute('aria-label', 'Open navigation');
  scrim?.setAttribute('aria-hidden', 'true');
  if (mobileSidebar.matches && siteNav) siteNav.inert = true;
  if (pageShell) pageShell.inert = shellWasInert;
  if (restoreFocus) menuToggle?.focus();
}
function openMenu() {
  shellWasInert = Boolean(pageShell?.inert);
  if (pageShell) pageShell.inert = true;
  if (siteNav) siteNav.inert = false;
  document.body.classList.add('nav-open');
  menuToggle?.setAttribute('aria-expanded', 'true');
  menuToggle?.setAttribute('aria-label', 'Close navigation');
  scrim?.setAttribute('aria-hidden', 'false');
}
function syncSidebarBreakpoint() {
  closeMenu();
  if (mobileSidebar.matches) {
    if (siteNav) siteNav.inert = true;
  } else {
    if (siteNav) siteNav.inert = false;
    setSidebarState(preferredSidebarState());
  }
}

sidebarToggle?.addEventListener('click', () =>
  setSidebarState(document.documentElement.dataset.sidebarState === 'collapsed' ? 'expanded' : 'collapsed', {
    save: true,
  }),
);
mediumSidebar.addEventListener('change', syncSidebarBreakpoint);
mobileSidebar.addEventListener('change', syncSidebarBreakpoint);
sideNavigation?.addEventListener('scroll', updateNavigationScrollHints, { passive: true });
window.addEventListener('resize', updateNavigationScrollHints);
if (sideNavigation && typeof ResizeObserver !== 'undefined')
  new ResizeObserver(updateNavigationScrollHints).observe(sideNavigation);
requestAnimationFrame(updateNavigationScrollHints);
setSidebarState(document.documentElement.dataset.sidebarState === 'collapsed' ? 'collapsed' : preferredSidebarState());

siteNav?.addEventListener('pointerover', (event) =>
  showSidebarTooltip((event.target as Element).closest<HTMLElement>('[data-sidebar-tip]')),
);
siteNav?.addEventListener('pointerout', (event) => {
  if (!(event.relatedTarget as Element | null)?.closest?.('[data-sidebar-tip]')) hideSidebarTooltip();
});
siteNav?.addEventListener('focusin', (event) =>
  showSidebarTooltip((event.target as Element).closest<HTMLElement>('[data-sidebar-tip]')),
);
siteNav?.addEventListener('focusout', hideSidebarTooltip);
if (mobileSidebar.matches && siteNav) siteNav.inert = true;
menuToggle?.addEventListener('click', () => (document.body.classList.contains('nav-open') ? closeMenu() : openMenu()));
scrim?.addEventListener('click', () => closeMenu({ restoreFocus: true }));
document.addEventListener('keydown', (event) => {
  if (!document.body.classList.contains('nav-open')) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    closeMenu({ restoreFocus: true });
    return;
  }
  if (event.key !== 'Tab' || !siteNav) return;
  const focusable = [menuToggle, ...siteNav.querySelectorAll<HTMLElement>('a[href],button:not([disabled])')].filter(
    (item): item is HTMLElement => Boolean(item),
  );
  const current = focusable.indexOf(document.activeElement as HTMLElement);
  if ((!event.shiftKey && current === focusable.length - 1) || (event.shiftKey && current <= 0)) {
    event.preventDefault();
    focusable[event.shiftKey ? focusable.length - 1 : 0]?.focus();
  }
});
all<HTMLAnchorElement>('#site-nav a').forEach((anchor) => anchor.addEventListener('click', () => closeMenu()));
