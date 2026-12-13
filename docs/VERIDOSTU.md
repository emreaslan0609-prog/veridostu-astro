# VeriDostu Astro

Mevcut Astro tasarımı korunur: sol menü, hareketli başlık, senaryo kartları, masaüstü ayrıntı pencereleri, mobil menü ve ürün profilleri aynı bileşenlerle çalışır. Sayfalar derleme sırasında Türkçeleştirilir. Ziyaretçinin tarayıcısından çeviri hizmetine istek gönderilmez.

## Kurulum ve yerel kullanım

Node 22.12+ ve Bun 1.4.4:

```sh
bun install --frozen-lockfile
npm run dev -- --host 127.0.0.1
npm run build
npm run preview -- --host 127.0.0.1
```

Bun kurulu değilse ilk komut yerine `npm exec --yes --package=bun@1.4.4 -- bun install --frozen-lockfile` kullanılabilir. İlk derlemede yerel küçük resimler hazırlanır. Ardından tekrar kullanılır.

## Dağıtım

Varsayılan alan adı `https://veridostu.com`, kök yol `/` değeridir. cPanel’e `dist/` klasörünün içeriğini yükleyin. Site statiktir; çalışan bir Node sunucusu, PHP veya MySQL gerekmez.

GitHub Pages iş akışı şu yapılandırmayı kullanır:

```sh
PUBLIC_SITE_URL=https://emreaslan0609-prog.github.io PUBLIC_BASE_PATH=/veridostu-astro npm run build
PUBLIC_SITE_URL=https://emreaslan0609-prog.github.io PUBLIC_BASE_PATH=/veridostu-astro python3 scripts/veridostu/verify_build.py
```

`main` dalına gönderilen değişiklikler GitHub Pages dağıtımını başlatır. Dizin biçimindeki HTML, alt dizin bağlantıları, JSON veri uçları, fontlar, arama dosyaları, sitemap ve canonical adresleri aynı dağıtım yolunu kullanır. Alan adı değişirse iki ortam değişkenini birlikte düzenleyin.

## İçerik

- Kaynak senaryo rehberleri ve ayrıntılı ürün profilleri Türkçe HTML olarak üretilir. Özgün içerik dosyalarının sabit kimlikleri ve bağlantıları korunur. Türkçe metinler `src/data/translations-tr.json`, ücretlendirme birimleri `src/data/price-units-tr.json` içinde; elle düzeltilen ortak terimler `src/domain/turkish.ts` içindedir.
- Çeviri yalnızca okuyucu metnini ve erişilebilirlik etiketlerini değiştirir. JavaScript, CSS, kod örnekleri, ürün/model adları, URL’ler, teknik kimlikler, kaynak tarihleri ve parasal tutarlar korunur. Teknik arama filtreleri çevrilmez; arama dizini Türkçe çıktıdan oluşturulur.
- “Diğer araçlar”: Hugo’dan taşınmış 812 kısa araç kaydı / 34 kategori. Google favicon hizmetiyle aynı alan adı logoları kullanılır; yüklenemeyen logoda baş harf gösterilir. İlk 24 kayıt HTML’dedir; arama ve sayfalama sayfaya ait JSON üzerinden tarayıcıda çalışır. JavaScript kapalıyken `/araclar/dizin/` tam dizini kullanılabilir.
- Kısa araç detayları, özgün ve ayrıntılı incelemeye dönüşene kadar `noindex, follow` durumundadır. Bunlar gerçek ürün testi gibi sunulmaz. Kaynak incelemesi bulunan yayımlanmış rehberler/profiller ve uygun kategori sayfaları sitemap’te yer alır.
- Model anlık görüntüsü: 466 OpenRouter kaydı; fiyatlar 1 milyon token başına USD. Ürün aboneliğiyle karıştırılmaz.
- Fiyat anlık görüntüsü: 1.183 AGIPicks ürün kaydı, CC BY 4.0 atfı, kaynak para birimi ve fiyat kontrol tarihleri. Eksik fiyat sıfır sayılmaz. Eski TL tahminleri gösterilmez.
- `tools.veridostu.com` ayrı ücretsiz araçlar uygulamasıdır; bu çalışma o projeyi değiştirmez.

Diğer üç önceki GitHub veri kaynağından yeni veri aktarımı yapılmadı; kaynağı ve lisansı kontrol edilmeyen kayıtlar toplam sayıya eklenmez. Kaynaklar sayfası kullanılan veri ile önceki adayları ayırır.

## Veri ve çeviri bakımı

Hugo kaynak projesini değiştirmeden tekrar aktarım:

```sh
python3 scripts/veridostu/import_hugo.py /tam/yol/veridostu-hugo
```

Model/fiyat kaynaklarını manuel yenileme:

```sh
python3 scripts/veridostu/update_snapshots.py
npm run build
```

Kaynak indirme ve lisans kontrolü tamamlanmadan mevcut dosyalar değiştirilmez. Günlük otomatik güncelleme kurulmamıştır. Sayfalardaki tarihli kayıtlar canlı fiyat değildir.

Yeni İngilizce içerik eklenirse önce derleyin, `python3 scripts/veridostu/collect_translation.py` ile metinleri toplayın ve sözlüğe Türkçe karşılıklarını ekleyin. `translate.py` herkese açık metinler için isteğe bağlı dış çeviri yardımcısıdır; normal kurulum, derleme veya ziyaret sırasında çalışmaz. Otomatik çeviri editoryal gözden geçirme gerektirir. `complete_turkish.py`, ilk geçişteki elle tamamlanan çevirileri belgeler. Ürün ekran görüntüleri kaynak dilinde kanıt görselleri olarak korunur.

## Kontroller

```sh
npm run test:veridostu
npm run lint:code
npm run lint:styles
npm run build
python3 scripts/veridostu/verify_build.py
python3 scripts/veridostu/audit_turkish.py
```

`verify_build.py`, bütün HTML bağlantılarını, canonical ve sitemap tutarlılığını, dil etiketlerini ve katalog veri dosyalarını kontrol eder. `audit_turkish.py` elle incelenecek olası dil kalıntılarını `.local-review/untranslated.json` dosyasına yazar; para birimleri ve korunmuş marka adları yanlış pozitif oluşturabilir.

Chrome bulunan macOS ortamında `REVIEW_URL=http://127.0.0.1:4321 node scripts/veridostu/browser_check.mjs` ve `site_check.mjs` ile katalog araması, filtreler, model/fiyat kayıtları, ana arama, açılır ayrıntı pencereleri, mobil menü ve JavaScript kapalı tam dizin doğrulanabilir. Görsel kontrol çıktıları `.local-review/` altında tutulur ve depoya eklenmez.

## Reklam ve lisanslar

AdSense yayıncı kimliği sağlanmadığı için reklam kodu, `ads.txt` veya analitik takibi eklenmedi. Reklam etkinleştirilirken gerçek yayıncı kimliği, yerleşimler, gerekiyorsa uygun rıza hizmeti ve güncel gizlilik metni birlikte yapılandırılmalıdır. AdSense onayı veya gelir garantisi verilmez.

Özgün MIT lisansı `LICENSE`, üçüncü taraf bildirimleri `THIRD_PARTY_NOTICES.md` ve font lisansları `public/fonts/licenses/` içinde korunur. Marka ve ürün görsellerinin hakları otomatik olarak MIT kapsamına girmez. AGIPicks verisinin CC BY 4.0 atfı sayfada ve veri kaydında bulunur.
