// Oyunun bütün içerik tabloları. Sayılar burada; davranış game/ klasöründe.

export type Slot = 'bas' | 'sirt' | 'kol' | 'kuyruk';
export const SLOT_NAMES: Record<Slot, string> = { bas: 'BAŞ', sirt: 'SIRT', kol: 'KOL', kuyruk: 'KUYRUK' };

export interface CharDef {
  id: string; name: string; title: string; desc: string; sigName: string; sigDesc: string;
  hp: number; speed: number; armor: number; color: number; unlockRegion: number;
}

export const CHARACTERS: CharDef[] = [
  { id: 'filiz', name: 'FİLİZ', title: 'Tohumdan doğan', desc: 'Dengeli. Uzaktan vurur, kalabalıktan sıyrılır.',
    sigName: 'Tohum Atışı', sigDesc: 'En yakın yaratığa sert bir tohum fırlatır. Ustalaştıkça çoğalır ve delip geçer.',
    hp: 100, speed: 5.0, armor: 0, color: 0x9bc25b, unlockRegion: -1 },
  { id: 'tosun', name: 'TOSUN', title: 'Kil kabuklu', desc: 'Yavaş ama yıkılmaz. Önündekini savurur.',
    sigName: 'Kabuk Darbesi', sigDesc: 'Önündeki yayı ezer, yaratıkları geri savurur. Ustalaştıkça yer sarsılır.',
    hp: 150, speed: 4.3, armor: 0.15, color: 0xc56a3f, unlockRegion: 0 },
  { id: 'kor', name: 'KOR', title: 'Kül semenderi', desc: 'Alan hasarı. Yaktığı yer bir süre yanar.',
    sigName: 'Kor Topu', sigDesc: 'Uzaktaki kalabalığa kor fırlatır; düştüğü yer patlar ve tutuşur.',
    hp: 90, speed: 5.0, armor: 0, color: 0xf29b38, unlockRegion: 1 },
  { id: 'sis', name: 'SİS', title: 'Gölge tilki', desc: 'Çok hızlı, kırılgan. Pençesiyle yakın dövüşür.',
    sigName: 'Çifte Pençe', sigDesc: 'Önündeki yaya art arda iki pençe. Atılma (dash) sonrası ilk vuruş kritik.',
    hp: 80, speed: 5.9, armor: 0, color: 0x8a7f98, unlockRegion: 2 },
  { id: 'saka', name: 'SAKA', title: 'Sarı kanat', desc: 'Delen tüylerle sıra sıra temizler.',
    sigName: 'Tüy Yelpazesi', sigDesc: 'Yelpaze gibi açılan, delip geçen tüyler atar. Ustalaştıkça yelpaze genişler.',
    hp: 85, speed: 5.3, armor: 0, color: 0xd9a441, unlockRegion: 3 },
];

export interface MutDef { id: string; slot: Slot; name: string; levels: [string, string, string]; tier: number }

