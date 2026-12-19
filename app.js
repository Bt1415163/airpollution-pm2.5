// ข้อมูลจำลองสำหรับหน้าเว็บแสดงผลค่าฝุ่น PM 2.5 (พร้อมเชื่อมต่อ FastAPI + Supabase ในขั้นถัดไป)
const REGION_DATA = {
  bangkok: {
    name: 'กรุงเทพมหานคร (เขตปทุมวัน / สยาม)',
    lat: '13.7563° N',
    lng: '100.5018° E',
    accuracy: '±4.2 ม.',
    today: 38.4,
    yesterday: 35.7,
    twoDaysAgo: 32.0,
    threeDaysAgo: 41.2,
    statusText: 'ปานกลาง • แนะนำสวมหน้ากาก',
    badgeClass: 'badge-moderate',
    hourlyToday: [28, 30, 33, 36, 40, 42, 41, 39, 37, 36, 38, 38.4],
    hourlyYesterday: [25, 27, 29, 32, 35, 38, 37, 36, 35, 34, 35, 35.7],
    hourly3DaysAgo: [34, 36, 39, 42, 45, 44, 43, 42, 40, 39, 40, 41.2]
  },
  chiangmai: {
    name: 'เชียงใหม่ (อำเภอเมืองเชียงใหม่)',
    lat: '18.7883° N',
    lng: '98.9853° E',
    accuracy: '±3.8 ม.',
    today: 54.2,
    yesterday: 49.5,
    twoDaysAgo: 46.8,
    threeDaysAgo: 58.1,
    statusText: 'เริ่มมีผลกระทบ • ควรสวมหน้ากาก N95',
    badgeClass: 'badge-warn',
    hourlyToday: [44, 46, 49, 53, 56, 58, 57, 55, 54, 53, 54, 54.2],
    hourlyYesterday: [40, 42, 45, 48, 51, 52, 50, 49, 48, 49, 49, 49.5],
    hourly3DaysAgo: [48, 51, 54, 57, 60, 62, 60, 59, 57, 56, 57, 58.1]
  },
  khonkaen: {
    name: 'ขอนแก่น (ภาคตะวันออกเฉียงเหนือ)',
    lat: '16.4322° N',
    lng: '102.8236° E',
    accuracy: '±5.0 ม.',
    today: 29.1,
    yesterday: 31.4,
    twoDaysAgo: 28.5,
    threeDaysAgo: 33.0,
    statusText: 'คุณภาพอากาศดี • ทำกิจกรรมกลางแจ้งได้',
    badgeClass: 'badge-good',
    hourlyToday: [22, 24, 26, 28, 30, 31, 30, 29, 28, 28, 29, 29.1],
    hourlyYesterday: [24, 26, 28, 30, 32, 33, 32, 31, 30, 30, 31, 31.4],
    hourly3DaysAgo: [27, 29, 31, 33, 35, 34, 33, 32, 31, 32, 32, 33.0]
  },
  chonburi: {
    name: 'ชลบุรี (ภาคตะวันออก / พัทยา)',
    lat: '13.3611° N',
    lng: '100.9847° E',
    accuracy: '±4.5 ม.',
    today: 31.8,
    yesterday: 30.2,
    twoDaysAgo: 27.9,
    threeDaysAgo: 29.5,
    statusText: 'ปานกลาง • อากาศถ่ายเทได้ดี',
    badgeClass: 'badge-moderate',
    hourlyToday: [24, 26, 28, 30, 32, 33, 33, 32, 31, 31, 32, 31.8],
    hourlyYesterday: [23, 25, 27, 29, 31, 31, 30, 30, 29, 29, 30, 30.2],
    hourly3DaysAgo: [22, 24, 26, 28, 30, 31, 30, 29, 28, 28, 29, 29.5]
  },
  phuket: {
    name: 'ภูเก็ต (ภาคใต้)',
    lat: '7.8804° N',
    lng: '98.3923° E',
    accuracy: '±3.5 ม.',
    today: 16.5,
    yesterday: 18.0,
    twoDaysAgo: 17.2,
    threeDaysAgo: 19.4,
    statusText: 'ดีมาก • อากาศบริสุทธิ์',
    badgeClass: 'badge-good',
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
let regionChartInstance = null;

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
          borderColor: '#06B6D4',
          backgroundColor: 'rgba(6, 182, 212, 0.14)',
          borderWidth: 2.5,
          fill: true,
          tension: 0.35,
          pointRadius: 3,
          pointBackgroundColor: '#06B6D4'
        },
        {
          label: 'เมื่อวาน (µg/m³)',
          data: initial.hourlyYesterday,
          borderColor: '#8B5CF6',
          backgroundColor: 'transparent',
          borderWidth: 2,
          tension: 0.35,
          pointRadius: 2.5,
          pointBackgroundColor: '#8B5CF6'
        },
        {
          label: '3 วันก่อน (µg/m³)',
          data: initial.hourly3DaysAgo,
          borderColor: 'rgba(255, 255, 255, 0.45)',
          borderDash: [6, 4],
          backgroundColor: 'transparent',
          borderWidth: 1.5,
          tension: 0.35,
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: true,
          labels: { color: '#a3a3a3', font: { family: 'Inter, Noto Sans Thai', size: 12 } }
        },
        tooltip: {
          backgroundColor: 'rgba(10, 10, 10, 0.92)',
          borderColor: 'rgba(255, 255, 255, 0.15)',
          borderWidth: 1,
          titleColor: '#ffffff',
          bodyColor: '#d4d4d4',
          padding: 12
        }
      },
      scales: {
        x: {
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#737373', font: { family: 'JetBrains Mono', size: 11 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#a3a3a3', font: { family: 'JetBrains Mono', size: 11 } }
        }
      }
    }
  });

  regionChartInstance = new Chart(regionCtx, {
    type: 'bar',
    data: {
      labels: ['ภาคเหนือ', 'กรุงเทพฯ', 'ตะวันออก', 'อีสาน', 'ภาคใต้'],
      datasets: [
        {
          label: 'ค่าเฉลี่ย PM 2.5 (µg/m³)',
          data: [54.2, 38.4, 31.8, 29.1, 16.5],
          backgroundColor: [
            'rgba(139, 92, 246, 0.75)',
            'rgba(6, 182, 212, 0.75)',
            'rgba(6, 182, 212, 0.5)',
            'rgba(16, 185, 129, 0.65)',
            'rgba(16, 185, 129, 0.85)'
          ],
          borderColor: [
            '#8B5CF6',
            '#06B6D4',
            '#06B6D4',
            '#10B981',
            '#10B981'
          ],
          borderWidth: 1,
          borderRadius: 10
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(10, 10, 10, 0.92)',
          borderColor: 'rgba(255, 255, 255, 0.15)',
          borderWidth: 1
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#a3a3a3', font: { family: 'Noto Sans Thai, Inter', size: 12 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255, 255, 255, 0.05)' },
          ticks: { color: '#a3a3a3', font: { family: 'JetBrains Mono', size: 11 } }
        }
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

  const badge = document.getElementById('kpi-status');
  badge.textContent = data.statusText;
  badge.className = `kpi-badge ${data.badgeClass}`;

  document.getElementById('search-result-meta').textContent =
    `กำลังแสดง: ${data.name} (พิกัด ${data.lat}, ${data.lng} • ความแม่นยำ ${data.accuracy})`;

  document.querySelectorAll('.region-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.region === regionKey);
  });

  if (hourlyChartInstance) {
    hourlyChartInstance.data.datasets[0].data = data.hourlyToday;
    hourlyChartInstance.data.datasets[1].data = data.hourlyYesterday;
    hourlyChartInstance.data.datasets[2].data = data.hourly3DaysAgo;
    hourlyChartInstance.update();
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
      `ไม่พบพื้นที่ "${q}" ในสถานีทดสอบ — ลองค้นหา: กรุงเทพ, เชียงใหม่, ขอนแก่น, ชลบุรี, ภูเก็ต`;
  }
}

// Code Integration Block Snippets
const CODE_SNIPPETS = {
  sql: `-- โครงสร้าง Database สำหรับ Supabase (PostgreSQL)
CREATE TABLE customer_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  address_text TEXT NOT NULL,           -- ข้อมูลตำแหน่งลูกค้า (ที่อยู่)
  region TEXT NOT NULL,                 -- ภูมิภาค
  latitude DOUBLE PRECISION NOT NULL,   -- พิกัดละติจูด
  longitude DOUBLE PRECISION NOT NULL,  -- พิกัดลองจิจูด
  accuracy_meters DOUBLE PRECISION,     -- ความแม่นยำของพิกัด (เมตร)
  notify_enabled BOOLEAN DEFAULT TRUE,  -- การแจ้งเตือน
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE pm25_hourly_readings (
  id BIGSERIAL PRIMARY KEY,
  region TEXT NOT NULL,
  area_name TEXT NOT NULL,
  pm25_value NUMERIC(6,2) NOT NULL,     -- ค่า PM ทุกชั่วโมง
  environment_note TEXT,                -- สภาพแวดล้อม ณ สถานที่นั้น
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  accuracy_meters DOUBLE PRECISION,
  recorded_at TIMESTAMPTZ NOT NULL      -- ใช้ดึงวันนี้, เมื่อวาน, เมื่อวานก่อน, 3 วันก่อน
);`,
  python: `# FastAPI Endpoint (Python) สำหรับดึงค่าฝุ่น PM 2.5 และค่าเฉลี่ยหลายภูมิภาค
from fastapi import FastAPI, Query
from datetime import datetime, timedelta

app = FastAPI(title="AERO-TH PM2.5 API")

@app.get("/api/pm25/summary")
async def get_pm25_summary(region: str = Query("bangkok")):
    # ดึงค่าฝุ่นวันนี้, เมื่อวาน, เมื่อวานก่อน และ 3 วันก่อน จาก Supabase
    return {
        "region": region,
        "today": 38.4,
        "yesterday": 35.7,
        "two_days_ago": 32.0,
        "three_days_ago": 41.2,
        "accuracy_meters": 4.2
    }`
};

function renderCode(kind) {
  const el = document.getElementById('code-display');
  if (!el) return;
  const raw = CODE_SNIPPETS[kind] || CODE_SNIPPETS.sql;
  el.textContent = raw;
  document.querySelectorAll('.ide-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.code === kind);
  });
}

// Reveal on scroll
function initReveal() {
  const els = document.querySelectorAll('.reveal');
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  els.forEach((el) => observer.observe(el));
}

document.addEventListener('DOMContentLoaded', () => {
  initCharts();
  initReveal();
  renderCode('sql');

  document.querySelectorAll('.region-pill').forEach((btn) => {
    btn.addEventListener('click', () => selectRegion(btn.dataset.region));
  });

  document.getElementById('search-btn')?.addEventListener('click', handleAreaSearch);
  document.getElementById('area-search')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleAreaSearch();
  });

  document.querySelectorAll('.ide-tab').forEach((tab) => {
    tab.addEventListener('click', () => renderCode(tab.dataset.code));
  });

  document.getElementById('copy-code-btn')?.addEventListener('click', async () => {
    const text = document.getElementById('code-display')?.textContent || '';
    try {
      await navigator.clipboard.writeText(text);
      const btn = document.getElementById('copy-code-btn');
      btn.textContent = 'คัดลอกแล้ว!';
      setTimeout(() => (btn.textContent = 'คัดลอกโค้ด'), 1800);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  });
});
