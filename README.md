# airpollution-pm2.5 — ระบบติดตามคุณภาพอากาศและค่าฝุ่น PM 2.5 ประเทศไทย

เว็บไซต์ติดตามค่าฝุ่น PM 2.5, US AQI, ก๊าซโอโซน (O₃) และสภาพอากาศแบบเรียลไทม์ ครอบคลุม 64 พื้นที่ทั่วไทย + 8 เมืองหลักต่างประเทศ พร้อมระบบสลับ 3 ธีม UI, สลับฟอนต์ และสลับภาษา TH/EN

- **หน้าเว็บออนไลน์ (GitHub Pages):** https://bt1415163.github.io/airpollution-pm2.5/
- **เอกสารประกอบ & สัญญา API:** [`docs/api.md`](docs/api.md)
- **กติกาทีมและ AI:** [`AGENTS.md`](AGENTS.md)

## สมาชิกทีมและบทบาท
| ตำแหน่ง | ชื่อสกุล | โฟลเดอร์ที่รับผิดชอบ | เหตุผล |
| :--- | :--- | :--- | :--- |
| lead | เสฎฐวุฒิ | `AGENTS.md`, `README.md`, `docs/` | ใจดี มีความเป็นผู้นำ |
| dev | ศิรภพ | `frontend/` | ชอบ coding |
| date | สุวรรณหงส์ | `backend/`, `supabase/` | ชอบสำรวจข้อมูล |
| se | วชิราภรณ์ | `design/` | ชอบจัดการงาน |

## โครงสร้างโฟลเดอร์ (คนละโฟลเดอร์ ไม่ทับกัน)
```text
airpollution-pm2.5/
├── AGENTS.md          # กติกาทีมและมาตรฐานกลาง
├── README.md          # ภาพรวมโปรเจกต์
├── .gitignore         # ป้องกันไฟล์ .env และ node_modules/.venv
├── .env.example       # ตัวอย่างตัวแปรระบบ (ไม่มี secret จริง)
├── docs/              # เอกสารสถาปัตยกรรมและสัญญา API (api.md)
├── design/            # Design Tokens และสเปก 3 ธีม UI
├── frontend/          # โครงสร้าง Frontend (React + Vite + Tailwind)
├── backend/           # โครงสร้าง Backend (Python 3.12 + Django + DRF)
├── supabase/          # SQL Schema และ RLS Policies
├── index.html         # หน้าเว็บหลัก (GitHub Pages Live)
├── styles.css         # สไตล์ 3 ธีม (Naturalism, Swiss, Synapse)
└── app.js             # ระบบแผนที่ 64 พื้นที่ & ซิงค์ข้อมูลสดทุก 10 นาที
```
