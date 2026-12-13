import { sitePath } from '../domain/site';
import { categoryPath, normalizeToolPath, toolCategoryPath } from '../domain/routes';
import { loadSearchIndex, warmSearchIndexAfterLoad } from './search-index';

type Tool = {
  name: string;
  slug: string;
  summary: string;
  icon?: string;
  categorySlug?: string;
};

type ToolPage = {
  tools: Tool[];
  total: number;
};

type PagefindResult = {
  data: () => Promise<{ url: string; meta: { title?: string; image?: string }; plain_excerpt?: string }>;
};
type PagefindApi = {
  options: (options: { basePath: string }) => Promise<void>;
  init: () => Promise<void>;
  search: (query: string, options?: { filters?: Record<string, string> }) => Promise<{ results: PagefindResult[] }>;
};

const pageSize = 24;

function createCard(tool: Tool) {
  const card = document.createElement('a');
  const icon = document.createElement('span');
  const copy = document.createElement('span');
  const title = document.createElement('h2');
  const summary = document.createElement('p');
  const arrow = document.createElement('span');
  card.className = 'all-tool-card';
  const href = normalizeToolPath(tool.slug, tool.categorySlug ?? 'all');
  const url = new URL(href, window.location.origin);
  url.pathname = sitePath(url.pathname);
  card.href = `${url.pathname}${url.search}${url.hash}`;
  card.title = `${tool.name} ayrıntılarını görüntüle`;
  icon.className = 'tool-index-icon';
  if (tool.icon) {
    const image = document.createElement('img');
    image.className = 'tool-favicon';
    image.src = tool.icon;
    image.width = 40;
    image.height = 40;
    image.alt = `${tool.name} logosu`;
    image.loading = 'lazy';
    image.fetchPriority = 'low';
    image.decoding = 'async';
    icon.append(image);
  } else {
    icon.classList.add('fallback');
    icon.textContent = tool.name.slice(0, 1);
  }
  copy.className = 'all-tool-copy';
  title.textContent = tool.name;
  summary.textContent = tool.summary;
  arrow.className = 'icon';
  arrow.setAttribute('aria-hidden', 'true');
  arrow.textContent = '→';
  copy.append(title, summary);
  card.append(icon, copy, arrow);
  return card;
}

