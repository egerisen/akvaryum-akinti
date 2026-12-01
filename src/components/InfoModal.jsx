// "Model hakkında" penceresi
const K = ({ children }) => <span className="kbd">{children}</span>;

export default function InfoModal({ onClose }) {
  return (
    <div className="modal" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="box">
        <h3>Model hakkında</h3>
        <p>Bu program, akvaryumdaki suyun hareketini üç boyutlu olarak hesaplar. Sonuçlar bir mühendislik tahminidir; önemli kararlardan önce gerçek tankta ölçümle (ör. hız ölçer, boya veya partikül gözlemi) doğrulanmalıdır.</p>
        <h4>Hesap yöntemi</h4>
        <ul>
          <li><b>Lattice-Boltzmann (D3Q19)</b>: Navier–Stokes denklemlerini küp hücrelerden oluşan bir ızgarada çözer. Jetlerin çarpışması, sapması, duvarlardan dönmesi ve girdaplar hesabın doğal sonucudur; hızlar toplanmaz.</li>
          <li><b>Türbülans</b>: Smagorinsky büyük girdap modeli (LES). Izgaradan küçük girdapların etkisi ek viskozite olarak eklenir.</li>
          <li><b>Gösterilen alan</b>: Anlık türbülansı yumuşatmak için yaklaşık 2,5 saniyelik zaman ortalamasıdır.</li>
          <li><b>Ekran kartı</b>: Tarayıcı destekliyorsa hesap GPU'da (WebGL2) yapılır; desteklemiyorsa işlemcide çalışır.</li>
        </ul>
        <h4>Motor ve sınır modelleri</h4>
        <ul>
          <li><b>Akıntı motoru</b>: Pervaneli bir itici gibi modellenir (itki diski). Suyu arkasından çeker, önünden iter; tanka su eklemez ya da çıkarmaz. İtki, debi ve çıkış çapından hesaplanır (itki = debi × çıkış hızı).</li>
          <li><b>Dönüş pompası çıkışı</b>: Sump/filtreden gelen suyu tanka basar. Çıkış, ızgara hücresinden küçük olsa bile aynı itkiyi verecek şekilde temsil edilir.</li>
          <li><b>Filtre / taşma girişi</b>: Dönüş pompalarının bastığı kadar suyu tanktan çeker. Dönüş pompası yoksa pasiftir.</li>
          <li><b>Kaya ve dekor</b>: Tabanı elips olan katı engeller. "Kaya yığını" yarım elipsoid (kubbe), "blok" dik kenarlıdır. Su kayanın etrafından ve üstünden dolanır; çöken atık kaya üstünde de birikebilir. Su hacmi ve devir hesabında kaya hacmi düşülür.</li>
          <li><b>Su yüzeyi</b>: Düz ve kaymalı (dalgasız) yüzey. <b>Cam, taban ve bölmeler</b>: Kaymasız duvar. Bölmelerin alt ve üst yükseklikleri ayrı girilebilir (taşma eşiği, alttan geçişli bölme vb.).</li>
        </ul>
        <h4>Sınırlar</h4>
        <ul>
          <li>Izgara çözünürlüğü sınırlıdır (kaliteye göre yaklaşık 0,6–3 cm). Daha küçük ayrıntılar (ince boru, küçük nozul içi) çözülemez.</li>
          <li>Kayalar basit şekillerle (kubbe, blok) temsil edilir; gerçek kayanın girinti-çıkıntıları ve içindeki gözenekli akış hesaplanmaz. Izgara hücresinden küçük kaya ayrıntıları kaybolur.</li>
          <li>Mercanların esnekliği, hava kabarcığı ve yüzey dalgalanması hesaba katılmaz.</li>
          <li>Kararlılık için gerçek sudan daha yüksek bir taban viskozitesi kullanılır; jetler gerçekte biraz daha uzağa ulaşabilir.</li>
          <li>Motorların gerçek çıkış profili (dönme, dağılım) bilinmediği için ideal bir jet varsayılır.</li>
        </ul>
        <h4>Doğrulama</h4>
        <ul>
          <li><b>Serbest jet</b> (120×60×60 cm tank, 3000 L/sa, 40 mm çıkışlı akıntı motoru, "Hassas" kalite): motordan 80 cm (20 çap) uzakta eksen hızı <b>19,0 cm/s</b>; deneysel yuvarlak jet yasası (u·x ≈ 6·U₀·D) <b>~19,9 cm/s</b> verir (fark ~%5). Taban viskozitesi ve türbülans katsayısı bu teste göre ayarlandı; kalibrasyondan önce fark ~%33 idi.</li>
          <li><b>Motora yakın bölge</b> (10 çaptan yakın): hesaplanan hız gerçek nozul jetinden düşük çıkabilir (40 cm'de 29 cm/s; ideal nozul ~40 cm/s). Motorun hemen önündeki hızlar için ölçüm daha güvenilirdir.</li>
          <li><b>Karşılıklı iki motor</b>: jetler ortada çarpışır, eksen hızı sıfıra iner ve su yanlara/yukarı-aşağı ~10 cm/s ile yayılır. Fiziksel olarak beklenen davranıştır.</li>
          <li><b>GPU ve CPU</b> hesapları aynı sonucu verir (aynı düzende en yüksek hız 33,27 cm/s, ortalama 2,696 cm/s).</li>
        </ul>
        <h4>Kısayollar</h4>
        <p>
          <K>V</K> seç · <K>R</K> dikdörtgen · <K>P</K> serbest tank · <K>W</K> duvar · <K>K</K> kaya · <K>M</K> akıntı motoru · <K>D</K> dönüş pompası ·{' '}
          <K>F</K> filtre girişi · <K>O</K> cisim · <K>Del</K> sil · <K>Ctrl+Z / Ctrl+Y</K> geri al / yinele · <K>Ctrl+D</K> motoru / kayayı kopyala ·{' '}
          <K>3</K> 2B/3B · <K>0</K> sığdır · fare tekerleği yakınlaştır · orta tuş veya Boşluk+sürükle kaydır · <K>Alt</K> ızgaraya yapışmayı kapatır
        </p>
        <div className="btns"><button className="btn primary" onClick={onClose}>Kapat</button></div>
      </div>
    </div>
  );
}
