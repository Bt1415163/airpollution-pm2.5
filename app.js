// ข้อมูลตัวอย่างสำหรับทดสอบการแสดงผลหน้าเว็บ PM 2.5
const REGION_DATA = {
  bangkok: {
    name: 'กรุงเทพมหานคร (เขตปทุมวัน / สยาม)',
    coords: '13.7563° N, 100.5018° E',
    today: 38.4,
    yesterday: 35.7,
    twoDaysAgo: 32.0,
    threeDaysAgo: 41.2,
    statusText: 'ปานกลาง • สวมหน้ากาก',
    hourlyToday: [28, 30, 33, 36, 40, 42, 41, 39, 37, 36, 38, 38.4],
    hourlyYesterday: [25, 27, 29, 32, 35, 38, 37, 36, 35, 34, 35, 35.7],
    hourly3DaysAgo: [34, 36, 39, 42, 45, 44, 43, 42, 40, 39, 40, 41.2]
  },
  chiangmai: {
    name: 'เชียงใหม่ (อำเภอเมืองเชียงใหม่)',
    coords: '18.7883° N, 98.9853° E',
    today: 54.2,
    yesterday: 49.5,
    twoDaysAgo: 46.8,
    threeDaysAgo: 58.1,
    statusText: 'เริ่มมีผลกระทบ • N95',
    hourlyToday: [44, 46, 49, 53, 56, 58, 57, 55, 54, 53, 54, 54.2],
    hourlyYesterday: [40, 42, 45, 48, 51, 52, 50, 49, 48, 49, 49, 49.5],
    hourly3DaysAgo: [48, 51, 54, 57, 60, 62, 60, 59, 57, 56, 57, 58.1]
  },
  khonkaen: {
    name: 'ขอนแก่น (ภาคอีสาน)',
    coords: '16.4322° N, 102.8236° E',
    today: 29.1,
    yesterday: 31.4,
    twoDaysAgo: 28.5,
    threeDaysAgo: 33.0,
    statusText: 'คุณภาพอากาศดี',
    hourlyToday: [22, 24, 26, 28, 30, 31, 30, 29, 28, 28, 29, 29.1],
    hourlyYesterday: [24, 26, 28, 30, 32, 33, 32, 31, 30, 30, 31, 31.4],
    hourly3DaysAgo: [27, 29, 31, 33, 35, 34, 33, 32, 31, 32, 32, 33.0]
  },
  chonburi: {
    name: 'ชลบุรี (ภาคตะวันออก)',
    coords: '13.3611° N, 100.9847° E',
    today: 31.8,
    yesterday: 30.2,
    twoDaysAgo: 27.9,
    threeDaysAgo: 29.5,
    statusText: 'ปานกลาง • อากาศถ่ายเท',
    hourlyToday: [24, 26, 28, 30, 32, 33, 33, 32, 31, 31, 32, 31.8],
    hourlyYesterday: [23, 25, 27, 29, 31, 31, 30, 30, 29, 29, 30, 30.2],
    hourly3DaysAgo: [22, 24, 26, 28, 30, 31, 30, 29, 28, 28, 29, 29.5]
  },
  phuket: {
    name: 'ภูเก็ต (ภาคใต้)',
    coords: '7.8804° N, 98.3923° E',
    today: 16.5,
    yesterday: 18.0,
    twoDaysAgo: 17.2,
    threeDaysAgo: 19.4,
    statusText: 'ดีมาก • อากาศบริสุทธิ์',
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
          backgroundColor: ['#D4F268', 'rgba(231,229,228,0.8)', 'rgba(231,229,228,0.6)', 'rgba(231,229,228,0.45)', 'rgba(231,229,228,0.3)'],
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

function selectRegion(regionKey) {
  const data = REGION_DATA[regionKey];
  if (!data) return;

  document.getElementById('kpi-today').textContent = data.today.toFixed(1);
  document.getElementById('kpi-yesterday').textContent = data.yesterday.toFixed(1);
  document.getElementById('kpi-2days').textContent = data.twoDaysAgo.toFixed(1);
  document.getElementById('kpi-3days').textContent = data.threeDaysAgo.toFixed(1);

  document.getElementById('hero-pm-val').textContent = data.today.toFixed(1);
  document.getElementById('hero-pm-place').textContent = data.name;
  document.getElementById('hero-coords').textContent = data.coords;
  document.getElementById('hero-sticky-badge').textContent = data.statusText;
  document.getElementById('search-result-meta').textContent = `กำลังแสดง: ${data.name} • ข้อมูลตัวอย่าง`;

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

document.addEventListener('DOMContentLoaded', () => {
  initCharts();

  document.querySelectorAll('.region-pill').forEach((btn) => {
    btn.addEventListener('click', () => selectRegion(btn.dataset.region));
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
