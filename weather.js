// =====================================================================
// Weather Forecast, Severe Alerts, Pressure Trend, Time Windows,
// Windy-style Animated Wind Streamlines & Time Scrubber
// แหล่งข้อมูลหลัก: Open-Meteo API (โมเดล ECMWF, NOAA GFS, DWD ICON, CAMS)
// =====================================================================

const WX_STATE = {
  view: 'air-quality',
  stationKey: 'bkk-patumwan',
  tempUnit: localStorage.getItem('wx_temp_unit') || 'C',
  windUnit: localStorage.getItem('wx_wind_unit') || 'kmh',
  activeVar: 'temp',
  mapMode: 'combined', // 'gradient' | 'numbers' | 'combined'
  pinnedKeys: JSON.parse(localStorage.getItem('wx_pinned_keys') || '["bkk-patumwan","cmi-mueang","pkt-mueang"]'),
  forecastData: null,
  map: null,
  mapLayerGroup: null,
  hourlyChart: null,
  // Time scrubber (-24 .. +24 hours from now)
  timeOffsetHours: 0,
  isPlaying: false,
  playTimer: null,
  // Windy-style streamline canvas
  showWindFlow: true,
  windCanvas: null,
  windCtx: null,
  windParticles: [],
  windAnimFrame: null,
  baseWindDir: 215, // degrees meteorological (blowing FROM)
  baseWindSpeed: 12 // km/h
};

const WMO_META = {
  0: { icon: '☀️', text: 'ท้องฟ้าแจ่มใส' },
  1: { icon: '🌤️', text: 'แดดออกเป็นส่วนใหญ่' },
  2: { icon: '⛅', text: 'มีเมฆบางส่วน' },
  3: { icon: '☁️', text: 'มีเมฆมาก' },
  45: { icon: '🌫️', text: 'มีหมอก' },
  48: { icon: '🌫️', text: 'หมอกหนา' },
  51: { icon: '🌦️', text: 'ฝนปรอยเบาบาง' },
  53: { icon: '🌦️', text: 'ฝนปรอยปานกลาง' },
  55: { icon: '🌧️', text: 'ฝนปรอยหนัก' },
  61: { icon: '🌧️', text: 'ฝนตกเล็กน้อย' },
  63: { icon: '🌧️', text: 'ฝนตกปานกลาง' },
  65: { icon: '⛈️', text: 'ฝนตกหนัก' },
  80: { icon: '🌦️', text: 'ฝนซู่เล็กน้อย' },
  81: { icon: '🌧️', text: 'ฝนซู่ปานกลาง' },
  82: { icon: '⛈️', text: 'ฝนซู่หนัก' },
  95: { icon: '⛈️', text: 'พายุฝนฟ้าคะนอง' },
  96: { icon: '⛈️', text: 'พายุฝนฟ้าคะนองรุนแรง' },
  99: { icon: '⛈️', text: 'พายุฝนฟ้าคะนองและลูกเห็บ' }
};

function wxGetWmo(code) {
  return WMO_META[code] || { icon: '🌤️', text: 'มีเมฆบางส่วน' };
}

function wxFormatTemp(c) {
  if (c == null || Number.isNaN(Number(c))) return '--';
  const v = WX_STATE.tempUnit === 'F' ? (c * 9) / 5 + 32 : c;
  return `${Math.round(v)}`;
}

function wxFormatTempUnit(c) {
  return `${wxFormatTemp(c)}°${WX_STATE.tempUnit}`;
}

function wxFormatWind(kmh) {
  if (kmh == null || Number.isNaN(Number(kmh))) return '--';
  if (WX_STATE.windUnit === 'ms') return `${(kmh / 3.6).toFixed(1)} m/s`;
  return `${Math.round(kmh)} km/h`;
}

