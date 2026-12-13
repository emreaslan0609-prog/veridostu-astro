import { sitePath } from './site';
export const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
export const categoryPath = (primary: string) => sitePath(`/scenarios/${slugify(primary)}`);

export const scenarioPath = (primary: string, scenarioSlug: string) =>
  sitePath(`/scenarios/${slugify(primary)}/${slugify(scenarioSlug)}`);

export const toolCategoryPath = (category: string) => sitePath(`/tools/${slugify(category)}`);

export const toolPath = (category: string, toolSlug: string) =>
  sitePath(`/tools/${slugify(category)}/${slugify(toolSlug)}`);

export const normalizeToolPath = (value: string, category = 'all') => {
  const rawPath = value.trim();
  if (/^https?:\/\//.test(rawPath)) return rawPath;

  const pathname = `/${rawPath.replace(/^\.?\//, '')}`.replace(/\/+$/, '');
  const legacyMatch = /^\/tools\/([a-z0-9-]+)$/.exec(pathname);
  if (legacyMatch) return toolPath(category, legacyMatch[1]!);
  return /^\/[a-z0-9-]+$/.test(pathname) ? toolPath(category, pathname.slice(1)) : sitePath(pathname);
};

const categoryPathPattern = /^\/scenarios\/([a-z0-9-]+)$/;
const scenarioPathPattern = /^\/scenarios\/([a-z0-9-]+)\/([a-z0-9-]+)$/;
const toolPathPattern = /^\/tools\/([a-z0-9-]+)\/([a-z0-9-]+)$/;

const normalizedPathname = (pathname: string) => {
  const prefix = (import.meta.env?.BASE_URL || '/').replace(/\/$/, '');
  const local = prefix && pathname.startsWith(prefix + '/') ? pathname.slice(prefix.length) : pathname;
  return local.replace(/\/+$/, '') || '/';
};

export const matchCategoryPath = (pathname: string) => {
  const match = categoryPathPattern.exec(normalizedPathname(pathname));
  if (!match) return undefined;
  return { primary: match[1]! };
};

export const matchScenarioPath = (pathname: string) => {
  const match = scenarioPathPattern.exec(normalizedPathname(pathname));
  return match ? { category: match[1]!, slug: match[2]! } : undefined;
};

export const matchToolPath = (pathname: string) => {
  const match = toolPathPattern.exec(normalizedPathname(pathname));
  return match ? { category: match[1]!, slug: match[2]! } : undefined;
};

export const isCategoryPath = (pathname: string) => Boolean(matchCategoryPath(pathname));
export const isScenarioPath = (pathname: string) => Boolean(matchScenarioPath(pathname));
export const isToolPath = (pathname: string) => Boolean(matchToolPath(pathname));
export const contentPreviewEnabled = () => Boolean(import.meta.env?.DEV) || process.env.CONTENT_PREVIEW === 'true';
export const visibleStatus = (status: string) =>
  status === 'published' || (status === 'candidate' && contentPreviewEnabled());
