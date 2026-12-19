// เชื่อมต่อ Supabase Project: pm25-thailand
const SUPABASE_URL = 'https://tkwoeoncbabagqftlqqa.supabase.co';
const SUPABASE_KEY = 'sb_publishable_IkKQZtYR57sxmGpsXYDGGA_G4vFMrE5';
const supabaseClient = typeof window.supabase !== 'undefined'
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

// เกณฑ์มาตรฐานคุณภาพอากาศ กรมควบคุมมลพิษ (PCD) ประเทศไทย 5 ระดับ
function getAirQualityLevel(pm25) {
  if (pm25 <= 15.0) return { label: 'ดีมาก', short: 'ดีมาก', color: '#38BDF8', icon: '●' };
  if (pm25 <= 25.0) return { label: 'ดี', short: 'ดี', color: '#34D399', icon: '●' };
  if (pm25 <= 37.5) return { label: 'ปานกลาง', short: 'ปานกลาง', color: '#FBBF24', icon: '▲' };
  if (pm25 <= 75.0) return { label: 'เริ่มมีผลกระทบต่อสุขภาพ', short: 'เริ่มมีผลกระทบต่อสุขภาพ', color: '#F97316', icon: '◆' };
  return { label: 'มีผลกระทบต่อสุขภาพ', short: 'มีผลกระทบต่อสุขภาพ', color: '#EF4444', icon: '■' };
}