function wxCompassThai(deg) {
  if (deg == null || Number.isNaN(Number(deg))) return '--';
  const dirs = ['เหนือ', 'ตะวันออกเฉียงเหนือ', 'ตะวันออก', 'ตะวันออกเฉียงใต้', 'ใต้', 'ตะวันตกเฉียงใต้', 'ตะวันตก', 'ตะวันตกเฉียงเหนือ'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return `${dirs[idx]} (${Math.round(deg)}°)`;
}

function wxGetStations() {
  return typeof DISTRICTS !== 'undefined' && Array.isArray(DISTRICTS) ? DISTRICTS : [];
}

function wxGetCurrentStation() {
  const list = wxGetStations();
  return list.find((d) => d.key === WX_STATE.stationKey) || list[0] || {
    key: 'bkk-patumwan', name: 'ปทุมวัน (สยาม)', province: 'กรุงเทพมหานคร',
    lat: 13.7466, lng: 100.5347, temp: 32.5, humidity: 62, wind: 9.2, pm25: 38.4, aqi: 108
  };
}

// Find index in hourly array closest to current time
function wxFindNowHourlyIndex(hourly) {
  if (!hourly?.time?.length) return 0;
  const nowMs = Date.now();
  let best = 0;
  let bestDiff = Infinity;
  hourly.time.forEach((tStr, i) => {
    const diff = Math.abs(new Date(tStr).getTime() - nowMs);
    if (diff < bestDiff) { bestDiff = diff; best = i; }
  });
  return best;
}

// =====================================================================
// Switch between "คุณภาพอากาศ" (default) and "พยากรณ์อากาศ"
// =====================================================================
function switchAppView(viewName) {
  WX_STATE.view = viewName;
  const aqEl = document.getElementById('view-air-quality');
  const wxEl = document.getElementById('view-weather');
  const actEl = document.getElementById('view-activities');
  if (!aqEl || !wxEl) return;

  const isWeather = viewName === 'weather';
  const isAct = viewName === 'activities';
  aqEl.classList.toggle('hidden', isWeather || isAct);
  wxEl.classList.toggle('hidden', !isWeather);
  if (actEl) actEl.classList.toggle('hidden', !isAct);

  document.querySelectorAll('.nav-view-btn').forEach((btn) => {
    const active = btn.dataset.view === viewName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  document.querySelectorAll('.aq-anchor').forEach((a) => {
    a.classList.toggle('is-muted', isWeather || isAct);
  });

  if (isWeather) {
    initWxSpatialMap();
    setTimeout(() => {
      if (WX_STATE.map) WX_STATE.map.invalidateSize();
      resizeWindCanvas();
      renderWxSpatialMap();
      startWindAnimation();
    }, 140);
    if (!WX_STATE.forecastData) {
      loadWeatherForStation(WX_STATE.stationKey);
    }
  } else {
    stopPlayLoop();
    stopWindAnimation();
  }

  if (isAct && typeof window.refreshActivitiesView === 'function') {
    window.refreshActivitiesView();
  }
}

// =====================================================================
// Fetch real-time + 3-day past + 7-day forecast from Open-Meteo API
// with 10-min Memory/localStorage Cache + 8s Timeout + Live Map Sync
// =====================================================================
const WX_CACHE_TTL = 10 * 60 * 1000;
const WX_MEM_CACHE = new Map();

function wxReadCache(stationKey) {
  const mem = WX_MEM_CACHE.get(stationKey);
  if (mem && Date.now() - mem.ts < WX_CACHE_TTL) return mem.data;
  try {
    const raw = localStorage.getItem(`wx_cache_${stationKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.data && Date.now() - parsed.ts < WX_CACHE_TTL) {
      WX_MEM_CACHE.set(stationKey, parsed);
      return parsed.data;
    }
  } catch (_) {}
  return null;
}

function wxWriteCache(stationKey, data) {
  const entry = { ts: Date.now(), data };
  WX_MEM_CACHE.set(stationKey, entry);
  try { localStorage.setItem(`wx_cache_${stationKey}`, JSON.stringify(entry)); } catch (_) {}
}

async function wxFetchWithTimeout(url, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function loadWeatherForStation(stationKey, forceRefresh = false) {
  WX_STATE.stationKey = stationKey;
  const st = wxGetCurrentStation();
  renderPinnedLocations();
  updatePinButtonState();

  const stationEl = document.getElementById('wx-station-name');
  if (stationEl) stationEl.textContent = `สถานี: ${st.name}, ${st.province}`;

  // Instant render from cache when fresh (0ms switching)
  if (!forceRefresh) {
    const cached = wxReadCache(stationKey);
    if (cached) {
      WX_STATE.forecastData = cached;
      renderAllWeatherUI(st, cached);
      if (typeof window.refreshActivitiesView === 'function' && WX_STATE.view === 'activities') {
        window.refreshActivitiesView();
      }
      return cached;
    }
  }

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${st.lat}&longitude=${st.lng}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl,dew_point_2m,uv_index` +
      `&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_gusts_10m,wind_direction_10m,pressure_msl,uv_index,relative_humidity_2m,dew_point_2m` +
      `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,uv_index_max,wind_gusts_10m_max` +
      `&past_days=3&forecast_days=7&timezone=Asia%2FBangkok`;

    const res = await wxFetchWithTimeout(url, 8000);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    WX_STATE.forecastData = data;
    wxWriteCache(stationKey, data);
    renderAllWeatherUI(st, data);
    if (typeof window.refreshActivitiesView === 'function' && WX_STATE.view === 'activities') {
      window.refreshActivitiesView();
    }
    return data;
  } catch (err) {
    const fallback = buildFallbackForecast(st);
    WX_STATE.forecastData = fallback;
    renderAllWeatherUI(st, fallback);
    return fallback;
  }
}

// Auto-sync active weather station every 10 minutes & pause animation when tab hidden
setInterval(() => {
  if (!document.hidden && WX_STATE.view === 'weather') {
    loadWeatherForStation(WX_STATE.stationKey, true);
  }
}, WX_CACHE_TTL);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopWindAnimation();
    stopPlayLoop();
  } else if (WX_STATE.view === 'weather' && WX_STATE.showWindFlow) {
    startWindAnimation();
  }
});

function buildFallbackForecast(st) {
  const baseT = Number(st.temp) || 32;
  const baseW = Number(st.wind) || 10;
  const now = new Date();
  now.setMinutes(0, 0, 0);
  const times = [], temps = [], rains = [], winds = [], gusts = [], dirs = [], pressures = [], uvs = [], codes = [];
  for (let i = -72; i < 48; i++) {
    const d = new Date(now.getTime() + i * 3600000);
    times.push(d.toISOString());
    const h = d.getHours();
    const diur = Math.sin(((h - 7) / 24) * Math.PI * 2) * 3.5;
    temps.push(Number((baseT + diur + Math.sin(i / 18) * 1.1).toFixed(1)));
    const r = h >= 15 && h <= 20 ? 55 : 20;
    rains.push(r);
    winds.push(Number((baseW + (Math.abs(i) % 5)).toFixed(1)));
    gusts.push(Number((baseW + 11 + (Math.abs(i) % 6)).toFixed(1)));
    dirs.push(Math.round((200 + Math.sin(i / 12) * 35) % 360));
    pressures.push(Number((1010 + Math.cos(i / 10) * 2.2).toFixed(1)));
    uvs.push(h >= 10 && h <= 15 ? 9 : h >= 7 && h <= 17 ? 4 : 0);
    codes.push(r >= 50 ? 61 : h >= 11 && h <= 15 ? 1 : 2);
  }
  const dTimes = [], dMax = [], dMin = [], dRain = [], dSum = [], dCode = [];
  for (let i = -3; i < 7; i++) {
    const d = new Date(now.getTime() + i * 86400000);
    dTimes.push(d.toISOString().slice(0, 10));
    dMax.push(Number((baseT + 2 + ((i + 10) % 3)).toFixed(1)));
    dMin.push(Number((baseT - 7 + ((i + 10) % 2)).toFixed(1)));
    dRain.push(20 + (((i + 10) * 15) % 65));
    dSum.push(Number(((i + 3) % 3 * 2.4).toFixed(1)));
    dCode.push(dRain[dRain.length - 1] >= 50 ? 63 : i % 2 === 0 ? 2 : 1);
  }
  return {
    current: {
      temperature_2m: baseT,
      apparent_temperature: baseT + 3.1,
      relative_humidity_2m: Number(st.humidity) || 64,
      dew_point_2m: baseT - 7.5,
      wind_speed_10m: baseW,
      wind_gusts_10m: baseW + 12,
      wind_direction_10m: 215,
      pressure_msl: 1009.4,
      uv_index: 7,
      weather_code: 2
    },
    hourly: {
      time: times, temperature_2m: temps, precipitation_probability: rains,
      wind_speed_10m: winds, wind_gusts_10m: gusts, wind_direction_10m: dirs,
      pressure_msl: pressures, uv_index: uvs, weather_code: codes
    },
    daily: {
      time: dTimes, temperature_2m_max: dMax, temperature_2m_min: dMin,
      precipitation_probability_max: dRain, precipitation_sum: dSum, weather_code: dCode
    }
  };
}

function renderAllWeatherUI(st, data) {
  const cur = data.current || {};
  const hourly = data.hourly || {};
  const nowIdx = wxFindNowHourlyIndex(hourly);
  const wmo = wxGetWmo(cur.weather_code);
  const rainNow = hourly.precipitation_probability?.[nowIdx] ?? 0;

  WX_STATE.baseWindDir = Number(cur.wind_direction_10m ?? 215);
  WX_STATE.baseWindSpeed = Number(cur.wind_speed_10m ?? 10);

  document.getElementById('wx-current-icon').textContent = wmo.icon;
  document.getElementById('wx-current-temp').textContent = wxFormatTemp(cur.temperature_2m);
  document.getElementById('wx-temp-unit-label').textContent = `°${WX_STATE.tempUnit}`;
  document.getElementById('wx-condition-text').textContent = wmo.text;
  document.getElementById('wx-feels-like').textContent = wxFormatTempUnit(cur.apparent_temperature);
  document.getElementById('wx-rain-prob').textContent = `${rainNow}%`;
  document.getElementById('wx-wind-now').textContent = `${wxFormatWind(cur.wind_speed_10m)} / ${wxFormatWind(cur.wind_gusts_10m)}`;

  // Wind Direction with rotating arrow (points TOWARD where wind blows)
  const dirEl = document.getElementById('wx-wind-dir');
  if (dirEl) {
    const blowTo = (WX_STATE.baseWindDir + 180) % 360;
    dirEl.innerHTML = `<span id="wx-wind-arrow" class="wx-wind-arrow" style="transform:rotate(${blowTo}deg)" aria-hidden="true">↑</span> ${wxCompassThai(WX_STATE.baseWindDir)}`;
  }

  // Barometric Pressure + 3-hour Trend Arrow
  renderPressureTrend(cur, hourly, nowIdx);

  document.getElementById('wx-humidity-dew').textContent = `${Math.round(cur.relative_humidity_2m ?? 0)}% / ${wxFormatTempUnit(cur.dew_point_2m)}`;
  document.getElementById('wx-uv-now').textContent = `${Math.round(cur.uv_index ?? 0)}`;

  const nowStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  document.getElementById('wx-updated-time').textContent = `อัปเดตล่าสุด: ${nowStr} น.`;

  renderContextualAdvice(cur, hourly, nowIdx);
  renderSevereAlertBanner(cur, hourly, nowIdx, st);
  renderFourDayComparison(data.daily);
  renderBestTimeWindows(st, hourly, nowIdx);
  renderHourlyForecast(hourly, nowIdx);
  renderDailyForecast(data.daily);
  renderWxSpatialMap();
}

function renderPressureTrend(cur, hourly, nowIdx) {
  const pEl = document.getElementById('wx-pressure-now');
  const trendEl = document.getElementById('wx-pressure-trend');
  if (!pEl || !trendEl) return;

  const pNow = Number(cur.pressure_msl ?? hourly.pressure_msl?.[nowIdx]);
  const pPrev = Number(hourly.pressure_msl?.[Math.max(0, nowIdx - 3)]);
  if (Number.isNaN(pNow)) {
    pEl.textContent = '-- hPa';
    return;
  }
  pEl.textContent = `${pNow.toFixed(1)} hPa`;
  const diff = Number.isNaN(pPrev) ? 0 : pNow - pPrev;

  trendEl.classList.remove('is-up', 'is-down', 'is-drop-fast');
  if (diff <= -2.5) {
    trendEl.classList.add('is-drop-fast');
    trendEl.textContent = `↓↓ ตกไว (${diff.toFixed(1)}) พายุ/ฝนกำลังเข้ามา`;
  } else if (diff <= -0.8) {
    trendEl.classList.add('is-down');
    trendEl.textContent = `↓ กำลังลง (${diff.toFixed(1)})`;
  } else if (diff >= 0.8) {
    trendEl.classList.add('is-up');
    trendEl.textContent = `↑ กำลังขึ้น (+${diff.toFixed(1)})`;
  } else {
    trendEl.textContent = '→ ทรงตัว';
  }
}

function renderContextualAdvice(cur, hourly, nowIdx) {
  const eveningRain = (hourly?.precipitation_probability || []).slice(nowIdx, nowIdx + 12).some((p) => p >= 50);
  const uv = Number(cur.uv_index) || 0;
  const feels = Number(cur.apparent_temperature) || Number(cur.temperature_2m) || 30;
  const gust = Number(cur.wind_gusts_10m) || 0;

  let tip = 'สภาพอากาศทั่วไปเหมาะสำหรับกิจกรรมกลางแจ้ง ควรดื่มน้ำให้เพียงพอระหว่างวัน';
  if (eveningRain) {
    tip = 'ควรพกร่มหรือเสื้อกันฝนช่วงบ่ายถึงเย็น มีโอกาสเกิดฝนฟ้าคะนอง';
  } else if (uv >= 8) {
    tip = 'แดดแรงช่วงเที่ยง (UV สูง) ควรทาครีมกันแดด สวมหมวก หรือหลีกเลี่ยงแดดจัด';
  } else if (feels >= 38) {
    tip = 'อากาศร้อนอบอ้าว ค่าความรู้สึกสูง ควรดื่มน้ำบ่อยๆ และพักในที่ร่ม';
  } else if (gust >= 35) {
    tip = 'มีลมกระโชกแรงในบางช่วง ระวังสิ่งของปลิวและป้ายโฆษณาขณะเดินทาง';
  }
  document.getElementById('wx-advice-text').textContent = tip;
}

function renderSevereAlertBanner(cur, hourly, nowIdx, st) {
  const banner = document.getElementById('wx-alert-banner');
  const iconEl = document.getElementById('wx-alert-icon');
  const titleEl = document.getElementById('wx-alert-title');
  const descEl = document.getElementById('wx-alert-desc');
  const badgeEl = document.getElementById('wx-alert-badge');
  if (!banner) return;

  const code = Number(cur.weather_code) || 0;
  const maxRain = Math.max(...(hourly?.precipitation_probability || [0]).slice(nowIdx, nowIdx + 24));
  const maxGust = Math.max(...(hourly?.wind_gusts_10m || [0]).slice(nowIdx, nowIdx + 24));
  const feels = Number(cur.apparent_temperature) || 0;
  const pNow = Number(cur.pressure_msl ?? hourly?.pressure_msl?.[nowIdx]);
  const pPrev = Number(hourly?.pressure_msl?.[Math.max(0, nowIdx - 3)]);
  const pDrop = !Number.isNaN(pNow) && !Number.isNaN(pPrev) ? pNow - pPrev : 0;

  let alert = null;
  if (code >= 95 || maxGust >= 55 || pDrop <= -2.5) {
    alert = {
      level: 'severe', badge: 'เตือนรุนแรง', icon: '⛈️',
      title: `แจ้งเตือนพายุฝนฟ้าคะนอง / ความกดอากาศตกไว — ${st.province}`,
      desc: `ความกดอากาศเปลี่ยน ${pDrop.toFixed(1)} hPa ลมกระโชกสูงสุด ${wxFormatWind(maxGust)} โปรดหลีกเลี่ยงพื้นที่โล่ง`
    };
  } else if (code === 65 || code === 82 || maxRain >= 80) {
    alert = {
      level: 'severe', badge: 'เฝ้าระวังน้ำท่วม', icon: '🌊',
      title: `แจ้งเตือนฝนตกหนัก / น้ำท่วมฉับพลัน — ${st.province}`,
      desc: `โอกาสเกิดฝนสูงถึง ${maxRain}% ใน 24 ชม. ข้างหน้า ระวังน้ำท่วมขังบริเวณที่ลุ่มต่ำ`
    };
  } else if (feels >= 40) {
    alert = {
      level: 'warning', badge: 'อากาศร้อนจัด', icon: '🌡️',
      title: `แจ้งเตือนดัชนีความร้อนสูง — ${st.province}`,
      desc: `ค่าความรู้สึกร้อนแตะ ${wxFormatTempUnit(feels)} เสี่ยงโรคลมแดด ควรดื่มน้ำและงดออกกำลังกลางแจ้ง`
    };
  }

  if (!alert) {
    banner.classList.add('hidden');
    return;
  }
  banner.classList.remove('hidden', 'is-warning');
  if (alert.level === 'warning') banner.classList.add('is-warning');
  iconEl.textContent = alert.icon;
  titleEl.textContent = alert.title;
  descEl.textContent = alert.desc;
  badgeEl.textContent = alert.badge;
}

// =====================================================================
// 4-Day Comparison: Today vs Yesterday vs 2 Days Ago vs 3 Days Ago
// =====================================================================
function renderFourDayComparison(daily) {
  const el = document.getElementById('wx-compare-strip');
  if (!el || !daily?.time?.length) return;

  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  let todayIdx = daily.time.indexOf(todayStr);
  if (todayIdx < 0) todayIdx = Math.min(3, daily.time.length - 1);

  const cards = [
    { offset: 0, label: 'วันนี้', featured: true },
    { offset: -1, label: 'เมื่อวาน' },
    { offset: -2, label: 'เมื่อวานซืน' },
    { offset: -3, label: '3 วันก่อน' }
  ];

  const todayMax = Number(daily.temperature_2m_max?.[todayIdx] ?? 0);

  el.innerHTML = cards.map((c) => {
    const i = todayIdx + c.offset;
    if (i < 0 || i >= daily.time.length) return '';
    const maxT = Number(daily.temperature_2m_max?.[i] ?? 0);
    const minT = Number(daily.temperature_2m_min?.[i] ?? 0);
    const rain = daily.precipitation_probability_max?.[i] ?? 0;
    const wmo = wxGetWmo(daily.weather_code?.[i]);
    const diff = todayMax - maxT;
    let deltaHtml = '';
    if (c.offset !== 0) {
      if (diff >= 0.6) deltaHtml = `<span class="wx-cmp-delta warmer">วันนี้ร้อนกว่า +${diff.toFixed(1)}°</span>`;
      else if (diff <= -0.6) deltaHtml = `<span class="wx-cmp-delta cooler">วันนี้เย็นกว่า ${diff.toFixed(1)}°</span>`;
      else deltaHtml = `<span class="wx-cmp-delta">ใกล้เคียงวันนี้</span>`;
    } else {
      deltaHtml = `<span class="wx-cmp-delta">วันอ้างอิงหลัก</span>`;
    }

    return `
      <div class="kpi-box ${c.featured ? 'kpi-featured' : ''}" role="listitem">
        <span class="kpi-label">${wmo.icon} ${c.label} (${daily.time[i].slice(5)})</span>
        <span class="kpi-num">${wxFormatTemp(maxT)}</span><span class="kpi-unit">°${WX_STATE.tempUnit}</span>
        <span class="wx-cmp-meta">ต่ำสุด ${wxFormatTempUnit(minT)} • ฝน ${rain}%</span>
        ${deltaHtml}
      </div>`;
  }).join('');
}

// =====================================================================
// Best Time Windows (combining weather + station PM 2.5 / AQI)
// =====================================================================
function renderBestTimeWindows(st, hourly, nowIdx) {
  const grid = document.getElementById('wx-windows-grid');
  if (!grid || !hourly?.time?.length) return;

  const pm25 = Number(st.pm25) || 25;
  const slots = [
    { start: 6, end: 8, range: '06:00–08:30', label: 'เช้าตรู่' },
    { start: 9, end: 11, range: '09:00–11:00', label: 'สาย' },
    { start: 12, end: 15, range: '12:00–15:00', label: 'เที่ยง–บ่าย' },
    { start: 16, end: 18, range: '16:00–18:30', label: 'เย็น' },
    { start: 19, end: 22, range: '19:00–22:00', label: 'ค่ำ' }
  ];

  // Collect hours for today (or nearest 24h)
  const sliceStart = Math.max(0, nowIdx - new Date().getHours());
  const dayHours = [];
  for (let i = sliceStart; i < Math.min(hourly.time.length, sliceStart + 24); i++) {
    dayHours.push({
      h: new Date(hourly.time[i]).getHours(),
      t: Number(hourly.temperature_2m?.[i] ?? st.temp ?? 31),
      r: Number(hourly.precipitation_probability?.[i] ?? 20),
      u: Number(hourly.uv_index?.[i] ?? 0),
      g: Number(hourly.wind_gusts_10m?.[i] ?? 15)
    });
  }

  grid.innerHTML = slots.map((s) => {
    const bucket = dayHours.filter((x) => x.h >= s.start && x.h <= s.end);
    const avgT = bucket.length ? bucket.reduce((a, b) => a + b.t, 0) / bucket.length : (Number(st.temp) || 30);
    const maxR = bucket.length ? Math.max(...bucket.map((x) => x.r)) : 20;
    const maxU = bucket.length ? Math.max(...bucket.map((x) => x.u)) : 4;
    const maxG = bucket.length ? Math.max(...bucket.map((x) => x.g)) : 16;

    let status = 'ok', badge = 'พอใช้ได้', title = 'เหมาะทำกิจกรรมทั่วไป', desc = 'อากาศสบายปานกลาง วางแผนได้ตามปกติ';
    if (maxR >= 60) {
      status = 'avoid'; badge = 'หลีกเลี่ยง'; title = 'เสี่ยงฝนฟ้าคะนอง';
      desc = `โอกาสฝนสูงสุด ${maxR}% ไม่เหมาะซักผ้าตากแดดหรือออกกำลังกลางแจ้ง ควรพกร่ม`;
    } else if (maxU >= 8 || avgT >= 35) {
      status = 'warn'; badge = 'ควรระวัง'; title = 'แดดแรงและอากาศร้อน';
      desc = 'ไม่เหมาะวิ่งหรือทำงานกลางแดดจัด ควรดื่มน้ำบ่อยๆ และพักในที่ร่ม';
    } else if (s.start === 6 && pm25 <= 37.5) {
      status = 'best'; badge = 'เหมาะสมที่สุด'; title = 'เหมาะออกไปวิ่ง / ออกกำลังกาย';
      desc = 'อากาศดีและเย็นสุดของวัน ฝุ่นไม่สูง เหมาะสำหรับวิ่ง เดินเล่น หรือสูดอากาศ';
    } else if (s.start === 16 && maxR < 40 && avgT <= 33) {
      status = 'best'; badge = 'เหมาะสม'; title = 'เหมาะเดินเล่น / กิจกรรมกลางแจ้ง';
      desc = 'แดดเริ่มร่ม อุณหภูมิลดลง โอกาสฝนต่ำ เหมาะออกกำลังกายช่วงเย็น';
    } else if (s.start === 9 && maxR < 35) {
      status = 'best'; badge = 'เหมาะสม'; title = 'เหมาะตากผ้า / ทำธุระนอกบ้าน';
      desc = 'แสงแดดกำลังดีและยังไม่มีฝนรบกวน เหมาะสำหรับซักผ้าตากแดด';
    } else if (pm25 > 37.5) {
      status = 'warn'; badge = 'ระวังฝุ่น'; title = 'ควรสวมหน้ากากนอกอาคาร';
      desc = `ค่า PM2.5 อยู่ราว ${pm25.toFixed(1)} µg/m³ แนะนำออกกำลังกายในร่มแทน`;
    }

    return `
      <div class="wx-window-card status-${status}" role="listitem">
        <div class="wx-window-top">
          <span class="wx-window-time">${s.range}</span>
          <span class="wx-window-badge">${badge}</span>
        </div>
        <div class="wx-window-title">${title}</div>
        <p class="wx-window-desc">${desc}</p>
        <div class="wx-window-metrics">
          <span>🌡️ ${wxFormatTempUnit(avgT)}</span>
          <span>💧 ${maxR}%</span>
          <span>☀️ UV ${Math.round(maxU)}</span>
          <span>💨 ${wxFormatWind(maxG)}</span>
        </div>
      </div>`;
  }).join('');
}

// =====================================================================
// Hourly Forecast (24h scrollable strip + Chart.js)
// =====================================================================
function renderHourlyForecast(hourly, nowIdx = 0) {
  const strip = document.getElementById('wx-hourly-strip');
  if (!strip || !hourly?.time) return;

  const endIdx = Math.min(hourly.time.length, nowIdx + 24);
  const labels = [], tempSeries = [], rainSeries = [], gustSeries = [];
  let html = '';

  for (let i = nowIdx; i < endIdx; i++) {
    const dt = new Date(hourly.time[i]);
    const hh = i === nowIdx ? 'ตอนนี้' : dt.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    const wmo = wxGetWmo(hourly.weather_code?.[i]);
    const tVal = hourly.temperature_2m?.[i];
    const rVal = hourly.precipitation_probability?.[i] ?? 0;
    const gVal = hourly.wind_gusts_10m?.[i] ?? 0;

    labels.push(hh);
    tempSeries.push(WX_STATE.tempUnit === 'F' ? Number(((tVal * 9) / 5 + 32).toFixed(1)) : tVal);
    rainSeries.push(rVal);
    gustSeries.push(WX_STATE.windUnit === 'ms' ? Number((gVal / 3.6).toFixed(1)) : Math.round(gVal));

    html += `
      <div class="wx-hour-item" role="listitem">
        <span class="wx-hour-time">${hh}</span>
        <span class="wx-hour-icon">${wmo.icon}</span>
        <span class="wx-hour-temp">${wxFormatTempUnit(tVal)}</span>
        <span class="wx-hour-meta wx-hour-rain">💧 ${rVal}%</span>
        <span class="wx-hour-meta">💨 ${wxFormatWind(gVal)}</span>
      </div>`;
  }
  strip.innerHTML = html;

  const canvas = document.getElementById('wxHourlyChart');
  if (!canvas || typeof Chart === 'undefined') return;
  if (WX_STATE.hourlyChart) WX_STATE.hourlyChart.destroy();

  const isLight = ['swiss', 'serene'].includes(document.body.getAttribute('data-theme'));
  const textColor = isLight ? '#334155' : '#D6D3D1';
  const gridColor = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.08)';

  WX_STATE.hourlyChart = new Chart(canvas, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: `อุณหภูมิ (°${WX_STATE.tempUnit})`,
          data: tempSeries, borderColor: '#FB923C', backgroundColor: 'rgba(251,146,60,0.12)',
          tension: 0.35, fill: true, yAxisID: 'y'
        },
        {
          label: 'โอกาสฝน (%)', type: 'bar', data: rainSeries,
          backgroundColor: 'rgba(56,189,248,0.45)', borderRadius: 4, yAxisID: 'y1'
        },
        {
          label: `ลมกระโชก (${WX_STATE.windUnit === 'ms' ? 'm/s' : 'km/h'})`,
          data: gustSeries, borderColor: '#A78BFA', borderDash: [4, 4],
          tension: 0.3, fill: false, yAxisID: 'y'
        }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: textColor } } },
      scales: {
        x: { ticks: { color: textColor, maxTicksLimit: 12 }, grid: { color: gridColor } },
        y: { position: 'left', ticks: { color: textColor }, grid: { color: gridColor } },
        y1: { position: 'right', min: 0, max: 100, ticks: { color: '#38BDF8' }, grid: { drawOnChartArea: false } }
      }
    }
  });
}

