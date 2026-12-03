# EvolveArena — TikTok / Reels / Shorts planı

**Gerçekçi not:** Hesaplarına ben doğrudan paylaşım yapamam (erişimim yok; TikTok'un otomatik
paylaşım sistemi de uygulama onayı istiyor). Ben videoyu, başlığı, açıklamayı ve takvimi
hazırlarım; **paylaş tuşuna sen basarsın.** Aynı dikey video üç platforma da gider.

## Strateji: "devlog" — oyunu değil, hikâyeni anlat

Tek başına oyun yapan biri için en çok tutan format, oyunun reklamı değil **yapım hikâyesi**.
İnsanlar seni takip eder, oyun çıkmadan kitle oluşur. Bizim elimizde güçlü bir hikâye var:

> "Yapay zekâya benzeyen oyunumu çöpe attım. Her şeyi elle, baştan yapıyorum."

Bu cümle bu dönemde çok kişinin hissettiği bir şeye dokunuyor: AI çıktısından bıkkınlık.

### Kurallar
- **İlk 1 saniye:** görüntü + büyük yazı. Logo ya da giriş yok.
- 15–25 saniye. Son 2 saniyede soru sor ("Hangi mutasyonu ekleyeyim?"): yorum = erişim.
- Her videoda **tek** fikir.
- Saat: Türkiye için hafta içi **19:00–22:00**, hafta sonu 13:00–15:00.
- Biyografide tek link: itch.io sayfası (ya da GitHub Pages linki). "Tarayıcıda oyna, ücretsiz."
- Gelen her yoruma ilk saatte cevap ver.

## İlk 14 gün

| Gün | Video | Ekrandaki ilk yazı | Kayıt |
|---|---|---|---|
| 1 | Eski menü (AI resmi) → yeni kamp, yan yana | "Oyunumun yapay zekâya benzediğini fark ettim" | eski ekran görüntüsü + kamp |
| 2 | Bir karakterin bedeni 3 aşamada değişiyor | "Her savaşta bedeni değişen bir yaratık" | `--muts kanat` + kart seçimi |
| 3 | Darbuka + saz müziği, makam anlatımı | "Müziği yapay zekâya yaptırmadım. Hicaz makamında elle yazdım" | ses ağırlıklı, oyun arkada |
| 4 | Kuşatma anı: çember daralıyor | "Çember daralıyor. Nereden kaçarsın?" | `--region 0 --skip 110` |
| 5 | İlk patron: Kök Dev | "Bu patronu 4 dakikada yenebilir misin?" | `--boss true --region 0` |
| 6 | Kod → model: bir böceğin kodla kurulması | "Bu böceği tek bir resim kullanmadan yaptım" | ekran kaydı (kod + sonuç) |
| 7 | Soru videosu | "Bir sonraki mutasyonu siz seçin: A mı B mi?" | iki mutasyon görüntüsü |
| 8 | Ayaz Geçidi: kaygan buz | "Bu bölgede durmak bile zor" | `--region 2 --char tosun` |
| 9 | Kül Dağı: patlayan çatlaklar | "Yer kırmızıya dönünce kaç" | `--region 3 --char kor` |
| 10 | Seçilen mutasyonun eklenmesi | "Dün siz seçtiniz, bugün oyunda" | yeni mutasyon |
| 11 | 5 karakter tanıtımı (her biri 3 sn) | "Hangisiyle oynardın?" | 5 kısa kesit |
| 12 | Önce/sonra: eski 83.000 satır vs yeni | "83.000 satırlık kodu çöpe attım" | dosya ekranı + oyun |
| 13 | Son patron (spoiler'sız ipucu) | "Arena'nın kalbinde ne var?" | `--region 4 --boss true` |
| 14 | "Oyna" çağrısı | "Ücretsiz, tarayıcıda. Link profilde." | en iyi anlar karışık |

## Hazır açıklamalar

**TikTok / Reels:**
> Yapay zekâya benzeyen oyunumu çöpe attım, her şeyi elle baştan yapıyorum. Gün 2: her savaşta
> bedeni değişen bir yaratık 🌱 Hangi mutasyonu ekleyeyim?
> #oyungeliştirme #indiegame #gamedev #devlog #indiedev #türkoyun #roguelike #survivorslike

**YouTube Shorts başlığı:**
> Her savaşta bedeni değişen bir yaratık yaptım (yapay zekâ yok) #shorts #indiegame

## Video kaydetmek

`OKU-BENI.md` → "Tanıtım videosu kaydetmek". Örnek:

```bash
node tools/record-clip.mjs --region 0 --char filiz --seconds 18 --skip 110 --caption "Çember daralıyor. Nereden kaçarsın?" --out clips/gun4.mp4
```

## Ne ölçeceğiz

Her video için: izlenme, **ortalama izleme süresi**, yorum sayısı, profil ziyareti.
3 videoda bir neyin tuttuğuna bakıp sonraki videoları ona göre çekeriz. İlk 14 günün amacı
viral olmak değil, **hangi tür videonun tuttuğunu öğrenmek.**