// 36 พื้นที่ทั่วประเทศไทย (ครอบคลุมเขต กทม. + เมืองหลัก + เมืองจัดอันดับใน IQAir ไทย)
const DISTRICTS = [
  // กรุงเทพฯ & ปริมณฑล
  { key: 'bkk-patumwan', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตปทุมวัน (สยาม)', lat: 13.7466, lng: 100.5347, pm25: 38.4, aqi: 108, temp: 32.5, humidity: 62, wind: 9.2, note: 'ใจกลางเมือง การจราจรหนาแน่น' },
  { key: 'bkk-bangkhen', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตบางเขน', lat: 13.8738, lng: 100.5964, pm25: 44.6, aqi: 123, temp: 33.1, humidity: 58, wind: 7.5, note: 'โซนกรุงเทพเหนือ ลมนิ่งช่วงเช้า' },
  { key: 'bkk-laksi', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตหลักสี่', lat: 13.8875, lng: 100.5789, pm25: 41.2, aqi: 115, temp: 32.8, humidity: 60, wind: 8.0, note: 'ใกล้แนวถนนวิภาวดีรังสิต' },
  { key: 'bkk-prawet', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตประเวศ', lat: 13.7168, lng: 100.6943, pm25: 35.8, aqi: 101, temp: 32.0, humidity: 64, wind: 10.4, note: 'พื้นที่ชานเมืองฝั่งตะวันออก' },
  { key: 'bkk-chatuchak', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตจตุจักร', lat: 13.8282, lng: 100.5596, pm25: 39.5, aqi: 111, temp: 32.7, humidity: 61, wind: 8.8, note: 'ใกล้สวนสาธารณะและสถานีขนส่ง' },
  { key: 'ptm-mueang', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'เมืองปทุมธานี', lat: 14.0208, lng: 100.5250, pm25: 37.2, aqi: 105, temp: 33.0, humidity: 57, wind: 7.2, note: 'ปริมณฑลตอนเหนือ' },
  { key: 'ptm-khlongluang', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'คลองหลวง', lat: 14.0647, lng: 100.6462, pm25: 40.1, aqi: 112, temp: 33.2, humidity: 56, wind: 6.9, note: 'โซนรังสิต-คลองหลวง' },
  { key: 'ptm-khlongnueng', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'คลองหนึ่ง', lat: 14.0450, lng: 100.6175, pm25: 32.0, aqi: 92, temp: 33.1, humidity: 58, wind: 7.4, note: 'พื้นที่ชุมชนและมหาวิทยาลัย' },
  { key: 'ptm-buengkham', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'บึงคำพร้อย', lat: 13.9522, lng: 100.7358, pm25: 31.1, aqi: 90, temp: 32.8, humidity: 59, wind: 8.1, note: 'โซนลำลูกกาตะวันออก' },
  { key: 'skn-omnoi', regionKey: 'bangkok', province: 'สมุทรสาคร', name: 'อ้อมน้อย', lat: 13.7042, lng: 100.3119, pm25: 33.5, aqi: 94, temp: 32.4, humidity: 63, wind: 9.5, note: 'เขตอุตสาหกรรมและถนนเพชรเกษม' },

  // ภาคกลาง
  { key: 'aya-mueang', regionKey: 'central', province: 'พระนครศรีอยุธยา', name: 'เทศบาลนครพระนครศรีอยุธยา', lat: 14.3532, lng: 100.5684, pm25: 59.0, aqi: 153, temp: 33.6, humidity: 52, wind: 5.4, note: 'พื้นที่ราบลุ่มภาคกลางตอนล่าง' },
  { key: 'npt-mueang', regionKey: 'central', province: 'นครปฐม', name: 'นครปฐม', lat: 13.8196, lng: 100.0443, pm25: 46.2, aqi: 127, temp: 33.2, humidity: 55, wind: 6.8, note: 'พื้นที่เกษตรและชุมชนภาคกลาง' },
  { key: 'lri-thahin', regionKey: 'central', province: 'ลพบุรี', name: 'ท่าหิน', lat: 14.7995, lng: 100.6533, pm25: 43.3, aqi: 120, temp: 34.0, humidity: 49, wind: 6.1, note: 'ตัวเมืองลพบุรี' },
  { key: 'sri-mueang', regionKey: 'central', province: 'สระบุรี', name: 'สระบุรี', lat: 14.5289, lng: 100.9101, pm25: 31.6, aqi: 91, temp: 33.5, humidity: 51, wind: 7.9, note: 'แนวรอยต่อภาคกลาง-อีสาน' },
  { key: 'pbi-chaam', regionKey: 'central', province: 'เพชรบุรี', name: 'ชะอำ', lat: 12.7992, lng: 99.9669, pm25: 14.6, aqi: 56, temp: 30.8, humidity: 70, wind: 15.2, note: 'ชายฝั่งอ่าวไทย ลมทะเลพัดผ่าน' },

  // ภาคเหนือ
  { key: 'cnx-mueang', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.เมืองเชียงใหม่', lat: 18.7883, lng: 98.9853, pm25: 48.2, aqi: 132, temp: 29.4, humidity: 48, wind: 4.1, note: 'แอ่งกระทะ มีหมอกควันสะสม' },
  { key: 'cnx-phrasing', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'พระสิงห์', lat: 18.7886, lng: 98.9814, pm25: 10.1, aqi: 42, temp: 28.9, humidity: 51, wind: 5.2, note: 'คูเมืองเชียงใหม่ชั้นใน' },
  { key: 'cnx-sankamphaeng', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'สันกำแพง', lat: 18.7450, lng: 99.1194, pm25: 37.1, aqi: 105, temp: 29.5, humidity: 47, wind: 4.0, note: 'โซนตะวันออกของเชียงใหม่' },
  { key: 'cnx-maerim', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.แม่ริม', lat: 18.9136, lng: 98.9433, pm25: 34.5, aqi: 98, temp: 28.8, humidity: 50, wind: 5.0, note: 'พื้นที่เชิงเขาและเกษตรกรรม' },
  { key: 'cnx-sansai', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.สันทราย', lat: 18.8511, lng: 99.0442, pm25: 36.2, aqi: 102, temp: 29.1, humidity: 49, wind: 4.5, note: 'โซนชานเมืองทิศตะวันออกเฉียงเหนือ' },
  { key: 'cnx-hangdong', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.หางดง', lat: 18.6869, lng: 98.9189, pm25: 41.0, aqi: 114, temp: 29.6, humidity: 46, wind: 3.8, note: 'เฝ้าระวังจุดความร้อนใกล้เคียง' },
  { key: 'utt-mueang', regionKey: 'chiangmai', province: 'อุตรดิตถ์', name: 'อุตรดิตถ์', lat: 17.6201, lng: 100.0993, pm25: 36.7, aqi: 104, temp: 31.0, humidity: 49, wind: 4.8, note: 'ภาคเหนือตอนล่าง' },
  { key: 'mhs-maehi', regionKey: 'chiangmai', province: 'แม่ฮ่องสอน', name: 'แม่ฮี้ (ปาย)', lat: 19.3582, lng: 98.4404, pm25: 12.8, aqi: 52, temp: 26.5, humidity: 55, wind: 6.2, note: 'หุบเขาทางเหนือ อากาศโปร่ง' },
  { key: 'pyy-wiangnuea', regionKey: 'chiangmai', province: 'ลำปาง', name: 'เวียงเหนือ', lat: 18.2932, lng: 99.4978, pm25: 9.0, aqi: 37, temp: 28.0, humidity: 53, wind: 6.5, note: 'เขตเทศบาลนครลำปาง' },

  // ภาคอีสาน
  { key: 'kkc-mueang', regionKey: 'khonkaen', province: 'ขอนแก่น', name: 'อ.เมืองขอนแก่น', lat: 16.4322, lng: 102.8236, pm25: 25.1, aqi: 78, temp: 31.2, humidity: 52, wind: 11.5, note: 'อากาศถ่ายเทปานกลาง' },
  { key: 'kkc-banphai', regionKey: 'khonkaen', province: 'ขอนแก่น', name: 'อ.บ้านไผ่', lat: 16.0598, lng: 102.7310, pm25: 20.4, aqi: 68, temp: 31.5, humidity: 51, wind: 12.2, note: 'พื้นที่โล่ง ลมพัดต่อเนื่อง' },
  { key: 'nki-mueang', regionKey: 'khonkaen', province: 'หนองคาย', name: 'เทศบาลเมืองหนองคาย', lat: 17.8783, lng: 102.7413, pm25: 12.9, aqi: 52, temp: 29.8, humidity: 54, wind: 11.0, note: 'ริมแม่น้ำโขง ลมพัดดี' },

  // ภาคตะวันออก
  { key: 'cbi-mueang', regionKey: 'chonburi', province: 'ชลบุรี', name: 'อ.เมืองชลบุรี', lat: 13.3611, lng: 100.9847, pm25: 27.8, aqi: 84, temp: 31.8, humidity: 66, wind: 14.0, note: 'ใกล้ชายฝั่ง ลมทะเลช่วยระบายฝุ่น' },
  { key: 'cbi-banglamung', regionKey: 'chonburi', province: 'ชลบุรี', name: 'อ.บางละมุง (พัทยา)', lat: 12.9276, lng: 100.8771, pm25: 13.4, aqi: 54, temp: 30.9, humidity: 68, wind: 16.5, note: 'ลมทะเลพัดแรง คุณภาพอากาศดี' },
  { key: 'cbi-sattahip', regionKey: 'chonburi', province: 'ชลบุรี', name: 'สัตหีบ', lat: 12.6664, lng: 100.9007, pm25: 14.0, aqi: 55, temp: 30.6, humidity: 70, wind: 17.1, note: 'ชายฝั่งทะเลสัตหีบ' },
  { key: 'cbi-sriracha', regionKey: 'chonburi', province: 'ชลบุรี', name: 'อ.ศรีราชา', lat: 13.1687, lng: 100.9285, pm25: 29.0, aqi: 87, temp: 31.4, humidity: 65, wind: 13.1, note: 'โซนท่าเรือและนิคมอุตสาหกรรม' },

  // ภาคใต้
  { key: 'usm-samui', regionKey: 'phuket', province: 'สุราษฎร์ธานี', name: 'เกาะสมุย', lat: 9.5120, lng: 100.0136, pm25: 7.9, aqi: 33, temp: 29.5, humidity: 78, wind: 21.0, note: 'ลมมรสุมทะเลอ่าวไทย อากาศดีมาก' },
  { key: 'urt-mueang', regionKey: 'phuket', province: 'สุราษฎร์ธานี', name: 'สุราษฎร์ธานี', lat: 9.1382, lng: 99.3217, pm25: 10.6, aqi: 44, temp: 30.1, humidity: 76, wind: 16.0, note: 'ลุ่มน้ำตาปี ลมพัดต่อเนื่อง' },
  { key: 'kbi-lamthap', regionKey: 'phuket', province: 'กระบี่', name: 'ลำทับ', lat: 8.0715, lng: 99.2932, pm25: 12.0, aqi: 50, temp: 29.9, humidity: 75, wind: 15.5, note: 'พื้นที่สีเขียวภาคใต้' },
  { key: 'hkt-thalang', regionKey: 'phuket', province: 'ภูเก็ต', name: 'ถลาง', lat: 8.0315, lng: 98.3338, pm25: 9.4, aqi: 39, temp: 30.0, humidity: 75, wind: 18.9, note: 'พื้นที่สีเขียวและใกล้สนามบิน' },
  { key: 'hkt-mueang', regionKey: 'phuket', province: 'ภูเก็ต', name: 'อ.เมืองภูเก็ต', lat: 7.8804, lng: 98.3923, pm25: 11.5, aqi: 48, temp: 30.2, humidity: 74, wind: 18.4, note: 'ลมมรสุมพัดผ่าน อากาศดี' },
  { key: 'hkt-kathu', regionKey: 'phuket', province: 'ภูเก็ต', name: 'อ.กะทู้ (ป่าตอง)', lat: 7.9056, lng: 98.3322, pm25: 10.8, aqi: 45, temp: 29.8, humidity: 76, wind: 19.8, note: 'ชายฝั่งอันดามัน อากาศดีมาก' }
];

const HOUR_LABELS = [
  '00:00', '02:00', '04:00', '06:00', '08:00', '10:00',
  '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'
];

let hourlyChartInstance = null;
let regionChartInstance = null;
let cityMap = null;
const districtMarkers = {};
let activeRegionFilter = 'all';
let selectedDistrictKey = 'bkk-patumwan';
let liveSourceStatus = 'กำลังเชื่อมต่อข้อมูลสด...';

function buildFallbackSeries(basePm) {
  return HOUR_LABELS.map((_, i) => Number((basePm + Math.sin(i / 2.2) * 3.1).toFixed(1)));
}

function initCharts() {
  const hourlyCtx = document.getElementById('hourlyChart');
  const regionCtx = document.getElementById('regionChart');
  if (!hourlyCtx || !regionCtx || typeof Chart === 'undefined') return;

  hourlyChartInstance = new Chart(hourlyCtx, {
    type: 'line',
    data: {
      labels: HOUR_LABELS,
      datasets: [
        { label: 'วันนี้ (µg/m³)', data: buildFallbackSeries(38.4), borderColor: '#D4F268', backgroundColor: 'rgba(212, 242, 104, 0.14)', borderWidth: 2.5, fill: true, tension: 0.3, pointRadius: 3, pointBackgroundColor: '#D4F268' },
        { label: 'เมื่อวาน (µg/m³)', data: buildFallbackSeries(35.7), borderColor: '#E7E5E4', backgroundColor: 'transparent', borderWidth: 1.8, tension: 0.3, pointRadius: 2, pointBackgroundColor: '#E7E5E4' },
        { label: '3 วันก่อน (µg/m³)', data: buildFallbackSeries(41.2), borderColor: 'rgba(231, 229, 228, 0.45)', borderDash: [6, 4], backgroundColor: 'transparent', borderWidth: 1.5, tension: 0.3, pointRadius: 0 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: '#E7E5E4', font: { family: 'Instrument Sans, IBM Plex Sans Thai', size: 12 } } } },
      scales: {
        x: { grid: { color: 'rgba(255, 255, 255, 0.06)' }, ticks: { color: 'rgba(231, 229, 228, 0.72)', font: { size: 11 } } },
        y: { beginAtZero: true, grid: { color: 'rgba(255, 255, 255, 0.06)' }, ticks: { color: 'rgba(231, 229, 228, 0.72)', font: { size: 11 } } }
      }
    }
  });

  regionChartInstance = new Chart(regionCtx, {
    type: 'bar',
    data: {
      labels: ['ภาคเหนือ', 'ภาคกลาง', 'กรุงเทพฯ', 'ตะวันออก', 'อีสาน', 'ภาคใต้'],
      datasets: [{ label: 'ค่าเฉลี่ย PM 2.5 (µg/m³)', data: [33, 39, 37, 21, 19, 10], backgroundColor: '#D4F268', borderRadius: 10 }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: '#E7E5E4', font: { size: 12 } } },
        y: { beginAtZero: true, grid: { color: 'rgba(255, 255, 255, 0.06)' }, ticks: { color: 'rgba(231, 229, 228, 0.72)', font: { size: 11 } } }
      }
    }
  });
}

function updateRegionChart() {
  if (!regionChartInstance) return;
  const groups = ['chiangmai', 'central', 'bangkok', 'chonburi', 'khonkaen', 'phuket'];
  const avgs = groups.map((rk) => {
    const items = DISTRICTS.filter((d) => d.regionKey === rk);
    const sum = items.reduce((acc, d) => acc + d.pm25, 0);
    return items.length ? Number((sum / items.length).toFixed(1)) : 0;
  });
  regionChartInstance.data.datasets[0].data = avgs;
  regionChartInstance.data.datasets[0].backgroundColor = avgs.map((v) => getAirQualityLevel(v).color);
  regionChartInstance.update();
}

function initCityMap() {
  const mapEl = document.getElementById('pm25-map');
  if (!mapEl || typeof L === 'undefined' || cityMap) return;

  cityMap = L.map('pm25-map', {
    center: [13.7563, 100.5347],
    zoom: 6,
    scrollWheelZoom: true,
    keyboard: true
  });

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18
  }).addTo(cityMap);

  renderMapMarkers();
}

function renderMapMarkers() {
  if (!cityMap) return;
  DISTRICTS.forEach((d) => {
    const aqi = getAirQualityLevel(d.pm25);
    const popupHtml = `
      <div style="font-family: 'IBM Plex Sans Thai', sans-serif; min-width: 190px;">
        <strong style="font-size: 14px; color: #D4F268;">${d.name}</strong><br/>
        <span style="font-size: 12px; color: #9CA3AF;">${d.province}</span><br/>
        <span style="font-size: 18px; font-weight: 600;">${d.pm25.toFixed(1)} µg/m³</span>
        <span style="font-size: 12px; color: #E7E5E4;"> (${d.aqi} US AQI)</span><br/>
        <span style="font-size: 12px; color: ${aqi.color};">${aqi.icon} ${aqi.label}</span>
      </div>
    `;

    if (districtMarkers[d.key]) {
      districtMarkers[d.key].setStyle({ fillColor: aqi.color });
      districtMarkers[d.key].setPopupContent(popupHtml);
    } else {
      const marker = L.circleMarker([d.lat, d.lng], {
        radius: 8,
        fillColor: aqi.color,
        color: '#FFFFFF',
        weight: 1.8,
        opacity: 1,
        fillOpacity: 0.92
      }).addTo(cityMap);
      marker.bindPopup(popupHtml);
      marker.on('click', () => selectDistrict(d.key));
      districtMarkers[d.key] = marker;
    }
  });
}

function renderRankings() {
  const pollutedEl = document.getElementById('ranking-polluted');
  const cleanestEl = document.getElementById('ranking-cleanest');
  if (!pollutedEl || !cleanestEl) return;

  const sortedDesc = [...DISTRICTS].sort((a, b) => b.aqi - a.aqi).slice(0, 10);
  const sortedAsc = [...DISTRICTS].sort((a, b) => a.aqi - b.aqi).slice(0, 10);

  const makeRow = (d, idx) => {
    const lvl = getAirQualityLevel(d.pm25);
    return `
      <button type="button" class="ranking-row" data-rank-key="${d.key}" role="listitem">
        <span class="ranking-row-left">
          <span class="ranking-num">${idx + 1}</span>
          <span class="ranking-city">${d.name}<span class="ranking-prov">${d.province}</span></span>
        </span>
        <span class="ranking-aqi-badge" style="background:${lvl.color};">${d.aqi}</span>
      </button>
    `;
  };

  pollutedEl.innerHTML = sortedDesc.map(makeRow).join('');
  cleanestEl.innerHTML = sortedAsc.map(makeRow).join('');

  document.querySelectorAll('[data-rank-key]').forEach((btn) => {
    btn.addEventListener('click', () => selectDistrict(btn.dataset.rankKey));
  });
}

function renderDistrictGrid() {
  const container = document.getElementById('district-grid');
  const countEl = document.getElementById('district-count');
  if (!container) return;

  const filtered = activeRegionFilter === 'all'
    ? DISTRICTS
    : DISTRICTS.filter((d) => d.regionKey === activeRegionFilter);

  if (countEl) countEl.textContent = String(filtered.length);

  container.innerHTML = filtered.map((d) => {
    const aqi = getAirQualityLevel(d.pm25);
    const isActive = d.key === selectedDistrictKey;
    return `
      <button
        type="button"
        class="district-chip-card ${isActive ? 'active' : ''}"
        data-district-key="${d.key}"
        role="listitem"
      >
        <div class="district-chip-top">
          <span class="district-chip-name">${d.name}</span>
          <span class="district-chip-pm" style="color: ${aqi.color};">${d.pm25.toFixed(1)}</span>
        </div>
        <div class="district-chip-sub">${d.province} • ${aqi.icon} ${aqi.short}</div>
      </button>
    `;
  }).join('');

  container.querySelectorAll('[data-district-key]').forEach((btn) => {
    btn.addEventListener('click', () => selectDistrict(btn.dataset.districtKey));
  });
}

function selectDistrict(districtKey, shouldZoom = true) {
  const d = DISTRICTS.find((item) => item.key === districtKey);
  if (!d) return;

  selectedDistrictKey = districtKey;
  const aqi = getAirQualityLevel(d.pm25);
  const coordsText = `${d.lat.toFixed(4)}° N, ${d.lng.toFixed(4)}° E`;

  document.getElementById('detail-district-name').textContent = d.name;
  document.getElementById('detail-province-name').textContent = `${d.province} • ${coordsText}`;
  const statusPill = document.getElementById('detail-status-pill');
  statusPill.textContent = `${aqi.icon} ${aqi.label}`;
  statusPill.style.color = aqi.color;
  statusPill.style.borderColor = aqi.color;
  document.getElementById('detail-pm25').textContent = `${d.pm25.toFixed(1)} µg/m³`;
  document.getElementById('detail-aqi').textContent = `${d.aqi} AQI`;
  document.getElementById('detail-weather').textContent = `${d.temp}°C / ${d.humidity}%`;
  document.getElementById('detail-wind').textContent = `${d.wind} km/h`;
  document.getElementById('detail-env-note').textContent = `สภาพแวดล้อม: ${d.note} • ${liveSourceStatus}`;

  const todayVal = d.pm25;
  const yestVal = d.yesterdayAvg ?? Number((todayVal * 0.93).toFixed(1));
  const twoDaysVal = d.twoDaysAgoAvg ?? Number((todayVal * 0.88).toFixed(1));
  const threeDaysVal = d.threeDaysAgoAvg ?? Number((todayVal * 1.05).toFixed(1));

  document.getElementById('kpi-today').textContent = todayVal.toFixed(1);
  document.getElementById('kpi-yesterday').textContent = yestVal.toFixed(1);
  document.getElementById('kpi-2days').textContent = twoDaysVal.toFixed(1);
  document.getElementById('kpi-3days').textContent = threeDaysVal.toFixed(1);

  if (hourlyChartInstance) {
    hourlyChartInstance.data.datasets[0].data = d.hourlyToday || buildFallbackSeries(todayVal);
    hourlyChartInstance.data.datasets[1].data = d.hourlyYesterday || buildFallbackSeries(yestVal);
    hourlyChartInstance.data.datasets[2].data = d.hourly3DaysAgo || buildFallbackSeries(threeDaysVal);
    hourlyChartInstance.update();
  }

  document.getElementById('hero-pm-val').textContent = todayVal.toFixed(1);
  document.getElementById('hero-pm-place').textContent = `${d.name}, ${d.province}`;
  document.getElementById('hero-coords').textContent = coordsText;
  document.getElementById('hero-sticky-badge').textContent = `${aqi.icon} ${aqi.label}`;
  document.getElementById('map-active-badge').textContent = `${d.name} (${todayVal.toFixed(1)} µg/m³)`;
  document.getElementById('search-result-meta').textContent = `กำลังแสดง: ${d.name}, ${d.province} • ${aqi.label} (${liveSourceStatus})`;

  renderDistrictGrid();

  if (cityMap && districtMarkers[d.key] && shouldZoom) {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    cityMap.setView([d.lat, d.lng], 11, { animate: !prefersReduced });
    districtMarkers[d.key].openPopup();
  }
}

function filterByProvince(regionKey) {
  activeRegionFilter = regionKey;
  document.querySelectorAll('.region-pill').forEach((btn) => {
    const active = btn.dataset.region === regionKey;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  if (regionKey === 'all') {
    renderDistrictGrid();
    if (cityMap) cityMap.setView([13.7563, 100.5347], 6);
    return;
  }

  const firstMatch = DISTRICTS.find((d) => d.regionKey === regionKey);
  if (firstMatch) selectDistrict(firstMatch.key);
}

function switchFolderTab(folderName) {
  document.querySelectorAll('.folder-tab').forEach((tab) => {
    const active = tab.dataset.folder === folderName;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.folder-panel').forEach((panel) => {
    panel.classList.toggle('hidden', panel.id !== `panel-${folderName}`);
  });
  if (folderName === 'charts' && cityMap) {
    setTimeout(() => cityMap.invalidateSize(), 120);
  }
}

function handleAreaSearch() {
  const q = document.getElementById('area-search').value.trim().toLowerCase();
  if (!q) return;

  const districtMatch = DISTRICTS.find(
    (d) => d.name.toLowerCase().includes(q) || d.province.toLowerCase().includes(q)
  );
  if (districtMatch) {
    activeRegionFilter = 'all';
    selectDistrict(districtMatch.key);
    return;
  }

  document.getElementById('search-result-meta').textContent =
    `ไม่พบ "${q}" — ลองค้นหา: ปทุมวัน, บางเขน, อยุธยา, เชียงใหม่, เกาะสมุย, ชลบุรี, ภูเก็ต`;
}

// ดึงข้อมูลสดแบบเรียลไทม์สำหรับทั้ง 36 พื้นที่จาก Open-Meteo Air Quality + Weather API
async function syncRealTimeAirQuality() {
  const lats = DISTRICTS.map((d) => d.lat).join(',');
  const lngs = DISTRICTS.map((d) => d.lng).join(',');

  try {
    const [aqRes, wxRes] = await Promise.all([
      fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm2_5,us_aqi&hourly=pm2_5&past_days=3&forecast_days=1&timezone=Asia%2FBangkok`),
      fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=Asia%2FBangkok`)
    ]);

    if (!aqRes.ok) throw new Error('Air Quality API unavailable');
    const aqList = await aqRes.json();
    const wxList = wxRes.ok ? await wxRes.json() : [];

    const aqArray = Array.isArray(aqList) ? aqList : [aqList];
    const wxArray = Array.isArray(wxList) ? wxList : [wxList];

    DISTRICTS.forEach((d, idx) => {
      const aq = aqArray[idx];
      const wx = wxArray[idx];
      if (aq && aq.current) {
        if (aq.current.pm2_5 != null) d.pm25 = Number(aq.current.pm2_5.toFixed(1));
        if (aq.current.us_aqi != null) d.aqi = Math.round(aq.current.us_aqi);
      }
      if (aq && aq.hourly && Array.isArray(aq.hourly.pm2_5)) {
        const vals = aq.hourly.pm2_5;
        // past_days=3 + forecast_days=1 => 96 hours (0..23 = 3 days ago, 24..47 = 2 days ago, 48..71 = yesterday, 72..95 = today)
        const sample2h = (start) => HOUR_LABELS.map((_, i) => Number((vals[start + i * 2] ?? d.pm25).toFixed(1)));
        const avgDay = (start) => {
          const slice = vals.slice(start, start + 24).filter((v) => v != null);
          return slice.length ? Number((slice.reduce((a, b) => a + b, 0) / slice.length).toFixed(1)) : d.pm25;
        };
        if (vals.length >= 96) {
          d.hourly3DaysAgo = sample2h(0);
          d.hourlyYesterday = sample2h(48);
          d.hourlyToday = sample2h(72);
          d.threeDaysAgoAvg = avgDay(0);
          d.twoDaysAgoAvg = avgDay(24);
          d.yesterdayAvg = avgDay(48);
        }
      }
      if (wx && wx.current) {
        if (wx.current.temperature_2m != null) d.temp = Number(wx.current.temperature_2m.toFixed(1));
        if (wx.current.relative_humidity_2m != null) d.humidity = Math.round(wx.current.relative_humidity_2m);
        if (wx.current.wind_speed_10m != null) d.wind = Number(wx.current.wind_speed_10m.toFixed(1));
      }
    });

    const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    liveSourceStatus = `ข้อมูลสดเรียลไทม์ (อัปเดต ${timeStr} น.)`;
    renderMapMarkers();
    renderRankings();
    updateRegionChart();
    selectDistrict(selectedDistrictKey, false);
  } catch (err) {
    console.warn('ใช้ข้อมูลสำรอง:', err);
    liveSourceStatus = 'ข้อมูลสำรอง (เชื่อมต่อ API ไม่สำเร็จ)';
    selectDistrict(selectedDistrictKey, false);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initCharts();
  initCityMap();
  renderRankings();
  updateRegionChart();
  selectDistrict('bkk-patumwan', false);
  syncRealTimeAirQuality();

  // อัปเดตอัตโนมัติทุก 10 นาที
  setInterval(syncRealTimeAirQuality, 10 * 60 * 1000);

  document.querySelectorAll('.region-pill').forEach((btn) => {
    btn.addEventListener('click', () => filterByProvince(btn.dataset.region));
  });

  document.querySelectorAll('[data-city-card]').forEach((card) => {
    card.addEventListener('click', () => {
      switchFolderTab('charts');
      filterByProvince(card.getAttribute('data-city-card'));
    });
  });

  document.querySelectorAll('.folder-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchFolderTab(tab.dataset.folder));
  });

  document.querySelectorAll('[data-jump-tab]').forEach((link) => {
    link.addEventListener('click', () => switchFolderTab(link.dataset.jumpTab));
  });

  document.getElementById('search-btn')?.addEventListener('click', handleAreaSearch);
  document.getElementById('area-search')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleAreaSearch();
  });

  const menuBtn = document.getElementById('mobile-menu-btn');
  const mobileNav = document.getElementById('mobile-nav');
  if (menuBtn && mobileNav) {
    menuBtn.addEventListener('click', () => {
      const isHidden = mobileNav.classList.toggle('hidden');
      menuBtn.setAttribute('aria-expanded', String(!isHidden));
    });
  }
});
