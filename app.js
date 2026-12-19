// =====================================================================
// PM 2.5 Thailand — Multi-Layout UI (Naturalism / Swiss / Synapse)
// Full TH/EN i18n • Live Open-Meteo Sync (10 min) • 64 Districts + World
// =====================================================================

const I18N = {
  th: {
    brand: 'LomThai',
    nav_map: 'แผนที่',
    nav_rank: 'อันดับ',
    nav_chart: 'กราฟ',
    nav_world: 'ทั่วโลก',
    kicker: '64 พื้นที่ในไทย • อัปเดตทุก 10 นาที',
    hero_title_1: 'คุณภาพอากาศ',
    hero_title_2: 'PM 2.5',
    cta_map: 'ดูแผนที่',
    cta_rank: 'Top 10',
    search_ph: 'ค้นหาพื้นที่ เช่น สยาม, บางนา, ลำลูกกา, เชียงใหม่...',
    btn_search: 'ค้นหา',
    tab_map: 'แผนที่',
    tab_zones: 'โซนยอดนิยม',
    tab_world: 'ทั่วโลก',
    map_heading: 'แผนที่จุดตรวจวัด (US AQI)',
    btn_fullscreen: 'เต็มจอ',
    btn_exit_fs: 'ย่อกลับ',
    lg_good: '0–50 ดี',
    lg_mod: '51–100 ปานกลาง',
    lg_sens: '101–150 กลุ่มเสี่ยง',
    lg_unh: '151–200 แย่',
    lg_very: '201–300 รุนแรง',
    lg_haz: '301+ อันตราย',
    lbl_weather: 'อุณหภูมิ / ลม',
    rank_polluted: 'มลพิษสูงสุด Top 10',
    rank_clean: 'สะอาดที่สุด Top 10',
    accordion_title: 'ดูทั้งหมด 64 พื้นที่ทั่วไทย',
    reg_all: 'ทั้งหมด',
    reg_bkk: 'กรุงเทพฯ',
    reg_central: 'กลาง',
    reg_north: 'เหนือ',
    reg_ne: 'อีสาน',
    reg_east: 'ตะวันออก',
    reg_south: 'ใต้',
    kpi_today: 'วันนี้',
    kpi_yest: 'เมื่อวาน',
    kpi_2d: '2 วันก่อน',
    kpi_3d: '3 วันก่อน',
    chart_hourly: 'PM 2.5 ราย 2 ชั่วโมง',
    chart_region: 'ค่าเฉลี่ย 6 ภูมิภาค',
    world_heading: 'เมืองหลักต่างประเทศ',
    footer_left: '© 2026 PM 2.5 Thailand • อัปเดตทุก 10 นาที',
    aqi_good: 'ดี',
    aqi_mod: 'ปานกลาง',
    aqi_sens: 'กลุ่มเสี่ยง',
    aqi_unh: 'แย่',
    aqi_very: 'รุนแรง',
    aqi_haz: 'อันตราย',
    ds_today: 'วันนี้',
    ds_yest: 'เมื่อวาน',
    ds_3d: '3 วันก่อน',
    updated_prefix: 'อัปเดตล่าสุด',
    not_found: 'ไม่พบพื้นที่'
  },
  en: {
    brand: 'LomThai',
    nav_map: 'Map',
    nav_rank: 'Rankings',
    nav_chart: 'Charts',
    nav_world: 'World',
    kicker: '64 Thai Areas • Updates every 10 min',
    hero_title_1: 'Air Quality',
    hero_title_2: 'PM 2.5',
    cta_map: 'Open Map',
    cta_rank: 'Top 10',
    search_ph: 'Search area e.g. Siam, Bang Na, Lam Luk Ka, Chiang Mai...',
    btn_search: 'Search',
    tab_map: 'Map',
    tab_zones: 'Popular Zones',
    tab_world: 'World',
    map_heading: 'Monitoring Map (US AQI)',
    btn_fullscreen: 'Fullscreen',
    btn_exit_fs: 'Exit',
    lg_good: '0–50 Good',
    lg_mod: '51–100 Moderate',
    lg_sens: '101–150 Sensitive',
    lg_unh: '151–200 Unhealthy',
    lg_very: '201–300 Very Bad',
    lg_haz: '301+ Hazardous',
    lbl_weather: 'Temp / Wind',
    rank_polluted: 'Most Polluted Top 10',
    rank_clean: 'Cleanest Top 10',
    accordion_title: 'Browse all 64 Thai areas',
    reg_all: 'All',
    reg_bkk: 'Bangkok',
    reg_central: 'Central',
    reg_north: 'North',
    reg_ne: 'Northeast',
    reg_east: 'East',
    reg_south: 'South',
    kpi_today: 'Today',
    kpi_yest: 'Yesterday',
    kpi_2d: '2 Days Ago',
    kpi_3d: '3 Days Ago',
    chart_hourly: 'PM 2.5 (2-Hour Interval)',
    chart_region: '6-Region Average',
    world_heading: 'Major World Cities',
    footer_left: '© 2026 PM 2.5 Thailand • Synced every 10 min',
    aqi_good: 'Good',
    aqi_mod: 'Moderate',
    aqi_sens: 'Sensitive',
    aqi_unh: 'Unhealthy',
    aqi_very: 'Very Bad',
    aqi_haz: 'Hazardous',
    ds_today: 'Today',
    ds_yest: 'Yesterday',
    ds_3d: '3 Days Ago',
    updated_prefix: 'Updated',
    not_found: 'No match found'
  }
};

let currentLang = 'th';
let currentTheme = 'naturalism';

function t(key) {
  return (I18N[currentLang] && I18N[currentLang][key]) || I18N.th[key] || key;
}

function getAqiInfo(aqi) {
  if (aqi <= 50) return { label: t('aqi_good'), color: '#4ADE80' };
  if (aqi <= 100) return { label: t('aqi_mod'), color: '#FACC15' };
  if (aqi <= 150) return { label: t('aqi_sens'), color: '#FB923C' };
  if (aqi <= 200) return { label: t('aqi_unh'), color: '#F87171' };
  if (aqi <= 300) return { label: t('aqi_very'), color: '#C084FC' };
  return { label: t('aqi_haz'), color: '#E11D48' };
}

