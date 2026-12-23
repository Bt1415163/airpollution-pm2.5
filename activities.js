// =====================================================================
// กิจกรรมวันนี้ — Smart Daily Decision Cards Engine
// ใช้ข้อมูลจริงจากสถานี (PM2.5/AQI + Open-Meteo Forecast)
// แตะการ์ดเพื่อขยายดูเหตุผล ตัวเลขเบื้องหลัง และกดลัดไปดูแผนที่
// =====================================================================

const ACT_STATE = {
  catId: 'all',
  query: '',
  fitFilter: 'all', // 'all' | 'suitable' | 'unsuitable'
  limit: 24,
  flatCards: [],
  expandedId: null
};

function actBuildFlatCards() {
  if (ACT_STATE.flatCards.length) return ACT_STATE.flatCards;
  const cats = window.ACTIVITY_CATEGORIES || [];
  const flat = [];
  cats.forEach(([catId, catName, emoji, items]) => {
    items.forEach(([title, hint], idx) => {
      flat.push({
        id: `c${catId}-${idx}`,
        catId,
        catName,
        emoji,
        title,
        hint: hint || ''
      });
    });
  });
  ACT_STATE.flatCards = flat;
  return flat;
}

// ดึงสภาวะอากาศ + ฝุ่นล่าสุดของสถานีที่ผู้ใช้เลือกอยู่
function actGetLiveMetrics() {
  const st = (typeof wxGetCurrentStation === 'function')
    ? wxGetCurrentStation()
    : { key: 'bkk-patumwan', name: 'ปทุมวัน (สยาม)', province: 'กรุงเทพมหานคร', pm25: 38.4, aqi: 108, temp: 32.5, humidity: 62, wind: 9.2 };

  const cur = (typeof WX_STATE !== 'undefined' && WX_STATE.forecastData?.current) || {};
  const hourly = (typeof WX_STATE !== 'undefined' && WX_STATE.forecastData?.hourly) || {};
  const daily = (typeof WX_STATE !== 'undefined' && WX_STATE.forecastData?.daily) || {};
  const nowIdx = (typeof wxFindNowHourlyIndex === 'function' && hourly.time) ? wxFindNowHourlyIndex(hourly) : 0;

  const pm25 = Number(st.pm25 ?? 28);
  const pm10 = Number(st.pm10 ?? Math.round(pm25 * 1.45));
  const o3 = Number(st.o3 ?? 85);
  const aqi = Number(st.aqi ?? 82);
  const temp = Number(cur.temperature_2m ?? st.temp ?? 32);
  const feelsLike = Number(cur.apparent_temperature ?? temp + 2.4);
  const humidity = Number(cur.relative_humidity_2m ?? st.humidity ?? 64);
  const dewPoint = Number(cur.dew_point_2m ?? temp - 7);
  const wind = Number(cur.wind_speed_10m ?? st.wind ?? 10);
  const gust = Number(cur.wind_gusts_10m ?? wind + 8);
  const windDir = Number(cur.wind_direction_10m ?? 215);
  const uv = Number(cur.uv_index ?? 7);
  const rain4h = Math.max(...(hourly.precipitation_probability || [25]).slice(nowIdx, nowIdx + 4));
  const rainTomorrow = Number(daily.precipitation_probability_max?.[Math.min(4, (daily.precipitation_probability_max?.length || 1) - 1)] ?? 35);
  const pressure = Number(cur.pressure_msl ?? 1010);
  const updatedTime = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

  return { st, pm25, pm10, o3, aqi, temp, feelsLike, humidity, dewPoint, wind, gust, windDir, uv, rain4h, rainTomorrow, pressure, updatedTime };
}

