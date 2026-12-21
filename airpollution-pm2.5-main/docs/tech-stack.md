# Tech Stack — โปรเจกต์ PM 2.5 ประเทศไทย (`airpollution-pm2.5`)

เอกสารสรุปเทคโนโลยีหลักที่ใช้พัฒนาโปรเจกต์นี้ในทุกเลเยอร์ (Universal Tech Stack Reference)

## 1. Frontend (หน้าเว็บไซต์และการแสดงผล)
| เทคโนโลยี | รายละเอียดการใช้งาน |
| :--- | :--- |
| **HTML5 / CSS3 / Vanilla JS** | หน้าเว็บหลักที่เปิดใช้งานจริงบน GitHub Pages (`index.html`, `styles.css`, `app.js`) |
| **React + Vite + Tailwind CSS v4** | มาตรฐานกลางของทีมในโฟลเดอร์ `frontend/` (พอร์ต `5173`) |
| **Leaflet.js 1.9.4 + OpenStreetMap** | แผนที่จุดตรวจวัดทั่วไทย 64 พื้นที่ พร้อมหมุดตัวเลข US AQI และโหมดขยายเต็มจอ |
| **Chart.js 4.4.4** | กราฟเส้นย้อนหลัง 4 วัน (ทุก 2 ชั่วโมง) และกราฟแท่งเปรียบเทียบ 6 ภูมิภาค |
| **3-Theme Design System** | สลับได้ 3 เลย์เอาต์สมบูรณ์แบบ: `Digital Naturalism`, `Swiss Minimal`, และ `Synapse Futuristic` |
| **Typography** | `Newsreader`, `Instrument Sans`, `Clash Display`, `Satoshi`, `Instrument Serif`, `Inter`, และ `IBM Plex Sans Thai` |

## 2. Backend & API (ข้อมูลเรียลไทม์และเซิร์ฟเวอร์)
| เทคโนโลยี | รายละเอียดการใช้งาน |
| :--- | :--- |
| **Open-Meteo Air Quality API** | ดึงค่าสดแบบเรียลไทม์ (`pm2_5`, `pm10`, `ozone`, `us_aqi`) และประวัติย้อนหลัง 4 วัน อัปเดตทุก 10 นาที |
| **Open-Meteo Weather API** | ดึงอุณหภูมิ (`temperature_2m`), ความชื้น (`relative_humidity_2m`), และความเร็วลม (`wind_speed_10m`) |
| **Python 3.12 + Django + DRF** | มาตรฐานกลางของทีมฝั่ง Backend ในโฟลเดอร์ `backend/` (พอร์ต `8000`) |

## 3. Database (ฐานข้อมูล)
| เทคโนโลยี | รายละเอียดการใช้งาน |
| :--- | :--- |
| **Supabase (PostgreSQL)** | เก็บข้อมูลสภาพอากาศและจุดตรวจวัด (`searchable_areas`, `pm25_hourly_readings`) พร้อมเปิด Row Level Security (RLS) และใช้เขตเวลา `Asia/Bangkok` |

## 4. AI Agent & เครื่องมือช่วยพัฒนา
| เครื่องมือ | รายละเอียดการใช้งาน |
| :--- | :--- |
| **Antigravity / opencode** | AI Agent สำหรับวางแผน เขียนโค้ด ตรวจสอบ UI ในเบราว์เซอร์ และจัดการ Pull Request ตามกติกาใน `AGENTS.md` |
| **GitHub + GitHub Pages** | Version Control (Branch Protection + PR Review) และโฮสต์หน้าเว็บออนไลน์ที่ `https://bt1415163.github.io/airpollution-pm2.5/` |
| **Vercel (ตัวเลือกเพิ่มเติม)** | แพลตฟอร์มโฮสต์และทดสอบ UI/UX ร่วมกับทีม (สำรอง Render สำหรับ Django) |