// 64 พื้นที่ทั่วประเทศไทย
const DISTRICTS = [
  // กรุงเทพฯ & ปริมณฑล (18)
  { key: 'bkk-patumwan', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'ปทุมวัน (สยาม)', enName: 'Pathum Wan (Siam)', enProv: 'Bangkok', lat: 13.7466, lng: 100.5347, pm25: 38.4, pm10: 58, o3: 112, aqi: 108, temp: 32.5, humidity: 62, wind: 9.2, popular: true },
  { key: 'bkk-bangna', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'บางนา', enName: 'Bang Na', enProv: 'Bangkok', lat: 13.6682, lng: 100.6140, pm25: 34.2, pm10: 52, o3: 108, aqi: 98, temp: 32.6, humidity: 63, wind: 10.1, popular: true },
  { key: 'bkk-bangkhen', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'บางเขน', enName: 'Bang Khen', enProv: 'Bangkok', lat: 13.8738, lng: 100.5964, pm25: 44.6, pm10: 66, o3: 120, aqi: 123, temp: 33.1, humidity: 58, wind: 7.5 },
  { key: 'bkk-laksi', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'หลักสี่', enName: 'Lak Si', enProv: 'Bangkok', lat: 13.8875, lng: 100.5789, pm25: 41.2, pm10: 61, o3: 116, aqi: 115, temp: 32.8, humidity: 60, wind: 8.0 },
  { key: 'bkk-prawet', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'ประเวศ', enName: 'Prawet', enProv: 'Bangkok', lat: 13.7168, lng: 100.6943, pm25: 35.8, pm10: 54, o3: 105, aqi: 101, temp: 32.0, humidity: 64, wind: 10.4 },
  { key: 'bkk-chatuchak', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'จตุจักร', enName: 'Chatuchak', enProv: 'Bangkok', lat: 13.8282, lng: 100.5596, pm25: 39.5, pm10: 59, o3: 114, aqi: 111, temp: 32.7, humidity: 61, wind: 8.8 },
  { key: 'bkk-ladprao', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'ลาดพร้าว', enName: 'Lat Phrao', enProv: 'Bangkok', lat: 13.8037, lng: 100.6075, pm25: 37.8, pm10: 56, o3: 110, aqi: 106, temp: 32.9, humidity: 60, wind: 8.3 },
  { key: 'bkk-sathorn', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'สาทร', enName: 'Sathon', enProv: 'Bangkok', lat: 13.7208, lng: 100.5290, pm25: 36.9, pm10: 55, o3: 107, aqi: 104, temp: 32.4, humidity: 62, wind: 9.5 },
  { key: 'bkk-thonburi', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'ธนบุรี', enName: 'Thon Buri', enProv: 'Bangkok', lat: 13.7249, lng: 100.4859, pm25: 35.1, pm10: 51, o3: 103, aqi: 99, temp: 32.3, humidity: 63, wind: 9.8 },
  { key: 'bkk-minburi', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'มีนบุรี', enName: 'Min Buri', enProv: 'Bangkok', lat: 13.8136, lng: 100.7484, pm25: 33.4, pm10: 49, o3: 102, aqi: 95, temp: 32.6, humidity: 61, wind: 9.1 },
  { key: 'ptm-lamlukka', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'ลำลูกกา', enName: 'Lam Luk Ka', enProv: 'Pathum Thani', lat: 13.9325, lng: 100.7186, pm25: 36.5, pm10: 54, o3: 114, aqi: 103, temp: 32.9, humidity: 58, wind: 8.0, popular: true },
  { key: 'ptm-khlongluang', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'คลองหลวง', enName: 'Khlong Luang', enProv: 'Pathum Thani', lat: 14.0647, lng: 100.6462, pm25: 32.2, pm10: 50, o3: 184, aqi: 113, temp: 33.0, humidity: 52, wind: 4.0, popular: true },
  { key: 'ptm-mueang', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'เมืองปทุมธานี', enName: 'Mueang Pathum Thani', enProv: 'Pathum Thani', lat: 14.0208, lng: 100.5250, pm25: 37.2, pm10: 55, o3: 118, aqi: 105, temp: 33.0, humidity: 57, wind: 7.2 },
  { key: 'ptm-khlongnueng', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'คลองหนึ่ง', enName: 'Khlong Nueng', enProv: 'Pathum Thani', lat: 14.0450, lng: 100.6175, pm25: 32.0, pm10: 48, o3: 110, aqi: 92, temp: 33.1, humidity: 58, wind: 7.4 },
  { key: 'nbi-mueang', regionKey: 'bangkok', province: 'นนทบุรี', name: 'เมืองนนทบุรี', enName: 'Mueang Nonthaburi', enProv: 'Nonthaburi', lat: 13.8591, lng: 100.5217, pm25: 38.0, pm10: 57, o3: 111, aqi: 107, temp: 32.7, humidity: 60, wind: 8.4 },
  { key: 'nbi-pakkret', regionKey: 'bangkok', province: 'นนทบุรี', name: 'ปากเกร็ด', enName: 'Pak Kret', enProv: 'Nonthaburi', lat: 13.9125, lng: 100.4981, pm25: 37.4, pm10: 55, o3: 109, aqi: 105, temp: 32.8, humidity: 59, wind: 8.1 },
  { key: 'spk-mueang', regionKey: 'bangkok', province: 'สมุทรปราการ', name: 'สมุทรปราการ', enName: 'Samut Prakan', enProv: 'Samut Prakan', lat: 13.5991, lng: 100.5998, pm25: 30.8, pm10: 46, o3: 101, aqi: 90, temp: 31.9, humidity: 66, wind: 11.4 },
  { key: 'skn-omnoi', regionKey: 'bangkok', province: 'สมุทรสาคร', name: 'อ้อมน้อย', enName: 'Om Noi', enProv: 'Samut Sakhon', lat: 13.7042, lng: 100.3119, pm25: 33.5, pm10: 51, o3: 106, aqi: 94, temp: 32.4, humidity: 63, wind: 9.5 },

  // ภาคกลาง (10)
  { key: 'aya-mueang', regionKey: 'central', province: 'อยุธยา', name: 'พระนครศรีอยุธยา', enName: 'Ayutthaya', enProv: 'Ayutthaya', lat: 14.3532, lng: 100.5684, pm25: 59.0, pm10: 82, o3: 130, aqi: 153, temp: 33.6, humidity: 52, wind: 5.4, popular: true },
  { key: 'npt-mueang', regionKey: 'central', province: 'นครปฐม', name: 'นครปฐม', enName: 'Nakhon Pathom', enProv: 'Nakhon Pathom', lat: 13.8196, lng: 100.0443, pm25: 46.2, pm10: 68, o3: 119, aqi: 127, temp: 33.2, humidity: 55, wind: 6.8 },
  { key: 'lri-thahin', regionKey: 'central', province: 'ลพบุรี', name: 'ท่าหิน', enName: 'Tha Hin', enProv: 'Lopburi', lat: 14.7995, lng: 100.6533, pm25: 43.3, pm10: 64, o3: 115, aqi: 120, temp: 34.0, humidity: 49, wind: 6.1 },
  { key: 'sri-mueang', regionKey: 'central', province: 'สระบุรี', name: 'สระบุรี', enName: 'Saraburi', enProv: 'Saraburi', lat: 14.5289, lng: 100.9101, pm25: 31.6, pm10: 49, o3: 104, aqi: 91, temp: 33.5, humidity: 51, wind: 7.9 },
  { key: 'pbi-chaam', regionKey: 'central', province: 'เพชรบุรี', name: 'ชะอำ', enName: 'Cha-am', enProv: 'Phetchaburi', lat: 12.7992, lng: 99.9669, pm25: 14.6, pm10: 25, o3: 78, aqi: 56, temp: 30.8, humidity: 70, wind: 15.2 },
  { key: 'pkn-huahin', regionKey: 'central', province: 'ประจวบคีรีขันธ์', name: 'หัวหิน', enName: 'Hua Hin', enProv: 'Prachuap Khiri Khan', lat: 12.5684, lng: 99.9577, pm25: 13.5, pm10: 23, o3: 74, aqi: 54, temp: 30.4, humidity: 71, wind: 16.0, popular: true },
  { key: 'rbr-mueang', regionKey: 'central', province: 'ราชบุรี', name: 'ราชบุรี', enName: 'Ratchaburi', enProv: 'Ratchaburi', lat: 13.5283, lng: 99.8134, pm25: 31.2, pm10: 47, o3: 99, aqi: 90, temp: 32.8, humidity: 58, wind: 8.6 },
  { key: 'kri-mueang', regionKey: 'central', province: 'กาญจนบุรี', name: 'กาญจนบุรี', enName: 'Kanchanaburi', enProv: 'Kanchanaburi', lat: 14.0228, lng: 99.5328, pm25: 28.4, pm10: 44, o3: 94, aqi: 85, temp: 33.1, humidity: 54, wind: 7.8 },
  { key: 'spb-mueang', regionKey: 'central', province: 'สุพรรณบุรี', name: 'สุพรรณบุรี', enName: 'Suphan Buri', enProv: 'Suphan Buri', lat: 14.4745, lng: 100.1177, pm25: 34.0, pm10: 51, o3: 102, aqi: 97, temp: 33.4, humidity: 53, wind: 7.1 },
  { key: 'nsn-mueang', regionKey: 'central', province: 'นครสวรรค์', name: 'นครสวรรค์', enName: 'Nakhon Sawan', enProv: 'Nakhon Sawan', lat: 15.7047, lng: 100.1372, pm25: 36.1, pm10: 54, o3: 105, aqi: 102, temp: 33.8, humidity: 50, wind: 6.5 },

  // ภาคเหนือ (12)
  { key: 'cnx-mueang', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'เมืองเชียงใหม่', enName: 'Chiang Mai', enProv: 'Chiang Mai', lat: 18.7883, lng: 98.9853, pm25: 48.2, pm10: 69, o3: 106, aqi: 132, temp: 29.4, humidity: 48, wind: 4.1, popular: true },
  { key: 'cnx-phrasing', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'พระสิงห์', enName: 'Phra Sing', enProv: 'Chiang Mai', lat: 18.7886, lng: 98.9814, pm25: 10.1, pm10: 19, o3: 68, aqi: 42, temp: 28.9, humidity: 51, wind: 5.2 },
  { key: 'cnx-sankamphaeng', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'สันกำแพง', enName: 'San Kamphaeng', enProv: 'Chiang Mai', lat: 18.7450, lng: 99.1194, pm25: 37.1, pm10: 55, o3: 98, aqi: 105, temp: 29.5, humidity: 47, wind: 4.0 },
  { key: 'cnx-maerim', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'แม่ริม', enName: 'Mae Rim', enProv: 'Chiang Mai', lat: 18.9136, lng: 98.9433, pm25: 34.5, pm10: 51, o3: 92, aqi: 98, temp: 28.8, humidity: 50, wind: 5.0 },
  { key: 'cnx-sansai', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'สันทราย', enName: 'San Sai', enProv: 'Chiang Mai', lat: 18.8511, lng: 99.0442, pm25: 36.2, pm10: 53, o3: 95, aqi: 102, temp: 29.1, humidity: 49, wind: 4.5 },
  { key: 'cnx-hangdong', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'หางดง', enName: 'Hang Dong', enProv: 'Chiang Mai', lat: 18.6869, lng: 98.9189, pm25: 41.0, pm10: 60, o3: 101, aqi: 114, temp: 29.6, humidity: 46, wind: 3.8 },
  { key: 'cri-mueang', regionKey: 'chiangmai', province: 'เชียงราย', name: 'เมืองเชียงราย', enName: 'Chiang Rai', enProv: 'Chiang Rai', lat: 19.9105, lng: 99.8406, pm25: 33.8, pm10: 50, o3: 89, aqi: 96, temp: 27.6, humidity: 52, wind: 4.9 },
  { key: 'cri-maesai', regionKey: 'chiangmai', province: 'เชียงราย', name: 'แม่สาย', enName: 'Mae Sai', enProv: 'Chiang Rai', lat: 20.4335, lng: 99.8825, pm25: 39.2, pm10: 58, o3: 94, aqi: 110, temp: 27.2, humidity: 50, wind: 4.3 },
  { key: 'pyy-wiangnuea', regionKey: 'chiangmai', province: 'ลำปาง', name: 'เวียงเหนือ', enName: 'Wiang Nuea', enProv: 'Lampang', lat: 18.2932, lng: 99.4978, pm25: 9.0, pm10: 17, o3: 64, aqi: 37, temp: 28.0, humidity: 53, wind: 6.5 },
  { key: 'mhs-maehi', regionKey: 'chiangmai', province: 'แม่ฮ่องสอน', name: 'แม่ฮี้ (ปาย)', enName: 'Mae Hi (Pai)', enProv: 'Mae Hong Son', lat: 19.3582, lng: 98.4404, pm25: 12.8, pm10: 22, o3: 70, aqi: 52, temp: 26.5, humidity: 55, wind: 6.2 },
  { key: 'utt-mueang', regionKey: 'chiangmai', province: 'อุตรดิตถ์', name: 'อุตรดิตถ์', enName: 'Uttaradit', enProv: 'Uttaradit', lat: 17.6201, lng: 100.0993, pm25: 36.7, pm10: 54, o3: 96, aqi: 104, temp: 31.0, humidity: 49, wind: 4.8 },
  { key: 'plk-mueang', regionKey: 'chiangmai', province: 'พิษณุโลก', name: 'พิษณุโลก', enName: 'Phitsanulok', enProv: 'Phitsanulok', lat: 16.8211, lng: 100.2659, pm25: 32.5, pm10: 48, o3: 91, aqi: 93, temp: 31.8, humidity: 51, wind: 5.5 },

  // ภาคอีสาน (8)
  { key: 'kkc-mueang', regionKey: 'khonkaen', province: 'ขอนแก่น', name: 'เมืองขอนแก่น', enName: 'Khon Kaen', enProv: 'Khon Kaen', lat: 16.4322, lng: 102.8236, pm25: 25.1, pm10: 38, o3: 86, aqi: 78, temp: 31.2, humidity: 52, wind: 11.5, popular: true },
  { key: 'kkc-banphai', regionKey: 'khonkaen', province: 'ขอนแก่น', name: 'บ้านไผ่', enName: 'Ban Phai', enProv: 'Khon Kaen', lat: 16.0598, lng: 102.7310, pm25: 20.4, pm10: 32, o3: 80, aqi: 68, temp: 31.5, humidity: 51, wind: 12.2 },
  { key: 'nma-mueang', regionKey: 'khonkaen', province: 'นครราชสีมา', name: 'โคราช', enName: 'Nakhon Ratchasima', enProv: 'Korat', lat: 14.9799, lng: 102.0978, pm25: 28.6, pm10: 43, o3: 92, aqi: 86, temp: 31.6, humidity: 50, wind: 10.8 },
  { key: 'nma-pakchong', regionKey: 'khonkaen', province: 'นครราชสีมา', name: 'ปากช่อง (เขาใหญ่)', enName: 'Pak Chong', enProv: 'Korat', lat: 14.7077, lng: 101.4161, pm25: 19.2, pm10: 30, o3: 79, aqi: 66, temp: 28.4, humidity: 58, wind: 11.4 },
  { key: 'udn-mueang', regionKey: 'khonkaen', province: 'อุดรธานี', name: 'อุดรธานี', enName: 'Udon Thani', enProv: 'Udon Thani', lat: 17.4138, lng: 102.7872, pm25: 24.0, pm10: 36, o3: 84, aqi: 76, temp: 30.9, humidity: 53, wind: 10.5 },
  { key: 'ubn-mueang', regionKey: 'khonkaen', province: 'อุบลราชธานี', name: 'อุบลราชธานี', enName: 'Ubon Ratchathani', enProv: 'Ubon Ratchathani', lat: 15.2287, lng: 104.8564, pm25: 22.8, pm10: 35, o3: 81, aqi: 73, temp: 31.4, humidity: 54, wind: 11.9 },
  { key: 'nki-mueang', regionKey: 'khonkaen', province: 'หนองคาย', name: 'หนองคาย', enName: 'Nong Khai', enProv: 'Nong Khai', lat: 17.8783, lng: 102.7413, pm25: 12.9, pm10: 21, o3: 72, aqi: 52, temp: 29.8, humidity: 54, wind: 11.0 },
  { key: 'brm-mueang', regionKey: 'khonkaen', province: 'บุรีรัมย์', name: 'บุรีรัมย์', enName: 'Buriram', enProv: 'Buriram', lat: 14.9930, lng: 103.1029, pm25: 23.5, pm10: 36, o3: 83, aqi: 75, temp: 31.7, humidity: 52, wind: 10.2 },

  // ภาคตะวันออก (7)
  { key: 'cbi-mueang', regionKey: 'chonburi', province: 'ชลบุรี', name: 'เมืองชลบุรี', enName: 'Chon Buri', enProv: 'Chon Buri', lat: 13.3611, lng: 100.9847, pm25: 27.8, pm10: 42, o3: 94, aqi: 84, temp: 31.8, humidity: 66, wind: 14.0 },
  { key: 'cbi-banglamung', regionKey: 'chonburi', province: 'ชลบุรี', name: 'พัทยา (บางละมุง)', enName: 'Pattaya', enProv: 'Chon Buri', lat: 12.9276, lng: 100.8771, pm25: 13.4, pm10: 24, o3: 76, aqi: 54, temp: 30.9, humidity: 68, wind: 16.5, popular: true },
  { key: 'cbi-sattahip', regionKey: 'chonburi', province: 'ชลบุรี', name: 'สัตหีบ', enName: 'Sattahip', enProv: 'Chon Buri', lat: 12.6664, lng: 100.9007, pm25: 14.0, pm10: 24, o3: 77, aqi: 55, temp: 30.6, humidity: 70, wind: 17.1 },
  { key: 'cbi-sriracha', regionKey: 'chonburi', province: 'ชลบุรี', name: 'ศรีราชา', enName: 'Si Racha', enProv: 'Chon Buri', lat: 13.1687, lng: 100.9285, pm25: 29.0, pm10: 45, o3: 96, aqi: 87, temp: 31.4, humidity: 65, wind: 13.1 },
  { key: 'ryg-mueang', regionKey: 'chonburi', province: 'ระยอง', name: 'ระยอง', enName: 'Rayong', enProv: 'Rayong', lat: 12.6814, lng: 101.2816, pm25: 26.4, pm10: 41, o3: 90, aqi: 81, temp: 31.2, humidity: 67, wind: 14.8 },
  { key: 'cti-mueang', regionKey: 'chonburi', province: 'จันทบุรี', name: 'จันทบุรี', enName: 'Chanthaburi', enProv: 'Chanthaburi', lat: 12.6114, lng: 102.1039, pm25: 18.5, pm10: 29, o3: 79, aqi: 64, temp: 30.5, humidity: 71, wind: 13.2 },
  { key: 'trt-kohchang', regionKey: 'chonburi', province: 'ตราด', name: 'เกาะช้าง', enName: 'Ko Chang', enProv: 'Trat', lat: 12.0493, lng: 102.3235, pm25: 11.2, pm10: 20, o3: 68, aqi: 46, temp: 29.9, humidity: 76, wind: 17.8 },

  // ภาคใต้ (9)
  { key: 'usm-samui', regionKey: 'phuket', province: 'สุราษฎร์ธานี', name: 'เกาะสมุย', enName: 'Koh Samui', enProv: 'Surat Thani', lat: 9.5120, lng: 100.0136, pm25: 7.9, pm10: 15, o3: 58, aqi: 33, temp: 29.5, humidity: 78, wind: 21.0, popular: true },
  { key: 'urt-mueang', regionKey: 'phuket', province: 'สุราษฎร์ธานี', name: 'สุราษฎร์ธานี', enName: 'Surat Thani', enProv: 'Surat Thani', lat: 9.1382, lng: 99.3217, pm25: 10.6, pm10: 19, o3: 64, aqi: 44, temp: 30.1, humidity: 76, wind: 16.0 },
  { key: 'kbi-mueang', regionKey: 'phuket', province: 'กระบี่', name: 'กระบี่ (อ่าวนาง)', enName: 'Krabi (Ao Nang)', enProv: 'Krabi', lat: 8.0863, lng: 98.9063, pm25: 11.8, pm10: 21, o3: 66, aqi: 49, temp: 29.8, humidity: 76, wind: 16.4 },
  { key: 'kbi-lamthap', regionKey: 'phuket', province: 'กระบี่', name: 'ลำทับ', enName: 'Lam Thap', enProv: 'Krabi', lat: 8.0715, lng: 99.2932, pm25: 12.0, pm10: 21, o3: 67, aqi: 50, temp: 29.9, humidity: 75, wind: 15.5 },
  { key: 'hkt-thalang', regionKey: 'phuket', province: 'ภูเก็ต', name: 'ถลาง', enName: 'Thalang', enProv: 'Phuket', lat: 8.0315, lng: 98.3338, pm25: 9.4, pm10: 17, o3: 61, aqi: 39, temp: 30.0, humidity: 75, wind: 18.9 },
  { key: 'hkt-mueang', regionKey: 'phuket', province: 'ภูเก็ต', name: 'เมืองภูเก็ต', enName: 'Phuket City', enProv: 'Phuket', lat: 7.8804, lng: 98.3923, pm25: 11.5, pm10: 20, o3: 65, aqi: 48, temp: 30.2, humidity: 74, wind: 18.4, popular: true },
  { key: 'hkt-kathu', regionKey: 'phuket', province: 'ภูเก็ต', name: 'ป่าตอง', enName: 'Patong', enProv: 'Phuket', lat: 7.9056, lng: 98.3322, pm25: 10.8, pm10: 19, o3: 63, aqi: 45, temp: 29.8, humidity: 76, wind: 19.8 },
  { key: 'ska-hatyai', regionKey: 'phuket', province: 'สงขลา', name: 'หาดใหญ่', enName: 'Hat Yai', enProv: 'Songkhla', lat: 7.0086, lng: 100.4747, pm25: 14.2, pm10: 24, o3: 70, aqi: 55, temp: 30.3, humidity: 74, wind: 14.2, popular: true },
  { key: 'nst-mueang', regionKey: 'phuket', province: 'นครศรีธรรมราช', name: 'นครศรีธรรมราช', enName: 'Nakhon Si Thammarat', enProv: 'Nakhon Si Thammarat', lat: 8.4304, lng: 99.9631, pm25: 12.6, pm10: 22, o3: 68, aqi: 52, temp: 30.0, humidity: 75, wind: 15.1 },
  // --- เพิ่มเติมจุดตรวจวัดความละเอียดสูง ครอบคลุม 77 จังหวัดทั่วไทย (100+ จุด) ---
  { key: 'cri-mueang-ex', regionKey: 'chiangmai', province: 'เชียงราย', name: 'เมืองเชียงราย (2)', enName: 'Chiang Rai 2', enProv: 'Chiang Rai', lat: 19.905, lng: 99.835, pm25: 35.0, pm10: 52, o3: 90, aqi: 98, temp: 28.0, humidity: 50, wind: 4.5 },
  { key: 'phr-mueang', regionKey: 'chiangmai', province: 'แพร่', name: 'เมืองแพร่', enName: 'Phrae Mueang', enProv: 'Phrae', lat: 18.1446, lng: 100.1402, pm25: 32.1, pm10: 48, o3: 88, aqi: 92, temp: 31.0, humidity: 52, wind: 5.0 },
  { key: 'nan-mueang', regionKey: 'chiangmai', province: 'น่าน', name: 'เมืองน่าน', enName: 'Nan Mueang', enProv: 'Nan', lat: 18.7756, lng: 100.7730, pm25: 28.5, pm10: 42, o3: 82, aqi: 82, temp: 29.5, humidity: 55, wind: 4.2 },
  { key: 'pyo-mueang', regionKey: 'chiangmai', province: 'พะเยา', name: 'เมืองพะเยา', enName: 'Phayao Mueang', enProv: 'Phayao', lat: 19.1673, lng: 99.9023, pm25: 33.4, pm10: 49, o3: 89, aqi: 95, temp: 28.8, humidity: 53, wind: 4.8 },
  { key: 'tak-mueang', regionKey: 'chiangmai', province: 'ตาก', name: 'เมืองตาก', enName: 'Tak Mueang', enProv: 'Tak', lat: 16.8841, lng: 99.1258, pm25: 29.8, pm10: 44, o3: 85, aqi: 86, temp: 33.2, humidity: 48, wind: 6.0 },
  { key: 'sthai-mueang', regionKey: 'chiangmai', province: 'สุโขทัย', name: 'เมืองสุโขทัย', enName: 'Sukhothai Mueang', enProv: 'Sukhothai', lat: 17.0077, lng: 99.8232, pm25: 34.2, pm10: 50, o3: 91, aqi: 98, temp: 32.5, humidity: 50, wind: 5.5 },
  { key: 'kph-mueang', regionKey: 'chiangmai', province: 'กำแพงเพชร', name: 'เมืองกำแพงเพชร', enName: 'Kamphaeng Phet', enProv: 'Kamphaeng Phet', lat: 16.4828, lng: 99.5226, pm25: 31.0, pm10: 46, o3: 87, aqi: 90, temp: 33.0, humidity: 51, wind: 5.8 },
  { key: 'plt-mueang', regionKey: 'chiangmai', province: 'พิจิตร', name: 'เมืองพิจิตร', enName: 'Phichit Mueang', enProv: 'Phichit', lat: 16.4411, lng: 100.3501, pm25: 35.5, pm10: 52, o3: 93, aqi: 101, temp: 33.4, humidity: 49, wind: 5.2 },
  { key: 'phet-mueang', regionKey: 'chiangmai', province: 'เพชรบูรณ์', name: 'เมืองเพชรบูรณ์', enName: 'Phetchabun Mueang', enProv: 'Phetchabun', lat: 16.4190, lng: 101.1593, pm25: 27.4, pm10: 40, o3: 80, aqi: 79, temp: 32.1, humidity: 54, wind: 4.6 },

  // ภาคกลางเพิ่มเติม
  { key: 'skn-mueang', regionKey: 'bangkok', province: 'สมุทรสาคร', name: 'เมืองสมุทรสาคร', enName: 'Samut Sakhon', enProv: 'Samut Sakhon', lat: 13.5475, lng: 100.2744, pm25: 39.0, pm10: 58, o3: 108, aqi: 110, temp: 32.0, humidity: 65, wind: 10.0 },
  { key: 'ssg-mueang', regionKey: 'bangkok', province: 'สมุทรสงคราม', name: 'เมืองสมุทรสงคราม', enName: 'Samut Songkhram', enProv: 'Samut Songkhram', lat: 13.4098, lng: 100.0023, pm25: 25.0, pm10: 38, o3: 85, aqi: 75, temp: 31.5, humidity: 68, wind: 11.2 },
  { key: 'nyok-mueang', regionKey: 'central', province: 'นครนายก', name: 'เมืองนครนายก', enName: 'Nakhon Nayok', enProv: 'Nakhon Nayok', lat: 14.2069, lng: 101.2131, pm25: 24.2, pm10: 36, o3: 83, aqi: 72, temp: 32.0, humidity: 58, wind: 7.0 },
  { key: 'prc-mueang', regionKey: 'central', province: 'ปราจีนบุรี', name: 'เมืองปราจีนบุรี', enName: 'Prachinburi', enProv: 'Prachinburi', lat: 14.0531, lng: 101.3712, pm25: 29.1, pm10: 43, o3: 90, aqi: 85, temp: 32.8, humidity: 56, wind: 7.5 },
  { key: 'skw-mueang', regionKey: 'central', province: 'สระแก้ว', name: 'เมืองสระแก้ว', enName: 'Sa Kaeo', enProv: 'Sa Kaeo', lat: 13.8, lng: 102.06, pm25: 26.5, pm10: 39, o3: 86, aqi: 78, temp: 33.0, humidity: 55, wind: 8.0 },
  { key: 'cco-mueang', regionKey: 'central', province: 'ฉะเชิงเทรา', name: 'เมืองฉะเชิงเทรา', enName: 'Chachoengsao', enProv: 'Chachoengsao', lat: 13.6904, lng: 101.0779, pm25: 31.0, pm10: 46, o3: 95, aqi: 90, temp: 32.5, humidity: 62, wind: 9.0 },

  // ภาคอีสานเพิ่มเติม
  { key: 'loei-mueang', regionKey: 'khonkaen', province: 'เลย', name: 'เมืองเลย', enName: 'Loei Mueang', enProv: 'Loei', lat: 17.4860, lng: 101.7223, pm25: 21.0, pm10: 32, o3: 75, aqi: 65, temp: 29.0, humidity: 60, wind: 6.0 },
  { key: 'nbl-mueang', regionKey: 'khonkaen', province: 'หนองบัวลำภู', name: 'หนองบัวลำภู', enName: 'Nong Bua Lam Phu', enProv: 'Nong Bua Lam Phu', lat: 17.2140, lng: 102.4413, pm25: 23.0, pm10: 35, o3: 78, aqi: 70, temp: 30.5, humidity: 55, wind: 8.5 },
  { key: 'bkan-mueang', regionKey: 'khonkaen', province: 'บึงกาฬ', name: 'เมืองบึงกาฬ', enName: 'Bueng Kan', enProv: 'Bueng Kan', lat: 18.3644, lng: 103.6474, pm25: 19.5, pm10: 29, o3: 72, aqi: 60, temp: 30.0, humidity: 58, wind: 9.0 },
  { key: 'snk-mueang', regionKey: 'khonkaen', province: 'สกลนคร', name: 'เมืองสกลนคร', enName: 'Sakon Nakhon', enProv: 'Sakon Nakhon', lat: 17.1664, lng: 104.1479, pm25: 20.2, pm10: 30, o3: 74, aqi: 62, temp: 30.2, humidity: 56, wind: 9.5 },
  { key: 'nmp-mueang', regionKey: 'khonkaen', province: 'นครพนม', name: 'เมืองนครพนม', enName: 'Nakhon Phanom', enProv: 'Nakhon Phanom', lat: 17.4085, lng: 104.7797, pm25: 18.0, pm10: 27, o3: 70, aqi: 56, temp: 30.4, humidity: 57, wind: 10.0 },
  { key: 'mdh-mueang', regionKey: 'khonkaen', province: 'มุกดาหาร', name: 'เมืองมุกดาหาร', enName: 'Mukdahan', enProv: 'Mukdahan', lat: 16.5453, lng: 104.7235, pm25: 21.5, pm10: 33, o3: 76, aqi: 66, temp: 31.0, humidity: 55, wind: 10.2 },
  { key: 'kal-mueang', regionKey: 'khonkaen', province: 'กาฬสินธุ์', name: 'เมืองกาฬสินธุ์', enName: 'Kalasin', enProv: 'Kalasin', lat: 16.4348, lng: 103.5073, pm25: 23.8, pm10: 36, o3: 80, aqi: 73, temp: 31.2, humidity: 53, wind: 9.8 },
  { key: 'msk-mueang', regionKey: 'khonkaen', province: 'มหาสารคาม', name: 'เมืองมหาสารคาม', enName: 'Maha Sarakham', enProv: 'Maha Sarakham', lat: 16.1833, lng: 103.3000, pm25: 24.5, pm10: 37, o3: 82, aqi: 74, temp: 31.5, humidity: 52, wind: 9.6 },
  { key: 'ret-mueang', regionKey: 'khonkaen', province: 'ร้อยเอ็ด', name: 'เมืองร้อยเอ็ด', enName: 'Roi Et', enProv: 'Roi Et', lat: 16.0538, lng: 103.6520, pm25: 25.2, pm10: 38, o3: 83, aqi: 76, temp: 31.6, humidity: 51, wind: 9.5 },
  { key: 'yst-mueang', regionKey: 'khonkaen', province: 'ยโสธร', name: 'เมืองยโสธร', enName: 'Yasothon', enProv: 'Yasothon', lat: 15.7926, lng: 104.1453, pm25: 22.0, pm10: 34, o3: 77, aqi: 68, temp: 31.8, humidity: 53, wind: 10.0 },
  { key: 'act-mueang', regionKey: 'khonkaen', province: 'อำนาจเจริญ', name: 'อำนาจเจริญ', enName: 'Amnat Charoen', enProv: 'Amnat Charoen', lat: 15.8529, lng: 104.6258, pm25: 20.8, pm10: 31, o3: 75, aqi: 64, temp: 32.0, humidity: 52, wind: 10.5 },
  { key: 'ssk-mueang', regionKey: 'khonkaen', province: 'ศรีสะเกษ', name: 'ศรีสะเกษ', enName: 'Sisaket', enProv: 'Sisaket', lat: 15.1186, lng: 104.3220, pm25: 24.0, pm10: 36, o3: 81, aqi: 73, temp: 31.7, humidity: 54, wind: 10.1 },
  { key: 'srn-mueang', regionKey: 'khonkaen', province: 'สุรินทร์', name: 'สุรินทร์', enName: 'Surin', enProv: 'Surin', lat: 14.8818, lng: 103.4936, pm25: 25.5, pm10: 39, o3: 84, aqi: 77, temp: 31.8, humidity: 53, wind: 9.9 },
  { key: 'brm-mueang-ex', regionKey: 'khonkaen', province: 'บุรีรัมย์', name: 'บุรีรัมย์ (2)', enName: 'Buriram 2', enProv: 'Buriram', lat: 14.985, lng: 103.095, pm25: 24.1, pm10: 37, o3: 82, aqi: 75, temp: 31.6, humidity: 52, wind: 10.0 },
  { key: 'cyp-mueang', regionKey: 'khonkaen', province: 'ชัยภูมิ', name: 'ชัยภูมิ', enName: 'Chaiyaphum', enProv: 'Chaiyaphum', lat: 15.8068, lng: 102.0315, pm25: 23.2, pm10: 35, o3: 79, aqi: 71, temp: 31.4, humidity: 53, wind: 9.2 },

  // ภาคใต้เพิ่มเติม
  { key: 'cmp-mueang', regionKey: 'phuket', province: 'ชุมพร', name: 'ชุมพร', enName: 'Chumphon', enProv: 'Chumphon', lat: 10.4930, lng: 99.1800, pm25: 11.0, pm10: 19, o3: 60, aqi: 42, temp: 29.8, humidity: 77, wind: 15.0 },
  { key: 'rng-mueang', regionKey: 'phuket', province: 'ระนอง', name: 'ระนอง', enName: 'Ranong', enProv: 'Ranong', lat: 9.9658, lng: 98.6348, pm25: 8.5, pm10: 15, o3: 55, aqi: 35, temp: 28.5, humidity: 82, wind: 18.0 },
  { key: 'png-mueang', regionKey: 'phuket', province: 'พังงา', name: 'พังงา', enName: 'Phang Nga', enProv: 'Phang Nga', lat: 8.4445, lng: 98.5253, pm25: 10.2, pm10: 18, o3: 62, aqi: 41, temp: 29.2, humidity: 78, wind: 16.5 },
  { key: 'ptg-mueang', regionKey: 'phuket', province: 'พัทลุง', name: 'พัทลุง', enName: 'Phatthalung', enProv: 'Phatthalung', lat: 7.6167, lng: 100.0833, pm25: 12.5, pm10: 21, o3: 65, aqi: 50, temp: 30.0, humidity: 75, wind: 13.0 },
  { key: 'trg-mueang', regionKey: 'phuket', province: 'ตรัง', name: 'ตรัง', enName: 'Trang', enProv: 'Trang', lat: 7.5563, lng: 99.6112, pm25: 11.2, pm10: 19, o3: 63, aqi: 45, temp: 29.6, humidity: 77, wind: 14.5 },
  { key: 'stn-mueang', regionKey: 'phuket', province: 'สตูล', name: 'สตูล', enName: 'Satun', enProv: 'Satun', lat: 6.6111, lng: 100.0644, pm25: 10.0, pm10: 17, o3: 59, aqi: 38, temp: 29.5, humidity: 79, wind: 15.2 },
  { key: 'ptn-mueang', regionKey: 'phuket', province: 'ปัตตานี', name: 'ปัตตานี', enName: 'Pattani', enProv: 'Pattani', lat: 6.8672, lng: 101.2503, pm25: 13.0, pm10: 22, o3: 67, aqi: 52, temp: 30.1, humidity: 76, wind: 13.8 },
  { key: 'yal-mueang', regionKey: 'phuket', province: 'ยะลา', name: 'ยะลา', enName: 'Yala', enProv: 'Yala', lat: 6.5411, lng: 101.2810, pm25: 11.8, pm10: 20, o3: 64, aqi: 47, temp: 29.8, humidity: 78, wind: 12.0 },
  { key: 'nwt-mueang', regionKey: 'phuket', province: 'นราธิวาส', name: 'นราธิวาส', enName: 'Narathiwat', enProv: 'Narathiwat', lat: 6.4255, lng: 101.8253, pm25: 12.2, pm10: 21, o3: 65, aqi: 49, temp: 29.9, humidity: 77, wind: 12.5 }
];


];