// tier: 0 başta açık, 1-2 Evrim Ağacı ile açılır.
export const MUTATIONS: MutDef[] = [
  { id: 'boynuz', slot: 'bas', name: 'Boynuz', tier: 0, levels: [
    'Atılırken (dash) değdiğin yaratıklara 30 hasar, geri savurur.',
    'Atılma hasarı 55, atılma bekleme süresi -%20.',
    'EVRİM — Atılma sonunda yer patlar: çevreye 80 hasar.'] },
  { id: 'anten', slot: 'bas', name: 'Anten', tier: 1, levels: [
    'Her 2,2 sn yakındaki 3 yaratığa seken şimşek (14 hasar).',
    '5 yaratığa seker, 20 hasar.',
    'EVRİM — 8 sekme, 1,4 sn\'de bir, kısa sersemletme.'] },
  { id: 'goz', slot: 'bas', name: 'Üçüncü Göz', tier: 2, levels: [
    'Her 3 sn en kalabalık yöne delen ışın (40 hasar).',
    'Işın kalınlaşır, 65 hasar.',
    'EVRİM — Işın yavaşça döner ve 1,2 sn yakar.'] },
  { id: 'diken', slot: 'sirt', name: 'Diken', tier: 0, levels: [
    'Her 2,5 sn çevrene 6 diken saçarsın (12 hasar).',
    '10 diken, 16 hasar.',
    'EVRİM — 14 diken, delip geçer, 1,6 sn\'de bir.'] },
  { id: 'kanat', slot: 'sirt', name: 'Kanat', tier: 0, levels: [
    'Hız +%10, atılma bekleme süresi -%15.',
    'Hız +%18, atılma bekleme süresi -%30.',
    'EVRİM — İki kez art arda atılabilirsin; atılma tüy bıçakları saçar.'] },
  { id: 'kabuk', slot: 'sirt', name: 'Kabuk', tier: 1, levels: [
    'Her 8 sn bir darbeyi tamamen emen kalkan.',
    'Kalkan 5 sn\'de bir yenilenir, zırh +%8.',
    'EVRİM — Kalkan kırılınca çevreye 60 hasar ve geri itme.'] },
  { id: 'pence', slot: 'kol', name: 'Pençe', tier: 0, levels: [
    'Her 1,2 sn yürüdüğün yöne pençe savurursun (18 hasar).',
    'İki yana savurur, 24 hasar.',
    'EVRİM — Çevreni saran tam tur, kanatır (zaman içinde hasar).'] },
  { id: 'kiskac', slot: 'kol', name: 'Kıskaç', tier: 2, levels: [
    'Her 3 sn en iri yakın yaratığı kıstırır: 60 hasar.',
    '100 hasar, 2,3 sn\'de bir.',
    'EVRİM — Kıstırılan yaratık ezilip patlar, çevresine sıçrar.'] },
  { id: 'sarmasik', slot: 'kol', name: 'Sarmaşık', tier: 1, levels: [
    'Her 4 sn yakın bir alanı sarmaşık sarar: yavaşlatır, 8 hasar/sn.',
    'Alan büyür, 12 hasar/sn.',
    'EVRİM — Sarmaşık yaratıkları yerinde tutar (kök).'] },
  { id: 'igne', slot: 'kuyruk', name: 'İğne', tier: 0, levels: [
    'Vuruşların %20 ihtimalle zehirler (3 sn, 6 hasar/sn).',
    '%35 ihtimal, 9 hasar/sn.',
    'EVRİM — Zehirden ölen yaratık zehir bulutu bırakır.'] },
  { id: 'topuz', slot: 'kuyruk', name: 'Topuz', tier: 0, levels: [
    'Her 3,5 sn kuyruğunla tam tur savurursun (26 hasar, geri itme).',
    '40 hasar, daha geniş.',
    'EVRİM — Savuruş yeri çatlatır, sersemletir.'] },
  { id: 'korkuyruk', slot: 'kuyruk', name: 'Kor Kuyruk', tier: 2, levels: [
    'Yürürken arkanda yanan iz bırakırsın (10 hasar/sn).',
    'İz uzar, 16 hasar/sn.',
    'EVRİM — İz patlayan kor taneleri bırakır.'] },
];
export const MUT_BY_ID = Object.fromEntries(MUTATIONS.map((m) => [m.id, m])) as Record<string, MutDef>;

export interface StatDef { id: string; name: string; desc: string; max: number }
export const STATS: StatDef[] = [
  { id: 'guc', name: 'Güç', desc: 'Bütün hasar +%12', max: 6 },
  { id: 'ceviklik', name: 'Çeviklik', desc: 'Saldırı hızı +%10', max: 6 },
  { id: 'yurek', name: 'Yürek', desc: 'Azami can +20 ve 20 can doldurur', max: 6 },
  { id: 'miknatis', name: 'Mıknatıs', desc: 'Toplama alanı +%35', max: 4 },
  { id: 'ayak', name: 'Ayak', desc: 'Yürüme hızı +%6', max: 4 },
  { id: 'odak', name: 'Odak', desc: 'Saldırı alanı ve menzil +%10', max: 5 },
];

export interface RegionDef {
  id: number; name: string; sub: string; boss: string; bossTitle: string; mechanic: string;
  hp: number; dmg: number; duration: number; parts: number;
}

export const REGIONS: RegionDef[] = [
  { id: 0, name: 'Çayır Yıkıntısı', sub: 'Arenanın dış avlusu. Ot, taş ve böcek.', boss: 'KÖK DEV', bossTitle: 'Avlunun Bekçisi',
    mechanic: 'Bölge kuralı yok. Öğren, güçlen.', hp: 1, dmg: 1, duration: 240, parts: 40 },
  { id: 1, name: 'Sisli Bataklık', sub: 'Arenanın su kanalları çöktü, bataklık kaldı.', boss: 'KURBAĞA ANA', bossTitle: 'Sazlığın Kraliçesi',
    mechanic: 'Çamur gölleri seni yavaşlatır. Sis uzağı gizler.', hp: 1.35, dmg: 1.12, duration: 255, parts: 60 },
  { id: 2, name: 'Ayaz Geçidi', sub: 'Kuzey tribünleri buzun altında.', boss: 'AYAZ BEKÇİSİ', bossTitle: 'Donmuş Kapının Muhafızı',
    mechanic: 'Buz kaygandır: durmak zaman alır.', hp: 1.75, dmg: 1.25, duration: 270, parts: 80 },
  { id: 3, name: 'Kül Dağı', sub: 'Arenanın ocakları hiç sönmedi.', boss: 'KÖRÜK', bossTitle: 'Ocakların Nefesi',
    mechanic: 'Yerdeki çatlaklar uyarıdan sonra patlar.', hp: 2.05, dmg: 1.35, duration: 285, parts: 100 },
  { id: 4, name: 'Arena Kalbi', sub: 'Öz Taşı burada çatladı.', boss: 'ÇATLAK TAŞ', bossTitle: 'Kırık Öz',
    mechanic: 'Her şeyden biraz. Son savaş.', hp: 2.5, dmg: 1.45, duration: 300, parts: 150 },
];

