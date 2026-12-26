# tripwise-next-web

TripWise'ın arayüzü: otobüs seferi arama, koltuk seçimi, rezervasyon ve (sahte) ödeme, biletlerim, AI seyahat asistanı ve firma yönetimi.

Bütün ekranlar gerçek API'ye bağlıdır: giriş ve kayıt, sefer arama, koltuk haritası, rezervasyon (koltuk tutma, yolcu bilgileri, ödeme), biletlerim (liste, ayrıntı, iade tutarı gösterilerek iptal), asistan sohbeti ve yönetim (sefer yönetimi, doluluk raporu, rezervasyon, otobüs ve güzergâh listeleri). Ödeme sahtedir: API gerçek bir ödeme sağlayıcısına bağlı değildir, ekranda test kartları listelenir. Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4.

## Ekranlar

| | |
|---|---|
| Sefer arama sonuçları ![Sefer arama sonuçları](docs/screenshots/search-results.jpg) | Koltuk haritası ![Koltuk haritası](docs/screenshots/seat-map.jpg) |
| Ödeme (sahte ödeme uyarısı, test kartları, geri sayım) ![Ödeme](docs/screenshots/payment.jpg) | Bilet (PNR ve bilet numaraları) ![Bilet](docs/screenshots/ticket.jpg) |
| Asistan sohbeti (araç çağrısı görünür) ![Asistan sohbeti](docs/screenshots/assistant-chat.jpg) | Doluluk raporu ![Doluluk raporu](docs/screenshots/occupancy-report.jpg) |
| Asistanın onay kartı (taslak, kalan süre, "Onayla") ![Onay kartı](docs/screenshots/assistant-draft-card.jpg) | |

## Akışlar

### Rezervasyon ve ödeme

1. Koltuk haritasında "Rezervasyona devam et" `POST /api/reservations` çağırır; API koltukları 10 dakika tutar ve taslak döner. Koltuk o arada alınmışsa (409) harita yenilenir ve hangi koltuğun gittiği yazılır.
2. `/checkout/{id}` sayfası adımı **rezervasyonun API'deki durumundan** türetir (Draft: yolcu bilgileri, PendingPayment: ödeme, Confirmed: bilet, Expired/Cancelled: süre doldu). Sayfa yenilense de kullanıcı doğru adımda kalır. Geri sayım `expiresAt` alanından hesaplanır; süre dolunca aramaya dönüş sunulur.
3. Ödeme `Idempotency-Key` başlığı ister. Anahtarın yaşam döngüsü tek dosyadadır: `components/booking/payment-attempt.ts`. Bir **ödeme denemesi** (rezervasyon + kart gövdesi) için anahtar bir kez üretilir; çift tıklama, ağ hatası, 503 ve 409 "işlem sürüyor" yanıtlarında **aynı anahtar** yeniden gönderilir, böylece para iki kez çekilmez. Kesin yanıtta (402 ret, 422) ya da kart bilgisi değişince yeni deneme, yani yeni anahtar başlar. Ekran anahtarın ilk sekiz karakterini ve kaçıncı gönderim olduğunu gösterir.
4. 402 (ret), 503 (sağlayıcı yanıt vermedi) ve 409 (işlem sürüyor) ayrı uyarılarla gösterilir.

### Asistan

`POST /api/assistant/chat` birkaç saniyeden birkaç dakikaya kadar sürebilir: bekleme balonu geçen süreyi sayar, istek iptal edilebilir, 240 saniyede (`NEXT_PUBLIC_ASSISTANT_TIMEOUT_SECONDS`) istemci zaman aşımı mesajı çıkar. API model çağrısını kendi tarafında keserse (503) "Model şu an yanıt vermedi" uyarısı ve aynı mesajı yeniden gönderme düğmesi gösterilir. Cevabın üstünde araç çağrıları (ad, parametre özeti), altında politika kaynakları (belge, bölüm) listelenir. Sefer araması yapılan cevaplarda bağlantı, araç çağrısının parametrelerinden kurulur. Sohbet kimliği URL'de durur (`?c=`), sayfa yenilenince geçmiş yüklenir.