const WORLD_CITIES = [
  { key: 'world-tokyo', name: 'โตเกียว', enName: 'Tokyo', country: 'ญี่ปุ่น', enCountry: 'Japan', lat: 35.6762, lng: 139.6503, aqi: 34, pm25: 8.2 },
  { key: 'world-seoul', name: 'โซล', enName: 'Seoul', country: 'เกาหลีใต้', enCountry: 'South Korea', lat: 37.5665, lng: 126.9780, aqi: 52, pm25: 13.4 },
  { key: 'world-singapore', name: 'สิงคโปร์', enName: 'Singapore', country: 'สิงคโปร์', enCountry: 'Singapore', lat: 1.3521, lng: 103.8198, aqi: 41, pm25: 9.8 },
  { key: 'world-taipei', name: 'ไทเป', enName: 'Taipei', country: 'ไต้หวัน', enCountry: 'Taiwan', lat: 25.0330, lng: 121.5654, aqi: 48, pm25: 12.0 },
  { key: 'world-hongkong', name: 'ฮ่องกง', enName: 'Hong Kong', country: 'ฮ่องกง', enCountry: 'Hong Kong', lat: 22.3193, lng: 114.1694, aqi: 59, pm25: 16.1 },
  { key: 'world-hanoi', name: 'ฮานอย', enName: 'Hanoi', country: 'เวียดนาม', enCountry: 'Vietnam', lat: 21.0285, lng: 105.8542, aqi: 118, pm25: 42.5 },
  { key: 'world-kl', name: 'กัวลาลัมเปอร์', enName: 'Kuala Lumpur', country: 'มาเลเซีย', enCountry: 'Malaysia', lat: 3.1390, lng: 101.6869, aqi: 46, pm25: 11.2 },
  { key: 'world-london', name: 'ลอนดอน', enName: 'London', country: 'สหราชอาณาจักร', enCountry: 'UK', lat: 51.5074, lng: -0.1278, aqi: 28, pm25: 6.7 }
];

