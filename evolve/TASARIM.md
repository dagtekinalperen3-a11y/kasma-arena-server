# EvolveArena — Tasarım Belgesi (v0.1)

> Kırık bir arenada, her savaşta bedeni değişen küçük bir yaratık.

Bu belge oyunun **neden böyle** olduğunu anlatır. Yeni bir şey eklerken önce buraya bak:
eklenecek şey aşağıdaki ilkelere uymuyorsa eklenmez.

---

## 1. Eski oyundan ne öğrendik

Eski Arena Bonk / EvolveArena (Python, 83.000 satır) incelendi. Sorunlar:

| Sorun | Ne yaptık |
|---|---|
| Menü tek bir yapay zekâ resmi; oyun içi ise düz çizim. İki ayrı oyun gibi. | Her şey **tek bir elle kurulmuş dünyada**: menü bile kampın kendisi. |
| Ekran okunmuyordu (sayı, halka, parlama yağmuru). | **Parlama yok.** Hasar sayısı küçük ve az. Düşmanlar koyu, oyuncu açık renk. |
| 38 karakter, 20+ silah, kitap, yemin, lanet, pet, kıyafet... hiçbiri akılda kalmıyordu. | **5 karakter, 12 mutasyon, 6 beden kartı.** Her biri gerçekten farklı. |
| 4 harita aynı oyunun 4 rengiydi. | **5 bölge**, her birinin **kendi kuralı** (çamur, buz, lav çatlağı, sis) ve **kendi patronu** var. |
| Devamlılık yoktu: koşu bitince sadece sayı kalıyordu. | **Kamp** büyür (yıkık binalar kurulur, ağaç büyür, dostlar gelir) + **hikâye** ilerler. |
| 5 para birimi (altın, elmas, XP, skor, TL). | **2:** Parça (her şey için) ve Çekirdek (patron başına bir; yeni dost). |
| Şans çarkı, günlük ödül, kumar hissi. | Hiçbiri yok. Önce oyun eğlenceli olsun. |
| Tek dosya 83.000 satır. | TypeScript, küçük modüller (`src/` altında ~15 dosya). |
| .exe antivirüse takılıyordu, Steam uzun sürüyordu. | **Tarayıcıda açılır** (link tıkla, oyna). İsteyen için tek dosya Windows EXE. |

## 2. Üç ilke

1. **Okunurluk her şeyden önce.** 1 saniyelik bir TikTok karesinde bile ne olduğu anlaşılmalı:
   oyuncu açık renk ve konturlu, yaratıklar koyu gövde + tek açık renk göz, tehlike her zaman
   kesik çizgili kırmızı uyarıyla önceden gösterilir.
2. **Elle yapılmış hissi.** Hazır görsel, hazır müzik, yapay zekâ çıktısı yok. Her model kodla
   parça parça kuruluyor (kutu, koni, küre), her nota elle yazılıyor. Kusurlar bilerek bırakıldı:
   taşlar hafif farklı tonda, kartlar hafif eğik.
3. **Değişim görünür olmalı.** Oyunun adı "Evolve". Aldığın her mutasyon karakterin **bedeninde**
   belirir (boynuz, kanat, diken, kıskaç, kuyruk). 3. seviyede "EVRİM" olur ve biçim değişir.

## 3. Oyun döngüsü

```
KAMP ──> HARİTA MASASI ──> BÖLGE SEÇ ──> SEFER (4-5 dk) ──> PATRON ──> KAMP
  ▲                                         │                       │
  └──── parça / çekirdek / hikâye ◀─────────┴── ölsen bile parçanın %60'ı
```

- **Sefer (koşu):** 4–5 dakika dalga dalga yaratık. Öz toplayıp seviye atlarsın; her seviyede
  3 kart: yeni mutasyon / mutasyon yükseltme / imza saldırı / beden. Süre bitince **patron** gelir.
- **Olaylar:** 55 sn'de bir **seçkin yaratık** (taçlı, sandık bırakır), 2. dakikada **kuşatma**
  (çember daralır, boşluk bul), arada **nar** (can).
- **Kamp:** Demirhane (kalıcı güç), Evrim Ağacı (yeni mutasyonlar açar), Yuva (karakter seç / yeni
  dost), Ocak (ayarlar). Binalar önce **yıkık** durur; parça ile kurulunca kampta görünür biçimde değişir.
