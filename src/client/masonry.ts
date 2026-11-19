type Placement = { column: number; top: number; height: number };
type MasonryPlan = { placements: Placement[]; height: number };

function random(seed: number) {
  return () => {
    let value = (seed += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffledRatios(count: number, seed: number) {
  const next = random(seed);
  const ratios: number[] = [];
  while (ratios.length < count) {
    const group = [
      3 / 2,
      3 / 2,
      3 / 2,
      3 / 2,
      4 / 3,
      4 / 3,
      4 / 3,
      4 / 3,
      4 / 3,
      1,
      1,
      1,
      1,
      4 / 5,
      4 / 5,
      4 / 5,
      4 / 5,
      2 / 3,
      2 / 3,
      16 / 9,
    ];
    for (let index = group.length - 1; index > 0; index--) {
      const target = Math.floor(next() * (index + 1));
      [group[index], group[target]] = [group[target]!, group[index]!];
    }
    for (const ratio of group) if (ratios.length < count) ratios.push(ratio);
  }
  return ratios;
}

function neighborCost(plan: MasonryPlan, ratios: number[], gap: number) {
  let score = 0;
  for (let leftIndex = 0; leftIndex < plan.placements.length; leftIndex++) {
    for (let rightIndex = leftIndex + 1; rightIndex < plan.placements.length; rightIndex++) {
      if (ratios[leftIndex] !== ratios[rightIndex]) continue;
      const left = plan.placements[leftIndex]!;
      const right = plan.placements[rightIndex]!;
      const distance = Math.abs(left.column - right.column);
      const overlap = Math.min(left.top + left.height, right.top + right.height) - Math.max(left.top, right.top);
      if (distance === 0 && Math.abs(left.top + left.height + gap - right.top) < 2) score += 3;
      else if (distance === 1 && overlap > 0) score += 1 + overlap / Math.min(left.height, right.height);
    }
  }
  return score;
}

export function rhythmRatios(count: number, seed: number, columns = 3, width = 320) {
  let best: number[] = [];
  let cost = Infinity;
  for (let attempt = 0; attempt < 192; attempt++) {
    const candidate = shuffledRatios(count, (seed + Math.imul(attempt, 2654435761)) >>> 0);
    const plan = planMasonry(
      candidate.map((ratio) => width / ratio),
      columns,
      seed,
    );
    const score = neighborCost(plan, candidate, 18);
    if (score < cost) {
      best = candidate;
      cost = score;
      if (score === 0) break;
    }
  }
  return best;
}

export function planMasonry(heights: number[], columns: number, seed: number, gap = 18): MasonryPlan {
  const ends = Array<number>(columns).fill(0);
  const next = random(seed);
  const placements = heights.map((measurement, index) => {
    const height = Math.ceil(measurement);
    const shortest = Math.min(...ends);
    const candidates = ends.flatMap((end, column) => (end === shortest ? [column] : []));
    const column = index < columns ? index : candidates[Math.floor(next() * candidates.length)]!;
    const top = ends[column]!;
    ends[column] = top + height + gap;
    return { column, top, height };
  });
  return { placements, height: placements.length ? Math.max(...ends) - gap : 0 };
}

function initMasonry() {
  const grid = document.querySelector<HTMLElement>('#categories');
  if (!grid || !document.body.classList.contains('home-directory')) return;
  const masonryGrid = grid;
  const cards = [...masonryGrid.querySelectorAll<HTMLElement>('[data-guide]')];
  const state = history.state as { aigoHome?: { seed?: number } } | null;
  const seed = state?.aigoHome?.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]!;
  const initialColumns = innerWidth > 1100 ? 3 : innerWidth > 740 ? 2 : 1;
  const configuredRatios = cards.map((card) => Number(card.dataset.coverRatio));
  const ratios =
    initialColumns === 1 || configuredRatios.every((ratio) => ratio > 0)
      ? configuredRatios.map((ratio) => (ratio > 0 ? ratio : 1))
      : rhythmRatios(
          cards.length,
          seed,
          initialColumns,
          (masonryGrid.clientWidth - 18 * (initialColumns - 1)) / initialColumns,
        );
  let pending = 0;

  cards.forEach((card, index) => {
    const ratio = ratios[index] ?? 1;
    card.style.setProperty('--card-ratio', String(ratio));
    card.dataset.cardShape = ratio > 1 ? 'landscape' : ratio < 1 ? 'portrait' : 'square';
  });

  function layout() {
    const columns = innerWidth > 1100 ? 3 : innerWidth > 740 ? 2 : 1;
    const visible = cards.filter((card) => !card.hidden);
    masonryGrid.style.setProperty('--masonry-columns', String(columns));
    cards.forEach((card) => {
      card.style.gridColumn = '';
      card.style.gridRow = '';
    });
    if (columns === 1) {
      delete masonryGrid.dataset.masonryReady;
      document.dispatchEvent(new Event('aigo:masonry'));
      return;
    }
    masonryGrid.dataset.masonryReady = 'true';
    const plan = planMasonry(
      visible.map((card) => card.offsetHeight),
      columns,
      seed,
    );
    visible.forEach((card, index) => {
      const place = plan.placements[index]!;
      card.style.gridColumn = String(place.column + 1);
      card.style.gridRow = `${place.top + 1} / span ${place.height}`;
    });
    document.dispatchEvent(new Event('aigo:masonry'));
  }
  function queue() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(layout);
  }
  addEventListener('resize', queue);
  addEventListener('load', queue, { once: true });
  document.fonts?.ready.then(queue);
  document.addEventListener('aigo:masonry-request', queue);
  queue();
}

if (typeof document !== 'undefined') initMasonry();
