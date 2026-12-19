// เชื่อมต่อ Supabase Project: pm25-thailand
const SUPABASE_URL = 'https://tkwoeoncbabagqftlqqa.supabase.co';
const SUPABASE_KEY = 'sb_publishable_IkKQZtYR57sxmGpsXYDGGA_G4vFMrE5';
const supabaseClient = typeof window.supabase !== 'undefined'
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

// เกณฑ์มาตรฐานคุณภาพอากาศ กรมควบคุมมลพิษ (PCD) ประเทศไทย 5 ระดับ (ป้ายไทยเต็ม + สี + ไอคอน)
function getAirQualityLevel(pm25) {
  if (pm25 <= 15.0) return { label: 'ดีมาก', short: 'ดีมาก', color: '#38BDF8', icon: '●' };
  if (pm25 <= 25.0) return { label: 'ดี', short: 'ดี', color: '#34D399', icon: '●' };
  if (pm25 <= 37.5) return { label: 'ปานกลาง', short: 'ปานกลาง', color: '#FBBF24', icon: '▲' };
  if (pm25 <= 75.0) return { label: 'เริ่มมีผลกระทบต่อสุขภาพ', short: 'เริ่มมีผลกระทบต่อสุขภาพ', color: '#F97316', icon: '◆' };
  return { label: 'มีผลกระทบต่อสุขภาพ', short: 'มีผลกระทบต่อสุขภาพ', color: '#EF4444', icon: '■' };
}

// ข้อมูลระดับจังหวัด (สำหรับ KPI เปรียบเทียบย้อนหลัง 3 วัน และกราฟรายชั่วโมง)
const REGION_DATA = {
  bangkok: {
    name: 'กรุงเทพมหานคร',
    shortName: 'กรุงเทพมหานคร',
    today: 38.4,
    yesterday: 35.7,
    twoDaysAgo: 32.0,
    threeDaysAgo: 41.2,
    hourlyToday: [28, 30, 33, 36, 40, 42, 41, 39, 37, 36, 38, 38.4],
    hourlyYesterday: [25, 27, 29, 32, 35, 38, 37, 36, 35, 34, 35, 35.7],
    hourly3DaysAgo: [34, 36, 39, 42, 45, 44, 43, 42, 40, 39, 40, 41.2]
  },
  chiangmai: {
    name: 'เชียงใหม่',
    shortName: 'เชียงใหม่',
    today: 54.2,
    yesterday: 49.5,
    twoDaysAgo: 46.8,
    threeDaysAgo: 58.1,
    hourlyToday: [44, 46, 49, 53, 56, 58, 57, 55, 54, 53, 54, 54.2],
    hourlyYesterday: [40, 42, 45, 48, 51, 52, 50, 49, 48, 49, 49, 49.5],
    hourly3DaysAgo: [48, 51, 54, 57, 60, 62, 60, 59, 57, 56, 57, 58.1]
  },
  khonkaen: {
    name: 'ขอนแก่น',
    shortName: 'ขอนแก่น',
    today: 29.1,
    yesterday: 31.4,
    twoDaysAgo: 28.5,
    threeDaysAgo: 33.0,
    hourlyToday: [22, 24, 26, 28, 30, 31, 30, 29, 28, 28, 29, 29.1],
    hourlyYesterday: [24, 26, 28, 30, 32, 33, 32, 31, 30, 30, 31, 31.4],
    hourly3DaysAgo: [27, 29, 31, 33, 35, 34, 33, 32, 31, 32, 32, 33.0]
  },
  chonburi: {
    name: 'ชลบุรี',
    shortName: 'ชลบุรี',
    today: 31.8,
    yesterday: 30.2,
    twoDaysAgo: 27.9,
    threeDaysAgo: 29.5,
    hourlyToday: [24, 26, 28, 30, 32, 33, 33, 32, 31, 31, 32, 31.8],
    hourlyYesterday: [23, 25, 27, 29, 31, 31, 30, 30, 29, 29, 30, 30.2],
    hourly3DaysAgo: [22, 24, 26, 28, 30, 31, 30, 29, 28, 28, 29, 29.5]
  },
  phuket: {
    name: 'ภูเก็ต',
    shortName: 'ภูเก็ต',
    today: 16.5,
    yesterday: 18.0,
    twoDaysAgo: 17.2,
    threeDaysAgo: 19.4,
    hourlyToday: [14, 15, 15, 16, 17, 18, 17, 17, 16, 16, 16, 16.5],
    hourlyYesterday: [15, 16, 17, 18, 19, 19, 18, 18, 17, 17, 18, 18.0],
    hourly3DaysAgo: [16, 17, 18, 19, 20, 21, 20, 19, 19, 18, 19, 19.4]
  }
};