function initToolsIndex() {
  const config = document.querySelector<HTMLElement>('[data-tools-index-config]')!;
  const filter = document.querySelector<HTMLElement>('.tools-filter')!;
  const trigger = document.querySelector<HTMLButtonElement>('#tool-category-trigger')!;
  const menu = document.querySelector<HTMLElement>('#tool-category-menu')!;
  const categoryLabel = document.querySelector<HTMLElement>('#tool-category-label')!;
  const searchInput = document.querySelector<HTMLInputElement>('#tools-search-input')!;
  const eyebrowIcon = document.querySelector<HTMLElement>('#tools-eyebrow-icon')!;
  const eyebrowLabel = document.querySelector<HTMLElement>('#tools-eyebrow-label')!;
  const title = document.querySelector<HTMLElement>('#tools-title')!;
  const scenariosLink = document.querySelector<HTMLAnchorElement>('#tools-scenarios-link')!;
  const scenariosLabel = document.querySelector<HTMLElement>('#tools-scenarios-label')!;
  const grid = document.querySelector<HTMLElement>('.all-tools-grid')!;
  const empty = document.querySelector<HTMLElement>('#tools-empty')!;
  const loadMore = document.querySelector<HTMLElement>('#tools-load-more')!;
  const loadMoreButton = loadMore.querySelector<HTMLButtonElement>('button')!;
  const loadStatus = document.querySelector<HTMLElement>('#tools-load-status')!;
  if (
    !config ||
    !filter ||
    !trigger ||
    !menu ||
    !categoryLabel ||
    !searchInput ||
    !eyebrowIcon ||
    !eyebrowLabel ||
    !title ||
    !scenariosLink ||
    !scenariosLabel ||
    !grid ||
    !empty ||
    !loadMore ||
    !loadMoreButton ||
    !loadStatus
  )
    return;

  const totals = JSON.parse(config.dataset.totals ?? '{}') as Record<string, number>;
  const initialCategory = config.dataset.initialCategory ?? '';
  const categoryOptions = [...menu.querySelectorAll<HTMLButtonElement>('[role="option"]')];
  let category = initialCategory;
  let page = 1;
  let total = totals[category || 'all'] ?? 0;
  let searchResults: PagefindResult[] | undefined;
  let loading = false;
  let searchTimer: ReturnType<typeof setTimeout> | undefined;
  let request: AbortController | undefined;

  function setMenu(open: boolean, focusSelected = false) {
    filter.dataset.open = String(open);
    trigger.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
    if (open && focusSelected)
      requestAnimationFrame(() =>
        (categoryOptions.find((item) => item.getAttribute('aria-selected') === 'true') ?? categoryOptions[0])?.focus(),
      );
  }

  function updateControls(announce = false) {
    const selected = categoryOptions.find((item) => item.dataset.value === category) ?? categoryOptions[0];
    if (!selected) return;
    const shown = grid.querySelectorAll('.all-tool-card').length;
    const hasMore = shown < total;
    filter.dataset.active = String(Boolean(category));
    const categoryName = selected.querySelector('span')?.textContent ?? '';
    const iconPath = sitePath(category ? `/tools/${category}` : '/tools').replace(/\/$/, '');
    const iconSource = [...document.querySelectorAll<HTMLAnchorElement>('#site-nav a.nav-item')]
      .find((anchor) => new URL(anchor.href).pathname.replace(/\/$/, '') === iconPath)
      ?.querySelector<SVGElement>('.icon');
    categoryLabel.textContent = categoryName;
    if (iconSource) eyebrowIcon.replaceChildren(iconSource.cloneNode(true));
    eyebrowLabel.textContent = category ? 'ARAÇ KATEGORİSİ' : 'ARAÇ DİZİNİ';
    categoryOptions.forEach((item) => item.setAttribute('aria-selected', String(item === selected)));
    title.textContent = category ? `${categoryName} araçları` : 'Tüm araçlar.';
    scenariosLink.hidden = !category;
    scenariosLink.href = category ? categoryPath(category) : '/';
    scenariosLabel.textContent = category ? `${categoryName} senaryoları` : '';
    document.querySelectorAll<HTMLAnchorElement>('#site-nav a.nav-item').forEach((link) => {
      const href = new URL(link.href).pathname.replace(/\/+$/, '') || '/';
      const active = category
        ? href === toolCategoryPath(category).replace(/\/$/, '')
        : href === sitePath('/tools').replace(/\/$/, '');
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    empty.hidden = total !== 0;
    loadMore.hidden = !hasMore;
    loadMoreButton.hidden = !hasMore;
    if (hasMore) loadMoreButton.textContent = `${Math.min(pageSize, total - shown)} araç daha göster`;
    loadStatus.textContent = announce ? `${total} araçtan ${shown} tanesi gösteriliyor` : '';
  }

  async function fetchBrowsePage(nextPage: number) {
    request?.abort();
    request = new AbortController();
    const scope = category || 'all';
    const response = await fetch(sitePath(`/tool-data/${scope}/${nextPage}`), { signal: request.signal });
    if (!response.ok) throw new Error('Unable to load tools');
    return response.json() as Promise<ToolPage>;
  }

  async function appendNextPage() {
    if (loading || grid.querySelectorAll('.all-tool-card').length >= total) return;
    loading = true;
    loadMoreButton.disabled = true;
    try {
      if (searchResults) {
        const start = page * pageSize;
        const resultData = await Promise.all(
          searchResults.slice(start, start + pageSize).map((result) => result.data()),
        );
        resultData.forEach((result) =>
          grid.append(
            createCard({
              name: result.meta.title ?? 'Başlıksız',
              slug: result.url,
              summary: result.plain_excerpt ?? '',
              icon: result.meta.image,
              categorySlug: category || undefined,
            }),
          ),
        );
      } else {
        const next = await fetchBrowsePage(page + 1);
        next.tools.forEach((tool) => grid.append(createCard(tool)));
      }
      page += 1;
      updateControls(true);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError'))
        loadStatus.textContent = 'Diğer araçlar yüklenemedi. Yeniden deneyin.';
    } finally {
      loading = false;
      loadMoreButton.disabled = false;
    }
  }

  async function resetBrowse() {
    if (loading) request?.abort();
    loading = true;
    searchResults = undefined;
    page = 1;
    total = totals[category || 'all'] ?? 0;
    grid.replaceChildren();
    try {
      const first = await fetchBrowsePage(1);
      total = first.total;
      first.tools.forEach((tool) => grid.append(createCard(tool)));
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) total = 0;
    } finally {
      loading = false;
    }
    updateControls();
  }

  async function searchTools() {
    const query = searchInput.value.trim();
    if (!query) {
      await resetBrowse();
      return;
    }
    loading = true;
    grid.replaceChildren();
    loadStatus.textContent = 'Araçlar aranıyor…';
    try {
      const api = await loadSearchIndex<PagefindApi>();
      const options: { filters: Record<string, string> } = { filters: { kind: 'tool' } };
      if (category) options.filters.category = category;
      const response = await api.search(query, options);
      searchResults = response.results;
      page = 1;
      total = response.results.length;
      const first = await Promise.all(response.results.slice(0, pageSize).map((result) => result.data()));
      first.forEach((result) =>
        grid.append(
          createCard({
            name: result.meta.title ?? 'Başlıksız',
            slug: result.url,
            summary: result.plain_excerpt ?? '',
            icon: result.meta.image,
            categorySlug: category || undefined,
          }),
        ),
      );
    } catch {
      searchResults = [];
      total = 0;
      loadStatus.textContent = 'Arama şu anda kullanılamıyor. Yeniden deneyin.';
    } finally {
      loading = false;
      updateControls();
    }
  }

  async function chooseCategory(value: string) {
    category = value;
    history.pushState(history.state, '', value ? `/tools/${value}` : '/tools');
    setMenu(false);
    trigger.focus();
    await (searchInput.value.trim() ? searchTools() : resetBrowse());
  }

  trigger.addEventListener('click', () => setMenu(filter.dataset.open !== 'true', true));
  trigger.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setMenu(true, true);
    }
  });
  categoryOptions.forEach((item) =>
    item.addEventListener('click', () => {
      void chooseCategory(item.dataset.value ?? '');
    }),
  );
  menu.addEventListener('keydown', (event) => {
    const current = categoryOptions.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'Escape') {
      event.preventDefault();
      setMenu(false);
      trigger.focus();
      return;
    }
    if (event.key === 'Tab') {
      setMenu(false);
      return;
    }
    let next = current;
    if (event.key === 'ArrowDown') next = (current + 1) % categoryOptions.length;
    else if (event.key === 'ArrowUp') next = (current - 1 + categoryOptions.length) % categoryOptions.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = categoryOptions.length - 1;
    else return;
    event.preventDefault();
    categoryOptions[next]?.focus();
  });
  document.addEventListener('pointerdown', (event) => {
    if (!filter.contains(event.target as Node)) setMenu(false);
  });
  searchInput.addEventListener('input', () => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      void searchTools();
    }, 180);
  });
  window.addEventListener('popstate', () => {
    const segments = location.pathname.split('/').filter(Boolean);
    category = segments.length === 2 && segments[0] === 'tools' ? (segments[1] ?? '') : '';
    searchInput.value = '';
    void resetBrowse();
  });
  loadMoreButton.addEventListener('click', () => {
    void appendNextPage();
  });
  if ('IntersectionObserver' in window) {
    const loadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) void appendNextPage();
      },
      { rootMargin: '320px 0px' },
    );
    loadObserver.observe(loadMore);
  }
  updateControls();
  warmSearchIndexAfterLoad();
}

if (typeof document !== 'undefined') initToolsIndex();
