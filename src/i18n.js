// Dil desteği (Türkçe / English).
//  t(anahtar, değerler)  — React dışında (çizim, eylemler) kullanılır
//  useT()                — bileşenlerde; dil değişince bileşeni yeniden çizer
//  rich(metin)           — **kalın** işaretli metni JSX'e çevirir
// Metinlerde {ad} yer tutucuları değerlerle doldurulur.
import { Fragment, createElement } from 'react';
import { store, useStore } from './state/runtime.js';

export const LANGS = ['tr', 'en'];

const TR = {
  // genel
  'app.title': 'Akvaryum Akıntı Simülatörü',
  'unit.lh': 'L/saat', 'unit.lhShort': 'L/sa', 'unit.s': 'sn', 'unit.fromFloor': 'cm (zeminden)',
  'btn.copy': 'Kopyala', 'btn.delete': 'Sil', 'btn.close': 'Kapat',
  'lang.label': 'Dil',

  // üst çubuk
  'hdr.plan': '2B Plan', 'hdr.3d': '3B',
  'hdr.undo': '↶ Geri al', 'hdr.undoTip': 'Geri al (Ctrl+Z)',
  'hdr.redo': '↷ Yinele', 'hdr.redoTip': 'Yinele (Ctrl+Y)',
  'hdr.example': 'Örnek yükle…', 'hdr.exampleTip': 'Hazır düzen yükle',
  'hdr.export': 'Dışa aktar', 'hdr.exportTip': 'Düzeni dosyaya kaydet',
  'hdr.import': 'İçe aktar', 'hdr.importTip': 'Kaydedilmiş düzeni aç',
  'hdr.about': 'Model hakkında',
  'ex.sump': 'Sump (kroki, 50×30)', 'ex.rect': '120×50 tank, 2 akıntı motoru', 'ex.reef': 'Resif: 120×50, kaya yığınları',
  'ex.opp': 'Karşılıklı motorlar (test)', 'ex.empty': 'Boş 100×40 tank',

  // araçlar
  'tool.select': 'Seç / taşı (V)', 'tool.rect': 'Dikdörtgen tank çiz (R)', 'tool.poly': 'Serbest şekilli tank (P)',
  'tool.wall': 'Bölme / duvar (W)', 'tool.rock': 'Kaya / dekor (K)', 'tool.wave': 'Akıntı motoru (M)',
  'tool.return': 'Dönüş pompası çıkışı (D)', 'tool.intake': 'Filtre / taşma girişi (F)', 'tool.obj': 'Cisim bırak ve izle (O)',

  // durum çubuğu ipuçları
  'hint.select': 'Öğeleri tıklayıp seçin ve sürükleyin. Motorun yönünü etrafındaki halkadan çevirin. Tekerlek: yakınlaştır, orta tuş: kaydır.',
  'hint.rect': 'Bir köşeden karşı köşeye sürükleyerek dikdörtgen tank çizin.',
  'hint.poly': 'Köşeleri sırayla tıklayın; ilk noktaya tıklayarak veya çift tıklayarak kapatın. Esc iptal eder.',
  'hint.wall': 'Bölmeyi başlangıçtan bitişe sürükleyin. Yüksekliğini sağ panelden ayarlayabilirsiniz (ör. taşma eşiği).',
  'hint.wave': 'Akıntı motorunu yerleştirmek için tankın içine tıklayın.',
  'hint.return': 'Dönüş pompası çıkışını (sump\'tan gelen su) yerleştirmek için tıklayın.',
  'hint.intake': 'Filtre / taşma girişinin yerini tıklayın.',
  'hint.obj': 'Cisim bırakmak için tıklayın. Cisim hesaplanan akışla 3B olarak hareket eder.',
  'hint.rock': 'Kayayı tıklayarak yerleştirin ya da sürükleyerek tabanını çizin. Yüksekliğini ve şeklini sağ panelden ayarlayın.',
  'hint.3d': '3B: sürükleyerek döndürün, Shift veya sağ tuşla kaydırın, tekerlekle yakınlaştırın. Çift tıklama görünümü sıfırlar. Düzenleme 2B planda yapılır.',
  'hint.exampleLoaded': 'Örnek yüklendi.', 'hint.fileLoaded': 'Düzen dosyadan yüklendi.',
  'hint.exported': 'Düzen "akvaryum-duzen.json" olarak indirildi.',
  'hint.motorsRemoved': '{n} motor tankın dışında kaldığı için silindi.',
  'hint.solveFirst': 'Önce akışı hesaplayın.',
  'hint.migrated': 'Önceki düzeniniz aktarıldı. Motorlar "dönüş pompası" olarak alındı; akıntı motoru olanların türünü sağ panelden değiştirin.',
  'hint.minSize': 'Ölçüler en az 5 cm olmalı.', 'hint.minCorners': 'Tank için en az 3 köşe gerekir.',
  'hint.rockInside': 'Kaya tankın içine yerleştirilmeli.', 'hint.motorInside': 'Motor tankın içine yerleştirilmeli.',
  'hint.intakeInside': 'Filtre girişi tankın içinde olmalı.', 'hint.objInside': 'Cisim tankın içine bırakılmalı.',
  'hint.objWaits': 'Akış hesaplanınca cisim hareket etmeye başlayacak.', 'hint.vertexDeleted': 'Köşe silindi.',
  'confirm.example': 'Mevcut düzen bu örnekle değiştirilecek (Geri al ile dönebilirsiniz). Devam edilsin mi?',
  'err.noTank': 'Dosyada tank bilgisi yok.', 'err.fileRead': 'Dosya okunamadı: {msg}',

  // sahne göstergeleri
  'map.slice': 'Yatay kesit: {z} cm', 'map.bottom': 'Dip (zemine en yakın hücre)',
  'map.mean': 'Derinlik boyunca ortalama hız', 'map.max': 'Derinlik boyunca en yüksek hız', 'map.3dPrefix': '3B · ',
  'badge.solving': '**Hesaplanıyor** · {t} sn', 'badge.oldShown': ' · eski sonuç gösteriliyor',
  'badge.notYet': 'Akış henüz hesaplanmadı', 'badge.addMotor': 'Motor ekleyin',
  'badge.changed': 'Düzen değişti', 'badge.resolving': 'yeniden hesaplanıyor', 'badge.pressSolve': '"Hesapla"ya basın',
  'badge.steady': 'Kararlı akış', 'badge.unsteady': 'Sonuç (kararlı değil)',
  'legend.title': 'Su hızı (cm/s)', 'fit.tip': 'Görünümü sığdır (0)', 'cur.speed': 'hız',

  // tuval yazıları
  'cv.intake': 'filtre girişi', 'cv.intakeOff': 'filtre girişi (pasif)', 'cv.intake3d': 'filtre',
  'cv.rock': 'kaya', 'cv.depth': 'derinlik {d} cm', 'cv.captured': ' ✓ filtre', 'cv.settled': ' · dipte',
  'id.rock': 'K', 'id.obj': 'C',

  // denetçi
  'ins.start': 'Başlarken',
  'ins.help': [
    'Tankı çizin: soldan **dikdörtgen** veya **serbest şekil**. Köşeleri sonradan sürükleyebilirsiniz.',
    'Varsa bölmeleri (**duvar**) ve **kayaları** ekleyin; yüksekliklerini panelden girin.',
    '**Akıntı motoru** ve **dönüş pompası** ekleyin; debi, çap, yükseklik ve açıları girin.',
    'Akış otomatik hesaplanır. Haritayı ve akım çizgilerini inceleyin, **3B** görünüme geçin.',
    'Dipteki kirin nereye gittiğini görmek için **Atık testini** çalıştırın.'
  ],
  'ins.motor': 'Motor M{n}', 'ins.wall': 'Bölme / duvar', 'ins.rock': 'Kaya K{n}', 'ins.tank': 'Tank',
  'ins.intake': 'Filtre / taşma girişi', 'ins.obj': 'Cisim C{n}',
  'm.type': 'Tür', 'm.wave': 'Akıntı motoru', 'm.return': 'Dönüş pompası çıkışı', 'm.on': 'Çalışıyor',
  'm.flow': 'Debi', 'm.diam': 'Çıkış çapı', 'm.dir': 'Yön (yatay)', 'm.tilt': 'Dikey açı', 'm.tiltUnit': '° (+ yukarı)',
  'm.height': 'Yükseklik', 'm.u0': 'Çıkış hızı', 'm.thrust': 'İtki (jet gücü)',
  'm.weak': "Bu motorun itkisi M{ref} motorunun yalnızca %{pct} kadarı; karşılıklı konduklarında M{ref} baskın gelir. Jetin gücünü debi tek başına belirlemez: aynı debide çıkış çapı büyüdükçe su daha yavaş çıkar (itki = debi × çıkış hızı). Çıkış çapını üreticinin verdiği değerle karşılaştırın.",
  'm.turn': 'Bu motorun devri', 'm.turnUnit': '× tank/saat',
  'm.noteWave': 'Akıntı motoru suyu arkasından çekip önüne iter; tanka su eklemez. Üretici debisini ve çıkış (nozul/pervane) çapını girin.',
  'm.noteReturn': 'Dönüş pompası çıkışı sump\'tan gelen suyu basar; aynı miktar filtre girişinden çekilir.',
  'w.length': 'Uzunluk', 'w.full': 'Tabandan yüzeye kadar (tam yükseklik)', 'w.bottom': 'Alt kenar', 'w.top': 'Üst kenar',
  'w.note': 'Taşma eşiği için üst kenarı su seviyesinin altına alın; alttan geçişli bölme için alt kenarı yükseltin.',
  'r.shape': 'Şekil', 'r.dome': 'Kaya yığını (düz tabanlı kubbe)', 'r.boulder': 'Yuvarlak kaya (üst üste dizmek için)',
  'r.block': 'Dik kenarlı blok', 'r.length': 'Uzunluk', 'r.width': 'Genişlik', 'r.height': 'Kaya boyu (yükseklik)', 'r.dir': 'Yön',
  'r.sit': 'Alttaki kayanın / zeminin üstüne otur', 'r.base': 'Taban yüksekliği', 'r.auto': 'cm (otomatik)',
  'r.top': 'Üst noktası', 'r.order': 'Yığın sırası', 'r.down': '▼ Alta', 'r.up': '▲ Üste',
  'r.downTip': 'Alttaki kayalarla yer değiştir', 'r.upTip': 'Üstteki kayalarla yer değiştir', 'r.volume': 'Hacim',
  'r.note': 'Üst üste dizmek için kayayı başka bir kayanın üstüne yerleştirin ya da sürükleyin: "otur" açıkken kendiliğinden onun üstüne çıkar (sonra eklenen kaya üstte durur; sırayı yukarıdaki düğmelerle değiştirin). "Otur" kapalıyken taban yüksekliğini elle girin; kaya bir ayağın / rafın üstünde durur ve altından su geçer. Uzun eksen tutamağı boyut ve yönü, kısa eksen tutamağı genişliği değiştirir.',
  't.area': 'Taban alanı', 't.corners': 'Köşe sayısı', 't.size': 'Uzunluk × genişlik', 't.makeRect': 'Dikdörtgen yap',
  't.note': 'Köşeleri sürükleyin. Kenar ortasındaki noktayı sürükleyerek yeni köşe ekleyin; köşeye çift tıklayarak silin.',
  'i.flow': 'Çekilen debi', 'i.active': 'Dönüş pompalarının bastığı kadar su buradan çekilir.',
  'i.passive': 'Dönüş pompası olmadığı için pasif. Bir **dönüş pompası** ekleyin veya bir motorun türünü değiştirin.',
  'o.status': 'Durum', 'o.captured': 'Filtreye ulaştı', 'o.settled': 'Dibe çöktü', 'o.still': 'Durgun bölgede', 'o.moving': 'Akıntıyla ilerliyor',
  'o.time': 'Geçen süre', 'o.dist': 'Kat edilen yol', 'o.speed': 'Anlık hız', 'o.ws': 'Çökme hızı', 'o.wsUnit': 'cm/s (0 = askıda)',
  'o.restart': 'Baştan başlat', 'o.remove': 'Kaldır',

  // kartlar
  'aq.title': 'Akvaryum', 'aq.depth': 'Su derinliği', 'aq.size': 'Tank ölçüsü (plan)',
  'aq.rocks': 'Kayalar ({n} adet)', 'aq.vol': 'Su hacmi', 'aq.volNet': 'Su hacmi (kayalar düşülmüş)',
  'v.title': 'Görünüm', 'v.map': 'Harita', 'v.slice': 'Yatay kesit', 'v.bottom': 'Dip (zemine yakın)',
  'v.mean': 'Derinlik boyunca ortalama', 'v.max': 'Derinlik boyunca en yüksek', 'v.zs': 'Kesit yüksekliği',
  'v.heat': 'Hız haritası', 'v.lines': 'Akım çizgileri', 'v.particles': 'Hareketli parçacıklar (2B)', 'v.arrows': 'Hız okları',
  'v.grid': 'Izgara ve ölçüler', 'v.vmax': 'Renk ölçeği üst sınırı',
  's.title': 'Akış hesabı', 's.quality': 'Kalite', 's.fast': 'Hızlı (kaba ızgara)', 's.normal': 'Normal', 's.fine': 'Hassas (yavaş)',
  's.auto': 'Düzen değişince otomatik hesapla', 's.solve': 'Hesapla', 's.stop': 'Durdur',
  's.detailRun': 'Izgara {nx}×{ny}×{nz} ({k} bin su hücresi), hücre {h} cm · simülasyon {t} / {max} sn',
  's.rate': ' · değişim %{r}/sn', 's.detailDone': 'Izgara {nx}×{ny}×{nz}, hücre {h} cm · {t} sn simülasyon',
  'st.noMotor': 'Aktif motor yok; akış hesaplanmadı.', 'st.setupFail': 'Hesap kurulamadı: {msg}',
  'st.noMotorInWater': 'Aktif motorların hiçbiri suyun içinde değil.', 'st.solving': 'Hesaplanıyor…',
  'st.unstableRetry': 'Hesap kararsızlaştı; daha kararlı ayarlarla yeniden deneniyor…',
  'st.unstable': 'Hesap kararlı hale getirilemedi. Kaliteyi "Hızlı" yapın veya çok yüksek debili/küçük çaplı motorları kontrol edin.',
  'st.converged': 'Kararlı akışa ulaşıldı ({t} sn simülasyon). Hesap süresi {w} sn.',
  'st.timeout': 'Süre sınırı doldu ({t} sn). Akış hâlâ değişiyor olabilir; "Hassas" kalite daha uzun hesaplar. Hesap süresi {w} sn.',
  'st.stopped': 'Hesap durduruldu; son ara sonuç gösteriliyor.', 'st.error': 'Hesap hatası: {msg}',
  'res.title': 'Sonuçlar', 'res.mean': 'Ortalama hız (tüm hacim)', 'res.bottom': 'Dipte ortalama hız',
  'res.turn': 'Motor devri (tank/saat)', 'res.filter': 'Filtre devri (tank/saat)', 'res.still': 'Durgun hacim (<1 cm/s)',
  'res.bottomStill': 'Dipte zayıf akış (<2 cm/s)',
  'res.bin0': 'Durgun < 1 cm/s', 'res.bin1': 'Zayıf 1–5', 'res.bin2': 'Orta 5–15', 'res.bin3': 'Güçlü > 15',
  'res.noMotor': 'Henüz çalışan motor yok.',
  'res.bottomWeak': 'Dibin büyük kısmında akış zayıf; kir birikebilir. Bir motoru aşağı yönlendirmeyi deneyin.',
  'res.stillMuch': 'Hacmin önemli kısmı durgun.',
  'res.fast': 'M{n} çıkış hızı çok yüksek ({u} cm/s); çıkış çapını kontrol edin.',
  'res.weak': "M{n} motorunun itkisi M{ref} motorunun yalnızca %{pct} kadarı; çıkış çapını kontrol edin.",
  'dep.title': 'Atık / partikül testi', 'dep.n': 'Partikül sayısı', 'dep.ws': 'Çökme hızı', 'dep.T': 'Süre',
  'dep.run': 'Testi çalıştır', 'dep.clear': 'Temizle', 'dep.running': 'Çalışıyor… %{p}',
  'dep.intro': 'Tankın her yerine partikül bırakılır; kaçının filtre girişine ulaştığı, kaçının dibe çöktüğü sayılır.',
  'dep.show': 'Çöken partikülleri haritada göster',
  'dep.res1': '**{cap}** filtre girişine ulaştı{capT} · **{set}** dibe çöktü · **{rest}** askıda kaldı.',
  'dep.capT': ' (ort. {t} sn)', 'dep.res2': '{T} sn, çökme hızı {ws} cm/s.',
  'dep.passive': ' Not: dönüş pompası olmadığı için filtre girişi pasif.'
};

