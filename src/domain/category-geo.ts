export const categoryPublishedAt = '2026-09-17';
export const categoryModifiedAt = '2026-09-17';

export const categoryCitation = {
  quote:
    'Creating trustworthy AI requires balancing each of these characteristics based on the AI system’s context of use.',
  sourceName: 'NIST Artificial Intelligence Risk Management Framework 1.0',
  sourceUrl: 'https://www.nist.gov/publications/artificial-intelligence-risk-management-framework-ai-rmf-10',
};

type CategoryPageMode = 'scenarios' | 'tools';

export function categoryGuideCopy(name: string, description: string, itemCount: number, mode: CategoryPageMode) {
  const noun = mode === 'scenarios' ? 'scenario guides' : 'tool profiles';
  return {
    overview:
      mode === 'scenarios'
        ? `${description} This category contains ${itemCount} published ${noun}. Each guide starts with a specific input and expected output, then compares tools within that task.`
        : `${description} This category contains ${itemCount} published ${noun}. Each profile keeps sourced product facts and pricing separate from our judgment about a tool’s fit for a specific task.`,
    comparison: `Compare ${name} AI tools by the result you need, not by feature count alone. Check the required input, the output you can review, the limits that affect repeated use, and the current plan terms before choosing a product.`,
    context: `Context determines whether a ${name} tool is suitable for a particular job. A useful comparison names the task, preserves product limitations, and links factual claims to sources that readers can inspect.`,
  };
}

export function categoryStructuredData({
  site,
  canonical,
  name,
  description,
  mode,
  items,
}: {
  site: URL;
  canonical: URL;
  name: string;
  description: string;
  mode: CategoryPageMode;
  items: Array<{ name: string; url: string }>;
}) {
  const pageName = mode === 'scenarios' ? `${name} AI scenarios` : `${name} AI tools`;
  const pageId = `${canonical.href}#collection`;
  const guideId = `${canonical.href}#guide`;
  const copy = categoryGuideCopy(name, description, items.length, mode);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': pageId,
        url: canonical.href,
        name: pageName,
        description,
        author: { '@id': new URL('/#organization', site).href },
        publisher: { '@id': new URL('/#organization', site).href },
        datePublished: categoryPublishedAt,
        dateModified: categoryModifiedAt,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: items.length,
          itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            url: new URL(item.url, site).href,
          })),
        },
        hasPart: { '@id': guideId },
      },
      {
        '@type': 'Article',
        '@id': guideId,
        headline: `How to choose ${name} AI ${mode === 'scenarios' ? 'workflows' : 'tools'}`,
        description: `${copy.overview} ${copy.comparison} ${copy.context}`,
        mainEntityOfPage: { '@id': pageId },
        author: { '@id': new URL('/#organization', site).href },
        publisher: { '@id': new URL('/#organization', site).href },
        datePublished: categoryPublishedAt,
        dateModified: categoryModifiedAt,
        citation: categoryCitation.sourceUrl,
      },
    ],
  };
}