// สร้างคำแนะนำเชิงตัดสินใจจากข้อมูลจริง (ภาษาเป็นกันเองกึ่งทางการ)
function actEvaluateCard(card, m) {
  const title = card.title;
  const t = `${title} ${card.hint}`.toLowerCase();
  const dryHours = Math.max(2, Math.min(8, (3.2 + (m.humidity - 50) * 0.05 - m.wind * 0.07))).toFixed(1);

  // 5 กรณีหลักที่ผู้ใช้ระบุเจาะจง
  if (title.includes('ตากผ้ากลางแจ้ง')) {
    if (m.rain4h >= 60) {
      return { tone: 'bad', badge: 'ไม่แนะนำ', verdict: `ยังไม่ควรตากครับ โอกาสฝนใน 4 ชม. สูงถึง ${m.rain4h}%`, reason: 'ความชื้นและโอกาสฝนค่อนข้างสูง แนะนำตากในร่มและเปิดพัดลมช่วยระบายแทน', mapTarget: 'weather', mapVar: 'rain' };
    }
    if (m.pm25 >= 50) {
      return { tone: 'warn', badge: 'ระวังฝุ่น', verdict: `ตากได้แต่ฝุ่นค่อนข้างสูง (PM2.5 ${m.pm25.toFixed(1)})`, reason: 'แนะนำตากในพื้นที่กึ่งร่มหรือใช้เครื่องอบเพื่อเลี่ยงฝุ่นเกาะเสื้อผ้า', mapTarget: 'air-quality' };
    }
    return { tone: 'good', badge: 'ตากได้', verdict: `ตากได้ครับ แห้งในราว ${dryHours} ชม. เก็บก่อน 17:00 น.`, reason: `ความชื้น ${Math.round(m.humidity)}% ลม ${Math.round(m.wind)} km/h และโอกาสฝน 4 ชม. เพียง ${m.rain4h}% เหมาะสำหรับการตากกลางแจ้ง`, mapTarget: 'weather', mapVar: 'humidity' };
  }

  if (title === 'ล้างรถ') {
    if (m.rainTomorrow >= 60 || m.rain4h >= 55) {
      return { tone: 'bad', badge: 'อย่าเพิ่งล้าง', verdict: 'อย่าเพิ่งล้างครับ พรุ่งนี้มีโอกาสฝนตกหนัก', reason: `คาดการณ์โอกาสฝนพรุ่งนี้สูงถึง ${m.rainTomorrow}% ล้างไปอาจเลอะคราบฝนทันที แนะนำรอดูวันที่ฝนลดลง`, mapTarget: 'weather', mapVar: 'rain' };
    }
    if (m.pm25 >= 45) {
      return { tone: 'warn', badge: 'พอได้', verdict: 'ล้างได้ แต่ฝุ่นนอกบ้านยังสูง อาจเกาะเร็ว', reason: `ค่า PM2.5 ตอนนี้อยู่ที่ ${m.pm25.toFixed(1)} µg/m³ แนะนำเช็ดเคลือบผิวช่วยลดฝุ่นเกาะ`, mapTarget: 'air-quality' };
    }
    return { tone: 'good', badge: 'ล้างได้เลย', verdict: 'ล้างได้ครับ อากาศโปร่งและโอกาสฝนต่ำ', reason: `โอกาสฝนพรุ่งนี้ราว ${m.rainTomorrow}% ล้างแล้วรถสะอาดได้นานขึ้น`, mapTarget: 'weather', mapVar: 'rain' };
  }

  if (title.includes('เปิดหน้าต่างระบายอากาศ')) {
    if (m.pm25 >= 37.5) {
      return { tone: 'bad', badge: 'ปิดไว้ก่อน', verdict: `ปิดไว้ก่อนครับ ฝุ่นนอกบ้านสูง (${m.pm25.toFixed(1)} µg/m³ @ ${m.st.name})`, reason: 'ควรปิดหน้าต่างและเปิดเครื่องฟอกอากาศภายในบ้านแทน เพื่อป้องกันฝุ่น PM2.5 เข้าห้อง', mapTarget: 'air-quality' };
    }
    if (m.rain4h >= 65) {
      return { tone: 'warn', badge: 'ระวังฝนสาด', verdict: 'เปิดได้เพียงเล็กน้อย ระวังฝนสาดเข้าห้อง', reason: `ฝุ่นอยู่ในเกณฑ์ดี แต่โอกาสฝน 4 ชม. สูงถึง ${m.rain4h}%`, mapTarget: 'weather', mapVar: 'rain' };
    }
    return { tone: 'good', badge: 'เปิดได้', verdict: `เปิดรับลมได้ครับ ฝุ่นต่ำ (${m.pm25.toFixed(1)} µg/m³ @ ${m.st.name})`, reason: 'คุณภาพอากาศนอกบ้านอยู่ในเกณฑ์น่าสบาย เหมาะแก่การถ่ายเทอากาศในบ้าน', mapTarget: 'air-quality' };
  }

  if (title.includes('วิ่ง/เดินกลางแจ้ง')) {
    if (m.pm25 >= 50 || m.rain4h >= 70) {
      return { tone: 'bad', badge: 'งดกลางแจ้ง', verdict: 'แนะนำออกกำลังกายในร่มแทนก่อนครับ', reason: `ฝุ่น PM2.5 (${m.pm25.toFixed(1)} µg/m³) หรือโอกาสฝน (${m.rain4h}%) ไม่เอื้อต่อกิจกรรมกลางแจ้ง`, mapTarget: 'air-quality' };
    }
    if (m.pm25 >= 25 || m.temp >= 33) {
      return { tone: 'warn', badge: 'ปานกลาง', verdict: 'ปานกลางครับ แนะนำช่วง 06:00–08:00 น.', reason: 'ช่วงเช้าอากาศเย็นและฝุ่นสะสมน้อยกว่าช่วงบ่าย ควรพกน้ำดื่มระหว่างออกกำลังกาย', mapTarget: 'weather', mapVar: 'temp' };
    }
    return { tone: 'good', badge: 'เหมาะมาก', verdict: 'เหมาะออกไปวิ่งครับ แนะนำช่วง 06:00–08:30 น.', reason: 'อากาศกำลังดี ฝุ่นต่ำ และแสงแดดยังไม่แรงเกินไป', mapTarget: 'air-quality' };
  }

  if (title.includes('หน้ากาก N95') || title.includes('หน้ากาก')) {
    if (m.pm25 >= 50) {
      return { tone: 'bad', badge: 'ควรสวม N95', verdict: 'ควรสวมหน้ากาก N95 ทุกครั้งที่ออกนอกบ้านครับ', reason: `ค่า PM2.5 อยู่ที่ ${m.pm25.toFixed(1)} µg/m³ (AQI ${m.aqi}) เกินเกณฑ์ปลอดภัยสำหรับทางเดินหายใจ`, mapTarget: 'air-quality' };
    }
    if (m.pm25 >= 25) {
      return { tone: 'warn', badge: 'ควรพกไว้', verdict: 'ควรพกหน้ากากอนามัยติดตัวไว้ครับ', reason: `คุณภาพอากาศระดับปานกลาง (AQI ${m.aqi}) กลุ่มเสี่ยงและผู้แพ้ง่ายควรสวมเมื่ออยู่ในพื้นที่โล่ง`, mapTarget: 'air-quality' };
    }
    return { tone: 'good', badge: 'อากาศดี', verdict: 'อากาศดีครับ แต่พกสำรองไว้เผื่อพื้นที่จราจรหนาแน่น', reason: `PM2.5 อยู่ที่ ${m.pm25.toFixed(1)} µg/m³ อยู่ในเกณฑ์ปลอดภัย`, mapTarget: 'air-quality' };
  }

  // Logic ทั่วไปสำหรับอีก 995 การ์ด โดยวิเคราะห์จากคีย์เวิร์ด + ตัวเลขจริง
  if (t.includes('pm2.5') || t.includes('ฝุ่น') || t.includes('เครื่องฟอก') || t.includes('หมอกควัน') || t.includes('ภูมิแพ้')) {
    const tone = m.pm25 >= 50 ? 'bad' : m.pm25 >= 25 ? 'warn' : 'good';
    const badge = m.pm25 >= 50 ? 'ฝุ่นสูง' : m.pm25 >= 25 ? 'ปานกลาง' : 'อากาศดี';
    const verdict = m.pm25 >= 50 ? `ควรระวังครับ ค่าฝุ่นที่ ${m.st.name} สูง` : m.pm25 >= 25 ? 'ปานกลาง แนะนำป้องกันตามความจำเป็น' : 'สถานการณ์ดี ทำกิจกรรมได้ตามปกติครับ';
    return { tone, badge, verdict, reason: `${card.hint} • ข้อมูลล่าสุด PM2.5 = ${m.pm25.toFixed(1)} µg/m³ (AQI ${m.aqi})`, mapTarget: 'air-quality' };
  }

  if (t.includes('ฝน') || t.includes('น้ำท่วม') || t.includes('พายุ') || t.includes('ฟ้าผ่า') || t.includes('กันน้ำ') || t.includes('ร่ม')) {
    const tone = m.rain4h >= 65 ? 'bad' : m.rain4h >= 35 ? 'warn' : 'good';
    const badge = m.rain4h >= 65 ? 'เสี่ยงฝนสูง' : m.rain4h >= 35 ? 'เฝ้าระวัง' : 'โอกาสฝนต่ำ';
    const verdict = m.rain4h >= 65 ? `ควรเตรียมป้องกันล่วงหน้า โอกาสฝน ${m.rain4h}%` : m.rain4h >= 35 ? 'มีโอกาสฝนบางช่วง เตรียมพร้อมไว้ก่อนครับ' : 'ช่วงนี้ฝนยังไม่รบกวน วางแผนได้สบาย';
    return { tone, badge, verdict, reason: `${card.hint} • โอกาสฝน 4 ชม. = ${m.rain4h}% และพรุ่งนี้ราว ${m.rainTomorrow}%`, mapTarget: 'weather', mapVar: 'rain' };
  }

  if (t.includes('uv') || t.includes('แดด') || t.includes('กันแดด') || t.includes('ร้อน') || t.includes('heat')) {
    const tone = m.uv >= 8 || m.temp >= 35 ? 'warn' : m.temp >= 38 ? 'bad' : 'good';
    const badge = m.uv >= 8 ? 'แดดแรง' : m.temp >= 35 ? 'อากาศร้อน' : 'กำลังดี';
    const verdict = m.uv >= 8 ? `แดดค่อนข้างแรง (UV ${Math.round(m.uv)}) แนะนำป้องกันครับ` : m.temp >= 35 ? `อากาศร้อน (${Math.round(m.temp)}°C) ควรระวังความร้อนสะสม` : 'แสงและอุณหภูมิอยู่ในระดับกำลังสบาย';
    return { tone, badge, verdict, reason: `${card.hint} • อุณหภูมิ ${Math.round(m.temp)}°C และ UV Index ${Math.round(m.uv)}`, mapTarget: 'weather', mapVar: m.uv >= 8 ? 'uv' : 'temp' };
  }

  if (t.includes('ลม') || t.includes('โดรน') || t.includes('คลื่น') || t.includes('เรือ')) {
    const tone = m.wind >= 25 ? 'bad' : m.wind >= 15 ? 'warn' : 'good';
    const badge = m.wind >= 25 ? 'ลมแรง' : m.wind >= 15 ? 'ลมปานกลาง' : 'ลมสงบ';
    const verdict = m.wind >= 25 ? `ลมแรงราว ${Math.round(m.wind)} km/h ควรระมัดระวังครับ` : 'แรงลมอยู่ในเกณฑ์ที่จัดการได้สบายครับ';
    return { tone, badge, verdict, reason: `${card.hint} • ความเร็วลมปัจจุบันราว ${Math.round(m.wind)} km/h`, mapTarget: 'weather', mapVar: 'wind' };
  }

  if (t.includes('ชื้น') || t.includes('รา') || t.includes('กลิ่นอับ')) {
    const tone = m.humidity >= 75 ? 'warn' : 'good';
    const badge = m.humidity >= 75 ? 'ชื้นสูง' : 'กำลังดี';
    const verdict = m.humidity >= 75 ? `ความชื้นค่อนข้างสูง (${Math.round(m.humidity)}%) ควรระบายอากาศ` : `ความชื้นกำลังพอดี (${Math.round(m.humidity)}%)`;
    return { tone, badge, verdict, reason: `${card.hint} • ความชื้นสัมพัทธ์ล่าสุด ${Math.round(m.humidity)}%`, mapTarget: 'weather', mapVar: 'humidity' };
  }

  return {
    tone: 'info',
    badge: 'พร้อมวางแผน',
    verdict: 'ทำได้ตามปกติ แนะนำเช็กตัวเลขล่าสุดก่อนเริ่มครับ',
    reason: `${card.hint} • อัปเดตจากสถานี ${m.st.name}`,
    mapTarget: 'weather',
    mapVar: 'temp'
  };
}

