// เกณฑ์ US AQI 6 ระดับ (สากล / IQAir) + ข้อความไทยชัดเจน
function getAqiInfo(aqi) {
  if (aqi <= 50) return { label: 'ดี', color: '#4ADE80' };
  if (aqi <= 100) return { label: 'ปานกลาง', color: '#FACC15' };
  if (aqi <= 150) return { label: 'มีผลกระทบต่อกลุ่มเสี่ยง', color: '#FB923C' };
  if (aqi <= 200) return { label: 'มีผลกระทบต่อทุกคน', color: '#F87171' };
  if (aqi <= 300) return { label: 'มีผลกระทบรุนแรง', color: '#C084FC' };
  return { label: 'อันตราย', color: '#E11D48' };
}

// 64 พื้นที่ทั่วประเทศไทย (ครอบคลุมเขตชุมชนหนาแน่น เมืองหลัก และแหล่งท่องเที่ยว)
const DISTRICTS = [
  // กรุงเทพฯ & ปริมณฑล (18)
  { key: 'bkk-patumwan', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตปทุมวัน (สยาม)', lat: 13.7466, lng: 100.5347, pm25: 38.4, pm10: 58, o3: 112, aqi: 108, temp: 32.5, humidity: 62, wind: 9.2, note: 'ใจกลางเมือง การจราจรหนาแน่น', popular: true },
  { key: 'bkk-bangna', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตบางนา', lat: 13.6682, lng: 100.6140, pm25: 34.2, pm10: 52, o3: 108, aqi: 98, temp: 32.6, humidity: 63, wind: 10.1, note: 'โซนที่อยู่อาศัยหนาแน่นฝั่งตะวันออก', popular: true },
  { key: 'bkk-bangkhen', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตบางเขน', lat: 13.8738, lng: 100.5964, pm25: 44.6, pm10: 66, o3: 120, aqi: 123, temp: 33.1, humidity: 58, wind: 7.5, note: 'โซนกรุงเทพเหนือ ลมนิ่งช่วงเช้า' },
  { key: 'bkk-laksi', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตหลักสี่', lat: 13.8875, lng: 100.5789, pm25: 41.2, pm10: 61, o3: 116, aqi: 115, temp: 32.8, humidity: 60, wind: 8.0, note: 'ใกล้แนวถนนวิภาวดีรังสิต' },
  { key: 'bkk-prawet', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตประเวศ', lat: 13.7168, lng: 100.6943, pm25: 35.8, pm10: 54, o3: 105, aqi: 101, temp: 32.0, humidity: 64, wind: 10.4, note: 'พื้นที่ชานเมืองฝั่งตะวันออก' },
  { key: 'bkk-chatuchak', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตจตุจักร', lat: 13.8282, lng: 100.5596, pm25: 39.5, pm10: 59, o3: 114, aqi: 111, temp: 32.7, humidity: 61, wind: 8.8, note: 'ใกล้สวนสาธารณะและสถานีขนส่ง' },
  { key: 'bkk-ladprao', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตลาดพร้าว', lat: 13.8037, lng: 100.6075, pm25: 37.8, pm10: 56, o3: 110, aqi: 106, temp: 32.9, humidity: 60, wind: 8.3, note: 'ย่านที่พักอาศัยหนาแน่น' },
  { key: 'bkk-sathorn', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตสาทร', lat: 13.7208, lng: 100.5290, pm25: 36.9, pm10: 55, o3: 107, aqi: 104, temp: 32.4, humidity: 62, wind: 9.5, note: 'ย่านธุรกิจใจกลางกรุงเทพฯ' },
  { key: 'bkk-thonburi', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตธนบุรี', lat: 13.7249, lng: 100.4859, pm25: 35.1, pm10: 51, o3: 103, aqi: 99, temp: 32.3, humidity: 63, wind: 9.8, note: 'ฝั่งธนบุรีริมแม่น้ำเจ้าพระยา' },
  { key: 'bkk-minburi', regionKey: 'bangkok', province: 'กรุงเทพมหานคร', name: 'เขตมีนบุรี', lat: 13.8136, lng: 100.7484, pm25: 33.4, pm10: 49, o3: 102, aqi: 95, temp: 32.6, humidity: 61, wind: 9.1, note: 'โซนชานเมืองกรุงเทพตะวันออก' },
  { key: 'ptm-lamlukka', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'ลำลูกกา', lat: 13.9325, lng: 100.7186, pm25: 36.5, pm10: 54, o3: 114, aqi: 103, temp: 32.9, humidity: 58, wind: 8.0, note: 'ชุมชนที่อยู่อาศัยหนาแน่นตอนเหนือ', popular: true },
  { key: 'ptm-khlongluang', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'คลองหลวง', lat: 14.0647, lng: 100.6462, pm25: 32.2, pm10: 50, o3: 184, aqi: 113, temp: 33.0, humidity: 52, wind: 4.0, note: 'โซนรังสิต-คลองหลวง', popular: true },
  { key: 'ptm-mueang', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'เมืองปทุมธานี', lat: 14.0208, lng: 100.5250, pm25: 37.2, pm10: 55, o3: 118, aqi: 105, temp: 33.0, humidity: 57, wind: 7.2, note: 'ปริมณฑลตอนเหนือ' },
  { key: 'ptm-khlongnueng', regionKey: 'bangkok', province: 'ปทุมธานี', name: 'คลองหนึ่ง', lat: 14.0450, lng: 100.6175, pm25: 32.0, pm10: 48, o3: 110, aqi: 92, temp: 33.1, humidity: 58, wind: 7.4, note: 'พื้นที่ชุมชนและมหาวิทยาลัย' },
  { key: 'nbi-mueang', regionKey: 'bangkok', province: 'นนทบุรี', name: 'เมืองนนทบุรี', lat: 13.8591, lng: 100.5217, pm25: 38.0, pm10: 57, o3: 111, aqi: 107, temp: 32.7, humidity: 60, wind: 8.4, note: 'ย่านรัตนาธิเบศร์-งามวงศ์วาน' },
  { key: 'nbi-pakkret', regionKey: 'bangkok', province: 'นนทบุรี', name: 'ปากเกร็ด', lat: 13.9125, lng: 100.4981, pm25: 37.4, pm10: 55, o3: 109, aqi: 105, temp: 32.8, humidity: 59, wind: 8.1, note: 'แจ้งวัฒนะ-เมืองทองธานี' },
  { key: 'spk-mueang', regionKey: 'bangkok', province: 'สมุทรปราการ', name: 'เมืองสมุทรปราการ', lat: 13.5991, lng: 100.5998, pm25: 30.8, pm10: 46, o3: 101, aqi: 90, temp: 31.9, humidity: 66, wind: 11.4, note: 'ใกล้ปากน้ำ ลมทะเลพัดผ่าน' },
  { key: 'skn-omnoi', regionKey: 'bangkok', province: 'สมุทรสาคร', name: 'อ้อมน้อย', lat: 13.7042, lng: 100.3119, pm25: 33.5, pm10: 51, o3: 106, aqi: 94, temp: 32.4, humidity: 63, wind: 9.5, note: 'เขตอุตสาหกรรมและถนนเพชรเกษม' },

  // ภาคกลาง (10)
  { key: 'aya-mueang', regionKey: 'central', province: 'พระนครศรีอยุธยา', name: 'เทศบาลนครพระนครศรีอยุธยา', lat: 14.3532, lng: 100.5684, pm25: 59.0, pm10: 82, o3: 130, aqi: 153, temp: 33.6, humidity: 52, wind: 5.4, note: 'พื้นที่ราบลุ่มภาคกลางตอนล่าง', popular: true },
  { key: 'npt-mueang', regionKey: 'central', province: 'นครปฐม', name: 'เมืองนครปฐม', lat: 13.8196, lng: 100.0443, pm25: 46.2, pm10: 68, o3: 119, aqi: 127, temp: 33.2, humidity: 55, wind: 6.8, note: 'พื้นที่เกษตรและชุมชนภาคกลาง' },
  { key: 'lri-thahin', regionKey: 'central', province: 'ลพบุรี', name: 'ท่าหิน', lat: 14.7995, lng: 100.6533, pm25: 43.3, pm10: 64, o3: 115, aqi: 120, temp: 34.0, humidity: 49, wind: 6.1, note: 'ตัวเมืองลพบุรี' },
  { key: 'sri-mueang', regionKey: 'central', province: 'สระบุรี', name: 'เมืองสระบุรี', lat: 14.5289, lng: 100.9101, pm25: 31.6, pm10: 49, o3: 104, aqi: 91, temp: 33.5, humidity: 51, wind: 7.9, note: 'แนวรอยต่อภาคกลาง-อีสาน' },
  { key: 'pbi-chaam', regionKey: 'central', province: 'เพชรบุรี', name: 'ชะอำ', lat: 12.7992, lng: 99.9669, pm25: 14.6, pm10: 25, o3: 78, aqi: 56, temp: 30.8, humidity: 70, wind: 15.2, note: 'ชายฝั่งอ่าวไทย ลมทะเลพัดผ่าน' },
  { key: 'pkn-huahin', regionKey: 'central', province: 'ประจวบคีรีขันธ์', name: 'หัวหิน', lat: 12.5684, lng: 99.9577, pm25: 13.5, pm10: 23, o3: 74, aqi: 54, temp: 30.4, humidity: 71, wind: 16.0, note: 'เมืองท่องเที่ยวชายทะเล', popular: true },
  { key: 'rbr-mueang', regionKey: 'central', province: 'ราชบุรี', name: 'เมืองราชบุรี', lat: 13.5283, lng: 99.8134, pm25: 31.2, pm10: 47, o3: 99, aqi: 90, temp: 32.8, humidity: 58, wind: 8.6, note: 'ลุ่มน้ำแม่กลอง' },
  { key: 'kri-mueang', regionKey: 'central', province: 'กาญจนบุรี', name: 'เมืองกาญจนบุรี', lat: 14.0228, lng: 99.5328, pm25: 28.4, pm10: 44, o3: 94, aqi: 85, temp: 33.1, humidity: 54, wind: 7.8, note: 'ภาคตะวันตกติดแนวเทือกเขา' },
  { key: 'spb-mueang', regionKey: 'central', province: 'สุพรรณบุรี', name: 'เมืองสุพรรณบุรี', lat: 14.4745, lng: 100.1177, pm25: 34.0, pm10: 51, o3: 102, aqi: 97, temp: 33.4, humidity: 53, wind: 7.1, note: 'พื้นที่เกษตรกรรมภาคกลาง' },
  { key: 'nsn-mueang', regionKey: 'central', province: 'นครสวรรค์', name: 'เมืองนครสวรรค์', lat: 15.7047, lng: 100.1372, pm25: 36.1, pm10: 54, o3: 105, aqi: 102, temp: 33.8, humidity: 50, wind: 6.5, note: 'ประตูสู่ภาคเหนือ' },

  // ภาคเหนือ (12)
  { key: 'cnx-mueang', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.เมืองเชียงใหม่', lat: 18.7883, lng: 98.9853, pm25: 48.2, pm10: 69, o3: 106, aqi: 132, temp: 29.4, humidity: 48, wind: 4.1, note: 'แอ่งกระทะ มีหมอกควันสะสม', popular: true },
  { key: 'cnx-phrasing', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'พระสิงห์ (คูเมือง)', lat: 18.7886, lng: 98.9814, pm25: 10.1, pm10: 19, o3: 68, aqi: 42, temp: 28.9, humidity: 51, wind: 5.2, note: 'คูเมืองเชียงใหม่ชั้นใน' },
  { key: 'cnx-sankamphaeng', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'สันกำแพง', lat: 18.7450, lng: 99.1194, pm25: 37.1, pm10: 55, o3: 98, aqi: 105, temp: 29.5, humidity: 47, wind: 4.0, note: 'โซนตะวันออกของเชียงใหม่' },
  { key: 'cnx-maerim', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.แม่ริม', lat: 18.9136, lng: 98.9433, pm25: 34.5, pm10: 51, o3: 92, aqi: 98, temp: 28.8, humidity: 50, wind: 5.0, note: 'พื้นที่เชิงเขาและเกษตรกรรม' },
  { key: 'cnx-sansai', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.สันทราย', lat: 18.8511, lng: 99.0442, pm25: 36.2, pm10: 53, o3: 95, aqi: 102, temp: 29.1, humidity: 49, wind: 4.5, note: 'โซนชานเมืองทิศตะวันออกเฉียงเหนือ' },
  { key: 'cnx-hangdong', regionKey: 'chiangmai', province: 'เชียงใหม่', name: 'อ.หางดง', lat: 18.6869, lng: 98.9189, pm25: 41.0, pm10: 60, o3: 101, aqi: 114, temp: 29.6, humidity: 46, wind: 3.8, note: 'เฝ้าระวังจุดความร้อนใกล้เคียง' },
  { key: 'cri-mueang', regionKey: 'chiangmai', province: 'เชียงราย', name: 'เมืองเชียงราย', lat: 19.9105, lng: 99.8406, pm25: 33.8, pm10: 50, o3: 89, aqi: 96, temp: 27.6, humidity: 52, wind: 4.9, note: 'ตอนบนสุดของภาคเหนือ' },
  { key: 'cri-maesai', regionKey: 'chiangmai', province: 'เชียงราย', name: 'แม่สาย', lat: 20.4335, lng: 99.8825, pm25: 39.2, pm10: 58, o3: 94, aqi: 110, temp: 27.2, humidity: 50, wind: 4.3, note: 'ชายแดนภาคเหนือตอนบน' },
  { key: 'pyy-wiangnuea', regionKey: 'chiangmai', province: 'ลำปาง', name: 'เวียงเหนือ', lat: 18.2932, lng: 99.4978, pm25: 9.0, pm10: 17, o3: 64, aqi: 37, temp: 28.0, humidity: 53, wind: 6.5, note: 'เขตเทศบาลนครลำปาง' },
  { key: 'mhs-maehi', regionKey: 'chiangmai', province: 'แม่ฮ่องสอน', name: 'แม่ฮี้ (ปาย)', lat: 19.3582, lng: 98.4404, pm25: 12.8, pm10: 22, o3: 70, aqi: 52, temp: 26.5, humidity: 55, wind: 6.2, note: 'หุบเขาทางเหนือ อากาศโปร่ง' },
  { key: 'utt-mueang', regionKey: 'chiangmai', province: 'อุตรดิตถ์', name: 'เมืองอุตรดิตถ์', lat: 17.6201, lng: 100.0993, pm25: 36.7, pm10: 54, o3: 96, aqi: 104, temp: 31.0, humidity: 49, wind: 4.8, note: 'ภาคเหนือตอนล่าง' },
  { key: 'plk-mueang', regionKey: 'chiangmai', province: 'พิษณุโลก', name: 'เมืองพิษณุโลก', lat: 16.8211, lng: 100.2659, pm25: 32.5, pm10: 48, o3: 91, aqi: 93, temp: 31.8, humidity: 51, wind: 5.5, note: 'ศูนย์กลางภาคเหนือตอนล่าง' },

  // ภาคอีสาน (8)
  { key: 'kkc-mueang', regionKey: 'khonkaen', province: 'ขอนแก่น', name: 'อ.เมืองขอนแก่น', lat: 16.4322, lng: 102.8236, pm25: 25.1, pm10: 38, o3: 86, aqi: 78, temp: 31.2, humidity: 52, wind: 11.5, note: 'อากาศถ่ายเทปานกลาง', popular: true },
  { key: 'kkc-banphai', regionKey: 'khonkaen', province: 'ขอนแก่น', name: 'อ.บ้านไผ่', lat: 16.0598, lng: 102.7310, pm25: 20.4, pm10: 32, o3: 80, aqi: 68, temp: 31.5, humidity: 51, wind: 12.2, note: 'พื้นที่โล่ง ลมพัดต่อเนื่อง' },
  { key: 'nma-mueang', regionKey: 'khonkaen', province: 'นครราชสีมา', name: 'เมืองนครราชสีมา (โคราช)', lat: 14.9799, lng: 102.0978, pm25: 28.6, pm10: 43, o3: 92, aqi: 86, temp: 31.6, humidity: 50, wind: 10.8, note: 'เมืองหลักภาคอีสานตอนล่าง' },
  { key: 'nma-pakchong', regionKey: 'khonkaen', province: 'นครราชสีมา', name: 'ปากช่อง (เขาใหญ่)', lat: 14.7077, lng: 101.4161, pm25: 19.2, pm10: 30, o3: 79, aqi: 66, temp: 28.4, humidity: 58, wind: 11.4, note: 'โซนท่องเที่ยวธรรมชาติเขาใหญ่' },
  { key: 'udn-mueang', regionKey: 'khonkaen', province: 'อุดรธานี', name: 'เมืองอุดรธานี', lat: 17.4138, lng: 102.7872, pm25: 24.0, pm10: 36, o3: 84, aqi: 76, temp: 30.9, humidity: 53, wind: 10.5, note: 'ศูนย์กลางอีสานตอนบน' },
  { key: 'ubn-mueang', regionKey: 'khonkaen', province: 'อุบลราชธานี', name: 'เมืองอุบลราชธานี', lat: 15.2287, lng: 104.8564, pm25: 22.8, pm10: 35, o3: 81, aqi: 73, temp: 31.4, humidity: 54, wind: 11.9, note: 'ภาคอีสานตอนล่างฝั่งตะวันออก' },
  { key: 'nki-mueang', regionKey: 'khonkaen', province: 'หนองคาย', name: 'เทศบาลเมืองหนองคาย', lat: 17.8783, lng: 102.7413, pm25: 12.9, pm10: 21, o3: 72, aqi: 52, temp: 29.8, humidity: 54, wind: 11.0, note: 'ริมแม่น้ำโขง ลมพัดดี' },
  { key: 'brm-mueang', regionKey: 'khonkaen', province: 'บุรีรัมย์', name: 'เมืองบุรีรัมย์', lat: 14.9930, lng: 103.1029, pm25: 23.5, pm10: 36, o3: 83, aqi: 75, temp: 31.7, humidity: 52, wind: 10.2, note: 'พื้นที่โล่งภาคอีสานตอนล่าง' },

  // ภาคตะวันออก (7)
  { key: 'cbi-mueang', regionKey: 'chonburi', province: 'ชลบุรี', name: 'อ.เมืองชลบุรี', lat: 13.3611, lng: 100.9847, pm25: 27.8, pm10: 42, o3: 94, aqi: 84, temp: 31.8, humidity: 66, wind: 14.0, note: 'ใกล้ชายฝั่ง ลมทะเลช่วยระบายฝุ่น' },
  { key: 'cbi-banglamung', regionKey: 'chonburi', province: 'ชลบุรี', name: 'พัทยา (บางละมุง)', lat: 12.9276, lng: 100.8771, pm25: 13.4, pm10: 24, o3: 76, aqi: 54, temp: 30.9, humidity: 68, wind: 16.5, note: 'เมืองท่องเที่ยว ลมทะเลพัดแรง', popular: true },
  { key: 'cbi-sattahip', regionKey: 'chonburi', province: 'ชลบุรี', name: 'สัตหีบ', lat: 12.6664, lng: 100.9007, pm25: 14.0, pm10: 24, o3: 77, aqi: 55, temp: 30.6, humidity: 70, wind: 17.1, note: 'ชายฝั่งทะเลสัตหีบ' },
  { key: 'cbi-sriracha', regionKey: 'chonburi', province: 'ชลบุรี', name: 'อ.ศรีราชา', lat: 13.1687, lng: 100.9285, pm25: 29.0, pm10: 45, o3: 96, aqi: 87, temp: 31.4, humidity: 65, wind: 13.1, note: 'โซนท่าเรือและนิคมอุตสาหกรรม' },
  { key: 'ryg-mueang', regionKey: 'chonburi', province: 'ระยอง', name: 'เมืองระยอง', lat: 12.6814, lng: 101.2816, pm25: 26.4, pm10: 41, o3: 90, aqi: 81, temp: 31.2, humidity: 67, wind: 14.8, note: 'ชายฝั่งตะวันออก' },
  { key: 'cti-mueang', regionKey: 'chonburi', province: 'จันทบุรี', name: 'เมืองจันทบุรี', lat: 12.6114, lng: 102.1039, pm25: 18.5, pm10: 29, o3: 79, aqi: 64, temp: 30.5, humidity: 71, wind: 13.2, note: 'พื้นที่สีเขียวและสวนผลไม้' },
  { key: 'trt-kohchang', regionKey: 'chonburi', province: 'ตราด', name: 'เกาะช้าง', lat: 12.0493, lng: 102.3235, pm25: 11.2, pm10: 20, o3: 68, aqi: 46, temp: 29.9, humidity: 76, wind: 17.8, note: 'เกาะท่องเที่ยวทะเลตะวันออก' },

  // ภาคใต้ (9)
  { key: 'usm-samui', regionKey: 'phuket', province: 'สุราษฎร์ธานี', name: 'เกาะสมุย', lat: 9.5120, lng: 100.0136, pm25: 7.9, pm10: 15, o3: 58, aqi: 33, temp: 29.5, humidity: 78, wind: 21.0, note: 'ลมมรสุมทะเลอ่าวไทย อากาศดีมาก', popular: true },
  { key: 'urt-mueang', regionKey: 'phuket', province: 'สุราษฎร์ธานี', name: 'เมืองสุราษฎร์ธานี', lat: 9.1382, lng: 99.3217, pm25: 10.6, pm10: 19, o3: 64, aqi: 44, temp: 30.1, humidity: 76, wind: 16.0, note: 'ลุ่มน้ำตาปี ลมพัดต่อเนื่อง' },
  { key: 'kbi-mueang', regionKey: 'phuket', province: 'กระบี่', name: 'เมืองกระบี่ (อ่าวนาง)', lat: 8.0863, lng: 98.9063, pm25: 11.8, pm10: 21, o3: 66, aqi: 49, temp: 29.8, humidity: 76, wind: 16.4, note: 'ชายฝั่งอันดามัน' },
  { key: 'kbi-lamthap', regionKey: 'phuket', province: 'กระบี่', name: 'ลำทับ', lat: 8.0715, lng: 99.2932, pm25: 12.0, pm10: 21, o3: 67, aqi: 50, temp: 29.9, humidity: 75, wind: 15.5, note: 'พื้นที่สีเขียวภาคใต้' },
  { key: 'hkt-thalang', regionKey: 'phuket', province: 'ภูเก็ต', name: 'ถลาง', lat: 8.0315, lng: 98.3338, pm25: 9.4, pm10: 17, o3: 61, aqi: 39, temp: 30.0, humidity: 75, wind: 18.9, note: 'พื้นที่สีเขียวและใกล้สนามบิน' },
  { key: 'hkt-mueang', regionKey: 'phuket', province: 'ภูเก็ต', name: 'อ.เมืองภูเก็ต', lat: 7.8804, lng: 98.3923, pm25: 11.5, pm10: 20, o3: 65, aqi: 48, temp: 30.2, humidity: 74, wind: 18.4, note: 'ลมมรสุมพัดผ่าน อากาศดี', popular: true },
  { key: 'hkt-kathu', regionKey: 'phuket', province: 'ภูเก็ต', name: 'ป่าตอง (กะทู้)', lat: 7.9056, lng: 98.3322, pm25: 10.8, pm10: 19, o3: 63, aqi: 45, temp: 29.8, humidity: 76, wind: 19.8, note: 'ชายฝั่งอันดามัน อากาศดีมาก' },
  { key: 'ska-hatyai', regionKey: 'phuket', province: 'สงขลา', name: 'หาดใหญ่', lat: 7.0086, lng: 100.4747, pm25: 14.2, pm10: 24, o3: 70, aqi: 55, temp: 30.3, humidity: 74, wind: 14.2, note: 'ศูนย์กลางเศรษฐกิจภาคใต้ตอนล่าง', popular: true },
  { key: 'nst-mueang', regionKey: 'phuket', province: 'นครศรีธรรมราช', name: 'เมืองนครศรีธรรมราช', lat: 8.4304, lng: 99.9631, pm25: 12.6, pm10: 22, o3: 68, aqi: 52, temp: 30.0, humidity: 75, wind: 15.1, note: 'ฝั่งอ่าวไทยภาคใต้' }
];

// เมืองหลักต่างประเทศ (Air Lists)
const WORLD_CITIES = [
  { key: 'world-tokyo', name: 'โตเกียว', country: 'ญี่ปุ่น', lat: 35.6762, lng: 139.6503, aqi: 34, pm25: 8.2 },
  { key: 'world-seoul', name: 'โซล', country: 'เกาหลีใต้', lat: 37.5665, lng: 126.9780, aqi: 52, pm25: 13.4 },
  { key: 'world-singapore', name: 'สิงคโปร์', country: 'สิงคโปร์', lat: 1.3521, lng: 103.8198, aqi: 41, pm25: 9.8 },
  { key: 'world-taipei', name: 'ไทเป', country: 'ไต้หวัน', lat: 25.0330, lng: 121.5654, aqi: 48, pm25: 12.0 },
  { key: 'world-hongkong', name: 'ฮ่องกง', country: 'ฮ่องกง', lat: 22.3193, lng: 114.1694, aqi: 59, pm25: 16.1 },
  { key: 'world-hanoi', name: 'ฮานอย', country: 'เวียดนาม', lat: 21.0285, lng: 105.8542, aqi: 118, pm25: 42.5 },
  { key: 'world-kl', name: 'กัวลาลัมเปอร์', country: 'มาเลเซีย', lat: 3.1390, lng: 101.6869, aqi: 46, pm25: 11.2 },
  { key: 'world-london', name: 'ลอนดอน', country: 'สหราชอาณาจักร', lat: 51.5074, lng: -0.1278, aqi: 28, pm25: 6.7 }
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
        { label: '3 วันก่อน (µg/m³)', data: buildFallbackSeries(41.2), borderColor: '#94A3B8', borderDash: [6, 4], backgroundColor: 'transparent', borderWidth: 1.5, tension: 0.3, pointRadius: 0 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: '#F8FAFC', font: { family: 'IBM Plex Sans Thai', size: 12 } } } },
      scales: {
        x: { grid: { color: 'rgba(255, 255, 255, 0.08)' }, ticks: { color: '#94A3B8', font: { size: 11 } } },
        y: { beginAtZero: true, grid: { color: 'rgba(255, 255, 255, 0.08)' }, ticks: { color: '#94A3B8', font: { size: 11 } } }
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
        x: { grid: { display: false }, ticks: { color: '#F8FAFC', font: { size: 12 } } },
        y: { beginAtZero: true, grid: { color: 'rgba(255, 255, 255, 0.08)' }, ticks: { color: '#94A3B8', font: { size: 11 } } }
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
  regionChartInstance.data.datasets[0].backgroundColor = avgs.map((v) => {
    const approxAqi = Math.round(v * 2.7);
    return getAqiInfo(approxAqi).color;
  });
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
    const aqiInfo = getAqiInfo(d.aqi);
    const pinIcon = L.divIcon({
      className: 'aqi-pin-wrap',
      html: `<div class="aqi-pin-marker" style="background:${aqiInfo.color};">${d.aqi}</div>`,
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    const popupHtml = `
      <div style="font-family: 'IBM Plex Sans Thai', sans-serif; min-width: 195px;">
        <strong style="font-size: 14px; color: #D4F268;">${d.name}</strong><br/>
        <span style="font-size: 12px; color: #94A3B8;">${d.province}</span><br/>
        <span style="font-size: 18px; font-weight: 700;">${d.aqi} US AQI</span>
        <span style="font-size: 12px; color: #CBD5E1;"> (PM2.5: ${d.pm25.toFixed(1)} µg/m³)</span><br/>
        <span style="font-size: 12px; color: ${aqiInfo.color};">${aqiInfo.label}</span>
      </div>
    `;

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
      return `<button type="button" class="quick-zone-btn" data-quick-key="${d.key}">${d.name} <strong style="color:${info.color};">${d.aqi}</strong></button>`;
    }).join('');

    quickBar.querySelectorAll('[data-quick-key]').forEach((btn) => {
      btn.addEventListener('click', () => selectDistrict(btn.dataset.quickKey, true, 12));
    });
  }

  if (zoneCards) {
    zoneCards.innerHTML = popular.map((d) => {
      const info = getAqiInfo(d.aqi);
      return `
        <button type="button" class="zone-zoom-card" data-zone-key="${d.key}">
          <div class="zone-zoom-top">
            <div>
              <div class="zone-zoom-title">${d.name}</div>
              <div class="zone-zoom-desc">${d.province} • ${d.note}</div>
            </div>
            <span class="zone-zoom-tag" style="color:${info.color};">${d.aqi} AQI</span>
          </div>
          <div class="zone-zoom-footer">
            <span>PM2.5: ${d.pm25.toFixed(1)} µg/m³</span>
            <span>ซูมดูโซนนี้บนแผนที่ &rarr;</span>
          </div>
        </button>
      `;
    }).join('');

    zoneCards.querySelectorAll('[data-zone-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectDistrict(btn.dataset.zoneKey, true, 13);
        document.getElementById('map-section')?.scrollIntoView({ behavior: 'smooth' });
      });
    });
  }
}

function renderRankings() {
  const pollutedEl = document.getElementById('ranking-polluted');
  const cleanestEl = document.getElementById('ranking-cleanest');
  if (!pollutedEl || !cleanestEl) return;

  const sortedDesc = [...DISTRICTS].sort((a, b) => b.aqi - a.aqi).slice(0, 10);
  const sortedAsc = [...DISTRICTS].sort((a, b) => a.aqi - b.aqi).slice(0, 10);

  const makeRow = (d, idx) => {
    const info = getAqiInfo(d.aqi);
    return `
      <button type="button" class="ranking-row" data-rank-key="${d.key}" role="listitem">
        <span class="ranking-row-left">
          <span class="ranking-num">${idx + 1}</span>
          <span class="ranking-city">${d.name}<span class="ranking-prov">${d.province}</span></span>
        </span>
        <span class="ranking-aqi-badge" style="background:${info.color};">${d.aqi}</span>
      </button>
    `;
  };

  pollutedEl.innerHTML = sortedDesc.map(makeRow).join('');
  cleanestEl.innerHTML = sortedAsc.map(makeRow).join('');

  document.querySelectorAll('[data-rank-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectDistrict(btn.dataset.rankKey, true, 12);
      document.getElementById('map-section')?.scrollIntoView({ behavior: 'smooth' });
    });
  });
}

function renderWorldCities() {
  const worldEl = document.getElementById('world-grid');
  if (!worldEl) return;
  worldEl.innerHTML = WORLD_CITIES.map((c) => {
    const info = getAqiInfo(c.aqi);
    return `
      <article class="world-card" role="listitem">
        <div>
          <div class="world-city">${c.name}</div>
          <div class="world-country">${c.country} • PM2.5: ${c.pm25.toFixed(1)} µg/m³</div>
        </div>
        <span class="world-aqi-pill" style="background:${info.color};">${c.aqi} AQI</span>
      </article>
    `;
  }).join('');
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
    const info = getAqiInfo(d.aqi);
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
          <span class="district-chip-pm" style="color: ${info.color};">${d.aqi} AQI</span>
        </div>
        <div class="district-chip-sub">${d.province} • PM2.5: ${d.pm25.toFixed(1)} µg/m³</div>
      </button>
    `;
  }).join('');

  container.querySelectorAll('[data-district-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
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
  const coordsText = `${d.lat.toFixed(4)}° N, ${d.lng.toFixed(4)}° E`;
  const mainPollutant = d.o3 > 140 && d.pm25 < 40 ? `O₃ (${d.o3} µg/m³)` : `PM 2.5 (${d.pm25.toFixed(1)} µg/m³)`;

  document.getElementById('hero-pm-place').textContent = `${d.name}, ${d.province}`;
  document.getElementById('hero-aqi-val').textContent = String(d.aqi);
  document.getElementById('hero-pm-val').textContent = `${d.pm25.toFixed(1)} µg/m³`;
  document.getElementById('hero-pollutant').textContent = `สารมลพิษหลัก: ${mainPollutant}`;
  const heroBadge = document.getElementById('hero-sticky-badge');
  heroBadge.textContent = info.label;
  heroBadge.style.background = info.color;

  document.getElementById('detail-district-name').textContent = d.name;
  document.getElementById('detail-province-name').textContent = `${d.province} • ${coordsText}`;
  const statusPill = document.getElementById('detail-status-pill');
  statusPill.textContent = info.label;
  statusPill.style.background = info.color;
  document.getElementById('detail-aqi').textContent = `${d.aqi} AQI`;
  document.getElementById('detail-pm25').textContent = `${d.pm25.toFixed(1)} µg/m³`;
  document.getElementById('detail-gases').textContent = `${d.o3 ?? '--'} / ${d.pm10 ?? '--'} µg/m³`;
  document.getElementById('detail-weather').textContent = `${d.temp}°C / ${d.humidity}% / ${d.wind} km/h`;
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

  document.getElementById('map-active-badge').textContent = `${d.name} (${d.aqi} AQI)`;
  document.getElementById('search-result-meta').textContent = `กำลังแสดง: ${d.name}, ${d.province} • ${info.label} (${liveSourceStatus})`;

  renderDistrictGrid();

  if (cityMap && districtMarkers[d.key] && shouldZoom) {
    cityMap.setView([d.lat, d.lng], zoomLevel, { animate: true });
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

  renderDistrictGrid();
  const firstMatch = DISTRICTS.find((d) => d.regionKey === regionKey);
  if (firstMatch) selectDistrict(firstMatch.key, true, 10);
}

// Autocomplete Search Dropdown
function updateAutocompleteDropdown(query) {
  const dropdown = document.getElementById('search-dropdown');
  if (!dropdown) return;

  const q = query.trim().toLowerCase();
  if (!q) {
    dropdown.classList.add('hidden');
    dropdown.innerHTML = '';
    return;
  }

  const matches = DISTRICTS.filter(
    (d) => d.name.toLowerCase().includes(q) || d.province.toLowerCase().includes(q)
  ).slice(0, 10);

  if (matches.length === 0) {
    dropdown.innerHTML = `<li class="search-dropdown-item"><span>ไม่พบ "${query}"</span></li>`;
    dropdown.classList.remove('hidden');
    return;
  }

  dropdown.innerHTML = matches.map((d) => {
    const info = getAqiInfo(d.aqi);
    return `
      <li class="search-dropdown-item" role="option" data-ac-key="${d.key}">
        <span><strong>${d.name}</strong> <span style="color:#94A3B8;">• ${d.province}</span></span>
        <span style="color:${info.color}; font-weight:700;">${d.aqi} AQI</span>
      </li>
    `;
  }).join('');

  dropdown.classList.remove('hidden');

  dropdown.querySelectorAll('[data-ac-key]').forEach((item) => {
    item.addEventListener('click', () => {
      const key = item.dataset.acKey;
      const chosen = DISTRICTS.find((d) => d.key === key);
      if (chosen) document.getElementById('area-search').value = chosen.name;
      dropdown.classList.add('hidden');
      activeRegionFilter = 'all';
      selectDistrict(key, true, 12);
    });
  });
}

function handleAreaSearch() {
  const input = document.getElementById('area-search');
  const q = input.value.trim().toLowerCase();
  if (!q) return;

  const match = DISTRICTS.find(
    (d) => d.name.toLowerCase().includes(q) || d.province.toLowerCase().includes(q)
  );
  document.getElementById('search-dropdown')?.classList.add('hidden');

  if (match) {
    activeRegionFilter = 'all';
    selectDistrict(match.key, true, 12);
  } else {
    document.getElementById('search-result-meta').textContent =
      `ไม่พบ "${input.value}" — ลองพิมพ์: ปทุมวัน, บางนา, ลำลูกกา, เชียงใหม่, พัทยา, หัวหิน`;
  }
}

// ดึงข้อมูลสดจาก Open-Meteo Air Quality & Weather API (แบ่งเป็น batch เพื่อรองรับ 64 พื้นที่ + 8 เมืองต่างประเทศ)
async function fetchBatch(items, includeHourly = true) {
  const lats = items.map((d) => d.lat).join(',');
  const lngs = items.map((d) => d.lng).join(',');
  const aqUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lats}&longitude=${lngs}&current=pm2_5,pm10,ozone,us_aqi${includeHourly ? '&hourly=pm2_5&past_days=3&forecast_days=1' : ''}&timezone=Asia%2FBangkok`;
  const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=Asia%2FBangkok`;

  const [aqRes, wxRes] = await Promise.all([fetch(aqUrl), fetch(wxUrl)]);
  if (!aqRes.ok) throw new Error('API fetch failed');
  const aqData = await aqRes.json();
  const wxData = wxRes.ok ? await wxRes.json() : [];

  const aqArr = Array.isArray(aqData) ? aqData : [aqData];
  const wxArr = Array.isArray(wxData) ? wxData : [wxData];

  items.forEach((d, idx) => {
    const aq = aqArr[idx];
    const wx = wxArr[idx];
    if (aq && aq.current) {
      if (aq.current.pm2_5 != null) d.pm25 = Number(aq.current.pm2_5.toFixed(1));
      if (aq.current.pm10 != null) d.pm10 = Math.round(aq.current.pm10);
      if (aq.current.ozone != null) d.o3 = Math.round(aq.current.ozone);
      if (aq.current.us_aqi != null) d.aqi = Math.round(aq.current.us_aqi);
    }
    if (includeHourly && aq && aq.hourly && Array.isArray(aq.hourly.pm2_5) && aq.hourly.pm2_5.length >= 96) {
      const vals = aq.hourly.pm2_5;
      const sample2h = (start) => HOUR_LABELS.map((_, i) => Number((vals[start + i * 2] ?? d.pm25).toFixed(1)));
      const avgDay = (start) => {
        const slice = vals.slice(start, start + 24).filter((v) => v != null);
        return slice.length ? Number((slice.reduce((a, b) => a + b, 0) / slice.length).toFixed(1)) : d.pm25;
      };
      d.hourly3DaysAgo = sample2h(0);
      d.hourlyYesterday = sample2h(48);
      d.hourlyToday = sample2h(72);
      d.threeDaysAgoAvg = avgDay(0);
      d.twoDaysAgoAvg = avgDay(24);
      d.yesterdayAvg = avgDay(48);
    }
    if (wx && wx.current) {
      if (wx.current.temperature_2m != null) d.temp = Number(wx.current.temperature_2m.toFixed(1));
      if (wx.current.relative_humidity_2m != null) d.humidity = Math.round(wx.current.relative_humidity_2m);
      if (wx.current.wind_speed_10m != null) d.wind = Number(wx.current.wind_speed_10m.toFixed(1));
    }
  });
}

async function syncRealTimeAirQuality() {
  try {
    const mid = Math.ceil(DISTRICTS.length / 2);
    await Promise.all([
      fetchBatch(DISTRICTS.slice(0, mid), true),
      fetchBatch(DISTRICTS.slice(mid), true),
      fetchBatch(WORLD_CITIES, false)
    ]);

    const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' });
    liveSourceStatus = `ข้อมูลสดเรียลไทม์ (อัปเดต ${timeStr} น.)`;
    const pill = document.getElementById('live-sync-pill');
    if (pill) pill.textContent = `ซิงค์ล่าสุด ${timeStr} น.`;

    renderMapMarkers();
    renderQuickZones();
    renderRankings();
    renderWorldCities();
    updateRegionChart();
    selectDistrict(selectedDistrictKey, false);
  } catch (err) {
    console.warn('ใช้ข้อมูลสำรอง:', err);
    liveSourceStatus = 'ข้อมูลสำรอง';
    selectDistrict(selectedDistrictKey, false);
  }
}

// ระบบสลับภาษา TH / EN และธีม UI / ฟอนต์
const I18N = {
  th: {
    brand: 'PM 2.5 ประเทศไทย',
    nav_map: 'แผนที่ & รายเขต',
    nav_rank: 'อันดับเมือง',
    nav_chart: 'กราฟ 4 วัน',
    nav_zones: 'โซนยอดนิยม',
    nav_world: 'เมืองต่างประเทศ',
    hero_title: 'คุณภาพอากาศ & ค่าฝุ่น PM 2.5 ในไทย',
    hero_sub: 'เช็กค่าฝุ่น US AQI, PM 2.5, ก๊าซโอโซน (O₃) และสภาพอากาศแบบเรียลไทม์ กดที่ตัวเลขบนแผนที่หรือเลือกเขตที่ต้องการได้เลย'
  },
  en: {
    brand: 'PM 2.5 Thailand',
    nav_map: 'Map & Districts',
    nav_rank: 'Rankings',
    nav_chart: '4-Day Charts',
    nav_zones: 'Popular Zones',
    nav_world: 'World Cities',
    hero_title: 'Thailand Air Quality & PM 2.5 Live',
    hero_sub: 'Real-time US AQI, PM 2.5, Ozone (O₃), and weather across 64 Thai districts. Click any numbered marker or search below.'
  }
};

let currentLang = 'th';

function applyLanguage(lang) {
  currentLang = lang;
  const dict = I18N[lang] || I18N.th;
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) el.textContent = dict[key];
  });
  const langBtn = document.getElementById('lang-toggle-btn');
  if (langBtn) langBtn.textContent = lang === 'th' ? 'TH / EN' : 'EN / TH';
}

document.addEventListener('DOMContentLoaded', () => {
  // Theme, Font, Language Switchers
  const themeSelect = document.getElementById('theme-select');
  const fontSelect = document.getElementById('font-select');
  const langBtn = document.getElementById('lang-toggle-btn');

  const savedTheme = localStorage.getItem('pm25_theme') || 'naturalism';
  const savedFont = localStorage.getItem('pm25_font') || 'ibm';
  const savedLang = localStorage.getItem('pm25_lang') || 'th';

  document.body.setAttribute('data-theme', savedTheme);
  document.body.setAttribute('data-font', savedFont);
  if (themeSelect) themeSelect.value = savedTheme;
  if (fontSelect) fontSelect.value = savedFont;
  applyLanguage(savedLang);

  themeSelect?.addEventListener('change', (e) => {
    const val = e.target.value;
    document.body.setAttribute('data-theme', val);
    localStorage.setItem('pm25_theme', val);
  });

  fontSelect?.addEventListener('change', (e) => {
    const val = e.target.value;
    document.body.setAttribute('data-font', val);
    localStorage.setItem('pm25_font', val);
  });

  langBtn?.addEventListener('click', () => {
    const next = currentLang === 'th' ? 'en' : 'th';
    localStorage.setItem('pm25_lang', next);
    applyLanguage(next);
  });

  initCharts();
  initCityMap();
  renderQuickZones();
  renderRankings();
  renderWorldCities();
  updateRegionChart();
  selectDistrict('bkk-patumwan', false);
  syncRealTimeAirQuality();

  // อัปเดตอัตโนมัติทุก 10 นาที
  setInterval(syncRealTimeAirQuality, 10 * 60 * 1000);

  // Fullscreen map toggle
  const fsBtn = document.getElementById('map-fullscreen-btn');
  const mapFrame = document.getElementById('map-frame-box');
  const fsText = document.getElementById('fullscreen-btn-text');
  if (fsBtn && mapFrame) {
    fsBtn.addEventListener('click', () => {
      const isFs = mapFrame.classList.toggle('is-fullscreen');
      fsBtn.setAttribute('aria-pressed', String(isFs));
      if (fsText) fsText.textContent = isFs ? 'ย่อกลับปกติ' : 'ขยายเต็มจอ';
      if (cityMap) setTimeout(() => cityMap.invalidateSize(), 150);
    });
  }

  document.querySelectorAll('.region-pill').forEach((btn) => {
    btn.addEventListener('click', () => filterByProvince(btn.dataset.region));
  });

  const searchInput = document.getElementById('area-search');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => updateAutocompleteDropdown(e.target.value));
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleAreaSearch();
    });
  }
  document.getElementById('search-btn')?.addEventListener('click', handleAreaSearch);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-field')) {
      document.getElementById('search-dropdown')?.classList.add('hidden');
    }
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