// ข้อมูลจำลองระดับเขต/อำเภอ 17 พื้นที่ทั่วไทย (อ้างอิงเกณฑ์กรมควบคุมมลพิษ)
const DISTRICTS = [
  { key: 'bkk-patumwan', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตปทุมวัน (สยาม)', lat: 13.7466, lng: 100.5347, pm25: 38.4, aqi: 103, temp: 32.5, humidity: 62, wind: 9.2, note: 'จราจรหนาแน่น ใจกลางเมือง' },
  { key: 'bkk-bangkhen', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตบางเขน', lat: 13.8738, lng: 100.5964, pm25: 44.6, aqi: 119, temp: 33.1, humidity: 58, wind: 7.5, note: 'โซนกรุงเทพเหนือ ลมนิ่งช่วงเช้า' },
  { key: 'bkk-laksi', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตหลักสี่', lat: 13.8875, lng: 100.5789, pm25: 41.2, aqi: 110, temp: 32.8, humidity: 60, wind: 8.0, note: 'ใกล้แนวถนนวิภาวดีรังสิต' },
  { key: 'bkk-prawet', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตประเวศ', lat: 13.7168, lng: 100.6943, pm25: 35.8, aqi: 96, temp: 32.0, humidity: 64, wind: 10.4, note: 'พื้นที่ชานเมืองฝั่งตะวันออก' },
  { key: 'bkk-chatuchak', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตจตุจักร', lat: 13.8282, lng: 100.5596, pm25: 39.5, aqi: 105, temp: 32.7, humidity: 61, wind: 8.8, note: 'ใกล้สวนสาธารณะและสถานีขนส่ง' },
  { key: 'cnx-mueang', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.เมืองเชียงใหม่', lat: 18.7883, lng: 98.9853, pm25: 54.2, aqi: 144, temp: 29.4, humidity: 48, wind: 4.1, note: 'แอ่งกระทะ มีหมอกควันสะสม' },
  { key: 'cnx-maerim', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.แม่ริม', lat: 18.9136, lng: 98.9433, pm25: 48.9, aqi: 130, temp: 28.8, humidity: 50, wind: 5.0, note: 'พื้นที่เชิงเขาและเกษตรกรรม' },
  { key: 'cnx-sansai', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.สันทราย', lat: 18.8511, lng: 99.0442, pm25: 51.6, aqi: 137, temp: 29.1, humidity: 49, wind: 4.5, note: 'โซนชานเมืองทิศตะวันออกเฉียงเหนือ' },
  { key: 'cnx-hangdong', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.หางดง', lat: 18.6869, lng: 98.9189, pm25: 57.8, aqi: 154, temp: 29.6, humidity: 46, wind: 3.8, note: 'เฝ้าระวังจุดความร้อนใกล้เคียง' },
  { key: 'kkc-mueang', regionKey: 'khonkaen', province: 'ขอนแก่น', name: 'อ.เมืองขอนแก่น', lat: 16.4322, lng: 102.8236, pm25: 29.1, aqi: 78, temp: 31.2, humidity: 52, wind: 11.5, note: 'อากาศถ่ายเทปานกลาง' },
  { key: 'kkc-banphai', regionKey: 'khonkaen', province: 'ขอนแก่น', name: 'อ.บ้านไผ่', lat: 16.0598, lng: 102.7310, pm25: 24.4, aqi: 48, temp: 31.5, humidity: 51, wind: 12.2, note: 'พื้นที่โล่ง ลมพัดต่อเนื่อง' },
  { key: 'cbi-mueang', regionKey: 'chonburi', province: 'ชลบุรี', name: 'อ.เมืองชลบุรี', lat: 13.3611, lng: 100.9847, pm25: 31.8, aqi: 85, temp: 31.8, humidity: 66, wind: 14.0, note: 'ใกล้ชายฝั่ง ลมทะเลช่วยระบายฝุ่น' },
  { key: 'cbi-banglamung', regionKey: 'chonburi', province: 'ชลบุรี', name: 'อ.บางละมุง (พัทยา)', lat: 12.9276, lng: 100.8771, pm25: 22.6, aqi: 44, temp: 30.9, humidity: 68, wind: 16.5, note: 'ลมทะเลพัดแรง คุณภาพอากาศดี' },
  { key: 'cbi-sriracha', regionKey: 'chonburi', province: 'ชลบุรี', name: 'อ.ศรีราชา', lat: 13.1687, lng: 100.9285, pm25: 34.0, aqi: 91, temp: 31.4, humidity: 65, wind: 13.1, note: 'โซนท่าเรือและนิคมอุตสาหกรรม' },
  { key: 'hkt-mueang', regionKey: 'phuket', province: 'ภูเก็ต', name: 'อ.เมืองภูเก็ต', lat: 7.8804, lng: 98.3923, pm25: 16.5, aqi: 30, temp: 30.2, humidity: 74, wind: 18.4, note: 'ลมมรสุมพัดผ่าน อากาศดี' },
  { key: 'hkt-kathu', regionKey: 'phuket', province: 'ภูเก็ต', name: 'อ.กะทู้ (ป่าตอง)', lat: 7.9056, lng: 98.3322, pm25: 13.8, aqi: 22, temp: 29.8, humidity: 76, wind: 19.8, note: 'ชายฝั่งอันดามัน อากาศดีมาก' },
  { key: 'hkt-thalang', regionKey: 'phuket', province: 'ภูเก็ต', name: 'อ.ถลาง', lat: 8.0315, lng: 98.3338, pm25: 14.9, aqi: 25, temp: 30.0, humidity: 75, wind: 18.9, note: 'พื้นที่สีเขียวและใกล้สนามบิน' }
];

const HOUR_LABELS = [
  '00:00', '02:00', '04:00', '06:00', '08:00', '10:00',
  '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'
];

let hourlyChartInstance = null;
let cityMap = null;
const districtMarkers = {};
let activeRegionFilter = 'all';
let selectedDistrictKey = 'bkk-patumwan';

function initCharts() {
  const hourlyCtx = document.getElementById('hourlyChart');
  const regionCtx = document.getElementById('regionChart');
  if (!hourlyCtx || !regionCtx || typeof Chart === 'undefined') return;

  const initial = REGION_DATA.bangkok;

  hourlyChartInstance = new Chart(hourlyCtx, {
    type: 'line',
    data: {
      labels: HOUR_LABELS,
      datasets: [
        {
          label: 'วันนี้ (µg/m³)',
          data: initial.hourlyToday,
          borderColor: '#D4F268',
          backgroundColor: 'rgba(212, 242, 104, 0.14)',
          borderWidth: 2.5,
          fill: true,
          tension: 0.3,
          pointRadius: 3,
          pointBackgroundColor: '#D4F268'
        },
        {
          label: 'เมื่อวาน (µg/m³)',
          data: initial.hourlyYesterday,
          borderColor: '#E7E5E4',
          backgroundColor: 'transparent',
          borderWidth: 1.8,
          tension: 0.3,
          pointRadius: 2,
          pointBackgroundColor: '#E7E5E4'
        },
        {
          label: '3 วันก่อน (µg/m³)',
          data: initial.hourly3DaysAgo,
          borderColor: 'rgba(231, 229, 228, 0.45)',
          borderDash: [6, 4],
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          tension: 0.3,
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { color: '#E7E5E4', font: { family: 'Instrument Sans, IBM Plex Sans Thai', size: 12 } } }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.06)' },
          ticks: { color: 'rgba(231, 229, 228, 0.72)', font: { size: 11 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255, 255, 255, 0.06)' },
          ticks: { color: 'rgba(231, 229, 228, 0.72)', font: { size: 11 } }
        }
      }
    }
  });

  new Chart(regionCtx, {
    type: 'bar',
    data: {
      labels: ['ภาคเหนือ', 'กรุงเทพฯ', 'ตะวันออก', 'อีสาน', 'ภาคใต้'],
      datasets: [
        {
          label: 'ค่าเฉลี่ย PM 2.5 (µg/m³)',
          data: [54.2, 38.4, 31.8, 29.1, 16.5],
          backgroundColor: ['#F97316', '#F97316', '#FBBF24', '#FBBF24', '#34D399'],
          borderRadius: 10
        }
      ]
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

function initCityMap() {
  const mapEl = document.getElementById('pm25-map');
  if (!mapEl || typeof L === 'undefined' || cityMap) return;

  // scrollWheelZoom: true แยกการซูมด้วยลูกกลิ้งเมาส์เฉพาะเมื่อเคอร์เซอร์อยู่ในกรอบแผนที่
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

  DISTRICTS.forEach((d) => {
    const aqi = getAirQualityLevel(d.pm25);
    const marker = L.circleMarker([d.lat, d.lng], {
      radius: 9,
      fillColor: aqi.color,
      color: '#FFFFFF',
      weight: 2,
      opacity: 1,
      fillOpacity: 0.92
    }).addTo(cityMap);

    marker.bindPopup(`
      <div style="font-family: 'IBM Plex Sans Thai', sans-serif; min-width: 190px;">
        <strong style="font-size: 14px; color: #D4F268;">${d.name}</strong><br/>
        <span style="font-size: 12px; color: #9CA3AF;">${d.province}</span><br/>
        <span style="font-size: 18px; font-weight: 600;">${d.pm25.toFixed(1)} µg/m³</span>
        <span style="font-size: 12px; color: #E7E5E4;"> (${d.aqi} AQI)</span><br/>
        <span style="font-size: 12px; color: ${aqi.color};">${aqi.icon} ${aqi.label}</span>
      </div>
    `);

    marker.on('click', () => selectDistrict(d.key));
    districtMarkers[d.key] = marker;
  });

  districtMarkers[selectedDistrictKey]?.openPopup();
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

  // Update District Detail Card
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
  document.getElementById('detail-env-note').textContent = `สภาพแวดล้อม: ${d.note} (ข้อมูลจำลองสำหรับทดสอบการแสดงผล)`;

  // Update Hero & KPI strip
  const regionInfo = REGION_DATA[d.regionKey];
  if (regionInfo) {
    document.getElementById('kpi-today').textContent = d.pm25.toFixed(1);
    document.getElementById('kpi-yesterday').textContent = regionInfo.yesterday.toFixed(1);
    document.getElementById('kpi-2days').textContent = regionInfo.twoDaysAgo.toFixed(1);
    document.getElementById('kpi-3days').textContent = regionInfo.threeDaysAgo.toFixed(1);

    if (hourlyChartInstance) {
      hourlyChartInstance.data.datasets[0].data = regionInfo.hourlyToday;
      hourlyChartInstance.data.datasets[1].data = regionInfo.hourlyYesterday;
      hourlyChartInstance.data.datasets[2].data = regionInfo.hourly3DaysAgo;
      hourlyChartInstance.update();
    }
  }

  document.getElementById('hero-pm-val').textContent = d.pm25.toFixed(1);
  document.getElementById('hero-pm-place').textContent = `${d.name}, ${d.province}`;
  document.getElementById('hero-coords').textContent = coordsText;
  document.getElementById('hero-sticky-badge').textContent = `${aqi.icon} ${aqi.label}`;
  document.getElementById('map-active-badge').textContent = `${d.name} (${d.pm25.toFixed(1)} µg/m³)`;
  document.getElementById('search-result-meta').textContent = `กำลังแสดง: ${d.name}, ${d.province} • ${aqi.label} (ข้อมูลจำลองระดับเขต)`;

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
    `ไม่พบ "${q}" ในข้อมูลจำลอง — ลองค้นหา: ปทุมวัน, บางเขน, หลักสี่, แม่ริม, พัทยา, ป่าตอง`;
}

async function loadFromSupabase() {
  if (!supabaseClient) return;
  try {
    const { data: summary } = await supabaseClient.from('pm25_daily_comparison').select('*');
    if (summary && summary.length > 0) {
      summary.forEach((row) => {
        if (REGION_DATA[row.region_key]) {
          if (row.today_avg != null) REGION_DATA[row.region_key].today = Number(row.today_avg);
          if (row.yesterday_avg != null) REGION_DATA[row.region_key].yesterday = Number(row.yesterday_avg);
          if (row.two_days_ago_avg != null) REGION_DATA[row.region_key].twoDaysAgo = Number(row.two_days_ago_avg);
          if (row.three_days_ago_avg != null) REGION_DATA[row.region_key].threeDaysAgo = Number(row.three_days_ago_avg);
        }
      });
      selectDistrict(selectedDistrictKey, false);
    }
  } catch (err) {
    console.warn('ใช้ข้อมูลสำรองชั่วคราว:', err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initCharts();
  initCityMap();
  selectDistrict('bkk-patumwan', false);
  loadFromSupabase();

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
