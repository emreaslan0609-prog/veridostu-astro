"""Editorial completion for the remaining public copy and recurring labels."""
import json,re
from pathlib import Path
root=Path(__file__).resolve().parents[2];path=root/'src/data/translations-tr.json'
d=json.loads(path.read_text());source=json.loads((root/'src/data/translation-source.json').read_text())
pairs='''Work across devices on Pro and Premier plans.||Pro ve Premier planlarıyla farklı cihazlarda çalışın.
Work in your notes and documents||Notlarınızda ve belgelerinizde çalışın
Work inside supported browsers, word processors, and desktop writing tools.||Desteklenen tarayıcılarda, kelime işlemcilerde ve masaüstü yazı araçlarında çalışın.
Work on formulas or text columns||Formüller veya metin sütunları üzerinde çalışın
Work on manuscripts with other people.||Taslak metinler üzerinde başkalarıyla birlikte çalışın.
Work through problems with guidance||Problemleri rehberlik alarak çözün
Work with WordPress and Google Docs integrations.||WordPress ve Google Dokümanlar entegrasyonlarıyla çalışın.
Work with a finance team||Finans ekibiyle çalışın
Work with equations, expressions, and algebraic transformations.||Denklemler, ifadeler ve cebirsel dönüşümlerle çalışın.
Work with polynomial and graph tools||Polinom ve grafik araçlarıyla çalışın
Work with polynomial operations and equations.||Polinom işlemleri ve denklemlerle çalışın.
Work with teammates in the same spreadsheet and share analysis.||Ekip arkadaşlarınızla aynı elektronik tabloda çalışın ve analizleri paylaşın.
Work with text or vectors||Metin veya vektörlerle çalışın
Work-system access||İş sistemlerine erişim
Workbook editing and export||Çalışma kitabını düzenleme ve dışa aktarma
Workbook, calculations, and charts||Çalışma kitabı, hesaplamalar ve grafikler
Worked algebra steps||Çözülmüş cebir adımları
Worked result||Çözüm sonucu
Worked results||Çözüm sonuçları
Worked steps||Çözüm adımları
Workflow||İş akışı
Workflow actions can scan websites and perform internet research before generating content.||İş akışı eylemleri, içerik üretmeden önce web sitelerini tarayabilir ve internette araştırma yapabilir.
Workflow billing||İş akışı ücretlendirmesi
Workflow credit use||İş akışında kredi kullanımı
Workflow delivery||İş akışının teslimi
Workflow execution||İş akışını çalıştırma
Workflow fit||İş akışına uygunluk
Workflow integration||İş akışı entegrasyonu
Workflow runs consume credits according to their computational complexity, while enterprise scope requires a sales conversation.||İş akışları hesaplama karmaşıklığına göre kredi tüketir; kurumsal kapsam için satış ekibiyle görüşmek gerekir.
Working brief||Çalışma özeti
Working output||Çalışma çıktısı
Working result||Çalışma sonucu
Working surfaces||Çalışma ortamları
Working with writing blocks and code blocks in ChatGPT||ChatGPT’de yazı ve kod bloklarıyla çalışma
Works with Zoom, Google Meet and Microsoft Teams. The recording and transcription page advertises more than 30 languages.||Zoom, Google Meet ve Microsoft Teams ile çalışır. Kayıt ve yazıya dökme sayfasında 30’dan fazla dil desteği belirtilir.
Works with Zoom, Microsoft Teams and Google Meet, with calendar-based auto-join; paid plans add workflow integrations.||Zoom, Microsoft Teams ve Google Meet ile çalışır; takvime göre otomatik katılım sunar. Ücretli planlarda iş akışı entegrasyonları eklenir.
Works with major conferencing apps; bot support is narrower.||Başlıca toplantı uygulamalarıyla çalışır; bot desteği daha sınırlıdır.
Workspace collaboration||Çalışma alanında iş birliği
Workspace context||Çalışma alanı bağlamı
Workspace for sources and the research draft||Kaynaklar ve araştırma taslağı için çalışma alanı
Workspace pages and permitted connected-app context||Çalışma alanı sayfaları ve izin verilen bağlı uygulama bağlamı
Workspace synthesis does not replace external source collection. Keep primary links and claim-level notes beside the draft.||Çalışma alanındaki sentez, dış kaynak toplamayı gereksiz kılmaz. Birincil kaynak bağlantılarını ve her iddiaya ilişkin notları taslakla birlikte saklayın.
Workspace, tools, and model context||Çalışma alanı, araçlar ve model bağlamı
Workspaces require a paid license for every member and all workspace licenses must use the same plan; there is no admin-only license.||Çalışma alanlarında her üye için ücretli lisans gerekir ve tüm lisanslar aynı planda olmalıdır. Yalnızca yöneticiye özel bir lisans yoktur.
World wiki||Kurgu dünyası ansiklopedisi
World-aware drafting||Kurgu dünyası bağlamında taslak oluşturma
Worldbuilding||Kurgu dünyası oluşturma
Write||Yazın
Write a SheetAI formula once and fill it down across spreadsheet rows.||Bir SheetAI formülünü bir kez yazın ve elektronik tablo satırlarına doğru aşağı doldurun.
Write a bounded question||Kapsamı belirli bir soru yazın
Write a brief and a next question||Bir özet ve sonraki soruyu yazın
Write a brief with a clear destination.||Hedefi açık bir çalışma özeti yazın.
Write a compact AI art brief.||Yapay zekâ ile görsel üretimi için kısa bir çalışma özeti yazın.
Write a tense opening chapter without losing the protagonist's restrained voice.||Başkarakterin ölçülü anlatımını koruyarak gerilimli bir açılış bölümü yazın.
Write an image-to-video shot brief.||Görselden videoya dönüşüm için bir çekim özeti yazın.
Write and audit the brief||Çalışma özetini yazın ve kontrol edin
Write and optimize pages with Rankability's Copywriter tools.||Rankability’nin Copywriter araçlarıyla sayfalar yazın ve iyileştirin.
Write and revise stories in a browser-based editor.||Tarayıcı tabanlı düzenleyicide hikâyeler yazın ve düzenleyin.
Write and save drafts inside the content creation platform.||İçerik oluşturma platformunda taslaklar yazın ve kaydedin.
Write company size, industry, geography, role, and disqualifying conditions as fields. Add current customers, open opportunities, competitors, and opted-out contacts to a suppression file.||Şirket büyüklüğünü, sektörü, coğrafyayı, görevi ve eleme koşullarını alanlar hâlinde yazın. Mevcut müşterileri, açık fırsatları, rakipleri ve iletişim iznini geri çeken kişileri hariç tutma listesine ekleyin.
Write down the required crop, dimensions, background, and restrictions on props or text before opening a tool.||Aracı açmadan önce gerekli kırpmayı, boyutları, arka planı, nesne ve metin kısıtlamalarını yazın.
Write each movement independently so the model is not asked to improvise the whole shot.||Modelin bütün çekimi doğaçlamaması için her hareketi ayrı ayrı tarif edin.
Write for several voices or languages.||Birden fazla anlatım biçiminde veya dilde yazın.
Write occasionally and test guided stories.||Ara sıra yazın ve yönlendirmeli hikâye oluşturmayı deneyin.
Write one audience question||Hedef kitlenin bir sorusunu yazın
Write regularly in one language.||Tek bir dilde düzenli olarak yazın.
Write the change goal, affected paths, and the base revision. Add the edge cases that must continue to work. Keep unrelated changes in another pull request.||Değişikliğin amacını, etkilenen dosya yollarını ve temel alınan sürümü yazın. Çalışmaya devam etmesi gereken uç durumları ekleyin. İlgisiz değişiklikleri ayrı bir değişiklik isteğinde tutun.
Write the constraints||Kısıtlamaları yazın
Write the corrected step yourself. Say which rule justifies it, such as distribution, an inverse operation, or a domain restriction. Ask a follow-up only about the part that remains unclear.||Düzeltilmiş adımı kendiniz yazın. Dağılma, ters işlem veya tanım kümesi kısıtlaması gibi hangi kurala dayandığını belirtin. Yalnızca anlaşılmayan bölüm için ek soru sorun.
Write the expansion and substitution check. · Learner attempt needed||Açılımı ve yerine koyarak kontrolü yazın. · Öğrencinin denemesi gerekiyor
Write the question in measurable terms. For margin, state whether to use gross or net revenue, which costs count, and how to handle refunds and missing values.||Soruyu ölçülebilir şekilde yazın. Kâr marjı için brüt mü net mi gelir kullanılacağını, hangi maliyetlerin sayılacağını, iadelerle eksik değerlerin nasıl ele alınacağını belirtin.
Write the question this research must answer: whether to pursue the account, how to prepare a meeting, or which business unit needs a closer look. Set the market and exclude unrelated companies.||Araştırmanın yanıtlayacağı soruyu yazın: müşteri hesabının takip edilip edilmeyeceği, toplantıya nasıl hazırlanılacağı veya hangi iş biriminin daha yakından inceleneceği. Pazarı belirleyin ve ilgisiz şirketleri dışarıda bırakın.
Write the question this research must answer: whether to pursue the prospect, how to prepare a meeting, or which business unit needs a closer look. Set the market and exclude unrelated companies.||Araştırmanın yanıtlayacağı soruyu yazın: potansiyel müşterinin takip edilip edilmeyeceği, toplantıya nasıl hazırlanılacağı veya hangi iş biriminin daha yakından inceleneceği. Pazarı belirleyin ve ilgisiz şirketleri dışarıda bırakın.
Write the subject, setting, framing, lighting, palette, and intended placement. Specify the aspect ratio and any space needed for a headline.||Konuyu, ortamı, kadrajı, ışığı, renk paletini ve kullanım yerini yazın. En boy oranını ve başlık için bırakılacak boşluğu belirtin.
Writers balancing daily drafting with later structural review.||Günlük taslak yazımını daha sonraki yapısal incelemeyle dengeleyen yazarlar.
Writers developing a short piece one section at a time.||Kısa bir metni bölüm bölüm geliştiren yazarlar.
Writers moving from a verified query to a reviewable article draft.||Doğrulanmış bir arama sorgusundan incelenebilir bir makale taslağına geçen yazarlar.
Writers who want corrections while working in familiar apps.||Alıştıkları uygulamalarda çalışırken düzeltme desteği isteyen yazarlar.
Writers who want included AI and a guided path to Kindle files.||Yapay zekâ desteği ve Kindle dosyalarına yönlendirmeli bir geçiş isteyen yazarlar.
Writers who want structure before extensive generation.||Kapsamlı metin üretiminden önce bir yapı oluşturmak isteyen yazarlar.
Writing and debate support||Yazma ve tartışma desteği
Writing and editing||Yazma ve düzenleme
Writing beside source documents||Kaynak belgelerin yanında yazma
Writing context||Yazma bağlamı
Writing goals||Yazma hedefleri
Writing integrations||Yazı araçları entegrasyonları
Writing reports||Rapor yazma
Writing templates||Yazı şablonları
Writing tools for initial evaluation||İlk değerlendirme için yazı araçları
Written explanation or generated working file||Yazılı açıklama veya oluşturulan çalışma dosyası
XLS, XLSX, CSV, or Google Sheets||XLS, XLSX, CSV veya Google E-Tablolar
Yearly billing option shown; 12-month commitment.||Yıllık ödeme seçeneği gösterilir; 12 aylık taahhüt gerekir.
Yes. Basic includes step-by-step symbolic solutions. Plus adds visual aids, animated tutorials, and deeper explanations.||Evet. Basic adım adım sembolik çözümler içerir. Plus görsel yardımcılar, animasyonlu öğreticiler ve daha ayrıntılı açıklamalar ekler.
Yes. FireCut says it remains usable past the quota by using DaVinci Resolve's subtitle track. An internet connection is required when using the plugin.||Evet. FireCut, DaVinci Resolve’un altyazı kanalını kullanarak kota sonrasında da kullanılabileceğini belirtir. Eklentiyi kullanırken internet bağlantısı gerekir.
Yes. FireCut's caption tools can export SRT and VTT files, alongside styled or editable timeline captions.||Evet. FireCut altyazı araçları, biçimlendirilmiş veya zaman çizelgesinde düzenlenebilir altyazıların yanı sıra SRT ve VTT dosyalarını dışa aktarabilir.
Yes. Free has no time limit and includes 10 transcripts and 5 AI credits each month.||Evet. Ücretsiz planın süre sınırı yoktur; her ay 10 döküm ve 5 yapay zekâ kredisi içerir.
Yes. Speaker recognition and task detection are included in the meeting-note feature set.||Evet. Konuşmacı tanıma ve görev belirleme, toplantı notu özelliklerine dahildir.
You alternate between scheduled calls and meetings in the room.||Planlı çevrim içi görüşmeler ile aynı ortamda yapılan toplantılar arasında geçiş yapıyorsanız.
You are comfortable with a full image editor or need control that a one-click background workflow does not provide.||Tam kapsamlı bir görsel düzenleyiciyi rahat kullanıyorsanız veya tek tıklamalı arka plan işlemlerinin sağlamadığı bir kontrol düzeyine ihtiyacınız varsa.
You can stage a scene around a product image. Custom model training is a separate option that requires 6–10 consistent images.||Ürün görselinin çevresinde bir sahne oluşturabilirsiniz. Özel model eğitimi, 6–10 tutarlı görsel gerektiren ayrı bir seçenektir.
You have a product photo and want a controlled placement, a specific background, or several scene directions.||Bir ürün fotoğrafınız varsa ve kontrollü yerleşim, belirli bir arka plan ya da farklı sahne seçenekleri istiyorsanız.
You have a source photo and a clear composition, such as a bottle on a plinth with props placed around it.||Çevresine nesneler yerleştirilmiş bir kaide üzerindeki şişe gibi, kaynak fotoğrafınız ve belirli bir kompozisyonunuz varsa.
You need a branded draft from written material and will review the exported PowerPoint file.||Yazılı içerikten markanıza uygun bir taslak oluşturacak ve dışa aktarılan PowerPoint dosyasını kontrol edecekseniz.
You need background generation or removal and a drag-and-drop layout editor in one workflow.||Aynı iş akışında arka plan oluşturma veya kaldırma ile sürükle bırak düzenleyiciye ihtiyacınız varsa.
You need online and in-person recording with bot-free and bot-assisted options.||Botsuz ve bot destekli seçeneklerle çevrim içi ve yüz yüze kayıt almak istiyorsanız.
You need several listing or marketing scenes from uploaded product images and may want bulk generation.||Yüklenen ürün görsellerinden birden fazla ilan veya pazarlama sahnesi üretmek ve toplu üretim yapmak istiyorsanız.
You need to evaluate a multilingual conversation or turn an existing recording into an editable transcript.||Çok dilli bir konuşmayı değerlendirmek veya mevcut bir kaydı düzenlenebilir döküme dönüştürmek istiyorsanız.
You need to revisit discussions and search related context, rather than only download a transcript.||Yalnızca döküm indirmek yerine konuşmaları yeniden incelemek ve ilişkili bağlamı aramak istiyorsanız.
You prefer a personal notepad during the conversation and want clearer notes afterward.||Görüşme sırasında kişisel not defteri kullanmak ve sonrasında daha anlaşılır notlar elde etmek istiyorsanız.
You value language coverage, search, and a simple usage-based alternative to subscriptions.||Dil desteğine, aramaya ve aboneliklere alternatif olarak kullanıma göre ücretlendirilen basit bir seçeneğe önem veriyorsanız.
You want a dedicated capture-to-checked transcript workspace, separate from the documents where the team works.||Ekibin belgelerinden ayrı, kayıttan kontrol edilmiş döküme kadar uzanan özel bir çalışma alanı istiyorsanız.
You want a dedicated capture-to-follow-up workspace, separate from the documents where the team works.||Ekibin belgelerinden ayrı, kayıttan takip işlemlerine uzanan özel bir çalışma alanı istiyorsanız.
You want a dedicated product-photo workflow with suggested backgrounds, prompts, or image guidance.||Arka plan önerileri, komutlar veya görsel yönlendirmeler sunan özel bir ürün fotoğrafı iş akışı istiyorsanız.
You want a fast route from organized source material to a shareable first draft.||Düzenli kaynak içeriğinden paylaşılabilir bir ilk taslağa hızla ulaşmak istiyorsanız.
You want a notes-first workflow with a free tier and several editing destinations.||Ücretsiz planı ve birden fazla düzenleme hedefi olan, not odaklı bir iş akışı istiyorsanız.
You want predictable meeting counts, transcription minutes, and recording-duration limits.||Toplantı sayısı, yazıya dökme dakikası ve kayıt süresi sınırlarının öngörülebilir olmasını istiyorsanız.
You want scene, angle, aspect-ratio, and resolution controls around an uploaded product image.||Yüklenen ürün görseli için sahne, açı, en boy oranı ve çözünürlük kontrolleri istiyorsanız.
You want to remove or generate a background, then add templates, text, logos, colors, or Adobe Stock assets.||Arka planı kaldırmak veya oluşturmak, ardından şablon, metin, logo, renk ya da Adobe Stock içeriği eklemek istiyorsanız.
Your AI Data Analyst to Create Dashboards and Reports | Bricks||Panolar ve raporlar oluşturan yapay zekâ veri analistiniz | Bricks
Your application reviews JSON||Uygulamanız JSON verisini inceler
Your meeting material arrives from different sources and you want a common transcript-and-summary workflow.||Toplantı içeriğiniz farklı kaynaklardan geliyor ve ortak bir döküm ile özet iş akışı istiyorsanız.
Your meetings happen across devices and you may also import existing recordings.||Toplantılarınız farklı cihazlarda yapılıyor ve mevcut kayıtları da içe aktarmak istiyorsanız.
Your next step is a concise recap or a few selected highlights for someone who missed the call.||Sonraki adımınız, görüşmeye katılamayan biri için kısa bir özet veya seçilmiş önemli bölümler hazırlamaksa.
Your outline has a fixed slide sequence and the final file must stay in an existing presentation workflow.||Taslağınızın slayt sırası sabitse ve son dosyanın mevcut sunum iş akışına uyması gerekiyorsa.
Your question, attempted steps, and study material||Sorunuz, denediğiniz adımlar ve çalışma materyaliniz
Your rough notes, enriched by meeting context.||Toplantı bağlamıyla zenginleştirilmiş kısa notlarınız.
Your source material includes documents, spreadsheets, captions, presentations, or web links.||Kaynak içeriğiniz belgeler, elektronik tablolar, altyazılar, sunumlar veya web bağlantıları içeriyorsa.
Your task. Your path. Your tools.||İhtiyacınız. Yolunuz. Araçlarınız.
Your team already uses Notion and has eligible AI meeting-note access.||Ekibiniz Notion kullanıyor ve yapay zekâ toplantı notlarına uygun erişimi bulunuyorsa.
Your team needs meeting management around the recording, not just a transcript archive.||Ekibinizin yalnızca döküm arşivine değil, kayıt çevresinde toplantı yönetimine ihtiyacı varsa.
Your team needs recordings to feed repeatable professional-service delivery.||Ekibinizin, tekrarlanabilir profesyonel hizmet süreçlerinde kayıtları kullanması gerekiyorsa.
Your typed notes plus meeting audio.||Yazdığınız notlar ve toplantı sesi.
Zapier, Notion, Slack, Attio and other integrations||Zapier, Notion, Slack, Attio ve diğer entegrasyonlar
Zed desktop editor||Zed masaüstü düzenleyicisi
Zero data retention with LLM providers||Büyük dil modeli sağlayıcılarında sıfır veri saklama
Zoom and Google Drive imports||Zoom ve Google Drive’dan içe aktarma
Zoom, Google Meet and Microsoft Teams calls, plus uploaded audio or video files.||Zoom, Google Meet ve Microsoft Teams görüşmeleri ile yüklenen ses veya video dosyaları.
Zoom, Google Meet and Microsoft Teams support||Zoom, Google Meet ve Microsoft Teams desteği
Zoom, Google Meet, Teams, and 39 transcription languages.||Zoom, Google Meet, Teams ve 39 dilde yazıya dökme.
Zoom, Teams and Google Meet meetings.||Zoom, Teams ve Google Meet toplantıları.
sales-export.csv with 18,420 rows from the billing system.||Faturalandırma sisteminden alınmış 18.420 satırlık sales-export.csv dosyası.
Working with writing blocks and code blocks in ChatGPT||ChatGPT’de yazı ve kod bloklarıyla çalışma
on Page SEO||Sayfa içi SEO
open-source||Açık kaynak
in 2026||2026 yılında
· Updated||· Güncellendi
contact-sales||Satış ekibiyle görüşün
standard-mode||Standart mod
privacy||gizlilik
for||için
to||için'''
for line in pairs.splitlines():
 if '||' in line:
  a,b=line.split('||',1);d[a]=b