Asistan koltuk ayırırsa (`create_reservation_draft`) yanıttaki `drafts[]` her taslak için bir onay kartı taşır; `DraftReservationCard` bunu sefer, koltuklar, tutar ve kalan süreyle çizer. "Onayla" kullanıcıyı yukarıdaki yolcu ve ödeme adımlarına götürür; yolcu bilgileri `POST /api/assistant/drafts/{id}/confirm` ile gider. Ödemeyi her zaman kullanıcı yapar; arayüz asistanın metninden hiçbir işlem tetiklemez. Kart konuşma geçmişinden de geri gelir ve taslağın güncel durumunu okur: onaylanmış, ödenmiş, iptal edilmiş ya da süresi dolmuş taslakta "Onayla" düğmesi çıkmaz. Kartın veri biçimi tek yerdedir: `lib/api/assistant.ts` içindeki `AssistantDraft` (şemadaki `AssistantDraftCardDto`).

API'nin çıktı denetimi devreye girerse (`guardrails[]` dolu; ör. model olmamış bir ödemeyi söylediğinde) mesajın altında sabit metinli bir uyarı gösterilir.

### Yönetim

Firma yöneticisi yalnızca kendi firmasını, Admin firma seçerek hepsini görür. Sefer güncelleme isteğinde `rowVersion` gönderilir; kayıt o arada değişmişse (409) form "kayıt başka biri tarafından değişti" uyarısını ve "Güncel kaydı yükle" düğmesini gösterir. Doluluk raporu tarih aralığı alır (en çok 366 gün); çubuk grafik kütüphanesiz, CSS ile çizilir ve aynı veri tabloda da durur. Otobüs ve güzergâh ekranları şimdilik salt okunur listedir.

API ayrı bir repodadır (`tripwise-api`, .NET 10) ve `http://localhost:5080` adresinde çalışır. Arayüz **3100** portunu kullanır.

## Çalıştırma

Gereken: Node 22.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Arayüz `http://localhost:3100` adresinde açılır.

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Geliştirme sunucusu (3100) |
| `npm run build` | Üretim derlemesi (`.next/standalone`) |
| `npm run start` | Derlenmiş uygulamayı 3100'de çalıştırır |
| `npm run lint` | ESLint |
| `npm run typecheck` | Rota tiplerini üretir ve `tsc --noEmit` çalıştırır |
| `npm run gen:api` | API'nin OpenAPI belgesinden TypeScript tipleri üretir (aşağıda) |

### Ortam değişkenleri

