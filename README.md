# airpollution-pm2.5

https://canva.link/yjc1hjsdq9wbhou

| ตำแหน่ง | ชื่อสกุล | เหตุผล |
| :--- | :--- | :--- |
| lead | เสฎฐวุฒิ | ใจดี มีความเป็นผู้นำ |
| dev | ศิรภพ | ชอบ coding |
| date | สุวรรณหงส์ | ชอบสำรวจข้อมูล |
| se | วชิราภรณ์ | ชอบจัดการงาน |

ซื้อสารหนู
| ลำดับ | หัวข้อ | รายละเอียด |
| :---: | :--- | :--- |
| **1** | **เว็บอะไร** | 1. เช็คค่าฝุ่นรายวัน<br>2. คาดการณ์ล่วงหน้า<br>3. แจ้งเตือนเมื่อค่าฝุ่นเกิน |
| **2** | **Frontend มีหน้า** | - ล็อกอิน / Signup (หน้า 1)<br>- หน้าแรก (หน้า 2)<br>- หน้าแจ้งเตือน |
| **3** | **API อะไร** | - Python<br>- FastAPI |
| **4** | **Database - มีอะไร** | - เก็บข้อมูลตำแหน่งลูกค้า (พิกัด)<br>- เก็บค่าฝุ่นชื่อเขต<br>- เก็บรายละเอียดท่อน<br>- เก็บวันที่เวลา<br>- เก็บค่า pm ทุกชั่วโมง<br>- พื้นที่ควรระวังมากกว่า 32 มค. ต่อ ม3.<br>- สิ่งที่เกิดความแม่นยำ<br>- ระบบแจ้งเตือนเมื่อเกินค่ากำหนดได้<br>- คาดการณ์รายเดือนทุกภูมิภาค |
| **5** | **ใช้ AI ไหม** | - ทุกคน!! |
```[cite: 1]

---

### ตัวอย่างการแสดงผลบน GitHub

| ลำดับ | หัวข้อ | รายละเอียด |
| :---: | :--- | :--- |
| **1** | **เว็บอะไร** | 1. เช็คค่าฝุ่นรายวัน<br>2. คาดการณ์ล่วงหน้า<br>3. แจ้งเตือนเมื่อค่าฝุ่นเกิน |
| **2** | **Frontend มีหน้า** | - ล็อกอิน / Signup (หน้า 1)<br>- หน้าแรก (หน้า 2)<br>- หน้าแจ้งเตือน |
| **3** | **API อะไร** | - Python<br>- FastAPI |
| **4** | **Database - มีอะไร** | - เก็บข้อมูลตำแหน่งลูกค้า (พิกัด)<br>- เก็บค่าฝุ่นชื่อเขต<br>- เก็บรายละเอียดท่อน<br>- เก็บวันที่เวลา<br>- เก็บค่า pm ทุกชั่วโมง<br>- พื้นที่ควรระวังมากกว่า 32 มค. ต่อ ม3.<br>- สิ่งที่เกิดความแม่นยำ<br>- ระบบแจ้งเตือนเมื่อเกินค่ากำหนดได้<br>- คาดการณ์รายเดือนทุกภูมิภาค |
| **5** | **ใช้ AI ไหม** | - ทุกคน!! |[cite: 1]

*(หมายเหตุ: เนื่องจากลายมือในบางจุดอาจจะอ่านยากนิดหน่อย เช่น คำว่า "ท่อน" หรือ "สิ่งที่เกิดความแม่นยำ" หากมีคำไหนผิดเพี้ยนสามารถแก้ไขข้อความในโค้ดด้านบนได้เลยนะครับ)*



airpollution-pm2.5-main/
├── .gitignore
├── README.md
├── antigravity-test.md
├── doc/
│   └── USER,FRONT,API,DATABASE,AI.md
├── supabase/
│   └── schema.sql
├── frontend/
│   ├── index.html
│   ├── app.html
│   ├── loading.html
│   └── css/
│       ├── app.css
│       ├── auth.css
│       ├── base.css
│       ├── loading.css
│       └── tokens.css
├── login/
│   ├── index.html
│   └── login.js
├── (ไฟล์หน้าเว็บหลักที่อยู่ระดับ Root)
│   ├── index.html
│   ├── app.js
│   └── styles.css
└── backend/
    ├── .env.example
    ├── alembic.ini
    ├── requirements.txt
    ├── scripts/
    │   ├── prepare_geojson.py
    │   └── smoke_test_apis.py
    ├── migrations/
    │   ├── env.py
    │   ├── script.py.mako
    │   └── versions/
    │       └── 0001_initial_schema_and_rls.py
    └── app/
        ├── __init__.py
        ├── main.py
        ├── auth.py
        ├── cli.py
        ├── config.py
        ├── db.py
        ├── exceptions.py
        ├── logging_config.py
        ├── models.py
        ├── rate_limit.py
        ├── scheduler.py
        ├── schemas.py
        ├── data/
        │   ├── advice_th.json
        │   ├── levels.json
        │   ├── province_aliases.json
        │   ├── regions.json
        │   ├── risk_config.json
        │   └── thailand_provinces.geojson
        ├── ingest/
        │   ├── air4thai.py
        │   ├── backfill.py
        │   ├── firms.py
        │   ├── http_client.py
        │   ├── open_meteo.py
        │   ├── openaq.py
        │   ├── seed_areas.py
        │   └── validation.py
        ├── routers/
        │   ├── admin.py
        │   ├── areas.py
        │   ├── auth.py
        │   ├── bootstrap.py
        │   ├── config_public.py
        │   ├── dashboard.py
        │   ├── health.py
        │   └── search.py
        └── services/
            ├── evaluation.py
            ├── geocode.py
            ├── hotspots.py
            ├── idw.py
            ├── levels.py
            ├── navigation.py
            ├── pm25_daily.py
            ├── risk.py
            ├── stations.py
            └── weather_retention.py
```[cite: 4]

---

### 2. การแบ่งหน้าที่ตามโฟลเดอร์ (เทียบตามรูปแบบในภาพสไลด์)

| โฟลเดอร์ / ไฟล์ | บทบาท / หน้าที่รับผิดชอบ |
| :--- | :--- |
| `README.md`, `doc/` | **Project Lead** — เอกสารภาพรวมโปรเจกต์และสเปกระบบ (`USER,FRONT,API,DATABASE,AI.md`) |
| `frontend/css/`, `styles.css` | **UX/UI** — จัดการดีไซน์ สี ฟอนต์ และหน้าตาของเว็บไซต์ |
| `frontend/`, `login/`, `index.html`, `app.js` | **Frontend** — หน้าเว็บหลัก หน้าโหลดข้อมูล หน้าล็อกอิน และสคริปต์ฝั่งผู้ใช้ |
| `backend/`, `supabase/` | **Backend & Database** — API, ระบบดึงข้อมูลฝุ่น/อากาศ (`ingest/`), การคำนวณความเสี่ยง (`services/`), และโครงสร้างฐานข้อมูล (`migrations/`, `schema.sql`) |[cite: 3, 4]