const HOUR_LABELS = ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'];

let hourlyChartInstance = null;
let regionChartInstance = null;
let cityMap = null;
const districtMarkers = {};
let activeRegionFilter = 'all';
let selectedDistrictKey = 'bkk-patumwan';
let lastUpdatedTime = '--:--';

function dName(d) { return currentLang === 'en' ? d.enName : d.name; }
function dProv(d) { return currentLang === 'en' ? d.enProv : d.province; }
function buildFallbackSeries(basePm) { return HOUR_LABELS.map((_, i) => Number((basePm + Math.sin(i / 2.2) * 3.1).toFixed(1))); }

function chartTextColor() { return currentTheme === 'swiss' ? '#111111' : '#E7E5E4'; }
function chartGridColor() { return currentTheme === 'swiss' ? 'rgba(17,17,17,0.08)' : 'rgba(255,255,255,0.08)'; }
function chartAccentColor() { return currentTheme === 'swiss' ? '#111111' : (currentTheme === 'synapse' ? '#8B5CF6' : '#D4F268'); }

function initCharts() {
  const hourlyCtx = document.getElementById('hourlyChart');
  const regionCtx = document.getElementById('regionChart');
  if (!hourlyCtx || !regionCtx || typeof Chart === 'undefined') return;

  hourlyChartInstance = new Chart(hourlyCtx, {
    type: 'line',
    data: {
      labels: HOUR_LABELS,
      datasets: [
        { label: t('ds_today'), data: buildFallbackSeries(38.4), borderColor: chartAccentColor(), backgroundColor: 'rgba(212,242,104,0.14)', borderWidth: 2.5, fill: true, tension: 0.3, pointRadius: 2.5 },
        { label: t('ds_yest'), data: buildFallbackSeries(35.7), borderColor: '#94A3B8', backgroundColor: 'transparent', borderWidth: 1.8, tension: 0.3, pointRadius: 0 },
        { label: t('ds_3d'), data: buildFallbackSeries(41.2), borderColor: 'rgba(148,163,184,0.45)', borderDash: [5, 4], backgroundColor: 'transparent', borderWidth: 1.5, tension: 0.3, pointRadius: 0 }
      ]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: chartTextColor(), font: { size: 12 } } } },
      scales: {
        x: { grid: { color: chartGridColor() }, ticks: { color: '#888888', font: { size: 11 } } },
        y: { beginAtZero: true, grid: { color: chartGridColor() }, ticks: { color: '#888888', font: { size: 11 } } }
      }
    }
  });

  regionChartInstance = new Chart(regionCtx, {
    type: 'bar',
    data: {
      labels: [t('reg_north'), t('reg_central'), t('reg_bkk'), t('reg_east'), t('reg_ne'), t('reg_south')],
      datasets: [{ label: 'PM 2.5 (µg/m³)', data: [33, 39, 37, 21, 19, 10], backgroundColor: '#D4F268', borderRadius: 8 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: chartTextColor(), font: { size: 12 } } },
        y: { beginAtZero: true, grid: { color: chartGridColor() }, ticks: { color: '#888888', font: { size: 11 } } }
      }
    }
  });
}