// --------------------------- KAMP / KALICI GELİŞİM ---------------------------

export interface UpgDef { id: string; name: string; desc: string; costs: number[] }
export const FORGE_UPGRADES: UpgDef[] = [
  { id: 'can', name: 'Kalın Deri', desc: 'Azami can +12', costs: [15, 30, 50, 75, 110] },
  { id: 'hasar', name: 'Bilenmiş Diş', desc: 'Hasar +%6', costs: [20, 40, 65, 95, 135] },
  { id: 'hiz', name: 'Hafif Adım', desc: 'Hız +%4', costs: [15, 35, 60] },
  { id: 'miknatis', name: 'Öz Çekimi', desc: 'Toplama alanı +%15', costs: [10, 25, 45] },
  { id: 'zirh', name: 'Pişmiş Kil', desc: 'Zırh +%4', costs: [25, 50, 85, 130] },
  { id: 'yenile', name: 'İkinci Bakış', desc: 'Koşu başına +1 kart yenileme', costs: [30, 70, 120] },
  { id: 'dirilis', name: 'Son Nefes', desc: 'Koşu başına bir kez, ölünce %40 canla kalkarsın', costs: [160] },
];

export const BUILD_COSTS = { demirhane: 25, yuva: 35 };
export const TREE_TIERS = [
  { cost: 0, text: 'Fide' },
  { cost: 40, text: 'Anten, Kabuk ve Sarmaşık açılır.' },
  { cost: 90, text: 'Üçüncü Göz, Kıskaç ve Kor Kuyruk açılır.' },
  { cost: 160, text: 'Her koşuya bir mutasyonla başlarsın.' },
];

// ------------------------------- HİKÂYE -----------------------------------

export const STORY = {
  intro: [
    'Büyük Arena bir zamanlar dünyanın ortasında dururdu. Tam kalbinde Öz Taşı vardı; dövüşenler ondan güç alır, yenilenler ondan iyileşirdi.',
    'Bir gece Taş çatladı. Arena beş parçaya bölündü, parçalar dört bir yana savruldu. Öz\'ü yutan her şey değişti: böcekler, kurbağalar, taşlar...',
    'Sen o çatlaktan sızan bir damla Öz\'den doğdun. Küçüksün. Ama her savaşta biraz daha değişeceksin.',
    'Kamp şimdilik bir ateşten ibaret. Harita masasına git. Avludan başla.',
  ],
  afterBoss: [
    ['Kök Dev yıkıldı. Avlunun taşları yerine oturur gibi oldu.', 'Gövdesinin altından kil kabuklu biri çıktı: TOSUN. Uzun zamandır kök altında uyuyormuş. Yuvada sana katılabilir.'],
    ['Kurbağa Ana sazlığa gömüldü. Sis biraz çekildi.', 'Bataklığın dibinde hâlâ sıcak bir kor buldun. İçinde bir semender kıpırdıyor: KOR.'],
    ['Ayaz Bekçisi\'nin buz kalkanı çatladı. Kuzey kapısı açıldı.', 'Kapının arkasındaki tribünlerde bir tilki seni izliyordu. Adını söylemedi; herkes ona SİS diyor.'],
    ['Körük son kez soludu ve söndü. Ocaklar ilk kez sustu.', 'Külün içinden sarı bir kanat silkelendi: SAKA. Arena Kalbi\'ne giden yolu biliyor.'],
    ['Çatlak Taş parçalandı... ama içinden Öz akmadı. Taş boşmuş.', 'Öz\'ü yutan yaratıklar değil, sendin. Her savaşta değişen sendin. Arena şimdi senin.', 'Kampa dön. Bölgeler hâlâ orada; daha güçlü olarak tekrar girebilirsin.'],
  ] as string[][],
};

export const TIPS = [
  'Boşluk / Shift: atılma. Atılırken hasar almazsın.',
  'Aynı bölgeye mutasyon gelirse eskisinin yerini alır. Seviye 3 = EVRİM.',
  'Ölsen bile topladığın parçaların yarısından fazlası seninle kalır.',
  'Seçkin (taçlı) yaratıklar sandık bırakır: bedava bir kart.',
  'Nar canını doldurur. Kalabalıkta değil, kenarlarda çıkar.',
];