// =====================================================================
// Daily Forecast (7 days starting today)
// =====================================================================
function renderDailyForecast(daily) {
  const container = document.getElementById('wx-daily-list');
  if (!container || !daily?.time) return;

  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Bangkok' });
  let startIdx = daily.time.indexOf(todayStr);
  if (startIdx < 0) startIdx = Math.max(0, daily.time.length - 7);

  const times = daily.time.slice(startIdx, startIdx + 7);
  const mins = (daily.temperature_2m_min || []).slice(startIdx, startIdx + 7);
  const maxs = (daily.temperature_2m_max || []).slice(startIdx, startIdx + 7);
  const rains = (daily.precipitation_probability_max || []).slice(startIdx, startIdx + 7);
  const codes = (daily.weather_code || []).slice(startIdx, startIdx + 7);

  const globalMin = Math.min(...mins);
  const globalMax = Math.max(...maxs);
  const span = Math.max(1, globalMax - globalMin);

  container.innerHTML = times.map((dateStr, i) => {
    const dt = new Date(dateStr + 'T00:00:00');
    const dayLabel = i === 0 ? 'วันนี้' : dt.toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short' });
    const wmo = wxGetWmo(codes[i]);
    const rain = rains[i] ?? 0;
    const minT = mins[i];
    const maxT = maxs[i];
    const leftPct = ((minT - globalMin) / span) * 100;
    const widthPct = Math.max(8, ((maxT - minT) / span) * 100);

    return `
      <div class="wx-day-row" role="listitem">
        <span class="wx-day-name">${dayLabel}</span>
        <span class="wx-day-icon">${wmo.icon}</span>
        <span class="wx-day-rain">💧 ${rain}%</span>
        <div class="wx-day-bar-wrap">
          <span class="wx-day-min">${wxFormatTempUnit(minT)}</span>
          <div class="wx-day-track">
            <div class="wx-day-fill" style="left:${leftPct}%;width:${widthPct}%"></div>
          </div>
          <span class="wx-day-max">${wxFormatTempUnit(maxT)}</span>
        </div>
        <span class="wx-day-desc">${wmo.text}</span>
      </div>`;
  }).join('');
}

