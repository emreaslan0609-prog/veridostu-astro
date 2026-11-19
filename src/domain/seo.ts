export const metaDescriptionLimits = { min: 140, max: 160 } as const;

const descriptionSuffixes = [
  ' See sources.',
  ' See official sources.',
  ' Check limits and sources.',
  ' Check practical limits and sources.',
  ' Check practical limits and official sources.',
  ' Review the scope, limits, and official sources.',
  ' Review the scope, practical limits, and official sources.',
  ' Review the page scope, practical limits, and official sources.',
  ' Review the page scope, practical limits, related guidance, and official sources.',
  ' Review practical limits, related guidance, and current official sources before deciding if it fits.',
  ' Compare the page scope, practical limits, related guidance, and current official sources before deciding.',
  ' Compare the page scope, practical limits, related guidance, and current official sources before making a decision.',
];

const length = (value: string) => [...value].length;

function shorten(value: string) {
  const characters = [...value];
  const candidate = characters.slice(0, metaDescriptionLimits.max - 1).join('');
  const punctuationBoundary = Math.max(
    candidate.lastIndexOf('.', candidate.length - 1),
    candidate.lastIndexOf(',', candidate.length - 1),
    candidate.lastIndexOf(';', candidate.length - 1),
    candidate.lastIndexOf(':', candidate.length - 1),
  );
  const wordBoundary = candidate.lastIndexOf(' ');
  const boundary = punctuationBoundary >= metaDescriptionLimits.min ? punctuationBoundary : wordBoundary;
  const stem = (boundary >= metaDescriptionLimits.min ? candidate.slice(0, boundary) : candidate)
    .replace(/[\s,;:–—-]+$/u, '')
    .replace(/\s+(?:a|an|and|or|the|to|with)$/iu, '')
    .replace(/[\s,;:–—-]+$/u, '');
  return `${stem}.`;
}

export function fitMetaDescription(value: string) {
  const normalized = value.replace(/\s+/g, ' ').trim();
  const currentLength = length(normalized);
  if (currentLength >= metaDescriptionLimits.min && currentLength <= metaDescriptionLimits.max) return normalized;
  if (currentLength > metaDescriptionLimits.max) return shorten(normalized);

  const suffix = descriptionSuffixes
    .filter((candidate) => {
      const combinedLength = currentLength + length(candidate);
      return combinedLength >= metaDescriptionLimits.min && combinedLength <= metaDescriptionLimits.max;
    })
    .at(-1);
  if (suffix) return `${normalized.replace(/[.!?]+$/u, '')}.${suffix}`;

  const expanded = `${normalized.replace(/[.!?]+$/u, '')}. This page explains the scope, supported workflows, practical limits, and official sources readers can review before choosing an AI tool for the task.`;
  return length(expanded) <= metaDescriptionLimits.max ? expanded : shorten(expanded);
}