function updateChartThemeAndLang() {
  if (hourlyChartInstance) {
    hourlyChartInstance.data.datasets[0].label = t('ds_today');
    hourlyChartInstance.data.datasets[1].label = t('ds_yest');
    hourlyChartInstance.data.datasets[2].label = t('ds_3d');
    hourlyChartInstance.data.datasets[0].borderColor = chartAccentColor();
    hourlyChartInstance.options.plugins.legend.labels.color = chartTextColor();
    hourlyChartInstance.options.scales.x.grid.color = chartGridColor();
    hourlyChartInstance.options.scales.y.grid.color = chartGridColor();
    hourlyChartInstance.update();
  }
  if (regionChartInstance) {
    regionChartInstance.data.labels = [t('reg_north'), t('reg_central'), t('reg_bkk'), t('reg_east'), t('reg_ne'), t('reg_south')];
    const groups = ['chiangmai', 'central', 'bangkok', 'chonburi', 'khonkaen', 'phuket'];
    const avgs = groups.map((rk) => {
      const items = DISTRICTS.filter((d) => d.regionKey === rk);
      return items.length ? Number((items.reduce((a, b) => a + b.pm25, 0) / items.length).toFixed(1)) : 0;
    });
    regionChartInstance.data.datasets[0].data = avgs;
    regionChartInstance.data.datasets[0].backgroundColor = avgs.map((v) => getAqiInfo(Math.round(v * 2.7)).color);
    regionChartInstance.options.scales.x.ticks.color = chartTextColor();
    regionChartInstance.options.scales.y.grid.color = chartGridColor();
    regionChartInstance.update();
  }
}