// คำนวณช่วงเวลา (ตัวเลขเวลา) ที่เหมาะสมสำหรับกิจกรรมนั้นๆ
function actComputeBestTimeWindow(card, m) {
  const t = `${card.title} ${card.hint}`.toLowerCase();
  const rainHeavy = m.rain4h >= 60;
  const dusty = m.pm25 >= 45;

  if (t.includes('ตากผ้า') || t.includes('ผ้าห่ม') || t.includes('ผ้านวม') || t.includes('รองเท้า') || t.includes('ที่นอน') || t.includes('ตากดิน') || t.includes('ตากเมล็ด') || t.includes('ตากปลา') || t.includes('ตากพริก') || t.includes('พรม')) {
    return rainHeavy ? '10:00–13:30 น. (เก็บก่อนฝน)' : '09:30–16:30 น.';
  }
  if (t.includes('เก็บผ้า')) return rainHeavy ? 'ทันที / ก่อน 15:00 น.' : '16:30–17:30 น.';
  if (t.includes('วิ่ง') || t.includes('ออกกำลัง') || t.includes('โยคะ') || t.includes('เดินเล่น') || t.includes('สุนัข') || t.includes('ปั่นจักรยาน') || t.includes('แสงแดดยามเช้า') || t.includes('ตลาดเช้า')) {
    return dusty ? '06:00–07:30 น. (เลี่ยงบ่าย)' : '06:00–08:30 น. / 17:00–18:30 น.';
  }
  if (t.includes('ล้างรถ') || t.includes('แว็กซ์') || t.includes('ทาสี') || t.includes('พ่นสี') || t.includes('ซ่อม')) {
    return m.rainTomorrow >= 60 ? 'เลื่อนไปอีก 1–2 วัน' : '07:30–10:30 น. / 16:00–18:00 น.';
  }
  if (t.includes('เปิดหน้าต่าง') || t.includes('ระบายอากาศ')) {
    return m.pm25 >= 37.5 ? 'ปิดไว้ก่อน (เช็กอีกครั้ง 19:00 น.)' : '06:30–09:30 น. / 18:00–20:30 น.';
  }
  if (t.includes('กันแดด') || t.includes('uv') || t.includes('แว่นกันแดด') || t.includes('หมวก') || t.includes('โซลาร์')) {
    return '10:00–15:00 น.';
  }
  if (t.includes('golden hour') || t.includes('พระอาทิตย์ขึ้น') || t.includes('ทะเลหมอก') || t.includes('ดูนก')) {
    return '05:45–07:15 น. / 17:15–18:30 น.';
  }
  if (t.includes('ดูดาว') || t.includes('กลางคืน') || t.includes('ไนต์มาร์เก็ต') || t.includes('rooftop') || t.includes('night run') || t.includes('ตลาดนัด') || t.includes('ปิ้งย่าง')) {
    return '18:30–22:00 น.';
  }
  if (t.includes('รดน้ำ') || t.includes('พ่นปุ๋ย') || t.includes('ต้นไม้')) {
    return '06:00–08:00 น. / 16:30–18:00 น.';
  }
  if (t.includes('นอน') || t.includes('เครื่องฟอกในห้องนอน')) {
    return '21:30–06:00 น.';
  }
  if (rainHeavy) return '08:00–12:00 น. (ก่อนฝนช่วงบ่าย)';
  return '08:00–11:00 น. / 16:00–18:30 น.';
}

