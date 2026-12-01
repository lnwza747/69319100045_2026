-- ============================================================================
-- FieldOps TH : Helpdesk & Field Service Database + Storage Setup Script
-- รันใน Supabase SQL Editor ทีเดียวจบ (Idempotent: รันซ้ำได้ปลอดภัย)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. ตารางสถานะงานซ่อม (ticket_status)
CREATE TABLE IF NOT EXISTS public.ticket_status (
  code TEXT PRIMARY KEY,
  label_th TEXT NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#64748b',
  sort_order INTEGER NOT NULL DEFAULT 1,
  description TEXT
);

-- 2. ตารางช่างภาคสนาม (technicians)
CREATE TABLE IF NOT EXISTS public.technicians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  specialty TEXT NOT NULL,
  business_unit TEXT NOT NULL CHECK (business_unit IN ('condo', 'appliance', 'factory')),
  line_user_id TEXT,
  current_lat DOUBLE PRECISION NOT NULL DEFAULT 13.7563,
  current_lng DOUBLE PRECISION NOT NULL DEFAULT 100.5018,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'on_job', 'offline')),
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ตารางใบแจ้งซ่อม (tickets)
CREATE TABLE IF NOT EXISTS public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  business_type TEXT NOT NULL CHECK (business_type IN ('condo', 'appliance', 'factory')),
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_line_id TEXT DEFAULT '',
  location_address TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL DEFAULT 13.7563,
  lng DOUBLE PRECISION NOT NULL DEFAULT 100.5018,
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  status_code TEXT NOT NULL DEFAULT 'new' REFERENCES public.ticket_status(code) ON UPDATE CASCADE,
  technician_id UUID REFERENCES public.technicians(id) ON DELETE SET NULL,
  scheduled_at TIMESTAMPTZ,
  image_url TEXT,
  resolution_notes TEXT,
  source_channel TEXT NOT NULL DEFAULT 'web' CHECK (source_channel IN ('web', 'line_liff')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. ตารางบันทึกการแจ้งเตือน Push Notification (notifications)
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID REFERENCES public.tickets(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('technician_app', 'customer_line', 'both')),
  recipient_name TEXT NOT NULL,
  channel TEXT NOT NULL,
  message TEXT NOT NULL,
  scheduled_for TIMESTAMPTZ,
  is_sent BOOLEAN NOT NULL DEFAULT TRUE,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. ตารางบันทึก Webhook & LINE API Log (line_webhook_events)
CREATE TABLE IF NOT EXISTS public.line_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  direction TEXT NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  line_user_id TEXT,
  ticket_code TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'processed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- ENABLE RLS ทุกตาราง พร้อม Policy แยก 4 ตัว (SELECT, INSERT, UPDATE, DELETE)
-- ใช้ USING (true) และ WITH CHECK (true) เพื่อทดสอบระบบได้ทันทีโดยไม่ติด Permission
-- ============================================================================

ALTER TABLE public.ticket_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.technicians ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.line_webhook_events ENABLE ROW LEVEL SECURITY;

-- Policies: ticket_status
DROP POLICY IF EXISTS "ticket_status_select_all" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_insert_all" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_update_all" ON public.ticket_status;
DROP POLICY IF EXISTS "ticket_status_delete_all" ON public.ticket_status;
CREATE POLICY "ticket_status_select_all" ON public.ticket_status FOR SELECT USING (true);
CREATE POLICY "ticket_status_insert_all" ON public.ticket_status FOR INSERT WITH CHECK (true);
CREATE POLICY "ticket_status_update_all" ON public.ticket_status FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "ticket_status_delete_all" ON public.ticket_status FOR DELETE USING (true);

-- Policies: technicians
DROP POLICY IF EXISTS "technicians_select_all" ON public.technicians;
DROP POLICY IF EXISTS "technicians_insert_all" ON public.technicians;
DROP POLICY IF EXISTS "technicians_update_all" ON public.technicians;
DROP POLICY IF EXISTS "technicians_delete_all" ON public.technicians;
CREATE POLICY "technicians_select_all" ON public.technicians FOR SELECT USING (true);
CREATE POLICY "technicians_insert_all" ON public.technicians FOR INSERT WITH CHECK (true);
CREATE POLICY "technicians_update_all" ON public.technicians FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "technicians_delete_all" ON public.technicians FOR DELETE USING (true);

-- Policies: tickets
DROP POLICY IF EXISTS "tickets_select_all" ON public.tickets;
DROP POLICY IF EXISTS "tickets_insert_all" ON public.tickets;
DROP POLICY IF EXISTS "tickets_update_all" ON public.tickets;
DROP POLICY IF EXISTS "tickets_delete_all" ON public.tickets;
CREATE POLICY "tickets_select_all" ON public.tickets FOR SELECT USING (true);
CREATE POLICY "tickets_insert_all" ON public.tickets FOR INSERT WITH CHECK (true);
CREATE POLICY "tickets_update_all" ON public.tickets FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "tickets_delete_all" ON public.tickets FOR DELETE USING (true);

-- Policies: notifications
DROP POLICY IF EXISTS "notifications_select_all" ON public.notifications;
DROP POLICY IF EXISTS "notifications_insert_all" ON public.notifications;
DROP POLICY IF EXISTS "notifications_update_all" ON public.notifications;
DROP POLICY IF EXISTS "notifications_delete_all" ON public.notifications;
CREATE POLICY "notifications_select_all" ON public.notifications FOR SELECT USING (true);
CREATE POLICY "notifications_insert_all" ON public.notifications FOR INSERT WITH CHECK (true);
CREATE POLICY "notifications_update_all" ON public.notifications FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "notifications_delete_all" ON public.notifications FOR DELETE USING (true);

-- Policies: line_webhook_events
DROP POLICY IF EXISTS "line_webhook_events_select_all" ON public.line_webhook_events;
DROP POLICY IF EXISTS "line_webhook_events_insert_all" ON public.line_webhook_events;
DROP POLICY IF EXISTS "line_webhook_events_update_all" ON public.line_webhook_events;
DROP POLICY IF EXISTS "line_webhook_events_delete_all" ON public.line_webhook_events;
CREATE POLICY "line_webhook_events_select_all" ON public.line_webhook_events FOR SELECT USING (true);
CREATE POLICY "line_webhook_events_insert_all" ON public.line_webhook_events FOR INSERT WITH CHECK (true);
CREATE POLICY "line_webhook_events_update_all" ON public.line_webhook_events FOR UPDATE USING (true) WITH CHECK (true);
CREATE POLICY "line_webhook_events_delete_all" ON public.line_webhook_events FOR DELETE USING (true);

-- ============================================================================
-- STORAGE BUCKET (Public Access + Policies สำหรับ Authenticated & Testing)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'ticket-images',
  'ticket-images',
  true,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
  public = true,
  file_size_limit = 5242880;

DROP POLICY IF EXISTS "ticket_images_public_select" ON storage.objects;
DROP POLICY IF EXISTS "ticket_images_auth_insert" ON storage.objects;
DROP POLICY IF EXISTS "ticket_images_auth_update" ON storage.objects;
DROP POLICY IF EXISTS "ticket_images_auth_delete" ON storage.objects;

CREATE POLICY "ticket_images_public_select"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'ticket-images');