function initCityMap() {
  const mapEl = document.getElementById('pm25-map');
  if (!mapEl || typeof L === 'undefined' || cityMap) return;

  cityMap = L.map('pm25-map', {
    center: [13.7563, 100.5347],
    zoom: 6,
    zoomControl: false,
    scrollWheelZoom: true,
    keyboard: true
  });
  L.control.zoom({ position: 'bottomright' }).addTo(cityMap);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; OpenStreetMap',
    maxZoom: 18
  }).addTo(cityMap);

  renderMapMarkers();
}

function renderMapMarkers() {
  if (!cityMap) return;
  DISTRICTS.forEach((d) => {
    const info = getAqiInfo(d.aqi);
    const pinIcon = L.divIcon({
      className: 'aqi-pin-wrap',
      html: `<div class="aqi-pin-marker" style="background:${info.color};">${d.aqi}</div>`,
      iconSize: [30, 30], iconAnchor: [15, 15]
    });
    const popupHtml = `
      <div style="font-family:var(--font-body);min-width:165px;">
        <strong style="font-size:14px;color:#D4F268;">${dName(d)}</strong><br/>
        <span style="font-size:16px;font-weight:700;">${d.aqi} AQI</span>
        <span style="font-size:12px;color:#CBD5E1;"> • ${d.pm25.toFixed(1)} µg/m³</span><br/>
        <span style="font-size:12px;color:${info.color};">${info.label}</span>
      </div>`;
    if (districtMarkers[d.key]) {
      districtMarkers[d.key].setIcon(pinIcon);
      districtMarkers[d.key].setPopupContent(popupHtml);
    } else {
      const marker = L.marker([d.lat, d.lng], { icon: pinIcon }).addTo(cityMap);
      marker.bindPopup(popupHtml);
      marker.on('click', () => selectDistrict(d.key));
      districtMarkers[d.key] = marker;
    }
  });
}