// ตรวจสอบว่าเวลาปัจจุบัน (ชม.:นาที) อยู่ในช่วงเวลาที่เหมาะสมของกิจกรรมนั้นหรือไม่
function actGetTimeSuitability(card, m, res) {
  const winText = actComputeBestTimeWindow(card, m);
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  // แยกช่วงเวลาแบบ HH:MM–HH:MM ทั้งหมดออกจากข้อความ
  const matches = [...winText.matchAll(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/g)];
  let inWindow = true;
  if (matches.length) {
    inWindow = matches.some((mt) => {
      const start = Number(mt[1]) * 60 + Number(mt[2]);
      const end = Number(mt[3]) * 60 + Number(mt[4]);
      if (end >= start) return nowMin >= start && nowMin <= end;
      // ข้ามเที่ยงคืน เช่น 21:30–06:00
      return nowMin >= start || nowMin <= end;
    });
  } else if (winText.includes('เลื่อน') || winText.includes('ปิดไว้ก่อน') || winText.includes('ทันที')) {
    inWindow = false;
  }

  const suitableNow = inWindow && res.tone !== 'bad';
  return {
    suitableNow,
    winText,
    label: suitableNow ? 'เหมาะตอนนี้' : 'ไม่เหมาะตอนนี้',
    timeHint: suitableNow ? `ช่วงแนะนำ: ${winText}` : `เหมาะทำช่วง: ${winText}`
  };
}

