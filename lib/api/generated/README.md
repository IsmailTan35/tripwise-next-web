`npm run gen:api` bu klasöre `schema.d.ts` yazar (API'nin `/openapi/v1.json` belgesinden).
Dosya elle düzenlenmez; repoya eklenir ki CI API olmadan derleyebilsin.

Alan dosyaları bu tipleri `Dto<"...">` (`../types.ts`) üzerinden kullanır; belgenin tel
biçiminden saptığı yerler için ana README'deki "API tipleri" bölümüne bakın.