// =====================================================================
// Thailand Spatial Weather Map + Time Offset Animation
// =====================================================================
function initWxSpatialMap() {
  if (WX_STATE.map || typeof L === 'undefined') return;
  const el = document.getElementById('wx-spatial-map');
  if (!el) return;

  WX_STATE.map = L.map(el, { zoomControl: true }).setView([13.7367, 100.5231], 6);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 18
  }).addTo(WX_STATE.map);
  WX_STATE.mapLayerGroup = L.layerGroup().addTo(WX_STATE.map);

  WX_STATE.windCanvas = document.getElementById('wx-wind-canvas');
  if (WX_STATE.windCanvas) {
    WX_STATE.windCtx = WX_STATE.windCanvas.getContext('2d');
    resizeWindCanvas();
    WX_STATE.map.on('move resize zoom', resizeWindCanvas);
  }
}

function getVarMeta(v) {
  const map = {
    temp: { title: `แผนที่อุณหภูมิประเทศไทย (°${WX_STATE.tempUnit})`, legend: '🔵 <26° • 🟡 26–32° • 🟠 33–36° • 🔴 >36°' },
    rain: { title: 'แผนที่โอกาสฝนประเทศไทย (%)', legend: '⚪ <20% • 🔵 20–50% • 🔷 51–79% • 🟣 80%+' },
    wind: { title: `แผนที่ความเร็วลมประเทศไทย (${WX_STATE.windUnit === 'ms' ? 'm/s' : 'km/h'})`, legend: '🟢 สงบ • 🟡 ปานกลาง • 🟠 แรง • 🔴 กระโชกแรง' },
    humidity: { title: 'แผนที่ความชื้น / จุดน้ำค้างประเทศไทย (%)', legend: '🟡 แห้ง • 🟢 พอดี • 🔵 ชื้นสูง' },
    uv: { title: 'แผนที่ดัชนี UV Index ประเทศไทย', legend: '🟢 0–2 ต่ำ • 🟡 3–5 ปานกลาง • 🟠 6–7 สูง • 🔴 8+ สูงมาก' }
  };
  return map[v] || map.temp;
}