function actRenderNowSpotlight(m) {
  const el = document.getElementById('act-now-spotlight');
  if (!el) return;

  const now = new Date();
  const h = now.getHours();
  const dateStr = now.toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });
  const timeStr = now.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });

  let best = {
    emoji: '🏃',
    title: 'ออกไปวิ่ง / รับแสงแดดยามเช้า',
    window: '06:00–08:30 น.',
    desc: `อากาศกำลังเย็นสบาย (${Math.round(m.temp)}°C) ฝุ่น PM2.5 อยู่ที่ ${m.pm25.toFixed(1)} µg/m³ เหมาะเริ่มต้นวันแบบสดชื่นครับ`,
    also: [
      ['เปิดหน้าต่างระบายอากาศ', '06:30–09:30 น.'],
      ['รดน้ำต้นไม้', '06:00–08:00 น.'],
      ['พาสุนัขเดินเล่น', '06:30–08:00 น.']
    ],
    mapTarget: 'air-quality', mapVar: 'temp'
  };

  if (m.rain4h >= 65) {
    best = {
      emoji: '☕',
      title: 'ทำกิจกรรมในร่ม / พกร่มก่อนออกจากบ้าน',
      window: `${String(h).padStart(2, '0')}:00–${String((h + 3) % 24).padStart(2, '0')}:00 น.`,
      desc: `ช่วงนี้โอกาสฝนสูงถึง ${m.rain4h}% แนะนำเก็บผ้า ปิดหน้าต่าง และวางแผนเดินทางเผื่อเวลาครับ`,
      also: [
        ['เก็บผ้าด่วน / ตากในร่ม', 'ทันที'],
        ['สั่งอาหารเดลิเวอรีล่วงหน้า', 'ก่อนฝนหนัก'],
        ['ปิดหน้าต่างกันฝนสาด', 'ตอนนี้']
      ],
      mapTarget: 'weather', mapVar: 'rain'
    };
  } else if (m.pm25 >= 50) {
    best = {
      emoji: '😷',
      title: 'อยู่ในอาคารและเปิดเครื่องฟอกอากาศ',
      window: `${String(h).padStart(2, '0')}:00–${String((h + 4) % 24).padStart(2, '0')}:00 น.`,
      desc: `ค่าฝุ่น PM2.5 ตอนนี้ค่อนข้างสูง (${m.pm25.toFixed(1)} µg/m³ @ ${m.st.name}) หากต้องออกข้างนอกแนะนำสวม N95 ครับ`,
      also: [
        ['ปิดหน้าต่างระบายอากาศ', 'ตอนนี้'],
        ['ซ้อมกีฬาในร่ม / ยิม', 'ทั้งวัน'],
        ['ล้างจมูกด้วยน้ำเกลือ', 'หลังกลับบ้าน']
      ],
      mapTarget: 'air-quality', mapVar: 'temp'
    };
  } else if (h >= 9 && h <= 11) {
    best = {
      emoji: '🧺',
      title: 'ตากผ้ากลางแจ้ง / ซักรองเท้าผ้าใบ',
      window: '09:30–15:30 น.',
      desc: `แสงแดดกำลังดีและโอกาสฝน 4 ชม. อยู่ที่ ${m.rain4h}% เหมาะสำหรับการซักตากให้แห้งไวไร้กลิ่นอับครับ`,
      also: [
        ['ตากที่นอน/ผึ่งหมอน', '10:00–14:00 น.'],
        ['ทาครีมกันแดด (SPF)', '10:00–15:00 น.'],
        ['ทำธุระนอกบ้าน', '09:00–11:30 น.']
      ],
      mapTarget: 'weather', mapVar: 'humidity'
    };
  } else if (h >= 12 && h <= 15) {
    best = {
      emoji: '🧴',
      title: 'หลบแดดจัด • ทาครีมกันแดดและดื่มน้ำเพิ่ม',
      window: '12:00–15:30 น.',
      desc: `ช่วงนี้แดดและอุณหภูมิสูงสุดของวัน (${Math.round(m.temp)}°C, UV ${Math.round(m.uv)}) เหมาะพักหรือทำงานในที่ร่มครับ`,
      also: [
        ['เปิดพัดลม/แอร์พอดี', '12:00–16:00 น.'],
        ['ตากผ้ารอบสุดท้าย', 'เก็บก่อน 17:00 น.'],
        ['ใส่แว่นกันแดด', '11:00–15:30 น.']
      ],
      mapTarget: 'weather', mapVar: 'uv'
    };
  } else if (h >= 16 && h <= 18) {
    best = {
      emoji: '🌅',
      title: 'ออกกำลังกายเบา ๆ / เดินเล่นชมแสงเย็น',
      window: '16:30–18:30 น.',
      desc: `แดดเริ่มร่ม อุณหภูมิค่อย ๆ ลดลง (${Math.round(m.temp)}°C) โอกาสฝน ${m.rain4h}% เหมาะออกไปยืดเส้นยืดสายครับ`,
      also: [
        ['เก็บผ้าที่ตากไว้', 'ก่อน 17:00 น.'],
        ['รดน้ำต้นไม้รอบเย็น', '16:30–18:00 น.'],
        ['ถ่ายรูป Golden Hour', '17:15–18:15 น.']
      ],
      mapTarget: 'weather', mapVar: 'temp'
    };
  } else if (h >= 19 || h <= 4) {
    best = {
      emoji: '🌙',
      title: 'พักผ่อนสบาย ๆ • เตรียมอากาศในห้องนอนให้พอดี',
      window: '19:00–23:00 น.',
      desc: `ช่วงค่ำอุณหภูมิอยู่ที่ ${Math.round(m.temp)}°C ความชื้น ${Math.round(m.humidity)}% เหมาะกับการพักผ่อนหรือเดินตลาดกลางคืนครับ`,
      also: [
        ['เดินตลาดนัด / หาของกิน', '18:30–21:30 น.'],
        ['เช็กเครื่องฟอกก่อนนอน', '21:30–22:30 น.'],
        ['วางแผนซักผ้าพรุ่งนี้', 'ก่อนเข้านอน']
      ],
      mapTarget: 'weather', mapVar: 'temp'
    };
  }

  const alsoHtml = best.also.map(([name, win]) =>
    `<div class="act-now-also-item"><span>${name}</span><span class="act-time-pill">🕒 ${win}</span></div>`
  ).join('');

  el.innerHTML = `
    <div>
      <div class="act-now-kicker"><span class="status-dot" aria-hidden="true"></span> ${dateStr} • ${timeStr} น.</div>
      <div class="act-now-title">${best.emoji} ${best.title}</div>
      <p class="act-now-desc">${best.desc}</p>
      <div class="act-now-meta">
        <span class="act-time-pill">🕒 ช่วงเวลาแนะนำ: ${best.window}</span>
        <button type="button" class="act-map-link" id="act-now-map-btn">ดูแผนที่</button>
      </div>
    </div>
    <div class="act-now-also">
      <span class="act-now-also-label">กิจกรรมที่ทำได้ดีในช่วงเวลานี้เช่นกัน</span>
      ${alsoHtml}
    </div>`;

  document.getElementById('act-now-map-btn')?.addEventListener('click', () => {
    actJumpToMap(best.mapTarget, best.mapVar);
  });
}

// สรุปเหตุผลภาษาไทยเข้าใจง่ายว่า "ทำไมถึงยังไม่เหมาะในตอนนี้"
function actExplainWhyUnsuitable(card, m, res, inWindow, winText) {
  const reasons = [];
  const t = `${card.title} ${card.hint}`.toLowerCase();
  const h = new Date().getHours();

  if (m.pm25 >= 50 && (t.includes('pm2.5') || t.includes('ฝุ่น') || t.includes('หน้าต่าง') || t.includes('วิ่ง') || t.includes('ตากผ้า') || t.includes('ออกกำลัง') || t.includes('เดิน') || t.includes('หน้ากาก'))) {
    reasons.push(`ค่าฝุ่น PM 2.5 สูง (${m.pm25.toFixed(1)} µg/m³ ที่ ${m.st.name})`);
  } else if (m.pm25 >= 37.5 && t.includes('หน้าต่าง')) {
    reasons.push(`ฝุ่นนอกบ้านเริ่มสูง (${m.pm25.toFixed(1)} µg/m³) อาจพัดเข้าห้องได้`);
  }

  if (m.rain4h >= 60) {
    reasons.push(`โอกาสฝนตกใน 4 ชม. สูงถึง ${m.rain4h}%`);
  } else if (t.includes('ล้างรถ') && m.rainTomorrow >= 60) {
    reasons.push(`พรุ่งนี้มีโอกาสฝนตกหนัก ${m.rainTomorrow}% ล้างไปอาจเลอะซ้ำ`);
  }

  if (m.wind >= 25 && (t.includes('ลม') || t.includes('โดรน') || t.includes('เรือ') || t.includes('ตากผ้า') || t.includes('พ่น'))) {
    reasons.push(`ความเร็วลมค่อนข้างแรง (${Math.round(m.wind)} km/h)`);
  }

  if ((m.uv >= 8 || m.temp >= 35) && (t.includes('วิ่ง') || t.includes('ออกกำลัง') || t.includes('เดินเล่น') || t.includes('สุนัข') || t.includes('แดด'))) {
    reasons.push(`อากาศร้อนหรือแดดแรง (${Math.round(m.temp)}°C, UV ${Math.round(m.uv)})`);
  }

  if (!inWindow) {
    if (h >= 19 || h <= 4) {
      reasons.push(`ตอนนี้เป็นช่วงค่ำ/กลางคืน อยู่นอกช่วงเวลาที่แนะนำ (${winText})`);
    } else if (h >= 12 && h <= 15 && (t.includes('วิ่ง') || t.includes('ออกกำลัง') || t.includes('ล้างรถ') || t.includes('รดน้ำ'))) {
      reasons.push(`ช่วงนี้แดดแรงและอากาศร้อนสุดของวัน แนะนำทำช่วง ${winText}`);
    } else {
      reasons.push(`เวลาปัจจุบันยังไม่ตรงกับช่วงเวลาที่เหมาะสม (${winText})`);
    }
  }

  if (!reasons.length) {
    reasons.push(res.reason || `เงื่อนไขปัจจุบันยังไม่เหมาะสำหรับ${card.title}`);
  }
  return reasons.join(' • ');
}