CREATE POLICY "ticket_images_auth_insert"
  ON storage.objects FOR INSERT
  TO authenticated, anon
  WITH CHECK (bucket_id = 'ticket-images');

CREATE POLICY "ticket_images_auth_update"
  ON storage.objects FOR UPDATE
  TO authenticated, anon
  USING (bucket_id = 'ticket-images')
  WITH CHECK (bucket_id = 'ticket-images');

CREATE POLICY "ticket_images_auth_delete"
  ON storage.objects FOR DELETE
  TO authenticated, anon
  USING (bucket_id = 'ticket-images');

-- ============================================================================
-- ฟังก์ชั่นสร้างข้อมูลตัวอย่าง (Sample Data Seeder Function)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.seed_field_service_sample_data()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tech1 UUID := '11111111-1111-4111-8111-111111111101';
  v_tech2 UUID := '11111111-1111-4111-8111-111111111102';
  v_tech3 UUID := '11111111-1111-4111-8111-111111111103';
  v_ticket1 UUID := '22222222-2222-4222-8222-222222222201';
  v_ticket2 UUID := '22222222-2222-4222-8222-222222222202';
  v_ticket3 UUID := '22222222-2222-4222-8222-222222222203';
  v_ticket4 UUID := '22222222-2222-4222-8222-222222222204';
