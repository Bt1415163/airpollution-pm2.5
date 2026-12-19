# AGENTS.md — กติกากลางของโปรเจกต์ PM 2.5 (`airpollution-pm2.5`)

ไฟล์นี้กำหนดกติกาการพัฒนาสำหรับสมาชิกทุกคนและ AI Agent (opencode / Antigravity) เพื่อให้ทำงานร่วมกันได้โดยไม่ทับไฟล์กัน

## 1. โครงสร้างโฟลเดอร์และเจ้าของ (คนละโฟลเดอร์ ไม่ทับกัน)
| โฟลเดอร์ / ไฟล์ | ผู้รับผิดชอบ | หน้าที่ |
| :--- | :--- | :--- |
| `AGENTS.md`, `README.md`, `.gitignore`, `.env.example`, `docs/` | **Project Lead (lead)** | กติกาทีม, ภาพรวม, สัญญา API (`docs/api.md`), แผนผังระบบ |
| `design/` | **UX/UI (se)** | Design tokens (`design/tokens.md`), สเปก 3 ธีม UI, ฟอนต์ |
| `frontend/` | **Frontend (dev)** | หน้าเว็บ React + Vite + Tailwind (พอร์ต `5173`) และไฟล์หน้าเว็บปัจจุบัน |
| `backend/` | **Backend (date / dev)** | Python 3.12 + Django + DRF (พอร์ต `8000`) เชื่อมต่อ Supabase Postgres |
| `supabase/` | **Database** | โครงสร้างตาราง SQL (`schema.sql`) และ RLS policies |

## 2. มาตรฐานกลางของห้อง
- **Frontend:** React + Vite (JavaScript) + Tailwind CSS (รันที่ `http://localhost:5173`) — *ปัจจุบันหน้าเว็บหลักเปิดใช้งานผ่าน GitHub Pages ที่ root (`index.html`, `styles.css`, `app.js`)*
- **Backend:** Python 3.12 + Django + Django REST Framework (รันที่ `http://localhost:8000`)
- **Database:** PostgreSQL บน Supabase เชื่อมต่อฝั่ง Server ผ่าน `DATABASE_URL` ในไฟล์ `.env`
- **Version Control:** GitHub — ห้าม push ตรงเข้า `main` ต้องเปิด Pull Request และมีผู้รีวิวอนุมัติอย่างน้อย 1 คน
- **Host:** Vercel (สำรอง: Render สำหรับ Django / GitHub Pages สำหรับ Static Preview)

## 3. กฎเหล็กสำหรับ AI และสมาชิก
1. **ห้ามใส่ API Key หรือ Secret จริงในโค้ดและ Git** (ใช้ `.env` ที่อยู่ใน `.gitignore` เท่านั้น)
2. แก้ไขไฟล์เฉพาะในโฟลเดอร์ที่รับผิดชอบ
3. อธิบายการทำงานและคอมเมนต์เป็นภาษาไทยที่เข้าใจง่าย
4. เปิด Row Level Security (RLS) บน Supabase ทุกตาราง
