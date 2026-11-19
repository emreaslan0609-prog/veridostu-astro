export type CategoryPresentation = {
  icon: string;
  description: string;
  color: string;
};

const categoryPresentation: Record<string, CategoryPresentation> = {
  Writing: { icon: 'pen', description: 'Draft, rewrite, and shape ideas into clear language.', color: '#d8a878' },
  Design: { icon: 'palette', description: 'Plan and produce visual concepts, assets, and layouts.', color: '#e08eb3' },
  Media: {
    icon: 'video',
    description: 'Build practical workflows for audio, video, and storytelling.',
    color: '#ef8b5f',
  },
  Marketing: { icon: 'megaphone', description: 'Research demand and turn insights into campaigns.', color: '#b7d85a' },
  Sales: { icon: 'target', description: 'Prepare account research, outreach, and sales decisions.', color: '#e16f68' },
  Productivity: { icon: 'clock', description: 'Organize meetings, notes, tasks, and everyday work.', color: '#8fb8e8' },
  Development: { icon: 'code', description: 'Review, explain, and improve software delivery work.', color: '#a58be0' },
  Data: { icon: 'chart', description: 'Structure, inspect, and communicate data with confidence.', color: '#6fc19a' },
  Research: { icon: 'search', description: 'Find sources, map evidence, and synthesize findings.', color: '#62b8bd' },
  Education: {
    icon: 'education',
    description: 'Explain concepts and create focused learning paths.',
    color: '#e5bd55',
  },
  Business: {
    icon: 'briefcase',
    description: 'Support repeatable finance and operations workflows.',
    color: '#91ae73',
  },
  Lifestyle: {
    icon: 'compass',
    description: 'Plan personal projects, travel, and everyday choices.',
    color: '#e48c70',
  },
};

export function getCategoryPresentation(name: string): CategoryPresentation {
  return (
    categoryPresentation[name] ?? {
      icon: 'spark',
      description: 'Explore practical AI workflows for this category.',
      color: '#a77bfa',
    }
  );
}