| Değişken | Varsayılan | Açıklama |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:5080` | API'nin tarayıcıdan erişilen adresi |
| `NEXT_PUBLIC_API_MOCK` | boş (gerçek API) | `1` ise istekler API yerine sahte veri katmanına gider |
| `NEXT_PUBLIC_ASSISTANT_TIMEOUT_SECONDS` | `240` | Tarayıcının bir asistan cevabını en fazla kaç saniye bekleyeceği |

Hepsi `NEXT_PUBLIC_` olduğu için **derleme sırasında** pakete gömülür; değiştirince sunucuyu yeniden başlatın (Docker'da `--build-arg`).

### API olmadan çalışma (sahte veri kipi)

`.env.local` içine `NEXT_PUBLIC_API_MOCK=1` yazın ya da tek seferlik:

```powershell
$env:NEXT_PUBLIC_API_MOCK = "1"; npm run dev
```

Sahte katman (`lib/api/mock/`) istemci katmanının **arkasında** durur: `fetch` yerine geçer ve gerçek `Response` döndürür. Sayfalar, oturum sağlayıcısı, 401 yenilemesi ve hata çevirisi farkı bilmez. Kapsamı: sağlık, giriş/kayıt/yenileme/çıkış/`me`, duraklar, firmalar, sefer arama, sefer ayrıntısı, koltuk listesi. Diğer uç noktalar (rezervasyon, ödeme, asistan, yönetim) 404 `ProblemDetails` döner; bu ekranlar sahte kipte hata durumunu gösterir, denemek için gerçek API gerekir. Yanıt biçimleri gerçek API'yle aynı tiplerden derlenir; veri ise farklıdır (her hatta sefer vardır, koltukların bir kısmı dolu gelir). Veri, ROADMAP'teki örnek evrene uyar (üç firma, sekiz şehir, 30 günlük sefer, İzmir–Ankara'da her akşam 500 TL altı bir sefer) ve sabit tohumla üretildiği için her yüklemede aynıdır.

Deneme hesapları (yalnızca sahte kipte; giriş sayfası tek tıkla doldurur): `yolcu@tripwise.test`, `firma@tripwise.test`, `admin@tripwise.test`. Parola `lib/api/mock/data.ts` içindeki `MOCK_PASSWORD` sabitidir.

Sahte kip kapalıyken API'ye ulaşılamazsa sayfalar çökmez: kabukta kırmızı bir "API'ye ulaşılamıyor" şeridi, veri bekleyen bölümde de aynı başlıkta bir hata durumu ve "Yeniden dene" düğmesi görünür. API geri gelince şerit kendiliğinden kalkar.

### Docker

```powershell
docker build -t tripwise-next-web .
docker run --rm -p 3100:3100 tripwise-next-web
```

Çok aşamalı derleme, `output: "standalone"` çıktısını `node:22-slim` üzerinde `node` kullanıcısıyla çalıştırır. Compose tanımı bu repoda değil, `tripwise-api/docker-compose.yml` içindedir.

## Klasör yapısı

```
app/                      Rotalar. Sayfa dosyaları incedir: başlık + ilgili görünüm bileşeni.
  layout.tsx              Yazı tipleri, tema betiği, AppShell
  globals.css             Tasarım belirteçleri (renk, yazı, boşluk, köşe) ve .ticket-* stilleri
  page.tsx                Ana sayfa: sefer arama formu
  trips/                  Sonuç listesi (/trips?origin=..) ve koltuk seçimi (/trips/[id])
  checkout/[id]/          Rezervasyonu tamamlama: yolcu bilgileri ve ödeme
  login/ register/        Giriş ve kayıt
  tickets/                Biletlerim (liste) ve bilet ayrıntısı (/tickets/[id])
  assistant/              Asistan sohbeti
  admin/                  Yönetim: seferler, occupancy/, reservations/, buses/, routes/
components/
  ui/                     Ortak bileşenler: Button, Field/Input/Select, DatePicker, Card/TicketCard,
                          Badge, Table, Pagination, Dialog, Toast, EmptyState, ErrorState, Skeleton ...
  shell/                  AppShell (üst gezinme), RouteGuard, UserMenu, ThemeToggle, ApiStatusBanner, Page
  auth/                   LoginForm, RegisterForm
  trips/                  SearchForm, TripResults, TripFilters, TripCard, SeatMap, TripDetailView
  booking/                CheckoutView, PassengerStep, PaymentStep,
                          payment-attempt.ts (Idempotency-Key yaşam döngüsü)
  tickets/                TicketList, TicketDetail (iade tutarı ve iptal)
  assistant/              AssistantChat, MessageBubble, ToolCallIndicator, SourceList,
                          DraftReservationCard, Composer
  admin/                  TripsAdmin, TripFormDialog, OccupancyReport, ReservationsAdmin, FleetLists
lib/
  nav.ts                  ROTA TABLOSU: gezinme öğeleri ve erişim kuralları tek yerde
  api/                    Tipli API istemcisi (aşağıda)
  auth/                   AuthProvider ve useAuth
  hooks/                  useApiQuery (GET isteğini bileşene bağlar), useToday, useNow (geri sayım)
  format.ts               Saat/tarih (Europe/Istanbul), para, süre biçimleri
  validation.ts           Form doğrulama yardımcıları
  theme.ts, cn.ts
  cities.ts               Yalnızca sahte veri katmanı kullanır; arayüz şehirleri API'den alır