function actRenderCardHtml(card, m) {
  const res = actEvaluateCard(card, m);
  const fit = actGetTimeSuitability(card, m, res);
  const fitClass = fit.suitableNow ? 'is-good' : 'is-bad';
  const cardFitClass = fit.suitableNow ? 'is-fit-good' : 'is-fit-bad';
  const expanded = ACT_STATE.expandedId === card.id ? 'is-expanded' : '';
  const mapLabel = res.mapTarget === 'air-quality' ? 'ดูแผนที่ PM 2.5' : 'ดูแผนที่อากาศ';

  // ทำให้ข้อความหลัก (Verdict) สอดคล้องกับป้าย "เหมาะตอนนี้ / ไม่เหมาะตอนนี้" 100% ไม่ขัดกัน
  const nowStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
  let displayVerdict = res.verdict;
  let displayMeta = `${card.catName} • สภาพอากาศ: ${res.badge}`;
  let whyUnsuitableHtml = '';

  if (!fit.suitableNow) {
    const matches = [...fit.winText.matchAll(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/g)];
    const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
    const inWin = matches.length
      ? matches.some((mt) => {
          const s = Number(mt[1]) * 60 + Number(mt[2]);
          const e = Number(mt[3]) * 60 + Number(mt[4]);
          return e >= s ? nowMin >= s && nowMin <= e : nowMin >= s || nowMin <= e;
        })
      : !(fit.winText.includes('เลื่อน') || fit.winText.includes('ปิดไว้ก่อน') || fit.winText.includes('ทันที'));

    const whyText = actExplainWhyUnsuitable(card, m, res, inWin, fit.winText);
    if (res.tone !== 'bad') {
      displayVerdict = `ตอนนี้ ${nowStr} น. ยังไม่เหมาะทำครับ แนะนำรอช่วง ${fit.winText}`;
    }
    whyUnsuitableHtml = `<p class="act-why-line"><strong>เหตุผลที่ยังไม่เหมาะ:</strong> ${whyText}</p>`;
  } else {
    displayMeta = `${card.catName} • อากาศตอนนี้: ${res.badge}`;
  }

  return `
    <article class="act-card tone-${res.tone} ${cardFitClass} ${expanded}" data-act-id="${card.id}" data-map-target="${res.mapTarget}" data-map-var="${res.mapVar || 'temp'}" role="listitem" tabindex="0">
      <div class="act-card-head">
        <div class="act-card-title-wrap">
          <span class="act-card-emoji" aria-hidden="true">${card.emoji}</span>
          <h3 class="act-card-title">${card.title}</h3>
        </div>
        <span class="act-fit-pill ${fitClass}">${fit.suitableNow ? '●' : '✕'} ${fit.label}</span>
      </div>
      <p class="act-card-verdict">${displayVerdict}</p>
      ${whyUnsuitableHtml}
      <div class="act-fit-row">
        <span class="act-time-pill ${fitClass}">🕒 ${fit.timeHint}</span>
      </div>
      <span class="act-card-cat">${displayMeta}</span>
      <span class="act-card-expand-hint">แตะเพื่อดูเหตุผลและตัวเลข →</span>
      <div class="act-card-detail">
        <p><strong>ผลตรวจสภาพอากาศ:</strong> ${res.verdict}</p>
        <p><strong>เกณฑ์การประเมิน:</strong> ${card.hint || res.reason}</p>
        <p><strong>รายละเอียดเพิ่ม:</strong> ${res.reason}</p>
        <div class="act-detail-metrics">
          <span>PM2.5: ${m.pm25.toFixed(1)} µg/m³</span>
          <span>PM10: ${Math.round(m.pm10)} µg/m³</span>
          <span>O₃: ${Math.round(m.o3)} µg/m³</span>
          <span>US AQI: ${m.aqi}</span>
          <span>อุณหภูมิ: ${m.temp.toFixed(1)}°C</span>
          <span>รู้สึกเหมือน: ${m.feelsLike.toFixed(1)}°C</span>
          <span>ชื้น: ${Math.round(m.humidity)}%</span>
          <span>จุดน้ำค้าง: ${m.dewPoint.toFixed(1)}°C</span>
          <span>ฝน 4ชม.: ${m.rain4h}%</span>
          <span>ฝนพรุ่งนี้: ${m.rainTomorrow}%</span>
          <span>ลม/กระโชก: ${Math.round(m.wind)}/${Math.round(m.gust)} km/h</span>
          <span>ความกดอากาศ: ${m.pressure.toFixed(1)} hPa</span>
          <span>UV Index: ${Math.round(m.uv)}</span>
        </div>
        <p class="act-detail-source">สถานี: ${m.st.name} (${m.st.province || '-'}) • อัปเดต ${m.updatedTime} น. • แหล่งข้อมูล: Open-Meteo API (ECMWF / GFS / ICON / CAMS)</p>
        <div class="act-detail-actions">
          <button type="button" class="act-map-link" data-jump-target="air-quality" data-jump-var="temp">ดูแผนที่ PM 2.5</button>
          <button type="button" class="act-map-link" data-jump-target="weather" data-jump-var="${res.mapVar || 'rain'}">ดูแผนที่อากาศ</button>
        </div>
      </div>
    </article>`;
}

function actBindCardInteractions(container) {
  if (!container) return;
  container.querySelectorAll('.act-card').forEach((cardEl) => {
    cardEl.addEventListener('click', (e) => {
      const jumpBtn = e.target.closest('[data-jump-target]');
      if (jumpBtn) {
        e.stopPropagation();
        actJumpToMap(jumpBtn.dataset.jumpTarget, jumpBtn.dataset.jumpVar);
        return;
      }
      const id = cardEl.dataset.actId;
      ACT_STATE.expandedId = ACT_STATE.expandedId === id ? null : id;
      cardEl.classList.toggle('is-expanded', ACT_STATE.expandedId === id);
    });
    cardEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        cardEl.click();
      }
    });
  });
}

