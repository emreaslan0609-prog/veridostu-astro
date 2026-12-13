import type { APIRoute } from 'astro';
import { catalogueCards } from '../../domain/catalogue';
export function getStaticPaths() {
  return ['tools', 'models', 'prices'].map((kind) => ({ params: { kind } }));
}
export const GET: APIRoute = ({ params }) =>
  new Response(JSON.stringify(catalogueCards(params.kind || 'tools')), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