```

### Tasarım dili

Görsel fikir basılı otobüs biletidir: sıcak kâğıt zemin, mürekkep rengi yazı, **kiremit** birincil eylem rengi (`accent`), **petrol** güzergâh/bilgi/seçili durum rengi (`route`). Saat, fiyat, koltuk numarası ve tarih gibi "bilet verisi" eş aralıklı yazı tipiyle basılır; sefer kartları çentikli, kesik çizgili bilet koçanıdır (`TicketCard`).

- Renkler `app/globals.css` içinde CSS değişkenidir ve açık/koyu tema için iki kez tanımlanır. Bileşenler sabit renk kodu yazmaz; `bg-surface`, `text-muted`, `border-line`, `bg-route-soft` gibi Tailwind sınıflarını kullanır.
- Yazı tipleri: Instrument Sans (gövde, `font-sans`), Bricolage Grotesque (başlık, `font-display`), JetBrains Mono (bilet verisi, `font-mono`).
- Tema `<html data-theme>` ile seçilir; tercih `localStorage`'da durur, ilk boyamadan önce satır içi betikle uygulanır (parlama olmaz).

## API istemci katmanı (`lib/api/`)

```
client.ts        api.get/post/put/delete, Authorization başlığı, belirteç yenileme (tek çağrı),
                 newIdempotencyKey(), sahte katmana yönlendirme
errors.ts        ApiError: ProblemDetails ve ağ hatalarının tek tipi (kind, status, code, fieldErrors);
                 toFormErrors: hatayı form alanlarına ve genel uyarıya dağıtır
types.ts         Dto<"...">: üretilen şemadan tel biçimi; Paged<T>, Role ve ortak tipler
tokens.ts        Belirteç deposu
reachability.ts  "API'ye ulaşılıyor mu" durumu
auth.ts  trips.ts  reservations.ts  assistant.ts  admin.ts  reports.ts  system.ts   (alan dosyaları)
mock/            Sahte veri katmanı
generated/       npm run gen:api çıktısı
```

Sayfalar ve bileşenler yalnızca `@/lib/api`'den içe aktarır ve asla doğrudan `fetch` çağırmaz:

```ts
import { ApiError, searchTrips } from "@/lib/api";