summaries={
'WriterZen supports on-page SEO research, content scoring, topic coverage, briefs, and repeat optimization workflows.':'WriterZen; sayfa içi SEO araştırması, içerik puanlama, konu kapsamı, çalışma özetleri ve tekrarlanan iyileştirme iş akışlarını destekler.',
'Writesonic combines AI search visibility tracking, site audits, and article generation to help content teams research topics and produce search-oriented drafts.':'Writesonic; yapay zekâ aramalarında görünürlük takibini, site denetimlerini ve makale üretimini birleştirerek içerik ekiplerinin konu araştırmasına ve arama odaklı taslaklar hazırlamasına yardımcı olur.',
'Writesonic combines article research, outlining, writing, and review with brand or author voice controls and search and competitor inputs.':'Writesonic; makale araştırmasını, taslak planlamayı, yazmayı ve incelemeyi marka veya yazar üslubu kontrolleriyle, arama ve rakip verileriyle birleştirir.',
'Writesonic offers Basic, Growth, Enterprise, Agency Starter, and Agency Enterprise plans, with annual billing for its self-serve tiers and custom enterprise pricing.':'Writesonic; Basic, Growth, Enterprise, Agency Starter ve Agency Enterprise planlarını sunar. Bireysel kullanıma açık planlar yıllık faturalandırılır; kurumsal fiyatlar özel olarak belirlenir.',
'Wudpecker records online and in-person meetings, produces editable notes, and supports transcript questions, sharing, and connected follow-up workflows.':'Wudpecker; çevrim içi ve yüz yüze toplantıları kaydeder, düzenlenebilir notlar oluşturur; döküm hakkında soruları, paylaşımı ve bağlı takip iş akışlarını destekler.',
'You.com supports source-oriented online research with product-specific search, review, and output controls.':'You.com, ürüne özel arama, inceleme ve çıktı kontrolleriyle kaynak odaklı çevrim içi araştırmayı destekler.',
'You.com offers the plans listed below on its official pricing material.':'You.com’un resmi fiyatlandırma sayfasında aşağıdaki planlar listelenir.',
'Zed blends language-server completion with AI edit prediction, inline assistance, agents, and configurable model providers.':'Zed; dil sunucusu tabanlı tamamlamayı yapay zekâ düzenleme tahminleri, satır içi yardım, ajanlar ve yapılandırılabilir model sağlayıcılarıyla birleştirir.',
'Zed does not retain prompts or code context by default for Zed-hosted models, subject to documented provider safety-retention exceptions.':'Zed, belgelenmiş sağlayıcı güvenliği istisnaları saklı kalmak üzere, kendi barındırdığı modellerde komutları ve kod bağlamını varsayılan olarak saklamaz.',
'ZoomInfo combines company and contact data, buying signals, account context, and AI prioritization to support sales research and connected CRM workflows.':'ZoomInfo; şirket ve kişi verilerini, satın alma sinyallerini, müşteri hesabı bağlamını ve yapay zekâ önceliklendirmesini birleştirerek satış araştırmasını ve bağlı CRM iş akışlarını destekler.',
'ZoomInfo surfaces organization charts, decision makers, engagement history, hiring, technology, and intent changes, then syncs enriched records and lead routing to CRM workflows.':'ZoomInfo; organizasyon şemalarını, karar vericileri, etkileşim geçmişini, işe alım, teknoloji ve niyet değişimlerini gösterir. Zenginleştirilmiş kayıtları ve potansiyel müşteri yönlendirmelerini CRM iş akışlarıyla eşitler.',
'getimg.ai combines prompt-based image creation with editing and output controls for iterative visual work.':'getimg.ai, görselleri adım adım geliştirmek için komut tabanlı görsel üretimini düzenleme ve çıktı kontrolleriyle birleştirir.',
'getimg.ai fits AI art workflows that need a broad model catalog and production exports.':'getimg.ai, geniş model kataloğu ve üretime uygun dışa aktarma seçenekleri gereken yapay zekâ görsel iş akışlarına uygundur.',
'getimg.ai provides AI image generation and editing tools for creating, refining, and exporting visual artwork.':'getimg.ai; görsel çalışmalar oluşturmak, geliştirmek ve dışa aktarmak için yapay zekâ görsel üretim ve düzenleme araçları sunar.',
'iMean helps travelers narrow flight options and continue to booking.':'iMean, yolcuların uçuş seçeneklerini daraltmasına ve rezervasyona geçmesine yardımcı olur.',
'iMean offers free daily access and a paid unlimited tier.':'iMean, günlük ücretsiz erişim ve ücretli sınırsız plan sunar.',
'invideo combines script planning, AI media generation, and a multitrack video editor, with tools for editing uploaded footage and collaborating on a timeline.':'invideo; senaryo planlamayı, yapay zekâ ile medya üretimini ve çok kanallı video düzenleyicisini birleştirir. Yüklenen görüntüleri düzenleme ve zaman çizelgesinde birlikte çalışma araçları sunar.',
'invideo combines script planning, AI media generation, uploaded-footage editing, and a multitrack timeline for making and revising videos.':'invideo; video oluşturmak ve düzenlemek için senaryo planlamayı, yapay zekâ ile medya üretimini, yüklenen görüntülerin düzenlenmesini ve çok kanallı zaman çizelgesini birleştirir.',
'invideo has Starter, Plus, Max, Team, Scale, and Enterprise plans. Credits, storage, agent access, and per-seat allowances vary across the plans.':'invideo; Starter, Plus, Max, Team, Scale ve Enterprise planlarını sunar. Krediler, depolama, ajan erişimi ve kullanıcı başına kotalar plana göre değişir.',
'iplan.ai creates and edits daily itineraries from travel preferences, with approximate visit times, sharing, map directions, and offline trip access in its app.':'iplan.ai, seyahat tercihlerinden günlük gezi planları oluşturur ve bunları düzenler. Uygulamada yaklaşık ziyaret süreleri, paylaşım, harita yol tarifleri ve çevrim dışı gezi erişimi sunar.',
'iplan.ai turns travel preferences into editable daily itineraries with visit-time estimates, maps, sharing, directions, and offline access in its app.':'iplan.ai; seyahat tercihlerini ziyaret süresi tahminleri, haritalar, paylaşım, yol tarifleri ve çevrim dışı erişim içeren düzenlenebilir günlük gezi planlarına dönüştürür.',
'momondo helps travelers narrow flight options and continue to booking.':'momondo, yolcuların uçuş seçeneklerini daraltmasına ve rezervasyona geçmesine yardımcı olur.',
'momondo provides flight-search access without a subscription plan.':'momondo, abonelik planı gerektirmeden uçuş arama erişimi sunar.',
'neural frames supports image-led video creation with generation controls, production tools, and plan-based capacity.':'neural frames; üretim kontrolleri, yapım araçları ve plana bağlı kapasiteyle görsel odaklı video oluşturmayı destekler.',
"tl;dv provides a Free plan plus paid plans for meeting automation, cross-meeting reports, CRM workflows, and team controls. Public quota details were unavailable during review.":'tl;dv; ücretsiz planın yanı sıra toplantı otomasyonu, toplantılar arası raporlar, CRM iş akışları ve ekip kontrolleri için ücretli planlar sunar. Kaynak incelemesi sırasında herkese açık kota ayrıntılarına erişilememiştir.',
"tl;dv records team meetings, creates clips and AI reports, and sends action items or CRM updates through connected workflows.":'tl;dv; ekip toplantılarını kaydeder, kısa videolar ve yapay zekâ raporları oluşturur, bağlı iş akışları üzerinden eylem maddeleri veya CRM güncellemeleri gönderir.',
}
d.update(summaries)
# Product identifiers, published names and already-Turkish descriptions are never translated.
brands=set(json.loads((root/'src/data/brand-names.json').read_text()))
models=json.loads((root/'src/data/models.json').read_text())['models']
brands.update(v for m in models for v in [m['name'],m['provider']])
catalogue=json.loads((root/'src/data/catalogue.json').read_text())
tr_descriptions={t['description'] for t in catalogue};tr_descriptions|={'— '+x for x in tr_descriptions}
labels={'Writing':'Yazı','Presentation':'Sunum','Search input':'Arama girdisi','Result':'Sonuç','Access':'Erişim','Access and cost':'Erişim ve maliyet','Practical limit':'Kullanım sınırı','Starting material':'Başlangıç içeriği','Editing':'Düzenleme','Planning output':'Çıktıyı planlama','Capture setup':'Kayıt ayarları','Meeting coverage':'Toplantı kapsamı','Review and output':'İnceleme ve çıktı','Input':'Girdi','Output & review':'Çıktı ve inceleme','Access & cost':'Erişim ve maliyet','Data & sharing':'Veriler ve paylaşım'}
def translate_rest(s):
 if s in brands or s.lstrip('~') in brands or s in tr_descriptions or re.search('[çğıöşüÇĞİÖŞÜâÂ]',s):return s
 if s in labels:return labels[s]
 if s in ['© 2026 VeriDostu','ve','metin dizininden','tools.json','aion-labs','contact-sales','standard-mode']:return d.get(s,s)
 if re.fullmatch(r'[a-z][a-z0-9_.~-]*',s):return {'eBook outlines':'E-kitap taslakları'}.get(s,s)
 for pattern,tail in [(r'(.+) logo',' logosu'),(r'(.+) official website screenshot',' resmi web sitesi görüntüsü'),(r'(.+) official product information',' resmi ürün bilgileri'),(r'(.+) official website',' resmi web sitesi'),(r'(.+) official product',' resmi ürünü'),(r'(.+) [Pp]ricing',' fiyatlandırması'),(r'(.+) Features',' özellikleri')]:
  m=re.fullmatch(pattern,s)
  if m:return m[1]+tail
 m=re.fullmatch(r'(.+) official homepage, captured (\d{4}-\d\d-\d\d)',s)
 if m:return f'{m[1]} resmi ana sayfası, görüntü tarihi: {m[2]}'
 if s.endswith(' — Features & Use Cases | VeriDostu'):return s.split(' — ')[0]+' — Özellikler ve kullanım alanları | VeriDostu'
 if ' · ' in s:
  a,b=s.split(' · ',1)
  if a in labels:a=labels[a]
  parts=[labels.get(x,d.get(x,x)) for x in b.split(', ')]
  return a+' · '+', '.join(parts)
 if s.startswith('Writing '):
  return {'Writing AI Tools — VeriDostu':'Yazı için yapay zekâ araçları — VeriDostu','Writing Scenarios':'Yazı senaryoları','Writing Tools':'Yazı araçları','Writing tools':'Yazı araçları'}.get(s)
 if s=='Writing — VeriDostu':return 'Yazı — VeriDostu'
 if ' is an AI tool that ' in s:
  name,rest=s.split(' is an AI tool that ',1);base=name+' '+rest
  if base in d:return name+' bir yapay zekâ aracıdır. '+d[base]
 if ' is an AI tool for ' in s:
  name,rest=s.split(' is an AI tool for ',1)
  if '. ' in rest:
   _,desc=rest.split('. ',1)
   if desc in d:return name+' bir yapay zekâ aracıdır. '+d[desc]
 if s.endswith(' Check practical limits and sources.'):
  base=s[:-len(' Check practical limits and sources.')]
  if base in d:return d[base]+' Kullanım sınırlarını ve kaynakları inceleyin.'
 if s.endswith(' Review the scope, limits, and official sources.'):
  base=s[:-len(' Review the scope, limits, and official sources.')]
  if base in d:return d[base]+' Kapsamı, sınırları ve resmi kaynakları inceleyin.'
 if re.match(r'^[£€₹$][\d.,]+/(?:month|year|member)',s):return s.replace('/member',' / üye').replace('/month',' / ay').replace('/year',' / yıl')
 return None
