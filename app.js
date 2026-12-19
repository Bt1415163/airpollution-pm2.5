// เชื่อมต่อ Supabase Project: pm25-thailand
const SUPABASE_URL = 'https://tkwoeoncbabagqftlqqa.supabase.co';
const SUPABASE_KEY = 'sb_publishable_IkKQZtYR57sxmGpsXYDGGA_G4vFMrE5';
const supabaseClient = typeof window.supabase !== 'undefined'
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY)
  : null;

// เกณฑ์มาตรฐานคุณภาพอากาศ กรมควบคุมมลพิษ (PCD) ประเทศไทย 5 ระดับ
function getAirQualityLevel(pm25) {
  if (pm25 <= 15.0) return { label: 'ดีมาก • อากาศบริสุทธิ์', color: '#38BDF8' };
  if (pm25 <= 25.0) return { label: 'ดี • ทำกิจกรรมกลางแจ้งได้', color: '#34D399' };
  if (pm25 <= 37.5) return { label: 'ปานกลาง • เฝ้าระวังกลุ่มเสี่ยง', color: '#FBBF24' };
  if (pm25 <= 75.0) return { label: 'เริ่มมีผลกระทบ • สวมหน้ากาก', color: '#F97316' };
  return { label: 'มีผลกระทบต่อสุขภาพ • งดกิจกรรมกลางแจ้ง', color: '#EF4444' };
}

// ข้อมูลเมืองและจุดตรวจวัด (อ้างอิงแนวโน้มสถานการณ์ PM 2.5 ในไทย + ข้อมูลตัวอย่างสำหรับแสดงผล)
const REGION_DATA = {
  bangkok: {
    name: 'กรุงเทพมหานคร (เขตปทุมวัน / สยาม)',
    shortName: 'กรุงเทพมหานคร',
    lat: 13.7563,
    lng: 100.5018,
    coords: '13.7563° N, 100.5018° E',
    today: 38.4,
    yesterday: 35.7,
    twoDaysAgo: 32.0,
    threeDaysAgo: 41.2,
    hourlyToday: [28, 30, 33, 36, 40, 42, 41, 39, 37, 36, 38, 38.4],
    hourlyYesterday: [25, 27, 29, 32, 35, 38, 37, 36, 35, 34, 35, 35.7],
    hourly3DaysAgo: [34, 36, 39, 42, 45, 44, 43, 42, 40, 39, 40, 41.2]
  },
  chiangmai: {
    name: 'เชียงใหม่ (อำเภอเมืองเชียงใหม่)',
    shortName: 'เชียงใหม่',
    lat: 18.7883,
    lng: 98.9853,
    coords: '18.7883° N, 98.9853° E',
    today: 54.2,
    yesterday: 49.5,
    twoDaysAgo: 46.8,
    threeDaysAgo: 58.1,
    hourlyToday: [44, 46, 49, 53, 56, 58, 57, 55, 54, 53, 54, 54.2],
    hourlyYesterday: [40, 42, 45, 48, 51, 52, 50, 49, 48, 49, 49, 49.5],
    hourly3DaysAgo: [48, 51, 54, 57, 60, 62, 60, 59, 57, 56, 57, 58.1]
  },
  khonkaen: {
    name: 'ขอนแก่น (ภาคตะวันออกเฉียงเหนือ)',
    shortName: 'ขอนแก่น',
    lat: 16.4322,
    lng: 102.8236,
    coords: '16.4322° N, 102.8236° E',
    today: 29.1,
    yesterday: 31.4,
    twoDaysAgo: 28.5,
    threeDaysAgo: 33.0,
    hourlyToday: [22, 24, 26, 28, 30, 31, 30, 29, 28, 28, 29, 29.1],
    hourlyYesterday: [24, 26, 28, 30, 32, 33, 32, 31, 30, 30, 31, 31.4],
    hourly3DaysAgo: [27, 29, 31, 33, 35, 34, 33, 32, 31, 32, 32, 33.0]
  },
  chonburi: {
    name: 'ชลบุรี (ภาคตะวันออก / พัทยา)',
    shortName: 'ชลบุรี',
    lat: 13.3611,
    lng: 100.9847,
    coords: '13.3611° N, 100.9847° E',
    today: 31.8,
    yesterday: 30.2,
    twoDaysAgo: 27.9,
    threeDaysAgo: 29.5,
    hourlyToday: [24, 26, 28, 30, 32, 33, 33, 32, 31, 31, 32, 31.8],
    hourlyYesterday: [23, 25, 27, 29, 31, 31, 30, 30, 29, 29, 30, 30.2],
    hourly3DaysAgo: [22, 24, 26, 28, 30, 31, 30, 29, 28, 28, 29, 29.5]
  },
  phuket: {
    name: 'ภูเก็ต (ภาคใต้)',
    shortName: 'ภูเก็ต',
    lat: 7.8804,
    lng: 98.3923,
    coords: '7.8804° N, 98.3923° E',
    today: 16.5,
    yesterday: 18.0,
    twoDaysAgo: 17.2,
    threeDaysAgo: 19.4,
    hourlyToday: [14, 15, 15, 16, 17, 18, 17, 17, 16, 16, 16, 16.5],
    hourlyYesterday: [15, 16, 17, 18, 19, 19, 18, 18, 17, 17, 18, 18.0],
    hourly3DaysAgo: [16, 17, 18, 19, 20, 21, 20, 19, 19, 18, 19, 19.4]
  }
};