function renderQuickZones() {
  const quickBar = document.getElementById('quick-zones-bar');
  const zoneCards = document.getElementById('popular-zone-cards');
  const popular = DISTRICTS.filter((d) => d.popular);

  if (quickBar) {
    quickBar.innerHTML = popular.map((d) => {
      const info = getAqiInfo(d.aqi);
      return `<button type="button" class="quick-zone-btn" data-quick-key="${d.key}">${dName(d)} <strong style="color:${info.color};">${d.aqi}</strong></button>`;
    }).join('');
    quickBar.querySelectorAll('[data-quick-key]').forEach((btn) => {
      btn.addEventListener('click', () => selectDistrict(btn.dataset.quickKey, true, 12));
    });
  }
  if (zoneCards) {
    zoneCards.innerHTML = popular.map((d) => {
      const info = getAqiInfo(d.aqi);
      return `<button type="button" class="zone-zoom-card" data-zone-key="${d.key}">
        <div><div class="zone-zoom-title">${dName(d)}</div><div class="world-country">${dProv(d)}</div></div>
        <span class="zone-zoom-tag" style="background:${info.color};">${d.aqi}</span>
      </button>`;
    }).join('');
    zoneCards.querySelectorAll('[data-zone-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        switchFolderTab('map');
        selectDistrict(btn.dataset.zoneKey, true, 13);
      });
    });
  }
}

function renderRankings() {
  const pollutedEl = document.getElementById('ranking-polluted');
  const cleanestEl = document.getElementById('ranking-cleanest');
  if (!pollutedEl || !cleanestEl) return;

  const makeRow = (d, idx) => {
    const info = getAqiInfo(d.aqi);
    return `<button type="button" class="ranking-row" data-rank-key="${d.key}" role="listitem">
      <span class="ranking-row-left">
        <span class="ranking-num">${idx + 1}</span>
        <span class="ranking-city">${dName(d)}<span class="ranking-prov">${dProv(d)}</span></span>
      </span>
      <span class="ranking-aqi-badge" style="background:${info.color};">${d.aqi}</span>
    </button>`;
  };

  pollutedEl.innerHTML = [...DISTRICTS].sort((a, b) => b.aqi - a.aqi).slice(0, 10).map(makeRow).join('');
  cleanestEl.innerHTML = [...DISTRICTS].sort((a, b) => a.aqi - b.aqi).slice(0, 10).map(makeRow).join('');
  document.querySelectorAll('[data-rank-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchFolderTab('map');
      selectDistrict(btn.dataset.rankKey, true, 12);
      document.getElementById('map-section')?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}

function renderWorldCities() {
  const html = WORLD_CITIES.map((c) => {
    const info = getAqiInfo(c.aqi);
    return `<article class="world-card" role="listitem">
      <div><div class="world-city">${currentLang === 'en' ? c.enName : c.name}</div><div class="world-country">${currentLang === 'en' ? c.enCountry : c.country} • ${c.pm25.toFixed(1)} µg/m³</div></div>
      <span class="world-aqi-pill" style="background:${info.color};">${c.aqi}</span>
    </article>`;
  }).join('');
  const mainEl = document.getElementById('world-grid');
  const tabEl = document.getElementById('world-grid-tab');
  if (mainEl) mainEl.innerHTML = html;
  if (tabEl) tabEl.innerHTML = html;
}

function renderDistrictGrid() {
  const container = document.getElementById('district-grid');
  if (!container) return;
  const filtered = activeRegionFilter === 'all' ? DISTRICTS : DISTRICTS.filter((d) => d.regionKey === activeRegionFilter);
  container.innerHTML = filtered.map((d) => {
    const info = getAqiInfo(d.aqi);
    return `<button type="button" class="district-chip-card ${d.key === selectedDistrictKey ? 'active' : ''}" data-district-key="${d.key}" role="listitem">
      <span>${dName(d)}</span>
      <strong style="color:${info.color};">${d.aqi}</strong>
    </button>`;
  }).join('');
  container.querySelectorAll('[data-district-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchFolderTab('map');
      selectDistrict(btn.dataset.districtKey, true, 12);
      document.getElementById('map-section')?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}

function selectDistrict(districtKey, shouldZoom = true, zoomLevel = 11) {
  const d = DISTRICTS.find((item) => item.key === districtKey);
  if (!d) return;
  selectedDistrictKey = districtKey;
  const info = getAqiInfo(d.aqi);

  document.getElementById('hero-pm-place').textContent = dName(d);
  document.getElementById('hero-aqi-val').textContent = String(d.aqi);
  document.getElementById('hero-pm-val').textContent = `${d.pm25.toFixed(1)} µg/m³`;
  document.getElementById('hero-pollutant').textContent = `O₃: ${d.o3 ?? '--'} µg/m³`;
  document.getElementById('hero-coords').textContent = `${d.lat.toFixed(4)}° N, ${d.lng.toFixed(4)}° E`;
  const heroBadge = document.getElementById('hero-sticky-badge');
  heroBadge.textContent = info.label;
  heroBadge.style.background = info.color;
  heroBadge.style.color = '#0F141B';

  document.getElementById('detail-district-name').textContent = dName(d);
  document.getElementById('detail-province-name').textContent = dProv(d);
  const statusPill = document.getElementById('detail-status-pill');
  statusPill.textContent = info.label;
  statusPill.style.background = info.color;
  document.getElementById('detail-aqi').textContent = String(d.aqi);
  document.getElementById('detail-pm25').textContent = `${d.pm25.toFixed(1)} µg/m³`;
  document.getElementById('detail-gases').textContent = `${d.o3 ?? '--'} / ${d.pm10 ?? '--'}`;
  document.getElementById('detail-weather').textContent = `${d.temp}°C / ${d.wind} km/h`;
  document.getElementById('detail-updated').textContent = `${t('updated_prefix')}: ${lastUpdatedTime}`;
  document.getElementById('map-active-badge').textContent = `${dName(d)} (${d.aqi})`;

  document.getElementById('kpi-today').textContent = d.pm25.toFixed(1);
  document.getElementById('kpi-yesterday').textContent = (d.yesterdayAvg ?? d.pm25 * 0.93).toFixed(1);
  document.getElementById('kpi-2days').textContent = (d.twoDaysAgoAvg ?? d.pm25 * 0.88).toFixed(1);
  document.getElementById('kpi-3days').textContent = (d.threeDaysAgoAvg ?? d.pm25 * 1.05).toFixed(1);

  if (hourlyChartInstance) {
    hourlyChartInstance.data.datasets[0].data = d.hourlyToday || buildFallbackSeries(d.pm25);
    hourlyChartInstance.data.datasets[1].data = d.hourlyYesterday || buildFallbackSeries(d.pm25 * 0.93);
    hourlyChartInstance.data.datasets[2].data = d.hourly3DaysAgo || buildFallbackSeries(d.pm25 * 1.05);
    hourlyChartInstance.update();
  }

  renderDistrictGrid();
  if (cityMap && districtMarkers[d.key] && shouldZoom) {
    cityMap.setView([d.lat, d.lng], zoomLevel, { animate: true });
    districtMarkers[d.key].openPopup();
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
  if (folderName === 'map' && cityMap) setTimeout(() => cityMap.invalidateSize(), 120);
}

function applyTheme(theme) {
  currentTheme = theme;
  document.body.setAttribute('data-theme', theme);
  localStorage.setItem('pm25_theme', theme);
  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.setTheme === theme);
  });
  updateChartThemeAndLang();
}

function applyLanguage(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;
  localStorage.setItem('pm25_lang', lang);
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (I18N[lang][key]) el.textContent = I18N[lang][key];
  });
  const input = document.getElementById('area-search');
  if (input) input.placeholder = t('search_ph');
  const langBtn = document.getElementById('lang-toggle-btn');
  if (langBtn) langBtn.textContent = lang.toUpperCase();

  renderMapMarkers();
  renderQuickZones();
  renderRankings();
  renderWorldCities();
  updateChartThemeAndLang();
  selectDistrict(selectedDistrictKey, false);
}

function updateAutocomplete(query) {
  const dropdown = document.getElementById('search-dropdown');
  const q = query.trim().toLowerCase();
  if (!q) { dropdown.classList.add('hidden'); return; }
  const matches = DISTRICTS.filter((d) =>
    d.name.toLowerCase().includes(q) || d.enName.toLowerCase().includes(q) ||
    d.province.toLowerCase().includes(q) || d.enProv.toLowerCase().includes(q)
  ).slice(0, 8);

  if (!matches.length) {
    dropdown.innerHTML = `<li class="search-dropdown-item">${t('not_found')}</li>`;
  } else {
    dropdown.innerHTML = matches.map((d) => {
      const info = getAqiInfo(d.aqi);
      return `<li class="search-dropdown-item" data-ac-key="${d.key}">
        <span><strong>${dName(d)}</strong> <span style="color:var(--fg-subtle);">• ${dProv(d)}</span></span>
        <strong style="color:${info.color};">${d.aqi}</strong>
      </li>`;
    }).join('');
    dropdown.querySelectorAll('[data-ac-key]').forEach((li) => {
      li.addEventListener('click', () => {
        const chosen = DISTRICTS.find((x) => x.key === li.dataset.acKey);
        if (chosen) document.getElementById('area-search').value = dName(chosen);
        dropdown.classList.add('hidden');
        switchFolderTab('map');
        selectDistrict(li.dataset.acKey, true, 12);
      });
    });
  }
  dropdown.classList.remove('hidden');
}