for _ in range(3):
 for s in source:
  if s not in d:
   t=translate_rest(s)
   if t:d[s]=t
extra={
 'Wordtune — Express yourself with confidence':'Wordtune — Kendinizi güvenle ifade edin',
 'eBook outlines':'E-kitap taslakları',
 'You.com is an AI tool for research tasks. Run web research with source-linked answers, model choice, file analysis, and configurable research agents.':'You.com; kaynak bağlantılı yanıtlar, model seçimi, dosya analizi ve yapılandırılabilir araştırma ajanlarıyla web araştırması yapmanızı sağlayan bir yapay zekâ aracıdır.',
 'Zed is an AI tool for development tasks. A high-performance collaborative code editor with AI edit prediction, inline transformations, agent workflows, hosted models, and bring-your-own-provider options.':'Zed; yapay zekâ düzenleme tahminleri, satır içi dönüşümler, ajan iş akışları, barındırılan modeller ve kendi sağlayıcınızı kullanma seçenekleri sunan yüksek performanslı, birlikte çalışmaya uygun bir kod düzenleyicisidir.',
 'ZoomInfo: The #1 GTM Platform - Sales AI for Lead Generation':'ZoomInfo: Pazara açılma platformu — Potansiyel müşteri bulmak için satış yapay zekâsı',
 'iMean is an AI tool for lifestyle tasks. Compare flight options, fares, and itinerary tradeoffs with iMean.':'iMean; uçuş seçeneklerini, ücretleri ve gezi planı tercihlerini karşılaştırmanıza yardımcı olan bir yapay zekâ aracıdır.',
 'momondo is an AI tool for lifestyle tasks. Compare flight options, fares, and itinerary tradeoffs with momondo.':'momondo; uçuş seçeneklerini, ücretleri ve gezi planı tercihlerini karşılaştırmanıza yardımcı olan bir araçtır.',
 'invideo Editor - Create videos without limits':'invideo Düzenleyici — Videolarınızı oluşturun',
 'iplan.ai - AI Travel Planner App - App Store':'iplan.ai — Yapay zekâ seyahat planlama uygulaması — App Store',
 'iplan.ai - Your smart travel planner':'iplan.ai — Akıllı seyahat planlayıcınız',
 'tl;dv meeting recording and transcription':'tl;dv toplantı kaydı ve yazıya dökme',
 'tl;dv is an AI tool for productivity tasks. Capture team meetings, create reusable clips and reports, and route action items or CRM updates into connected workflows.':'tl;dv; ekip toplantılarını kaydetmek, tekrar kullanılabilir kısa videolar ve raporlar oluşturmak, eylem maddeleri veya CRM güncellemelerini bağlı iş akışlarına aktarmak için kullanılan bir yapay zekâ aracıdır.',
 'aigotools editorial team':'VeriDostu içerik ekibi',
 'aigotools checks AI tools against official vendor pages and records when each source was reviewed. We keep sourced product facts separate from our judgment about where a tool fits, and build each published scenario around a defined task rather than a general popularity ranking.':'VeriDostu, kaynakları belirtilmiş araç bilgilerini kullanım senaryolarıyla birlikte sunar. Ürün özellikleri ile kullanım uygunluğuna ilişkin yorumlar ayrı tutulur. Kaynak kontrol tarihleri özgün kayıtları yansıtır; bunlar VeriDostu tarafından yapılmış yeni ürün testleri değildir.',
 'aigotools is an editorial directory for choosing AI tools by task. Start with the outcome you need, compare the relevant scenario guides, then open a tool profile for sourced product facts, pricing details, and limitations.':'VeriDostu, yapay zekâ araçlarını ihtiyacınıza göre seçmenize yardımcı olan bir içerik dizinidir. Hedefinizi belirleyin, ilgili senaryo rehberlerini karşılaştırın; kaynaklı ürün bilgileri, fiyatlar ve sınırlar için araç profilini açın.',
 '€10 per month when paid yearly.':'Yıllık ödemede aylık 10 €.',
 '€15 per member per month when paid yearly.':'Yıllık ödemede üye başına aylık 15 €.',
 '€20 per member per month when paid yearly.':'Yıllık ödemede üye başına aylık 20 €.',
 '€15/month per member':'Üye başına aylık 15 €',
 '€20/month per member':'Üye başına aylık 20 €',
 '€21 per month when billed annually; €25 on monthly billing.':'Yıllık ödemede aylık 21 €; aylık ödemede 25 €.',
 '€33 per seat per month when billed annually, plus applicable VAT; €39 with monthly billing.':'Yıllık ödemede kullanıcı başına aylık 33 € ve geçerli KDV; aylık ödemede 39 €.',
 '€39 per month when billed annually; €47 on monthly billing.':'Yıllık ödemede aylık 39 €; aylık ödemede 47 €.',
 '₹649 per month, tax included; availability is limited to India.':'Vergi dahil aylık 649 ₹; yalnızca Hindistan’da sunulur.',
}
d.update(extra)
for _ in range(3):
 for s in source:
  if s not in d:
   t=translate_rest(s)
   if t:d[s]=t
path.write_text(json.dumps(d,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
missing=[s for s in source if s not in d]
print(f'{len(d)} translations; remaining: {len(missing)}')
print(json.dumps(missing,ensure_ascii=False,indent=2))