const HOUR_LABELS = [
  '00:00', '02:00', '04:00', '06:00', '08:00', '10:00',
  '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'
];

let hourlyChartInstance = null;
let cityMap = null;
const cityMarkers = {};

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
          ticks: { color: 'rgba(231, 229, 228, 0.6)', font: { size: 11 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255, 255, 255, 0.06)' },
          ticks: { color: 'rgba(231, 229, 228, 0.6)', font: { size: 11 } }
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
        y: { beginAtZero: true, grid: { color: 'rgba(255, 255, 255, 0.06)' }, ticks: { color: 'rgba(231, 229, 228, 0.6)', font: { size: 11 } } }
      }
    }
  });
}

function initCityMap() {
  const mapEl = document.getElementById('pm25-map');
  if (!mapEl || typeof L === 'undefined' || cityMap) return;

  cityMap = L.map('pm25-map', {
    center: [13.7563, 100.5018],
    zoom: 6,
    scrollWheelZoom: false
  });

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18
  }).addTo(cityMap);

  Object.entries(REGION_DATA).forEach(([key, city]) => {
    const aqi = getAirQualityLevel(city.today);
    const marker = L.circleMarker([city.lat, city.lng], {
      radius: 11,
      fillColor: aqi.color,
      color: '#0C0A09',
      weight: 2,
      opacity: 1,
      fillOpacity: 0.9
    }).addTo(cityMap);

    marker.bindPopup(`
      <div style="font-family: 'IBM Plex Sans Thai', sans-serif; min-width: 170px;">
        <strong style="font-size: 14px; color: #D4F268;">${city.shortName}</strong><br/>
        <span style="font-size: 18px; font-weight: 600;">${city.today.toFixed(1)} µg/m³</span><br/>
        <span style="font-size: 12px; color: #A9B3BF;">${aqi.label}</span>
      </div>
    `);

    marker.on('click', () => {
      selectRegion(key);
    });

    cityMarkers[key] = marker;
  });

  cityMarkers.bangkok?.openPopup();
}

function focusCityOnMap(regionKey) {
  const city = REGION_DATA[regionKey];
  if (!city) return;
  const badge = document.getElementById('map-active-badge');
  if (badge) badge.textContent = `กำลังโฟกัส: ${city.shortName} (${city.today.toFixed(1)} µg/m³)`;

  if (cityMap && cityMarkers[regionKey]) {
    cityMap.setView([city.lat, city.lng], 10, { animate: true });
    cityMarkers[regionKey].openPopup();
  }
}

