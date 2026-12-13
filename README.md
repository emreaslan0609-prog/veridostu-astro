# VeriDostu

**Türkçe yapay zekâ araçları, model ve fiyat rehberi.**

[Web sitesi](https://veridostu.com) · [Ücretsiz araçlar](https://tools.veridostu.com) · [Teknik dokümantasyon](docs/VERIDOSTU.md)

VeriDostu, kullanıcıların ihtiyaçlarına uygun yapay zekâ araçlarını keşfetmelerine, kullanım senaryolarını incelemelerine ve model ile ürün fiyatlarını karşılaştırmalarına yardımcı olan Türkçe bir platformdur.

## Özellikler

- Kategorilere ayrılmış yapay zekâ araçları ve ayrıntılı ürün profilleri
- Göreve yönelik kullanım senaryoları ve rehberler
- 812 kısa araç kaydı ve 34 kategoriden oluşan ek katalog
- OpenRouter kaynaklı model ve API fiyat bilgileri
- AGIPicks kaynaklı ürün fiyat bilgileri
- Pagefind ile tarayıcı tabanlı arama
- Mobil uyumlu arayüz ve SEO uyumlu statik sayfalar
- Sitemap, robots.txt ve yapılandırılmış veriler

Fiyatlar tarihli veri anlık görüntülerine dayanır; canlı fiyat garantisi verilmez.

## Teknoloji

Astro, TypeScript, Bun, Pagefind, JSON ve YAML. Statik site mimarisi sayesinde PHP, MySQL veya sürekli çalışan bir Node.js sunucusu gerekmez.

## Yerel kurulum

Node.js 22.12+ ve Bun 1.4.4 gereklidir.

```sh
git clone https://github.com/emreaslan0609-prog/veridostu-astro.git
cd veridostu-astro
bun install --frozen-lockfile
npm run dev -- --host 127.0.0.1
```

## Derleme ve yayınlama

```sh
npm run build
npm run preview
```

Derleme çıktısı `dist/` dizinindedir. GitHub Actions, `main` dalına gönderilen değişikliklerde GitHub Pages dağıtımını başlatır.

Üretim yapılandırması:

```env
PUBLIC_SITE_URL=https://veridostu.com
PUBLIC_BASE_PATH=/
```

## Veri güncelleme ve kontroller

```sh
python3 scripts/veridostu/update_snapshots.py
npm run test:veridostu
npm run build
python3 scripts/veridostu/verify_build.py
```

Veri kaynakları, çeviri bakımı ve ayrıntılı geliştirme talimatları için [teknik dokümantasyona](docs/VERIDOSTU.md) bakın. Ücretsiz araçlar ayrı bir uygulamadır.

## Lisans ve kaynaklar

VeriDostu, AIGOTOOLS Astro projesinden uyarlanmıştır. Özgün MIT lisansı ve telif bildirimleri [LICENSE](LICENSE) dosyasında korunur. Üçüncü taraf marka, logo, ekran görüntüsü ve font hakları kendi koşullarına tabidir. Ayrıntılar: [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). AGIPicks verileri CC BY 4.0 atıf koşullarıyla kullanılır.

---

**VeriDostu — [veridostu.com](https://veridostu.com)**