- **Hikâye:** Giriş + her patrondan sonra kısa kartlar. Sonunda bir dönüş var (Öz Taşı'nın sırrı).

## 4. İçerik

**Karakterler (5):** Filiz (dengeli, tohum atar), Tosun (tank, kabuk darbesi), Kor (alan, yanan
zemin), Sis (çok hızlı yakın dövüş, atılma sonrası kritik), Saka (delen tüy yelpazesi).
Her biri bir patronun ardından Yuva'ya katılır.

**Mutasyonlar (12), 4 beden bölgesi, her bölgede bir tane taşınır:**

| Bölge | Mutasyonlar |
|---|---|
| Baş | Boynuz (atılma hasarı), Anten (seken şimşek), Üçüncü Göz (delen ışın) |
| Sırt | Diken (çevreye diken), Kanat (hız, çift atılma), Kabuk (darbe emen kalkan) |
| Kol | Pençe (yay vuruş), Kıskaç (iri hedefe ağır vuruş), Sarmaşık (yavaşlatan/tutan alan) |
| Kuyruk | İğne (zehir), Topuz (tam tur savurma), Kor Kuyruk (yanan iz) |

Bir bölgeye yeni mutasyon alırsan eskisinin yerini alır: **seçim gerçek bir karar.**

**Bölgeler (5):** Çayır Yıkıntısı → Sisli Bataklık (çamur, sis) → Ayaz Geçidi (kaygan buz) →
Kül Dağı (patlayan çatlaklar) → Arena Kalbi (son). Her bölgenin 6 yaratık türü kendi görünümüyle
(böcek / sülük / kar kurdu / kül cini / taş maske...) ve kendi patronu var.

## 5. Görsel dil

- Kamera: yukarıdan ~55° bakan dar açılı (34°) perspektif — masa üstü diorama.
- Gölgelendirme: 3 basamaklı ton (cel), düz yüzeyler, koyu mor-mürekkep kontur (siyah değil).
- Palet: akşamüstü toprağı — adaçayı yeşili, pişmiş kil, aşı boyası, mürekkep moru.
  Bütün renkler `src/art/palette.ts` içinde; başka yerde renk uydurulmaz.
- Arayüz: krem kâğıt + mürekkep kenar + kaymış düz gölge. Degrade yok, parlama yok.
- Yazı tipi: Alegreya Sans / Alegreya Sans SC (açık lisanslı, kitap havası; oyunlarda nadir).

## 6. Müzik ve ses

Anadolu makamlarıyla elle yazılmış parçalar (`src/audio/music.ts`). Çalgılar kodla sentezleniyor:
saz (Karplus-Strong tel), ney (nefesli sinüs), darbuka (düm/tek/ka), dem.

| Parça | Makam | Usul |
|---|---|---|
| Kamp — "Ocak Başı" | Uşşak | yavaş, ney + kanun |
| Harita — "Yol" | Rast | serbest |
| Savaş A (Çayır, Bataklık) | Hicaz | maksum (4/4) |
| Savaş B (Ayaz, Kül) | Kürdi | 7/8 (2+2+3) |
| Patron — "Karşılama" | Hicaz | 9/8 (2+2+2+3) |
| Son — "Kalp" | Rast | 4/4 |

Perdeler cent olarak yazıldı (Hicaz'ın artık ikilisi, Uşşak'ın segâhı) — 12 eşit aralığa
yuvarlanmadı. Toplama sesi bile Hicaz dizisiyle tırmanır.

## 7. Sırada ne var (yol haritası)

1. **Gerçek oyuncu testi** → denge (sayılar `src/game/data.ts`, `enemies.ts`, `player.ts`).
2. Mutasyon **birleşimleri** (iki EVRİM bir araya gelince yeni biçim: Kanat + Diken = Diken Fırtınası).
3. **Kâbus zorluğu** (temizlenen bölgeler daha zor, daha çok ödül) + bölge başına en iyi süre listesi.
4. Sunucu: mevcut `server.py` hesap/sıralama altyapısı yeni oyuna bağlanır (dünya sıralaması).
5. İngilizce dil.
6. Bir insan sanatçıyla karakter portreleri ve bir besteciyle 2-3 parça (oyun tutunca).