// Compute time-shifted spatial value across Thailand for scrubber animation
function getStationVarValueAtOffset(d, varKey, offsetH) {
  const seed = Math.abs(Math.sin(d.lat * 12.9898 + d.lng * 78.233));
  const targetHour = ((new Date().getHours() + offsetH) % 24 + 24) % 24;
  const diurnal = Math.sin(((targetHour - 7) / 24) * Math.PI * 2);
  // Traveling front wave moving SW -> NE across Thailand with time offset
  const wave = Math.sin((d.lat * 0.65 + d.lng * 0.45) - offsetH * 0.28);

  if (varKey === 'temp') return (Number(d.temp) || (29 + seed * 6)) + diurnal * 3.2 + wave * 0.9;
  if (varKey === 'rain') return Math.min(100, Math.max(5, Math.round(18 + ((d.humidity || 60) - 40) * 0.95 + wave * 28 + (targetHour >= 15 && targetHour <= 20 ? 18 : 0))));
  if (varKey === 'wind') return Math.max(2, (Number(d.wind) || (6 + seed * 14)) + wave * 6 + diurnal * 2.5);
  if (varKey === 'humidity') return Math.min(99, Math.max(25, Math.round((Number(d.humidity) || 60) - diurnal * 12 + wave * 10)));
  if (varKey === 'uv') return targetHour < 6 || targetHour > 18 ? 0 : Math.min(12, Math.max(1, Math.round(Math.sin(((targetHour - 6) / 12) * Math.PI) * (9 + seed * 3))));
  return 0;
}