try {
  const page = await searchTrips({ origin: "İzmir", destination: "Ankara", date: "2026-12-27" });
} catch (err) {
  if (err instanceof ApiError && err.kind === "network") { /* API kapalı */ }
}
```

Bileşen içinde GET istekleri için `useApiQuery(key, fetcher)` kullanılır; yükleniyor/hata/veri durumlarını ve `reload` işlevini döndürür, anahtar değişince önceki isteği iptal eder.

**Belirteç yenileme.** Erişim belirteci 15 dakikalıktır; yenileme belirteci tek kullanımlıktır ve her yenilemede değişir. API eski bir yenileme belirtecinin ikinci kez kullanılmasını saldırı sayar ve kullanıcının **tüm** oturumlarını kapatır. Bu yüzden istemci yenilemeyi üç yerde tekilleştirir:

- Süresi dolmuş (ya da dolmak üzere olan) belirteçle istek atmaz; önce yeniler. Yine de 401 gelirse **bir kez** yeniler ve isteği yeniden dener.
- Aynı sekmede eşzamanlı istekler tek bir `POST /api/auth/refresh` çağrısını paylaşır (`refreshInFlight`).
- Sekmeler arasında Web Locks kilidi (`navigator.locks`) yenilemeleri sıraya dizer; sırası gelen sekme depodaki güncel belirteci okur.

Yenileme 400/401 ile reddedilirse belirteçler silinir ve oturum sağlayıcısı anonim duruma geçer. Ağ hatası, 429 ve 5xx geçici sayılır: belirteç korunur.

**Hata gösterimi.** API hataları `ProblemDetails` döndürür: `detail` Türkçe açıklama, `code` makinece okunur kod (`auth.invalid_credentials`, `auth.email_taken`, `trip.not_found`, `validation.failed`), doğrulama hatalarında `errors` (camelCase alan adı -> mesajlar). `ApiError.message` önce `detail`'i, yoksa türe göre Türkçe varsayılanı kullanır (`title` çerçevenin İngilizce durum adı olabilir). Formlar `toFormErrors(err, alanlar)` ile alan hatalarını alanın altına, gerisini genel uyarıya yazar; liste ekranları `ErrorState` ile alan mesajlarını listeler.

**Idempotency.** `payReservation(id, body, key)` anahtarı zorunlu ister. Anahtar kullanıcının niyeti başına bir kez `newIdempotencyKey()` ile üretilir ve yeniden denemelerde aynı anahtar gönderilir.

### API tipleri

Sözleşmenin tek kaynağı çalışan API'nin OpenAPI belgesidir. API ayaktayken:

```powershell
npm run gen:api
```

Bu komut `http://localhost:5080/openapi/v1.json` belgesinden `lib/api/generated/schema.d.ts` üretir (`openapi-typescript`); dosya repoya eklenir ki CI API olmadan derleyebilsin. Bütün alan dosyalarındaki tipler, enum'lar ve hata gövdesi (`ProblemDetails`: `code`, `traceId`) dahil, şemadan türetilir: `export type Reservation = Dto<"ReservationDto">`. API'de bir alan değişirse `gen:api` sonrası tip denetimi kırılır.

Belge tel üstündeki JSON'dan birkaç yerde sapar; bunlar elle düzeltilir:

| Belgede | Gerçekte | Düzeltme |
|---|---|---|
| Sayılar `number \| string` | JSON'da her zaman sayı | `Wire<T>` (`types.ts`) birleşimi `number`'a indirir |
| `TimeWindow` büyük harfle (`"Evening"`) | Sorgu dizesinde harf büyüklüğüne bakılmaz; arayüz adresleri küçük harf kullanır | `trips.ts` içinde elle yazılmış birleşim |
| Asistan mesajında `role: string`, araç çağrısında `arguments: JsonElement` | `"user"` / `"assistant"`; düz JSON nesnesi | `assistant.ts` içinde daraltılır |
| `roles: string[]`, `busLayout: string` | Üç rol; `"2+1"` / `"2+2"` | `auth.ts` ve `trips.ts` içinde daraltılır |

## Oturum ve belirteçler

API farklı bir kökende (`:5080`) çalışır ve kimliği `Authorization: Bearer <jwt>` başlığıyla ister; giriş yanıtı erişim ve yenileme belirtecini JSON gövdesinde döndürür (çerez yazmaz). Bu sözleşmede belirteçleri tarayıcı JavaScript'i taşımak zorundadır.

| Belirteç | Nerede | Neden |
|---|---|---|
| Erişim (JWT, 15 dk) | Bellek + `sessionStorage` | Sekmeye özeldir, sekme kapanınca silinir. Yalnızca bellekte dursaydı her sayfa yenilemesi bir yenileme belirteci harcardı (aşağıda) |
| Yenileme (tek kullanımlık) | `localStorage` | Oturum sekme kapanınca da sürsün ve sekmeler arasında paylaşılsın |

**Neden erişim belirteci `sessionStorage`'da.** Yenileme belirteci tek kullanımlıktır ve API eski belirtecin yeniden kullanımında tüm oturumları kapatır. Yanıtı tarayıcıya ulaşmadan kesilen bir yenileme (ör. sayfa yüklenirken yeniden yenilemek) belirteci sunucuda harcanmış, tarayıcıda eski bırakır; sonraki açılış oturumu düşürür. Erişim belirteci sayfa yenilemesinden sağ çıkınca açılışta yenileme gerekmez (`GET /api/auth/me` yeter) ve bu pencere 15 dakikada bire iner.

