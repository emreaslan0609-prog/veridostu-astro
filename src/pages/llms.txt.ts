import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL('https://example.com');
  return new Response(
    `# AIGOTOOLS Astro

> An AI tools directory with task-focused guides and product profiles backed by source references.

- [Scenario directory](${new URL('/', origin)}): Browse task-focused workflows.
- [Tool directory](${new URL('/tools', origin)}): Browse product profiles.
- [Sitemap](${new URL('/sitemap.xml', origin)}): Discover indexable pages.
`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
};