function getVarColor(val, varKey) {
  if (varKey === 'temp') return val < 26 ? '#38BDF8' : val < 33 ? '#FACC15' : val < 36 ? '#FB923C' : '#EF4444';
  if (varKey === 'rain') return val < 20 ? '#94A3B8' : val < 50 ? '#38BDF8' : val < 80 ? '#2563EB' : '#7C3AED';
  if (varKey === 'wind') return val < 10 ? '#4ADE80' : val < 18 ? '#FACC15' : val < 28 ? '#FB923C' : '#EF4444';
  if (varKey === 'humidity') return val < 45 ? '#FACC15' : val < 72 ? '#4ADE80' : '#38BDF8';
  if (varKey === 'uv') return val <= 2 ? '#4ADE80' : val <= 5 ? '#FACC15' : val <= 7 ? '#FB923C' : '#EF4444';
  return '#38BDF8';
}

function formatVarLabel(val, varKey) {
  if (varKey === 'temp') return `${wxFormatTemp(val)}°`;
  if (varKey === 'rain') return `${Math.min(100, Math.max(0, Math.round(val)))}%`;
  if (varKey === 'wind') return WX_STATE.windUnit === 'ms' ? `${(val / 3.6).toFixed(1)}` : `${Math.round(val)}`;
  if (varKey === 'humidity') return `${Math.min(100, Math.round(val))}%`;
  if (varKey === 'uv') return `UV ${Math.round(val)}`;
  return String(val);
}

function renderWxSpatialMap() {
  if (!WX_STATE.map || !WX_STATE.mapLayerGroup) return;
  WX_STATE.mapLayerGroup.clearLayers();

  const meta = getVarMeta(WX_STATE.activeVar);
  document.getElementById('wx-map-title').textContent = meta.title;
  document.getElementById('wx-map-legend').textContent = meta.legend;

  const stations = wxGetStations();
  stations.forEach((d) => {
    const val = getStationVarValueAtOffset(d, WX_STATE.activeVar, WX_STATE.timeOffsetHours);
    const color = getVarColor(val, WX_STATE.activeVar);
    const label = formatVarLabel(val, WX_STATE.activeVar);
    const popupHtml = `<strong>${d.name}</strong><br>${d.province}<br>${meta.title.split(' ')[0]}: <b>${label}</b>`;

    if (WX_STATE.mapMode === 'gradient' || WX_STATE.mapMode === 'combined') {
      L.circle([d.lat, d.lng], {
        radius: 44000, color, weight: 0, fillColor: color,
        fillOpacity: WX_STATE.mapMode === 'gradient' ? 0.48 : 0.30
      }).bindPopup(popupHtml).addTo(WX_STATE.mapLayerGroup);
    }

    if (WX_STATE.mapMode === 'numbers' || WX_STATE.mapMode === 'combined') {
      const icon = L.divIcon({
        className: '',
        html: `<div class="wx-num-marker" style="border-color:${color}">${label}</div>`,
        iconSize: [44, 22], iconAnchor: [22, 11]
      });
      L.marker([d.lat, d.lng], { icon })
        .bindPopup(popupHtml)
        .on('click', () => loadWeatherForStation(d.key))
        .addTo(WX_STATE.mapLayerGroup);
    }
  });
}