**Ödünleşim.** İki depoyu da sayfada çalışan her betik okuyabilir; bir XSS açığı belirteçleri çalabilir. Bunu sınırlayanlar: sayfada üçüncü taraf betik yok, React çıktıyı kaçışlar, erişim belirteci kısa ömürlü, yenileme belirteci tek kullanımlık ve çalınıp kullanılırsa API bunu yeniden kullanımdan fark edip oturumları kapatır, çıkışta sunucuda iptal edilir (`/api/auth/logout`). Daha güvenli seçenek yenileme belirtecini `HttpOnly; Secure; SameSite` çerezde tutmaktır; bu, API'nin çerez yazmasını (ve CORS'ta `credentials` iznini) ya da arayüzün önüne bir BFF katmanı (Next.js route handler) koymayı gerektirir, yani bir API sözleşmesi kararıdır. O yöne gidilirse yalnızca `lib/api/tokens.ts` ve `client.ts` içindeki yenileme değişir.

Başka bir sekmede çıkış yapılırsa (`storage` olayı) bu sekme de anonim duruma geçer.

Bunun bir sonucu: **rota koruması istemci tarafındadır** (`components/shell/RouteGuard.tsx`), çünkü sunucu (Next.js) belirteci göremez. Koruma bir arayüz kolaylığıdır; asıl yetki denetimi her istekte API'dedir.

## Yeni sayfa eklemek

1. `lib/nav.ts` içindeki `ROUTES` dizisine **bir satır** ekleyin:
   ```ts
   { href: "/reports", label: "Raporlar", access: ["CompanyAdmin", "Admin"], icon: "chart" },
   ```
   - `access`: `"public"`, `"guest"` (yalnızca giriş yapmamış), `"auth"` (giriş gerekir) ya da rol dizisi.
   - `icon` verilirse öğe üst gezinmede görünür; yalnızca koruma kuralı istiyorsanız `nav: false`.
   - Alt yollar üst satırın kuralını devralır (`/admin` satırı `/admin/trips/42`'yi de korur).
2. `app/reports/page.tsx` dosyasını oluşturun; görünümü `components/reports/` altında kendi klasörünüze yazın.

Kabuk, gezinme ve rota koruması başka hiçbir dosyaya dokunmadan çalışır. Başka satırları yeniden sıralamayın ya da biçimlendirmeyin; paralel çalışan oturumlar aynı dosyaya satır ekler.

Sayfa iskeleti için `Page` (`components/shell`), durumlar için `SkeletonList`, `ErrorState`, `EmptyState` hazırdır. `useSearchParams` kullanan bir istemci bileşenini sayfada `<Suspense>` ile sarın (bkz. `app/trips/page.tsx`).

## Yeni API alanı eklemek

1. `lib/api/<alan>.ts` dosyasını açın; tipleri ve `api.get/post/...` çağıran işlevleri yazın:
   ```ts
   import { api } from "./client";
   import type { Paged, PageQuery } from "./types";

   export type Coupon = { id: string; code: string };

   export function listCoupons(query: PageQuery = {}, signal?: AbortSignal) {
     return api.get<Paged<Coupon>>("/api/coupons", { query, signal });
   }
   ```
2. `lib/api/index.ts` içine `export * from "./<alan>";` satırını ekleyin.
3. (İsteğe bağlı) Sahte kipte de çalışsın isterseniz `lib/api/mock/index.ts` içindeki `ROUTES` dizisine bir satır ekleyin.

Var olan alan dosyaları (`reservations.ts`, `assistant.ts`, `admin.ts`, `reports.ts`) dalga 3 oturumlarına aittir; her oturum yalnızca kendi dosyasını düzenler.

## CI

`.github/workflows/ci.yml`: `npm ci`, lint, tip denetimi ve build. API'ye ihtiyaç duymaz.
