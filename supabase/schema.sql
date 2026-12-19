-- =========================================================
-- AERO-TH PM 2.5 Supabase Database Schema
-- ครอบคลุมหมวดหมู่ Database ตามสเปกโปรเจกต์
-- =========================================================

-- 1. เก็บข้อมูลตำแหน่งลูกค้า (ที่อยู่, พิกัด, ความแม่นยำ, การแจ้งเตือน)
CREATE TABLE IF NOT EXISTS customer_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  address_text TEXT NOT NULL,
  region TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  accuracy_meters DOUBLE PRECISION DEFAULT 5.0,
  notify_enabled BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. เก็บค่า PM 2.5 ทุกชั่วโมง (ใช้คำนวณวันนี้, เมื่อวาน, เมื่อวานก่อน, 3 วันก่อน)
CREATE TABLE IF NOT EXISTS pm25_hourly_readings (
  id BIGSERIAL PRIMARY KEY,
  region TEXT NOT NULL,
  area_name TEXT NOT NULL,
  pm25_value NUMERIC(6,2) NOT NULL,
  environment_note TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  accuracy_meters DOUBLE PRECISION DEFAULT 5.0,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pm25_region_time
  ON pm25_hourly_readings (region, recorded_at DESC);

-- 3. พื้นที่ที่สามารถค้นหาและตรวจวัดได้
CREATE TABLE IF NOT EXISTS searchable_areas (
  id SERIAL PRIMARY KEY,
  area_name TEXT NOT NULL UNIQUE,
  region TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  is_active BOOLEAN DEFAULT TRUE
);

-- 4. View ค่าเฉลี่ยค่าฝุ่นหลายภูมิภาค (ย้อนหลัง 24 ชั่วโมง)
CREATE OR REPLACE VIEW regional_pm25_averages AS
SELECT
  region,
  ROUND(AVG(pm25_value), 2) AS avg_pm25_24h,
  MAX(pm25_value) AS max_pm25_24h,
  MIN(pm25_value) AS min_pm25_24h,
  COUNT(*) AS hourly_samples
FROM pm25_hourly_readings
WHERE recorded_at >= NOW() - INTERVAL '24 hours'
GROUP BY region;

-- 5. View เปรียบเทียบค่าฝุ่น วันนี้ / เมื่อวาน / เมื่อวานก่อน / 3 วันก่อน
CREATE OR REPLACE VIEW pm25_daily_comparison AS
SELECT
  region,
  ROUND(AVG(pm25_value) FILTER (WHERE recorded_at::date = CURRENT_DATE), 2) AS today_avg,
  ROUND(AVG(pm25_value) FILTER (WHERE recorded_at::date = CURRENT_DATE - 1), 2) AS yesterday_avg,
  ROUND(AVG(pm25_value) FILTER (WHERE recorded_at::date = CURRENT_DATE - 2), 2) AS two_days_ago_avg,
  ROUND(AVG(pm25_value) FILTER (WHERE recorded_at::date = CURRENT_DATE - 3), 2) AS three_days_ago_avg
FROM pm25_hourly_readings
WHERE recorded_at >= CURRENT_DATE - INTERVAL '3 days'
GROUP BY region;