function actJumpToMap(target, wxVar = 'temp') {
  if (typeof switchAppView === 'function') {
    switchAppView(target);
  }
  if (target === 'air-quality') {
    setTimeout(() => document.getElementById('map-section')?.scrollIntoView({ behavior: 'smooth' }), 120);
  } else if (target === 'weather') {
    setTimeout(() => {
      const btn = document.querySelector(`[data-wx-var="${wxVar}"]`);
      if (btn) btn.click();
      document.querySelector('.wx-map-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 180);
  }
}

function actShowLoading(show, title, sub) {
  const ov = document.getElementById('act-loading-overlay');
  if (!ov) return;
  if (title) { const t = document.getElementById('act-loading-title'); if (t) t.textContent = title; }
  if (sub) { const s = document.getElementById('act-loading-sub'); if (s) s.textContent = sub; }
  ov.classList.toggle('hidden', !show);
}

async function actSelectLocation(stationKey) {
  const list = (typeof wxGetStations === 'function') ? wxGetStations() : [];
  const target = list.find((d) => d.key === stationKey);
  const nameLabel = target ? `${target.name}, ${target.province}` : 'พื้นที่ที่เลือก';

  actShowLoading(true, `กำลังโหลดข้อมูล ${target ? target.name : ''}`, `กำลังดึงสภาพอากาศและค่า PM 2.5 ล่าสุดของ ${nameLabel}`);
  try {
    if (typeof loadWeatherForStation === 'function') {
      await loadWeatherForStation(stationKey);
    }
    if (typeof selectDistrict === 'function') {
      selectDistrict(stationKey, false);
    }
    const m = actGetLiveMetrics();
    actRenderSummary(m);
    actRenderNowSpotlight(m);
    actRenderFeatured(m);
    actRenderCategories();
    actRenderCatalog();
  } finally {
    // หน่วงเล็กน้อยเพื่อให้ผู้ใช้เห็นหน้าโหลดลื่นตาไม่กระพริบ
    setTimeout(() => actShowLoading(false), 320);
  }
}

function actRenderSummary(m) {
  const lbl = document.getElementById('act-station-label');
  const prov = document.getElementById('act-station-prov');
  const badge = document.getElementById('act-station-badge');
  if (lbl) lbl.textContent = `${m.st.name}`;
  if (prov) prov.textContent = `${m.st.province || ''}`;
  if (badge) {
    badge.className = 'wx-pressure-pill ' + (m.pm25 >= 50 ? 'is-drop-fast' : m.pm25 >= 25 ? 'is-down' : 'is-up');
    badge.textContent = m.pm25 >= 50 ? 'ควรระวังฝุ่น' : m.pm25 >= 25 ? 'อากาศปานกลาง' : 'อากาศดี';
  }
  const set = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  set('act-sum-pm', `${m.pm25.toFixed(1)} µg/m³`);
  set('act-sum-temp', `${Math.round(m.temp)}°C`);
  set('act-sum-rain', `${m.rain4h}%`);
  set('act-sum-hum', `${Math.round(m.humidity)}%`);
}

function actRenderFeatured(m) {
  const grid = document.getElementById('act-featured-grid');
  if (!grid) return;
  const flat = actBuildFlatCards();
  const pick = (name) => flat.find((c) => c.title === name) || flat.find((c) => c.title.includes(name));
  const featured = [
    pick('ตากผ้ากลางแจ้ง'),
    pick('ล้างรถ'),
    pick('เปิดหน้าต่างระบายอากาศ'),
    pick('วิ่ง/เดินกลางแจ้ง'),
    pick('สวมหน้ากาก N95')
  ].filter(Boolean).filter((c) => {
    if (ACT_STATE.fitFilter === 'all') return true;
    const fit = actGetTimeSuitability(c, m, actEvaluateCard(c, m));
    return ACT_STATE.fitFilter === 'suitable' ? fit.suitableNow : !fit.suitableNow;
  });

  if (!featured.length) {
    grid.innerHTML = `<div class="act-card" style="grid-column:1/-1;text-align:center;color:var(--fg-subtle);">ไม่มีรายการด่วนที่ตรงกับตัวกรองในเวลานี้</div>`;
    return;
  }

  grid.innerHTML = featured.map((c) => actRenderCardHtml(c, m)).join('');
  actBindCardInteractions(grid);
}

function actRenderCategories() {
  const bar = document.getElementById('act-category-bar');
  if (!bar) return;
  const cats = window.ACTIVITY_CATEGORIES || [];
  let html = `<button type="button" class="act-cat-btn ${ACT_STATE.catId === 'all' ? 'active' : ''}" data-act-cat="all">ทั้งหมด (${actBuildFlatCards().length})</button>`;
  cats.forEach(([id, name, emoji]) => {
    const active = String(ACT_STATE.catId) === String(id) ? 'active' : '';
    html += `<button type="button" class="act-cat-btn ${active}" data-act-cat="${id}">${emoji} ${name}</button>`;
  });
  bar.innerHTML = html;
  bar.querySelectorAll('[data-act-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ACT_STATE.catId = btn.dataset.actCat;
      ACT_STATE.limit = 24;
      bar.querySelectorAll('.act-cat-btn').forEach((b) => b.classList.toggle('active', b === btn));
      actRenderCatalog();
    });
  });
}

function actGetFilteredCards() {
  const flat = actBuildFlatCards();
  const m = actGetLiveMetrics();
  const q = ACT_STATE.query.trim().toLowerCase();
  return flat.filter((c) => {
    if (ACT_STATE.catId !== 'all' && String(c.catId) !== String(ACT_STATE.catId)) return false;
    if (q && !c.title.toLowerCase().includes(q) && !c.catName.toLowerCase().includes(q) && !c.hint.toLowerCase().includes(q)) return false;
    if (ACT_STATE.fitFilter !== 'all') {
      const res = actEvaluateCard(c, m);
      const fit = actGetTimeSuitability(c, m, res);
      if (ACT_STATE.fitFilter === 'suitable' && !fit.suitableNow) return false;
      if (ACT_STATE.fitFilter === 'unsuitable' && fit.suitableNow) return false;
    }
    return true;
  });
}

