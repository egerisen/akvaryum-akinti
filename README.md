# Akvaryum Akıntı Simülatörü

**Türkçe** | [English](README.en.md)

Akvaryumdaki suyun hareketini tarayıcıda üç boyutlu olarak hesaplayan bir araç. Tankı çizin, bölmeleri,
kayaları, akıntı motorlarını ve dönüş pompasını yerleştirin; hız haritasını, akım çizgilerini ve kirin
nerede birikeceğini görün.

**Canlı sürüm:** https://egerisen.github.io/akvaryum-akinti/

![Akıntı motorları ve dönüş pompasının oluşturduğu akış: motor yüksekliğinde (34 cm) yatay kesit, hareketli parçacıklar](docs/akinti-2b.gif)

- **Akış hesabı:** Lattice-Boltzmann (D3Q19) + Smagorinsky türbülans modeli; ekran kartında (WebGL2),
  desteklenmiyorsa işlemcide (Web Worker) çalışır.
- **Düzen:** dikdörtgen ya da serbest şekilli tank, tam / kısmi yükseklikte bölmeler (taşma eşiği),
  üst üste dizilebilen kayalar, akıntı motorları, dönüş pompası ve filtre girişi.
- **Sonuçlar:** 2B kesit / dip / ortalama hız haritası, 2B ve 3B akım çizgileri, durgun hacim, dipteki
  akış, tank devri, atık (partikül) çökme testi, akıntıda sürüklenen cisimler.
- Düzenler tarayıcıda saklanır; JSON olarak dışa / içe aktarılabilir.
- Arayüz Türkçe ve İngilizce; sağ üstteki **TR / EN** düğmesiyle değiştirilir.

Sonuçlar bir mühendislik tahminidir; ayrıntılar uygulamadaki "Model hakkında" penceresinde.

## Ekran görüntüleri

**2B plan** — 15 cm yükseklikte hız haritası, akım çizgileri, kayalar; sağda seçili kayanın ayarları:

![2B plan görünümü](docs/ekran-2b.png)

**3B görünüm** — motorlardan ve hacimden başlayan akım çizgileri, üst üste dizilmiş kayalar:

![3B görünüm](docs/ekran-3b.png)

<p align="center"><img src="docs/akinti-3b.gif" alt="3B görünümde dönen akvaryum ve akım çizgileri" width="640"></p>

## Çalıştırma

```
npm install      # ilk seferde
npm run dev      # geliştirme sunucusu: http://localhost:5173
npm run build    # dist/index.html — tek dosya, çift tıklayarak açılabilir
```

Windows'ta `BASLAT.bat` dosyasına çift tıklamak da yeterlidir.

## Klasör yapısı

```
src/
  main.jsx, App.jsx          giriş noktası, klavye kısayolları
  i18n.js                    Türkçe / İngilizce metinler ve çeviri işlevleri
  styles.css                 tüm stiller
  components/
    Header.jsx               üst çubuk (2B/3B, geri al, örnekler, içe/dışa aktar)
    Toolbar.jsx              sol araç çubuğu
    Stage.jsx                tuvaller, fare etkileşimi, çizim döngüsü
    StageOverlays.jsx        harita etiketi, durum rozeti, renk lejantı
    Inspector.jsx            seçili öğenin ayarları (motor, bölme, kaya, tank, filtre, cisim)
    cards/                   Akvaryum, Görünüm, Akış hesabı, Sonuçlar, Atık testi kartları
    InfoModal.jsx            "Model hakkında" penceresi
    fields.jsx               sayı girişi, satır, onay kutusu bileşenleri
  state/
    store.js                 küçük dış durum deposu (useSyncExternalStore)
    runtime.js               ortak durum: store (React), sim (hesap verisi), görünüm/kamera
    engine.js                eylemler: düzenleme, geri alma, hesap yönetimi, testler
  lib/
    utils.js                 sabitler, D3Q19 kümesi, renk skalası
    geometry.js              çokgen, bölme, kaya, motor hesapları
    model.js                 örnekler, doğrulama, localStorage kaydı
    setup.js                 çözücü ızgarası ve sınır koşulları
    gpu.js                   WebGL2 LBM çözücü
    lbmWorker.js             CPU çözücü (Web Worker)
    solver.js                çözücü yönetimi (başlat / yakınsama / durdur)
    field.js                 plan haritası, akım çizgileri, ölçütler
    particles.js             cisim ve partikül izleme
    render2d.js, render3d.js tuval çizimleri
```

React yalnızca arayüzü yönetir; akış alanı, parçacıklar ve tuval çizimi her karede değiştiği için
React durumunun dışında (`sim`, `view`, `cam`) tutulur.

Düzen ve ayarlar tarayıcıda `akinti-sim-v3` anahtarıyla saklanır. Kaydı sıfırlamak için adrese
`?reset` ekleyin.
