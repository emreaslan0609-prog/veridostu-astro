import type { APIRoute } from 'astro';
import { absoluteSiteUrl } from '../domain/site';
export const GET: APIRoute = ({ site }) =>
  new Response(
    `# VeriDostu\n\n> Türkçe yapay zekâ araçları kataloğu. Kaynak kayıtları bağımsız ürün testi değildir.\n\n${[
      ['/', 'Araçlar'],
      ['/modeller', 'Model anlık görüntüsü'],
      ['/fiyatlar', 'Fiyat anlık görüntüsü'],
      ['/kaynaklar', 'Kaynaklar ve lisanslar'],
    ]
      .map(([path, label]) => `- [${label}](${absoluteSiteUrl(path!, site)})`)
      .join('\n')}\n`,
    { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
  );