function actRenderCatalog() {
  const grid = document.getElementById('act-catalog-grid');
  const countLbl = document.getElementById('act-count-label');
  const moreWrap = document.querySelector('.act-load-more-wrap');
  if (!grid) return;

  const m = actGetLiveMetrics();
  const filtered = actGetFilteredCards();
  const slice = filtered.slice(0, ACT_STATE.limit);

  if (countLbl) countLbl.textContent = `แสดง ${slice.length} จาก ${filtered.length} การ์ด`;
  grid.innerHTML = slice.map((c) => actRenderCardHtml(c, m)).join('');
  actBindCardInteractions(grid);

  if (moreWrap) moreWrap.classList.toggle('hidden', slice.length >= filtered.length);
}

window.refreshActivitiesView = function refreshActivitiesView() {
  if (typeof WX_STATE !== 'undefined' && !WX_STATE.forecastData && typeof loadWeatherForStation === 'function') {
    actSelectLocation(WX_STATE.stationKey);
    return;
  }
  const m = actGetLiveMetrics();
  actRenderSummary(m);
  actRenderNowSpotlight(m);
  actRenderFeatured(m);
  actRenderCategories();
  actRenderCatalog();
};

document.addEventListener('DOMContentLoaded', () => {
  actBuildFlatCards();
  document.getElementById('act-load-more-btn')?.addEventListener('click', () => {
    ACT_STATE.limit += 24;
    actRenderCatalog();
  });
  document.getElementById('act-jump-pm-map')?.addEventListener('click', () => actJumpToMap('air-quality'));
  document.getElementById('act-jump-wx-map')?.addEventListener('click', () => actJumpToMap('weather', 'rain'));

  // Location Picker (Any of 64 Thai stations + GPS)
  const locInput = document.getElementById('act-loc-input');
  const locDrop = document.getElementById('act-loc-dropdown');
  locInput?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    const list = (typeof wxGetStations === 'function') ? wxGetStations() : [];
    if (!q) { locDrop.classList.add('hidden'); return; }
    const hits = list.filter((d) =>
      d.name.toLowerCase().includes(q) || d.province.toLowerCase().includes(q) || (d.enName || '').toLowerCase().includes(q)
    ).slice(0, 8);
    if (!hits.length) {
      locDrop.innerHTML = `<li class="search-dropdown-item">ไม่พบพื้นที่</li>`;
    } else {
      locDrop.innerHTML = hits.map((d) => {
        const aqiCol = d.aqi <= 50 ? '#16A34A' : d.aqi <= 100 ? '#D97706' : '#DC2626';
        return `<li class="search-dropdown-item" role="option" data-loc-key="${d.key}">
          <span><strong>${d.name}</strong> <span style="color:var(--fg-subtle);">• ${d.province}</span></span>
          <strong style="color:${aqiCol};font-variant-numeric:tabular-nums;">AQI ${d.aqi}</strong>
        </li>`;
      }).join('');
      locDrop.querySelectorAll('[data-loc-key]').forEach((li) => {
        li.addEventListener('click', () => {
          locInput.value = '';
          locDrop.classList.add('hidden');
          actSelectLocation(li.dataset.locKey);
        });
      });
    }
    locDrop.classList.remove('hidden');
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.act-loc-field')) locDrop?.classList.add('hidden');
  });

  document.getElementById('act-geo-btn')?.addEventListener('click', () => {
    if (!navigator.geolocation || typeof findNearestStation !== 'function') return;
    actShowLoading(true, 'กำลังค้นหาตำแหน่งของคุณ...', 'โปรดอนุญาตการเข้าถึงตำแหน่ง (GPS) บนอุปกรณ์');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const st = findNearestStation(pos.coords.latitude, pos.coords.longitude);
        if (st) actSelectLocation(st.key);
        else actShowLoading(false);
      },
      () => actShowLoading(false)
    );
  });

  // Filter buttons inside search bar: ทั้งหมด / เหมาะ / ไม่เหมาะ
  document.querySelectorAll('[data-act-fit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      ACT_STATE.fitFilter = btn.dataset.actFit;
      ACT_STATE.limit = 24;
      document.querySelectorAll('[data-act-fit]').forEach((b) => b.classList.toggle('active', b === btn));
      actRenderCatalog();
      actRenderFeatured(actGetLiveMetrics());
    });
  });

  // Search Autocomplete (UX/UI เหมือนหน้า PM 2.5 100%)
  const input = document.getElementById('act-search-input');
  const drop = document.getElementById('act-search-dropdown');
  input?.addEventListener('input', (e) => {
    const q = e.target.value.trim();
    ACT_STATE.query = q;
    ACT_STATE.limit = 24;
    actRenderCatalog();

    if (!q) { drop.classList.add('hidden'); return; }
    const m = actGetLiveMetrics();
    const hits = actGetFilteredCards().slice(0, 8);
    if (!hits.length) {
      drop.innerHTML = `<li class="search-dropdown-item">ไม่พบกิจกรรมที่ค้นหา</li>`;
    } else {
      drop.innerHTML = hits.map((c) => {
        const res = actEvaluateCard(c, m);
        const fit = actGetTimeSuitability(c, m, res);
        const col = fit.suitableNow ? '#16A34A' : '#DC2626';
        return `<li class="search-dropdown-item" role="option" data-act-pick="${c.id}">
          <span><strong>${c.emoji} ${c.title}</strong> <span style="color:var(--fg-subtle);">• ${c.catName} (${fit.winText})</span></span>
          <strong style="color:${col};font-size:12px;">${fit.label}</strong>
        </li>`;
      }).join('');
      drop.querySelectorAll('[data-act-pick]').forEach((li) => {
        li.addEventListener('click', () => {
          const picked = actBuildFlatCards().find((c) => c.id === li.dataset.actPick);
          drop.classList.add('hidden');
          if (picked) {
            ACT_STATE.catId = picked.catId;
            ACT_STATE.query = picked.title;
            ACT_STATE.expandedId = picked.id;
            input.value = picked.title;
            actRenderCategories();
            actRenderCatalog();
            document.getElementById('act-catalog-grid')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        });
      });
    }
    drop.classList.remove('hidden');
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.act-search-field')) drop?.classList.add('hidden');
  });
});