const EN = {
  'app.title': 'Aquarium Flow Simulator',
  'unit.lh': 'L/h', 'unit.lhShort': 'L/h', 'unit.s': 's', 'unit.fromFloor': 'cm (from floor)',
  'btn.copy': 'Duplicate', 'btn.delete': 'Delete', 'btn.close': 'Close',
  'lang.label': 'Language',

  'hdr.plan': '2D Plan', 'hdr.3d': '3D',
  'hdr.undo': '↶ Undo', 'hdr.undoTip': 'Undo (Ctrl+Z)',
  'hdr.redo': '↷ Redo', 'hdr.redoTip': 'Redo (Ctrl+Y)',
  'hdr.example': 'Load example…', 'hdr.exampleTip': 'Load a ready-made layout',
  'hdr.export': 'Export', 'hdr.exportTip': 'Save the layout to a file',
  'hdr.import': 'Import', 'hdr.importTip': 'Open a saved layout',
  'hdr.about': 'About the model',
  'ex.sump': 'Sump (sketch, 50×30)', 'ex.rect': '120×50 tank, 2 wave pumps', 'ex.reef': 'Reef: 120×50, rock piles',
  'ex.opp': 'Opposing pumps (test)', 'ex.empty': 'Empty 100×40 tank',

  'tool.select': 'Select / move (V)', 'tool.rect': 'Draw rectangular tank (R)', 'tool.poly': 'Free-form tank (P)',
  'tool.wall': 'Baffle / wall (W)', 'tool.rock': 'Rock / decor (K)', 'tool.wave': 'Wave pump (M)',
  'tool.return': 'Return pump outlet (D)', 'tool.intake': 'Filter / overflow intake (F)', 'tool.obj': 'Drop and track an object (O)',

  'hint.select': 'Click items to select them and drag to move. Rotate a pump with the ring around it. Wheel: zoom, middle button: pan.',
  'hint.rect': 'Drag from one corner to the opposite corner to draw a rectangular tank.',
  'hint.poly': 'Click the corners in order; close by clicking the first point or double-clicking. Esc cancels.',
  'hint.wall': 'Drag the baffle from start to end. Set its height in the right panel (e.g. an overflow weir).',
  'hint.wave': 'Click inside the tank to place a wave pump.',
  'hint.return': 'Click to place the return pump outlet (water coming back from the sump).',
  'hint.intake': 'Click to place the filter / overflow intake.',
  'hint.obj': 'Click to drop an object. It drifts in 3D with the computed flow.',
  'hint.rock': 'Click to place a rock or drag to draw its footprint. Set its height and shape in the right panel.',
  'hint.3d': '3D: drag to rotate, Shift or right button to pan, wheel to zoom. Double-click resets the view. Editing is done in the 2D plan.',
  'hint.exampleLoaded': 'Example loaded.', 'hint.fileLoaded': 'Layout loaded from file.',
  'hint.exported': 'Layout downloaded as "akvaryum-duzen.json".',
  'hint.motorsRemoved': '{n} pump(s) ended up outside the tank and were removed.',
  'hint.solveFirst': 'Compute the flow first.',
  'hint.migrated': 'Your previous layout was imported. Pumps were taken as "return pump"; change the type of wave pumps in the right panel.',
  'hint.minSize': 'Sizes must be at least 5 cm.', 'hint.minCorners': 'A tank needs at least 3 corners.',
  'hint.rockInside': 'The rock must be placed inside the tank.', 'hint.motorInside': 'The pump must be placed inside the tank.',
  'hint.intakeInside': 'The intake must be inside the tank.', 'hint.objInside': 'Drop the object inside the tank.',
  'hint.objWaits': 'The object will start moving once the flow is computed.', 'hint.vertexDeleted': 'Corner deleted.',
  'confirm.example': 'The current layout will be replaced by this example (you can go back with Undo). Continue?',
  'err.noTank': 'The file has no tank data.', 'err.fileRead': 'Could not read the file: {msg}',

  'map.slice': 'Horizontal slice: {z} cm', 'map.bottom': 'Bottom (cell nearest the floor)',
  'map.mean': 'Mean speed over depth', 'map.max': 'Maximum speed over depth', 'map.3dPrefix': '3D · ',
  'badge.solving': '**Computing** · {t} s', 'badge.oldShown': ' · showing previous result',
  'badge.notYet': 'Flow not computed yet', 'badge.addMotor': 'Add a pump',
  'badge.changed': 'Layout changed', 'badge.resolving': 'recomputing', 'badge.pressSolve': 'press "Compute"',
  'badge.steady': 'Steady flow', 'badge.unsteady': 'Result (not steady)',
  'legend.title': 'Water speed (cm/s)', 'fit.tip': 'Fit view (0)', 'cur.speed': 'speed',

  'cv.intake': 'filter intake', 'cv.intakeOff': 'filter intake (passive)', 'cv.intake3d': 'filter',
  'cv.rock': 'rock', 'cv.depth': 'depth {d} cm', 'cv.captured': ' ✓ filter', 'cv.settled': ' · settled',
  'id.rock': 'R', 'id.obj': 'O',

  'ins.start': 'Getting started',
  'ins.help': [
    'Draw the tank: **rectangle** or **free-form** on the left. You can drag the corners later.',
    'Add any baffles (**walls**) and **rocks**; enter their heights in the panel.',
    'Add **wave pumps** and a **return pump**; enter flow, diameter, height and angles.',
    'The flow is computed automatically. Inspect the map and streamlines, switch to the **3D** view.',
    'Run the **Debris test** to see where dirt on the bottom ends up.'
  ],
  'ins.motor': 'Pump M{n}', 'ins.wall': 'Baffle / wall', 'ins.rock': 'Rock R{n}', 'ins.tank': 'Tank',
  'ins.intake': 'Filter / overflow intake', 'ins.obj': 'Object O{n}',
  'm.type': 'Type', 'm.wave': 'Wave pump', 'm.return': 'Return pump outlet', 'm.on': 'Running',
  'm.flow': 'Flow', 'm.diam': 'Outlet diameter', 'm.dir': 'Direction (horizontal)', 'm.tilt': 'Vertical angle', 'm.tiltUnit': '° (+ up)',
  'm.height': 'Height', 'm.u0': 'Outlet speed', 'm.thrust': 'Thrust (jet strength)',
  'm.weak': "This pump's thrust is only {pct}% of M{ref}'s; facing each other, M{ref} will dominate. Flow alone does not set jet strength: at the same flow a wider outlet gives a slower jet (thrust = flow × outlet speed). Check the outlet diameter against the manufacturer's value.",
  'm.turn': 'Turnover of this pump', 'm.turnUnit': '× tank/h',
  'm.noteWave': 'A wave pump pulls water from behind and pushes it forward; it adds no water to the tank. Enter the rated flow and the outlet (nozzle/propeller) diameter.',
  'm.noteReturn': 'The return outlet pushes water coming from the sump; the same amount is drawn through the filter intake.',
  'w.length': 'Length', 'w.full': 'Floor to surface (full height)', 'w.bottom': 'Bottom edge', 'w.top': 'Top edge',
  'w.note': 'For an overflow weir, set the top edge below the water level; for an under-flow baffle, raise the bottom edge.',
  'r.shape': 'Shape', 'r.dome': 'Rock pile (flat-based dome)', 'r.boulder': 'Round rock (for stacking)',
  'r.block': 'Straight-sided block', 'r.length': 'Length', 'r.width': 'Width', 'r.height': 'Rock height', 'r.dir': 'Direction',
  'r.sit': 'Rest on the rock / floor below', 'r.base': 'Base height', 'r.auto': 'cm (automatic)',
  'r.top': 'Top point', 'r.order': 'Stack order', 'r.down': '▼ Down', 'r.up': '▲ Up',
  'r.downTip': 'Swap with the rock below', 'r.upTip': 'Swap with the rock above', 'r.volume': 'Volume',
  'r.note': 'To stack, place or drag a rock onto another one: with "rest" on it climbs on top automatically (rocks added later sit on top; change the order with the buttons above). With "rest" off, enter the base height yourself; the rock sits on a stand / shelf and water flows underneath. The long-axis handle sets size and direction, the short-axis handle sets width.',
  't.area': 'Floor area', 't.corners': 'Corners', 't.size': 'Length × width', 't.makeRect': 'Make rectangle',
  't.note': 'Drag the corners. Drag the dot in the middle of an edge to add a corner; double-click a corner to delete it.',
  'i.flow': 'Drawn flow', 'i.active': 'As much water as the return pumps push is drawn here.',
  'i.passive': 'Passive because there is no return pump. Add a **return pump** or change the type of a pump.',
  'o.status': 'Status', 'o.captured': 'Reached the filter', 'o.settled': 'Settled on the bottom', 'o.still': 'In a dead zone', 'o.moving': 'Drifting with the flow',
  'o.time': 'Elapsed time', 'o.dist': 'Distance travelled', 'o.speed': 'Current speed', 'o.ws': 'Settling speed', 'o.wsUnit': 'cm/s (0 = suspended)',
  'o.restart': 'Restart', 'o.remove': 'Remove',

  'aq.title': 'Aquarium', 'aq.depth': 'Water depth', 'aq.size': 'Tank size (plan)',
  'aq.rocks': 'Rocks ({n})', 'aq.vol': 'Water volume', 'aq.volNet': 'Water volume (minus rocks)',
  'v.title': 'View', 'v.map': 'Map', 'v.slice': 'Horizontal slice', 'v.bottom': 'Bottom (near the floor)',
  'v.mean': 'Mean over depth', 'v.max': 'Maximum over depth', 'v.zs': 'Slice height',
  'v.heat': 'Speed map', 'v.lines': 'Streamlines', 'v.particles': 'Moving particles (2D)', 'v.arrows': 'Speed arrows',
  'v.grid': 'Grid and dimensions', 'v.vmax': 'Colour scale maximum',
  's.title': 'Flow solver', 's.quality': 'Quality', 's.fast': 'Fast (coarse grid)', 's.normal': 'Normal', 's.fine': 'Fine (slow)',
  's.auto': 'Recompute automatically when the layout changes', 's.solve': 'Compute', 's.stop': 'Stop',
  's.detailRun': 'Grid {nx}×{ny}×{nz} ({k}k water cells), cell {h} cm · simulated {t} / {max} s',
  's.rate': ' · change {r}%/s', 's.detailDone': 'Grid {nx}×{ny}×{nz}, cell {h} cm · {t} s simulated',
  'st.noMotor': 'No active pump; flow not computed.', 'st.setupFail': 'Could not set up the solver: {msg}',
  'st.noMotorInWater': 'None of the active pumps is in the water.', 'st.solving': 'Computing…',
  'st.unstableRetry': 'The solver became unstable; retrying with more stable settings…',
  'st.unstable': 'Could not stabilise the solver. Set quality to "Fast" or check pumps with very high flow / small diameter.',
  'st.converged': 'Reached steady flow ({t} s simulated). Took {w} s.',
  'st.timeout': 'Time limit reached ({t} s). The flow may still be changing; "Fine" quality runs longer. Took {w} s.',
  'st.stopped': 'Stopped; showing the last intermediate result.', 'st.error': 'Solver error: {msg}',
  'res.title': 'Results', 'res.mean': 'Mean speed (whole volume)', 'res.bottom': 'Mean speed at the bottom',
  'res.turn': 'Pump turnover (tank/h)', 'res.filter': 'Filter turnover (tank/h)', 'res.still': 'Dead volume (<1 cm/s)',
  'res.bottomStill': 'Weak flow at bottom (<2 cm/s)',
  'res.bin0': 'Still < 1 cm/s', 'res.bin1': 'Weak 1–5', 'res.bin2': 'Moderate 5–15', 'res.bin3': 'Strong > 15',
  'res.noMotor': 'No pump is running yet.',
  'res.bottomWeak': 'Flow is weak over much of the bottom; debris may collect. Try aiming a pump downwards.',
  'res.stillMuch': 'A large part of the volume is still.',
  'res.fast': 'M{n} outlet speed is very high ({u} cm/s); check the outlet diameter.',
  'res.weak': "M{n} has only {pct}% of the thrust of M{ref}; check its outlet diameter.",
  'dep.title': 'Debris / particle test', 'dep.n': 'Particle count', 'dep.ws': 'Settling speed', 'dep.T': 'Duration',
  'dep.run': 'Run test', 'dep.clear': 'Clear', 'dep.running': 'Running… {p}%',
  'dep.intro': 'Particles are released throughout the tank; the test counts how many reach the filter intake and how many settle.',
  'dep.show': 'Show settled particles on the map',
  'dep.res1': '**{cap}** reached the filter intake{capT} · **{set}** settled · **{rest}** stayed suspended.',
  'dep.capT': ' (avg. {t} s)', 'dep.res2': '{T} s, settling speed {ws} cm/s.',
  'dep.passive': ' Note: the filter intake is passive because there is no return pump.'
};

const DICT = { tr: TR, en: EN };

export function translate(lang, key, p) {
  const s = DICT[lang]?.[key] ?? TR[key] ?? key;
  if (!p || typeof s !== 'string') return s;
  return s.replace(/\{(\w+)\}/g, (_, k) => (p[k] ?? ''));
}

export const t = (key, p) => translate(store.get().ui.lang, key, p);

export function useT() {
  const lang = useStore(s => s.ui.lang);
  return (key, p) => translate(lang, key, p);
}

// "**kalın**" işaretli metni React öğelerine çevirir
export function rich(s) {
  return String(s).split('**').map((part, i) => (i % 2 ? createElement('b', { key: i }, part) : createElement(Fragment, { key: i }, part)));
}