function selectRegion(regionKey) {
  const data = REGION_DATA[regionKey];
  if (!data) return;

  const aqi = getAirQualityLevel(data.today);

  document.getElementById('kpi-today').textContent = data.today.toFixed(1);
  document.getElementById('kpi-yesterday').textContent = data.yesterday.toFixed(1);
  document.getElementById('kpi-2days').textContent = data.twoDaysAgo.toFixed(1);
  document.getElementById('kpi-3days').textContent = data.threeDaysAgo.toFixed(1);

  document.getElementById('hero-pm-val').textContent = data.today.toFixed(1);
  document.getElementById('hero-pm-place').textContent = data.name;
  document.getElementById('hero-coords').textContent = data.coords;
  document.getElementById('hero-sticky-badge').textContent = aqi.label;
  document.getElementById('search-result-meta').textContent = `กำลังแสดง: ${data.name} • ${aqi.label}`;

  document.querySelectorAll('.region-pill').forEach((btn) => {
    const active = btn.dataset.region === regionKey;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });

  if (hourlyChartInstance) {
    hourlyChartInstance.data.datasets[0].data = data.hourlyToday;
    hourlyChartInstance.data.datasets[1].data = data.hourlyYesterday;
    hourlyChartInstance.data.datasets[2].data = data.hourly3DaysAgo;
    hourlyChartInstance.update();
  }

  focusCityOnMap(regionKey);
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

  if (folderName === 'showcase') {
    if (!cityMap) {
      initCityMap();
    } else {
      setTimeout(() => cityMap.invalidateSize(), 120);
    }
  }
}

function handleAreaSearch() {
  const q = document.getElementById('area-search').value.trim().toLowerCase();
  if (!q) return;

  const map = [
    { keywords: ['กรุงเทพ', 'bangkok', 'กทม', 'สยาม'], key: 'bangkok' },
    { keywords: ['เชียงใหม่', 'เหนือ', 'chiang'], key: 'chiangmai' },
    { keywords: ['ขอนแก่น', 'อีสาน', 'khon'], key: 'khonkaen' },
    { keywords: ['ชลบุรี', 'พัทยา', 'ตะวันออก', 'chon'], key: 'chonburi' },
    { keywords: ['ภูเก็ต', 'ใต้', 'phuket'], key: 'phuket' }
  ];

  const match = map.find((item) => item.keywords.some((kw) => q.includes(kw)));
  if (match) {
    selectRegion(match.key);
  } else {
    document.getElementById('search-result-meta').textContent =
      `ไม่พบ "${q}" ในข้อมูลตัวอย่าง — ลองค้นหา: กรุงเทพ, เชียงใหม่, ขอนแก่น, ชลบุรี, ภูเก็ต`;
  }
}

async function loadFromSupabase() {
  if (!supabaseClient) return;
  try {
    const [{ data: areas }, { data: summary }] = await Promise.all([
      supabaseClient.from('searchable_areas').select('*').eq('is_active', true),
      supabaseClient.from('pm25_daily_comparison').select('*')
    ]);

    if (areas && areas.length > 0) {
      areas.forEach((a) => {
        if (REGION_DATA[a.region_key]) {
          REGION_DATA[a.region_key].name = a.area_name;
          REGION_DATA[a.region_key].lat = Number(a.latitude);
          REGION_DATA[a.region_key].lng = Number(a.longitude);
        }
      });
    }

    if (summary && summary.length > 0) {
      summary.forEach((row) => {
        if (REGION_DATA[row.region_key]) {
          if (row.today_avg != null) REGION_DATA[row.region_key].today = Number(row.today_avg);
          if (row.yesterday_avg != null) REGION_DATA[row.region_key].yesterday = Number(row.yesterday_avg);
          if (row.two_days_ago_avg != null) REGION_DATA[row.region_key].twoDaysAgo = Number(row.two_days_ago_avg);
          if (row.three_days_ago_avg != null) REGION_DATA[row.region_key].threeDaysAgo = Number(row.three_days_ago_avg);
        }
      });
      selectRegion('bangkok');
    }
  } catch (err) {
    console.warn('ใช้ข้อมูลสำรองชั่วคราว:', err);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initCharts();
  loadFromSupabase();

  document.querySelectorAll('.region-pill').forEach((btn) => {
    btn.addEventListener('click', () => selectRegion(btn.dataset.region));
  });

  document.querySelectorAll('[data-city-card]').forEach((card) => {
    card.addEventListener('click', () => {
      const cityKey = card.getAttribute('data-city-card');
      selectRegion(cityKey);
    });
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectRegion(card.getAttribute('data-city-card'));
      }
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