BEGIN
  -- สถานะงานซ่อม
  INSERT INTO public.ticket_status (code, label_th, color_hex, sort_order, description) VALUES
    ('new', 'รับเรื่องใหม่', '#2563eb', 1, 'คำร้องแจ้งซ่อมใหม่จากเว็บหรือ LINE LIFF'),
    ('assigned', 'มอบหมายช่างแล้ว', '#7c3aed', 2, 'จ่ายงานให้ช่างเทคนิคเรียบร้อย'),
    ('traveling', 'กำลังเดินทาง', '#d97706', 3, 'ช่างกำลังเดินทางไปยังพิกัดหน้างาน GPS'),
    ('in_progress', 'กำลังซ่อมบำรุง', '#0891b2', 4, 'ช่างเช็กอินหน้างานและดำเนินการซ่อม'),
    ('completed', 'ซ่อมเสร็จสิ้น', '#16a34a', 5, 'ปิดงานเรียบร้อยและแจ้งผลกลับ LINE ลูกค้าแล้ว'),
    ('cancelled', 'ยกเลิกงาน', '#64748b', 6, 'ยกเลิกคำร้องแจ้งซ่อม')
  ON CONFLICT (code) DO UPDATE SET
    label_th = EXCLUDED.label_th,
    color_hex = EXCLUDED.color_hex,
    sort_order = EXCLUDED.sort_order;

  -- ข้อมูลทีมช่างภาคสนาม
  INSERT INTO public.technicians (id, full_name, phone, specialty, business_unit, line_user_id, current_lat, current_lng, status) VALUES
    (v_tech1, 'ประเสริฐ สุขสวัสดิ์', '081-442-8910', 'ระบบไฟฟ้า & ปรับอากาศอาคาร', 'condo', 'Utech_prasert_01', 13.7468, 100.5349, 'on_job'),
    (v_tech2, 'ณัฐพงษ์ กิตติคุณ', '089-771-3204', 'เครื่องจักรอุตสาหกรรม & PLC', 'factory', 'Utech_nattapong_02', 13.6892, 100.6085, 'available'),
    (v_tech3, 'วิไลลักษณ์ ใจดี', '086-519-4421', 'เครื่องใช้ไฟฟ้า Inverter & IoT', 'appliance', 'Utech_wilailuck_03', 13.7649, 100.5682, 'on_job')
  ON CONFLICT (id) DO NOTHING;

  -- ข้อมูลใบแจ้งซ่อมตัวอย่าง 3 กลุ่มธุรกิจ
  INSERT INTO public.tickets (id, ticket_code, title, description, business_type, customer_name, customer_phone, customer_line_id, location_address, lat, lng, priority, status_code, technician_id, scheduled_at, source_channel) VALUES
    (v_ticket1, 'REQ-2026-001', 'ท่อน้ำทิ้งแอร์รั่วซึมฝ้าเพดาน ห้อง 1204', 'มีน้ำหยดจากฝ้าห้องนั่งเล่น แจ้งผ่าน LINE LIFF พร้อมแนบภาพจุดรั่ว', 'condo', 'คุณกิตติยา วงศ์สุวรรณ', '082-334-1190', 'Uline_kittiya_88', 'The Metropolis Condo สุขุมวิท 39 ชั้น 12 ห้อง 1204', 13.7367, 100.5715, 'high', 'traveling', v_tech1, NOW() + INTERVAL '45 minutes', 'line_liff'),
    (v_ticket2, 'REQ-2026-002', 'ปั๊มไฮดรอลิกไลน์บรรจุภัณฑ์ B แรงดันตก', 'แรงดันตกเหลือ 45 bar ระหว่างเดินเครื่องกะเช้า ต้องตรวจเช็กวาล์ว', 'factory', 'บจก. สยามแพ็คเกจจิ้ง (นิคมฯ บางปู)', '02-709-4411', 'Uline_siampack_01', 'นิคมอุตสาหกรรมบางปู ซอย 5C สมุทรปราการ', 13.5396, 100.6542, 'urgent', 'assigned', v_tech2, NOW() + INTERVAL '2 hours', 'web'),
    (v_ticket3, 'REQ-2026-003', 'เครื่องซักผ้าฝาหน้า Error Code 4E ไม่จ่ายน้ำ', 'เปิดเครื่องแล้วน้ำไม่เข้าถัง ตรวจสอบวาล์วน้ำเข้าและบอร์ด', 'appliance', 'คุณธนากร เจริญสุข', '091-882-5501', 'Uline_thanakorn_24', 'หมู่บ้านกลางเมือง ลาดพร้าว 71 ซอยนาคนิวาส 18', 13.8024, 100.6097, 'medium', 'in_progress', v_tech3, NOW() + INTERVAL '30 minutes', 'line_liff'),
    (v_ticket4, 'REQ-2026-004', 'ลิฟต์โดยสาร Tower B มีเสียงดังผิดปกติชั้น 8', 'ผู้พักอาศัยแจ้งมีเสียงสั่นสะเทือนขณะเปิดประตูลิฟต์', 'condo', 'นิติบุคคลอาคารชุด ลุมพินี พาร์ค', '02-551-9902', 'Uline_juristic_lp', 'Lumpini Park พระราม 9 - รัชดา', 13.7582, 100.5738, 'high', 'completed', v_tech1, NOW() - INTERVAL '3 hours', 'web')
  ON CONFLICT (ticket_code) DO NOTHING;

  -- ตัวอย่าง Push Notification
  INSERT INTO public.notifications (ticket_id, target_type, recipient_name, channel, message, scheduled_for, is_sent) VALUES
    (v_ticket1, 'both', 'ประเสริฐ สุขสวัสดิ์ & คุณกิตติยา วงศ์สุวรรณ', 'Technician App + LINE Push', 'แจ้งเตือนนัดหมาย REQ-2026-001: ช่างประเสริฐกำลังเดินทางไปยังสุขุมวิท 39 (ETA 15 นาที)', NOW() + INTERVAL '45 minutes', true),
    (v_ticket2, 'technician_app', 'ณัฐพงษ์ กิตติคุณ', 'Technician App Push', 'งานด่วน REQ-2026-002: ปั๊มไฮดรอลิกนิคมฯ บางปู นัดเข้าซ่อมในอีก 2 ชั่วโมง', NOW() + INTERVAL '2 hours', true)
  ON CONFLICT DO NOTHING;

  -- ตัวอย่าง LINE Webhook Log
  INSERT INTO public.line_webhook_events (event_type, direction, line_user_id, ticket_code, payload, status) VALUES
    ('liff_submit', 'inbound', 'Uline_kittiya_88', 'REQ-2026-001', '{"source":"LINE_LIFF","unit":"1204","issue":"ท่อน้ำทิ้งแอร์รั่ว"}'::jsonb, 'processed'),
    ('status_push', 'outbound', 'Uline_kittiya_88', 'REQ-2026-001', '{"type":"flex","altText":"อัปเดตสถานะงานซ่อม REQ-2026-001: กำลังเดินทาง"}'::jsonb, 'delivered')
  ON CONFLICT DO NOTHING;

  RETURN jsonb_build_object('status', 'ok', 'message', 'สร้างข้อมูลตัวอย่าง FieldOps TH เรียบร้อยแล้ว');
END;
$$;

-- รันฟังก์ชั่นสร้างข้อมูลตัวอย่างทันที
SELECT public.seed_field_service_sample_data();