// =====================================================================
// Windy-style Animated White Wind Streamline Canvas
// =====================================================================
function resizeWindCanvas() {
  const canvas = WX_STATE.windCanvas;
  const mapEl = document.getElementById('wx-spatial-map');
  if (!canvas || !mapEl) return;
  const rect = mapEl.getBoundingClientRect();
  canvas.width = Math.max(1, Math.floor(rect.width));
  canvas.height = Math.max(1, Math.floor(rect.height));

  WX_STATE.windParticles = [];
  const count = Math.min(200, Math.floor((canvas.width * canvas.height) / 2800));
  for (let i = 0; i < count; i++) {
    WX_STATE.windParticles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      age: Math.floor(Math.random() * 60),
      maxAge: 45 + Math.floor(Math.random() * 55)
    });
  }
}

function getWindVectorAtPoint(x, y, w, h) {
  // Base direction shifts smoothly over time scrubber
  const shiftDeg = WX_STATE.timeOffsetHours * 2.2;
  const radFrom = ((WX_STATE.baseWindDir + shiftDeg) * Math.PI) / 180;
  // Wind blows TOWARD opposite direction + subtle spatial curl across Thailand
  const curl = Math.sin((x / Math.max(1, w)) * Math.PI * 2 + WX_STATE.timeOffsetHours * 0.25) * 0.35 +
               Math.cos((y / Math.max(1, h)) * Math.PI * 2) * 0.25;
  const radTo = radFrom + Math.PI + curl;
  const speedPx = Math.max(0.9, Math.min(2.8, WX_STATE.baseWindSpeed / 8.5));
  // Canvas Y goes down, meteorological north is up (-cos)
  return {
    vx: Math.sin(radTo) * speedPx,
    vy: -Math.cos(radTo) * speedPx
  };
}

function startWindAnimation() {
  if (WX_STATE.windAnimFrame || !WX_STATE.windCtx) return;
  const loop = () => {
    const ctx = WX_STATE.windCtx;
    const c = WX_STATE.windCanvas;
    if (ctx && c && WX_STATE.showWindFlow && WX_STATE.view === 'weather') {
      // Fade previous frame for smooth Windy-like white trails
      ctx.globalCompositeOperation = 'destination-in';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.90)';
      ctx.fillRect(0, 0, c.width, c.height);

      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.45;
      ctx.beginPath();

      for (const p of WX_STATE.windParticles) {
        const v = getWindVectorAtPoint(p.x, p.y, c.width, c.height);
        const nx = p.x + v.vx * 1.9;
        const ny = p.y + v.vy * 1.9;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(nx, ny);
        p.x = nx;
        p.y = ny;
        p.age++;
        if (p.age > p.maxAge || p.x < 0 || p.x > c.width || p.y < 0 || p.y > c.height) {
          p.x = Math.random() * c.width;
          p.y = Math.random() * c.height;
          p.age = 0;
        }
      }
      ctx.stroke();
    }
    WX_STATE.windAnimFrame = requestAnimationFrame(loop);
  };
  WX_STATE.windAnimFrame = requestAnimationFrame(loop);
}

function stopWindAnimation() {
  if (WX_STATE.windAnimFrame) {
    cancelAnimationFrame(WX_STATE.windAnimFrame);
    WX_STATE.windAnimFrame = null;
  }
}

// =====================================================================
// Time Scrubber & Auto-Play (Yesterday -> Today -> Tomorrow)
// =====================================================================
function updateScrubberLabel() {
  const lbl = document.getElementById('wx-scrubber-label');
  if (!lbl) return;
  const off = WX_STATE.timeOffsetHours;
  const target = new Date(Date.now() + off * 3600000);
  const timeStr = target.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  if (off === 0) lbl.textContent = `วันนี้ ปัจจุบัน (${timeStr})`;
  else if (off < 0) lbl.textContent = `${off} ชม. (${target.toLocaleDateString('th-TH', { weekday: 'short' })} ${timeStr})`;
  else lbl.textContent = `+${off} ชม. (${target.toLocaleDateString('th-TH', { weekday: 'short' })} ${timeStr})`;
}

function setTimeOffset(off) {
  WX_STATE.timeOffsetHours = Math.max(-24, Math.min(24, Number(off)));
  const slider = document.getElementById('wx-time-scrubber');
  if (slider) slider.value = String(WX_STATE.timeOffsetHours);
  updateScrubberLabel();
  renderWxSpatialMap();
}

function togglePlayLoop() {
  const btn = document.getElementById('wx-play-btn');
  if (WX_STATE.isPlaying) {
    stopPlayLoop();
    return;
  }
  WX_STATE.isPlaying = true;
  if (btn) { btn.textContent = '⏸ หยุด'; btn.setAttribute('aria-pressed', 'true'); }
  WX_STATE.playTimer = setInterval(() => {
    const next = WX_STATE.timeOffsetHours >= 24 ? -24 : WX_STATE.timeOffsetHours + 1;
    setTimeOffset(next);
  }, 550);
}

function stopPlayLoop() {
  WX_STATE.isPlaying = false;
  if (WX_STATE.playTimer) { clearInterval(WX_STATE.playTimer); WX_STATE.playTimer = null; }
  const btn = document.getElementById('wx-play-btn');
  if (btn) { btn.textContent = '▶ เล่น'; btn.setAttribute('aria-pressed', 'false'); }
}

// =====================================================================
// Pinned Locations, Search & Geolocation
// =====================================================================
function renderPinnedLocations() {
  const bar = document.getElementById('wx-pinned-bar');
  if (!bar) return;
  const list = wxGetStations();
  bar.innerHTML = WX_STATE.pinnedKeys.map((k) => {
    const st = list.find((d) => d.key === k);
    if (!st) return '';
    const active = k === WX_STATE.stationKey ? 'active' : '';
    return `
      <span class="wx-pin-chip ${active}" data-pin-select="${k}">
        📌 ${st.name}
        <button type="button" class="wx-pin-remove" data-pin-remove="${k}" aria-label="ลบหมุด">×</button>
      </span>`;
  }).join('');

  bar.querySelectorAll('[data-pin-select]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-pin-remove]')) return;
      loadWeatherForStation(el.dataset.pinSelect);
    });
  });
  bar.querySelectorAll('[data-pin-remove]').forEach((btn) => {
    btn.addEventListener('click', () => {
      WX_STATE.pinnedKeys = WX_STATE.pinnedKeys.filter((k) => k !== btn.dataset.pinRemove);
      localStorage.setItem('wx_pinned_keys', JSON.stringify(WX_STATE.pinnedKeys));
      renderPinnedLocations();
      updatePinButtonState();
    });
  });
}

