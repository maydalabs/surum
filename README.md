# Sürüm

**[25 saniyelik filmi izle ve paneli dene](https://maydalabs.github.io/surum/)** · [Model testleri](test/model.test.mjs) · [Durum geçişleri](lib/model.ts)

Bir geliştirici v42’yi gönderdi. Sağlık kontrolü HTTP 200 döndürdü. Ziyaretçi hâlâ v41’i görüyor. Neden?

[![Sürüm filminin kapak görseli. Ziyaretçi iki sürüm arasından v41’e yönlendiriliyor.](public/poster.jpg)](https://maydalabs.github.io/surum/)

En kısa deneme için **Zaman aşımı** senaryosunu aç. İlk isteğin süresini doldur, kontrolü yinele ve iki yanıtı sırayla al. Aynı sürümden iki başarılı yanıt gelir. Yalnızca son isteğin yanıtı geçişi açar. Trafik ancak yönlendirme adımında değişir.

| Deneme | Kontrol edilen davranış |
| --- | --- |
| Geciken yanıt | v41’den gelen başarılı yanıt v42’yi doğrulayamaz. |
| Zaman aşımı | Sistemin beklediği kontrol numarası değişince önceki sonucun geçerliliği biter. |
| Hatalı yanıt | HTTP 503 alan aday trafik alamaz. |
| Geri dönüş | v42’ye geçtikten sonra 1.000 istekte 84 sunucu hatası görülür. Trafik v41’e geri alınabilir. |
| Normal yayın | Derleme, doğrulama ve yönlendirme ayrı adımlarda gerçekleşir. |

## Nasıl çalışıyor?

Next.js App Router, React, TypeScript ve Tailwind CSS ile hazırlanmış, statik olarak dışa aktarılan bir arayüz. Her senaryo sıralı olaylardan oluşur. Panel, trafik şeması ve kayıtlar aynı olay dizisinden hesaplanır. Olay geçmişindeki adımları seçmek simülasyonu geri sarar. Geri dönüş ise geçmişi koruyan yeni bir yönlendirme olayıdır.

Model testleri, yinelenen olaylar ve sırası değişen yanıtlar dahil olmak üzere 11 örnek olaydan oluşan 1.771.561 farklı altı adımlı diziyi tarar. Doğrulanmamış bir adayın trafik alamadığını ve geri dönüşün ancak geçişten sonra gerçekleştiğini denetler.

## Yerel çalışma

Node.js 24.15+ ile proje dizininde çalıştırın.

```sh
npm install
npm test
npm run typecheck
npm run dev
```

Geliştirme adresi [localhost:3000/surum/](http://localhost:3000/surum/). GitHub Pages için temiz bir çalışma dizininde `npm run build` komutu statik siteyi `docs/` altında hazırlar. Sunum dosyaları, yazı tipleri ve Türkçe altyazılar yereldir. Manrope lisansı [burada](public/Manrope-license.txt).

## Kapsam

[Hosted Cloud’un Git ile otomatik yayın özelliğinden](https://www.hosted.cloud/tr/hosting/nodejs-hosting) ilham alan bağımsız bir prototip. Hosted Cloud’un gerçek panelini veya üretim kurallarını temsil etmez. Veriler, istekler, süreler ve hata oranları kurgusaldır. Uygulama hiçbir sunucuya yayın yapmaz.

Tek ortam ve tek aday sürüm varsayılır. Üretimde yayın yetkisi, ortam kimliği, geçerli sürüm ve son kontrol sunucuda birlikte doğrulanmalıdır. Eşzamanlı değişiklikler ve veri tabanı geçişlerinin geri alınabilirliği ayrıca ele alınmalıdır.

Mehmet Emin Mayda · Codex desteğiyle hazırlanmıştır.
