import type { APIRoute, GetStaticPaths } from 'astro';
import { toolDirectory, type ToolDirectoryItem } from '../../domain/tool-directory';

const pageSize = 24;

type ToolPage = {
  category: string;
  page: number;
  tools: ToolDirectoryItem[];
  total: number;
};

export const getStaticPaths: GetStaticPaths = async () => {
  const directory = await toolDirectory();
  const sources = [['all', directory.tools], ...Object.entries(directory.byCategory)] as Array<
    [string, ToolDirectoryItem[]]
  >;

  return sources.flatMap(([category, tools]) =>
    Array.from({ length: Math.ceil(tools.length / pageSize) }, (_, index) => ({
      params: { path: `${category}/${index + 1}` },
      props: {
        category,
        page: index + 1,
        tools: tools.slice(index * pageSize, (index + 1) * pageSize),
        total: tools.length,
      } satisfies ToolPage,
    })),
  );
};

export const GET: APIRoute = ({ props }) =>
  new Response(JSON.stringify(props), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
