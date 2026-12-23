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

-- =========================================================
-- ส่วนขยาย: พยากรณ์อากาศ, การแจ้งเตือนรุนแรง, พื้นที่ปักหมุด
-- รองรับหลายแหล่งข้อมูล เช่น Open-Meteo & The Weather Channel
-- =========================================================

-- 6. แหล่งข้อมูลพยากรณ์อากาศและคุณภาพอากาศ
CREATE TABLE IF NOT EXISTS weather_data_sources (
  id SERIAL PRIMARY KEY,
  source_code TEXT NOT NULL UNIQUE, -- เช่น 'twc', 'open-meteo', 'tmd'
  source_name TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO weather_data_sources (source_code, source_name, description) VALUES
  ('twc', 'The Weather Channel', 'ข้อมูลพยากรณ์อากาศและคำแนะนำเชิงบริบทระดับสากล'),
  ('open-meteo', 'Open-Meteo API', 'ข้อมูลอากาศและคุณภาพอากาศแบบเรียลไทม์รายชั่วโมง')
ON CONFLICT (source_code) DO NOTHING;

-- 7. ข้อมูลพยากรณ์อากาศรายชั่วโมง/รายวันตามสถานี
CREATE TABLE IF NOT EXISTS weather_forecasts (
  id BIGSERIAL PRIMARY KEY,
  station_key TEXT NOT NULL,
  station_name TEXT NOT NULL,
  source_code TEXT REFERENCES weather_data_sources(source_code),
  forecast_type TEXT NOT NULL CHECK (forecast_type IN ('current', 'hourly', 'daily')),
  target_time TIMESTAMPTZ NOT NULL,
  temp_c NUMERIC(5,2),
  feels_like_c NUMERIC(5,2),
  temp_min_c NUMERIC(5,2),
  temp_max_c NUMERIC(5,2),
  rain_prob_pct SMALLINT,
  precipitation_mm NUMERIC(6,2),
  wind_kmh NUMERIC(5,2),
  wind_gust_kmh NUMERIC(5,2),
  humidity_pct SMALLINT,
  dew_point_c NUMERIC(5,2),
  uv_index NUMERIC(4,1),
  weather_code SMALLINT,
  condition_text TEXT,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weather_station_time
  ON weather_forecasts (station_key, target_time DESC);

-- 8. การแจ้งเตือนสภาพอากาศรุนแรง (พายุ, ฝนหนัก, น้ำท่วมฉับพลัน, ร้อนจัด)
CREATE TABLE IF NOT EXISTS weather_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  station_key TEXT NOT NULL,
  region TEXT NOT NULL,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('storm', 'heavy_rain', 'flash_flood', 'extreme_heat', 'uv_extreme')),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'severe')),
  title_th TEXT NOT NULL,
  message_th TEXT NOT NULL,
  source_code TEXT REFERENCES weather_data_sources(source_code),
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  valid_until TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT TRUE
);

-- 9. พื้นที่ที่ผู้ใช้ปักหมุดไว้ (รองรับหลายพื้นที่)
CREATE TABLE IF NOT EXISTS user_pinned_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  station_key TEXT NOT NULL,
  label TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  sort_order SMALLINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, station_key)
);

-- เปิด Row Level Security (RLS) บน Supabase ทุกตาราง
ALTER TABLE customer_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE pm25_hourly_readings ENABLE ROW LEVEL SECURITY;
ALTER TABLE searchable_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE weather_data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE weather_forecasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE weather_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_pinned_locations ENABLE ROW LEVEL SECURITY;

-- Policies พื้นฐานสำหรับอ่านข้อมูลสาธารณะ
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'weather_data_sources' AND policyname = 'Public read sources') THEN
    CREATE POLICY "Public read sources" ON weather_data_sources FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'weather_forecasts' AND policyname = 'Public read forecasts') THEN
    CREATE POLICY "Public read forecasts" ON weather_forecasts FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'weather_alerts' AND policyname = 'Public read alerts') THEN
    CREATE POLICY "Public read alerts" ON weather_alerts FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'user_pinned_locations' AND policyname = 'Users manage own pins') THEN
    CREATE POLICY "Users manage own pins" ON user_pinned_locations FOR ALL USING (auth.uid() = user_id);
  END IF;
END $$;
