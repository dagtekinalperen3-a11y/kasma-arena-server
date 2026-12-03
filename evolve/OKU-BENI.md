# EvolveArena

Kırık bir arenada, her savaşta bedeni değişen küçük bir yaratık. **Tarayıcıda oynanır**,
istersen tek dosya Windows EXE olarak da indirilir.

Tasarım ve "neden böyle" için: [TASARIM.md](TASARIM.md) · Tanıtım planı: [SOSYAL-MEDYA.md](SOSYAL-MEDYA.md)

## Oynamak

| | Klavye | Dokunmatik |
|---|---|---|
| Yürü | WASD / ok tuşları | ekranın sol yarısında parmağını sürükle |
| Atıl (dash) | Boşluk / Shift | ATIL düğmesi |
| Etkileş | E | E düğmesi |
| Kart seç | 1 · 2 · 3 (R: yenile) | karta dokun |
| Duraklat | Esc | II düğmesi |

Saldırılar **kendiliğinden** yapılır; sen yerini, atılmanı ve kartlarını seçersin.

## Bilgisayarda çalıştırmak (geliştirme)

Bir kez [Node.js](https://nodejs.org) (LTS) kur. Sonra bu klasörde:

```bash
npm install
npm run dev
```

Tarayıcıda `http://localhost:5173` aç. Kodda değişiklik yaptıkça sayfa kendini yeniler.

```bash
npm run build      # dist/ klasörüne yayınlanacak sürüm
npm run preview    # dist/ sürümünü dene
```

## Yayınlamak

GitHub'da `evolve/` her değiştiğinde **Actions → "EvolveArena (web + Windows)"** kendiliğinden çalışır:

1. **Tarayıcı linki (GitHub Pages):** reponun *Settings → Pages → Source* ayarını bir kez
   **"GitHub Actions"** yap. Sonra oyun `https://<kullanıcı>.github.io/<repo>/` adresinde açılır.
2. **Windows EXE ve itch.io zip:** *Releases → "evolve-son"* altında `EvolveArena.exe` ve
   `EvolveArena-web.zip`. Bağlantı her zaman aynı kalır:
   `https://github.com/<kullanıcı>/<repo>/releases/download/evolve-son/EvolveArena.exe`
3. **itch.io:** yeni proje → *Kind of project: HTML* → `EvolveArena-web.zip` yükle →
   *This file will be played in the browser* işaretle. Hem tarayıcıda oynanır hem indirilir.
4. **Kendi siten (volvearena.shop):** `dist/` klasörünün içini sitenin bir klasörüne (ör. `/oyna/`)
   olduğu gibi kopyala. Tek gereken statik dosya sunmak.

## Tanıtım videosu kaydetmek (TikTok / Reels / Shorts)

Oyun kendi kendini oynar, 1080×1920 dikey MP4 çıkar, müziği oyunun kendi notalarından:

```bash
npm run dev     # ayrı bir pencerede açık kalsın
npm i -D playwright && npx playwright install chromium   # bir kez
node tools/record-clip.mjs --region 2 --char kor --seconds 20 --skip 100 --caption "Her savaşta bedeni değişen bir yaratık" --out clips/ayaz-kor.mp4
```

Ayarlar: `--region 0-4` · `--char filiz|tosun|kor|sis|saka` · `--skip` (kayıttan önce kaç saniye
oynansın) · `--boss true` (patron savaşı) · `--muts diken,kanat` (başlangıç mutasyonları) ·
`--zoom 0.78` (küçük sayı = daha yakın kamera) · `--gpu true` (ekran kartlı bilgisayarda çok daha hızlı) ·
`--url http://localhost:4173/` (`npm run preview` ile; kayıt sırasında kodu değiştirsen de bozulmaz).

## Dosyalar

```
src/
  main.ts            açılış, sahne geçişleri, sonuç ekranı
  engine/            çizim döngüsü, giriş (klavye + dokunmatik)
  art/               palet, malzemeler, karakter/yaratık/dekor modelleri (hepsi kodla)
  audio/             ses motoru + elle yazılmış müzik
  game/              sefer (run), oyuncu, yaratıklar, patronlar, mermiler, veri tabloları, kayıt
  world/             arena, kamp, dünya haritası
  ui/                kâğıt arayüz, simgeler
desktop/             Windows EXE paketi (Electron)
tools/record-clip.mjs  tanıtım videosu kaydedici
```

Sayıları değiştirmek için: `src/game/data.ts` (karakter, mutasyon, bölge, demirhane),
`src/game/enemies.ts` (yaratık canı/hızı), `src/game/player.ts` (saldırı hasarları).