async function fetchBatch(items, includeHourly = true) {
  const lats = items.map((d) => d.lat).join(',');
  const lngs = items.map((d) => d.lng).join(',');
  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm2_5,pm10,ozone,us_aqi${includeHourly ? '&hourly=pm2_5&past_days=3&forecast_days=1' : ''}&timezone=Asia%2FBangkok`;
  const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=Asia%2FBangkok`;
  const [aqRes, wxRes] = await Promise.all([fetch(aqUrl), fetch(wxUrl)]);
  if (!aqRes.ok) throw new Error('API error');
  const aqArr = [].concat(await aqRes.json());
  const wxArr = wxRes.ok ? [].concat(await wxRes.json()) : [];
  items.forEach((d, i) => {
    const aq = aqArr[i], wx = wxArr[i];
    if (aq?.current) {
      if (aq.current.pm2_5 != null) d.pm25 = Number(aq.current.pm2_5.toFixed(1));
      if (aq.current.pm10 != null) d.pm10 = Math.round(aq.current.pm10);
      if (aq.current.ozone != null) d.o3 = Math.round(aq.current.ozone);
      if (aq.current.us_aqi != null) d.aqi = Math.round(aq.current.us_aqi);
    }
    if (includeHourly && aq?.hourly?.pm2_5?.length >= 96) {
      const vals = aq.hourly.pm2_5;
      const sample = (s) => HOUR_LABELS.map((_, j) => Number((vals[s + j * 2] ?? d.pm25).toFixed(1)));
      const avg = (s) => { const sl = vals.slice(s, s + 24).filter((v) => v != null); return sl.length ? Number((sl.reduce((a, b) => a + b, 0) / sl.length).toFixed(1)) : d.pm25; };
      d.hourly3DaysAgo = sample(0); d.hourlyYesterday = sample(48); d.hourlyToday = sample(72);
      d.threeDaysAgoAvg = avg(0); d.twoDaysAgoAvg = avg(24); d.yesterdayAvg = avg(48);
    }
    if (wx?.current) {
      if (wx.current.temperature_2m != null) d.temp = Number(wx.current.temperature_2m.toFixed(1));
      if (wx.current.relative_humidity_2m != null) d.humidity = Math.round(wx.current.relative_humidity_2m);
      if (wx.current.wind_speed_10m != null) d.wind = Number(wx.current.wind_speed_10m.toFixed(1));
    }
  });
}

async function syncRealTimeAirQuality() {
  try {
    const chunkSize = 30;
    const batches = [];
    for (let i = 0; i < DISTRICTS.length; i += chunkSize) {
      batches.push(fetchBatch(DISTRICTS.slice(i, i + chunkSize), true));
    }
    batches.push(fetchBatch(WORLD_CITIES, false));
    await Promise.all(batches);
    lastUpdatedTime = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    const pill = document.getElementById('live-sync-pill');
    if (pill) pill.textContent = `LIVE ${lastUpdatedTime}`;
    renderMapMarkers(); renderQuickZones(); renderRankings(); renderWorldCities(); updateChartThemeAndLang();
    selectDistrict(selectedDistrictKey, false);
  } catch { /* fallback data remains visible */ }
}

// หมุนเวียนการ์ดจุดตรวจหน้าแรกทุก 6 วินาที (เหมือน news ticker โดยไม่เปลี่ยนตำแหน่งแผนที่)
let heroTickerIdx = 0;
function startHeroTicker() {
  const inner = document.querySelector('.hero-focus-inner');
  if (!inner) return;
  const cycleList = DISTRICTS.filter((d) => d.popular);
  if (!cycleList.length) return;

  setInterval(() => {
    heroTickerIdx = (heroTickerIdx + 1) % cycleList.length;
    const d = cycleList[heroTickerIdx];
    const info = getAqiInfo(d.aqi);
    inner.classList.add('is-fading');
    setTimeout(() => {
      document.getElementById('hero-pm-place').textContent = dName(d);
      document.getElementById('hero-aqi-val').textContent = String(d.aqi);
      document.getElementById('hero-pm-val').textContent = `${d.pm25.toFixed(1)} µg/m³`;
      document.getElementById('hero-pollutant').textContent = `O₃: ${d.o3 ?? '--'} µg/m³`;
      document.getElementById('hero-coords').textContent = `${d.lat.toFixed(4)}° N, ${d.lng.toFixed(4)}° E`;
      const badge = document.getElementById('hero-sticky-badge');
      badge.textContent = info.label;
      badge.style.background = info.color;
      badge.style.color = '#0F141B';
      inner.classList.remove('is-fading');
    }, 280);
  }, 6000);
}

// พื้นหลัง Particle อ่อน ๆ ที่ขยับตามเมาส์แบบนุ่มนวล (ไม่รบกวนสายตา)
function initSubtleParticles() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = document.getElementById('bg-particles');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let w = canvas.width = window.innerWidth;
  let h = canvas.height = window.innerHeight;
  const mouse = { x: w / 2, y: h / 2, active: false };

  const count = 26;
  const particles = Array.from({ length: count }, () => ({
    x: Math.random() * w,
    y: Math.random() * h,
    vx: (Math.random() - 0.5) * 0.25,
    vy: (Math.random() - 0.5) * 0.25,
    r: 1.5 + Math.random() * 2.2
  }));

  window.addEventListener('resize', () => {
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
  });
  window.addEventListener('mousemove', (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
  }, { passive: true });
  window.addEventListener('mouseleave', () => { mouse.active = false; });

  function draw() {
    ctx.clearRect(0, 0, w, h);
    const dotColor = currentTheme === 'swiss'
      ? 'rgba(17, 17, 17, 0.22)'
      : currentTheme === 'synapse'
        ? 'rgba(139, 92, 246, 0.42)'
        : 'rgba(212, 242, 104, 0.32)';

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (mouse.active) {
        const dx = mouse.x - p.x;
        const dy = mouse.y - p.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 140 && dist > 1) {
          p.x -= (dx / dist) * 0.45;
          p.y -= (dy / dist) * 0.45;
        }
      }
      if (p.x < 0) p.x = w;
      if (p.x > w) p.x = 0;
      if (p.y < 0) p.y = h;
      if (p.y > h) p.y = 0;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = dotColor;
      ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  draw();
}

document.addEventListener('DOMContentLoaded', () => {
  initCharts();
  initCityMap();
  initSubtleParticles();
  startHeroTicker();
  applyTheme(localStorage.getItem('pm25_theme') || 'naturalism');
  applyLanguage(localStorage.getItem('pm25_lang') || 'th');
  syncRealTimeAirQuality();
  setInterval(syncRealTimeAirQuality, 10 * 60 * 1000);

  document.querySelectorAll('[data-set-theme]').forEach((btn) => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.setTheme));
  });
  document.getElementById('lang-toggle-btn')?.addEventListener('click', () => {
    applyLanguage(currentLang === 'th' ? 'en' : 'th');
  });
  document.querySelectorAll('.folder-tab').forEach((tab) => {
    tab.addEventListener('click', () => switchFolderTab(tab.dataset.folder));
  });
  document.querySelectorAll('.region-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeRegionFilter = btn.dataset.region;
      document.querySelectorAll('.region-pill').forEach((b) => b.classList.toggle('active', b === btn));
      renderDistrictGrid();
    });
  });

  const searchInput = document.getElementById('area-search');
  searchInput?.addEventListener('input', (e) => updateAutocomplete(e.target.value));
  searchInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = e.target.value.trim().toLowerCase();
      const match = DISTRICTS.find((d) => d.name.toLowerCase().includes(q) || d.enName.toLowerCase().includes(q) || d.province.toLowerCase().includes(q));
      if (match) { document.getElementById('search-dropdown').classList.add('hidden'); switchFolderTab('map'); selectDistrict(match.key, true, 12); }
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-field')) document.getElementById('search-dropdown')?.classList.add('hidden');
  });

  const fsBtn = document.getElementById('map-fullscreen-btn');
  const mapFrame = document.getElementById('map-frame-box');
  const fsText = document.getElementById('fullscreen-btn-text');
  fsBtn?.addEventListener('click', () => {
    const isFs = mapFrame.classList.toggle('is-fullscreen');
    fsBtn.setAttribute('aria-pressed', String(isFs));
    if (fsText) fsText.textContent = isFs ? t('btn_exit_fs') : t('btn_fullscreen');
    if (cityMap) setTimeout(() => cityMap.invalidateSize(), 150);
  });

  document.getElementById('mobile-menu-btn')?.addEventListener('click', () => {
    const nav = document.getElementById('mobile-nav');
    nav.classList.toggle('hidden');
  });
});
