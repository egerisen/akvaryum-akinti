// "Model hakkında" penceresi (Türkçe ve İngilizce metin)
import { useStore } from '../state/runtime.js';
import { useT } from '../i18n.js';

const K = ({ children }) => <span className="kbd">{children}</span>;

export default function InfoModal({ onClose }) {
  const lang = useStore(s => s.ui.lang), t = useT();
  return (
    <div className="modal" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="box">
        {lang === 'en' ? <InfoEN /> : <InfoTR />}
        <div className="btns"><button className="btn primary" onClick={onClose}>{t('btn.close')}</button></div>
      </div>
    </div>
  );
}

function InfoTR() {
  return (
    <>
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
          <li><b>Kaya ve dekor</b>: Tabanı elips olan katı engeller. "Kaya yığını" yarım elipsoid (kubbe), "yuvarlak kaya" tam elipsoid, "blok" dik kenarlıdır. Su kayanın etrafından ve üstünden dolanır; çöken atık kaya üstünde de birikebilir. Su hacmi ve devir hesabında kaya hacmi düşülür.</li>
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
    </>
  );
}

function InfoEN() {
  return (
    <>
      <h3>About the model</h3>
      <p>This program computes how water moves in an aquarium, in three dimensions. The results are an engineering estimate; before important decisions, check them in the real tank (e.g. with a flow meter, dye or by watching particles).</p>
      <h4>Method</h4>
      <ul>
        <li><b>Lattice-Boltzmann (D3Q19)</b>: solves the Navier–Stokes equations on a grid of cubic cells. Jets colliding, deflecting, turning at walls and eddies all follow from the computation; speeds are not simply added up.</li>
        <li><b>Turbulence</b>: Smagorinsky large-eddy model (LES). Eddies smaller than the grid are added as extra viscosity.</li>
        <li><b>Displayed field</b>: a time average of about 2.5 seconds, to smooth out momentary turbulence.</li>
        <li><b>Graphics card</b>: if the browser supports it, the computation runs on the GPU (WebGL2); otherwise on the CPU.</li>
      </ul>
      <h4>Pump and boundary models</h4>
      <ul>
        <li><b>Wave pump</b>: modelled as a propeller thruster (actuator disc). It pulls water from behind and pushes it forward; it adds or removes no water. Thrust comes from flow and outlet diameter (thrust = flow × outlet speed).</li>
        <li><b>Return pump outlet</b>: pushes water coming from the sump/filter into the tank. Even if the outlet is smaller than a grid cell, it is represented so that it gives the same thrust.</li>
        <li><b>Filter / overflow intake</b>: draws as much water from the tank as the return pumps push. Passive if there is no return pump.</li>
        <li><b>Rocks and decor</b>: solid obstacles with an elliptical footprint. A "rock pile" is a half-ellipsoid (dome), a "round rock" a full ellipsoid, a "block" has straight sides. Water flows around and over the rocks; settling debris can collect on top of them too. Rock volume is subtracted from the water volume and turnover.</li>
        <li><b>Water surface</b>: flat and free-slip (no waves). <b>Glass, floor and baffles</b>: no-slip walls. The bottom and top heights of baffles can be set separately (overflow weir, under-flow baffle etc.).</li>
      </ul>
      <h4>Limitations</h4>
      <ul>
        <li>Grid resolution is limited (about 0.6–3 cm depending on quality). Smaller details (thin pipes, inside small nozzles) cannot be resolved.</li>
        <li>Rocks are represented by simple shapes (dome, round, block); the nooks of real rock and the porous flow through it are not computed. Rock details smaller than a grid cell are lost.</li>
        <li>The flexibility of corals, air bubbles and surface ripples are not taken into account.</li>
        <li>For stability a base viscosity higher than real water is used; real jets may reach a little further.</li>
        <li>The real outlet profile of the pumps (swirl, spread) is unknown, so an ideal jet is assumed.</li>
      </ul>
      <h4>Validation</h4>
      <ul>
        <li><b>Free jet</b> (120×60×60 cm tank, 3000 L/h, wave pump with 40 mm outlet, "Fine" quality): 80 cm (20 diameters) from the pump the centreline speed is <b>19.0 cm/s</b>; the empirical round-jet law (u·x ≈ 6·U₀·D) gives <b>~19.9 cm/s</b> (about 5% apart). Base viscosity and turbulence coefficient were tuned with this test; before calibration the difference was about 33%.</li>
        <li><b>Near the pump</b> (closer than 10 diameters): the computed speed can be lower than a real nozzle jet (29 cm/s at 40 cm; ideal nozzle ~40 cm/s). Measurements are more reliable right in front of the pump.</li>
        <li><b>Two opposing pumps</b>: the jets collide in the middle, the centreline speed drops to zero and water spreads sideways/up-down at ~10 cm/s. This is the physically expected behaviour.</li>
        <li><b>GPU and CPU</b> give the same result (on the same layout max speed 33.27 cm/s, mean 2.696 cm/s).</li>
      </ul>
      <h4>Shortcuts</h4>
      <p>
        <K>V</K> select · <K>R</K> rectangle · <K>P</K> free-form tank · <K>W</K> wall · <K>K</K> rock · <K>M</K> wave pump · <K>D</K> return pump ·{' '}
        <K>F</K> filter intake · <K>O</K> object · <K>Del</K> delete · <K>Ctrl+Z / Ctrl+Y</K> undo / redo · <K>Ctrl+D</K> duplicate pump / rock ·{' '}
        <K>3</K> 2D/3D · <K>0</K> fit · mouse wheel zoom · middle button or Space+drag pan · <K>Alt</K> disables grid snapping
      </p>
    </>
  );
}