function updatePinButtonState() {
  const btn = document.getElementById('wx-pin-btn');
  if (!btn) return;
  const pinned = WX_STATE.pinnedKeys.includes(WX_STATE.stationKey);
  btn.classList.toggle('is-pinned', pinned);
  btn.textContent = pinned ? '✅ ปักหมุดแล้ว' : '📌 ปักหมุด';
}

function togglePinCurrentStation() {
  const k = WX_STATE.stationKey;
  if (WX_STATE.pinnedKeys.includes(k)) {
    WX_STATE.pinnedKeys = WX_STATE.pinnedKeys.filter((x) => x !== k);
  } else {
    WX_STATE.pinnedKeys.push(k);
  }
  localStorage.setItem('wx_pinned_keys', JSON.stringify(WX_STATE.pinnedKeys));
  renderPinnedLocations();
  updatePinButtonState();
}

function findNearestStation(lat, lng) {
  const list = wxGetStations();
  let best = list[0];
  let bestDist = Infinity;
  list.forEach((d) => {
    const dist = Math.hypot(d.lat - lat, d.lng - lng);
    if (dist < bestDist) { bestDist = dist; best = d; }
  });
  return best;
}

// =====================================================================
// Init Event Listeners
// =====================================================================
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.nav-view-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchAppView(btn.dataset.view);
      const mNav = document.getElementById('mobile-nav');
      if (mNav && !mNav.classList.contains('hidden')) mNav.classList.add('hidden');
    });
  });

  // Unit toggles
  document.querySelectorAll('[data-temp-unit]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tempUnit === WX_STATE.tempUnit);
    btn.addEventListener('click', () => {
      WX_STATE.tempUnit = btn.dataset.tempUnit;
      localStorage.setItem('wx_temp_unit', WX_STATE.tempUnit);
      document.querySelectorAll('[data-temp-unit]').forEach((b) => b.classList.toggle('active', b === btn));
      if (WX_STATE.forecastData) renderAllWeatherUI(wxGetCurrentStation(), WX_STATE.forecastData);
    });
  });
  document.querySelectorAll('[data-wind-unit]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.windUnit === WX_STATE.windUnit);
    btn.addEventListener('click', () => {
      WX_STATE.windUnit = btn.dataset.windUnit;
      localStorage.setItem('wx_wind_unit', WX_STATE.windUnit);
      document.querySelectorAll('[data-wind-unit]').forEach((b) => b.classList.toggle('active', b === btn));
      if (WX_STATE.forecastData) renderAllWeatherUI(wxGetCurrentStation(), WX_STATE.forecastData);
    });
  });

  // Variable selector bar
  document.querySelectorAll('[data-wx-var]').forEach((btn) => {
    btn.addEventListener('click', () => {
      WX_STATE.activeVar = btn.dataset.wxVar;
      document.querySelectorAll('[data-wx-var]').forEach((b) => b.classList.toggle('active', b === btn));
      initWxSpatialMap();
      renderWxSpatialMap();
      document.querySelector('.wx-map-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  // Map mode selector
  document.querySelectorAll('[data-map-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      WX_STATE.mapMode = btn.dataset.mapMode;
      document.querySelectorAll('[data-map-mode]').forEach((b) => b.classList.toggle('active', b === btn));
      renderWxSpatialMap();
    });
  });

  // Windy streamline toggle
  const windBtn = document.getElementById('wx-wind-flow-btn');
  windBtn?.addEventListener('click', () => {
    WX_STATE.showWindFlow = !WX_STATE.showWindFlow;
    windBtn.classList.toggle('is-pinned', WX_STATE.showWindFlow);
    windBtn.setAttribute('aria-pressed', String(WX_STATE.showWindFlow));
    WX_STATE.windCanvas?.classList.toggle('is-hidden', !WX_STATE.showWindFlow);
  });

  // Time Scrubber & Auto-Play
  document.getElementById('wx-play-btn')?.addEventListener('click', togglePlayLoop);
  document.getElementById('wx-time-scrubber')?.addEventListener('input', (e) => {
    stopPlayLoop();
    setTimeOffset(e.target.value);
  });

  // Pin & Geolocation
  document.getElementById('wx-pin-btn')?.addEventListener('click', togglePinCurrentStation);
  document.getElementById('wx-geo-btn')?.addEventListener('click', () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const st = findNearestStation(pos.coords.latitude, pos.coords.longitude);
      if (st) loadWeatherForStation(st.key);
    });
  });

  // Weather Search Autocomplete (matched to PM 2.5 dropdown design)
  const sInput = document.getElementById('wx-search-input');
  const sDrop = document.getElementById('wx-search-dropdown');
  sInput?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    if (!q) { sDrop.classList.add('hidden'); return; }
    const hits = wxGetStations().filter((d) =>
      d.name.toLowerCase().includes(q) || d.province.toLowerCase().includes(q) || (d.enName || '').toLowerCase().includes(q)
    ).slice(0, 8);
    if (!hits.length) {
      sDrop.innerHTML = `<li class="search-dropdown-item">ไม่พบพื้นที่</li>`;
    } else {
      sDrop.innerHTML = hits.map((d) => {
        const tempC = Number(d.temp) || 32;
        const color = getVarColor(tempC, 'temp');
        return `<li class="search-dropdown-item" role="option" data-wx-pick="${d.key}">
          <span><strong>${d.name}</strong> <span style="color:var(--fg-subtle);">• ${d.province}</span></span>
          <strong style="color:${color};font-variant-numeric:tabular-nums;">${wxFormatTempUnit(tempC)}</strong>
        </li>`;
      }).join('');
      sDrop.querySelectorAll('[data-wx-pick]').forEach((li) => {
        li.addEventListener('click', () => {
          sInput.value = '';
          sDrop.classList.add('hidden');
          loadWeatherForStation(li.dataset.wxPick);
        });
      });
    }
    sDrop.classList.remove('hidden');
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.wx-search-field')) sDrop?.classList.add('hidden');
  });

  // Re-render chart colors when theme changes
  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (WX_STATE.view === 'weather' && WX_STATE.forecastData) {
        const nowIdx = wxFindNowHourlyIndex(WX_STATE.forecastData.hourly);
        setTimeout(() => renderHourlyForecast(WX_STATE.forecastData.hourly, nowIdx), 50);
      }
    });
  });

  updateScrubberLabel();
  renderPinnedLocations();
  updatePinButtonState();
});
