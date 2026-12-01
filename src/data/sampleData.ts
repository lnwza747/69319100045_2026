import techAvatarSomchai from '../assets/images/tech_avatar_somchai_1796099034806.jpg';
import techAvatarNattapong from '../assets/images/tech_avatar_nattapong_1796099035665.jpg';
import techAvatarWichai from '../assets/images/tech_avatar_wichai_1796099035709.jpg';
import type {
  LineWebhookEvent,
  PushNotificationRecord,
  Technician,
  Ticket,
  TicketStatusItem,
} from '../types';

export const BUSINESS_UNITS = [
  {
    code: 'condo' as const,
    label: 'นิติบุคคลอาคารชุด',
    shortLabel: 'อาคารชุด',
    description: 'ซ่อมบำรุงพื้นที่ส่วนกลาง ลิฟต์ ประปา ไฟฟ้า และห้องชุด',
  },
  {
    code: 'appliance' as const,
    label: 'ศูนย์บริการเครื่องใช้ไฟฟ้า',
    shortLabel: 'เครื่องใช้ไฟฟ้า',
    description: 'รับประกันหลังการขาย แอร์ ตู้เย็น เครื่องซักผ้า Inverter',
  },
  {
    code: 'factory' as const,
    label: 'บริการซ่อมบำรุงโรงงาน',
    shortLabel: 'ซ่อมบำรุงโรงงาน',
    description: 'PM/CM เครื่องจักร ปั๊มลม ไฮดรอลิก และระบบไฟฟ้าโรงงาน',
  },
];

export const PRIORITY_LABELS: Record<
  Ticket['priority'],
  { label: string; colorClass: string }
> = {
  low: { label: 'ต่ำ', colorClass: 'text-slate-600' },
  medium: { label: 'ปกติ', colorClass: 'text-blue-700' },
  high: { label: 'เร่งด่วน', colorClass: 'text-amber-700' },
  urgent: { label: 'ฉุกเฉิน', colorClass: 'text-red-700' },
};

export const DEFAULT_STATUSES: TicketStatusItem[] = [
  { code: 'new', label_th: 'รับเรื่องใหม่', color_hex: '#2563eb', sort_order: 1, description: 'คำร้องแจ้งซ่อมใหม่จากเว็บหรือ LINE LIFF' },
  { code: 'assigned', label_th: 'มอบหมายช่างแล้ว', color_hex: '#7c3aed', sort_order: 2, description: 'จ่ายงานให้ช่างเทคนิคเรียบร้อย' },
  { code: 'traveling', label_th: 'กำลังเดินทาง', color_hex: '#d97706', sort_order: 3, description: 'ช่างกำลังเดินทางไปยังพิกัดหน้างาน GPS' },
  { code: 'in_progress', label_th: 'กำลังซ่อมบำรุง', color_hex: '#0891b2', sort_order: 4, description: 'ช่างเช็กอินหน้างานและดำเนินการซ่อม' },
  { code: 'completed', label_th: 'ซ่อมเสร็จสิ้น', color_hex: '#16a34a', sort_order: 5, description: 'ปิดงานเรียบร้อยและแจ้งผลกลับ LINE ลูกค้าแล้ว' },
  { code: 'cancelled', label_th: 'ยกเลิกงาน', color_hex: '#64748b', sort_order: 6, description: 'ยกเลิกคำร้องแจ้งซ่อม' },
];

export const TECH_LOCAL_AVATARS: Record<string, string> = {
  '11111111-1111-4111-8111-111111111101': techAvatarSomchai,
  '11111111-1111-4111-8111-111111111102': techAvatarNattapong,
  '11111111-1111-4111-8111-111111111103': techAvatarWichai,
};

export const SAMPLE_TECHNICIANS: Technician[] = [
  {
    id: '11111111-1111-4111-8111-111111111101',
    full_name: 'ประเสริฐ สุขสวัสดิ์',
    phone: '081-442-8910',
    specialty: 'ระบบไฟฟ้า & ปรับอากาศอาคาร',
    business_unit: 'condo',
    line_user_id: 'Utech_prasert_01',
    current_lat: 13.7468,
    current_lng: 100.5349,
    status: 'on_job',
    avatar_url: techAvatarSomchai,
  },
  {
    id: '11111111-1111-4111-8111-111111111102',
    full_name: 'ณัฐพงษ์ กิตติคุณ',
    phone: '089-771-3204',
    specialty: 'เครื่องจักรอุตสาหกรรม & PLC',
    business_unit: 'factory',
    line_user_id: 'Utech_nattapong_02',
    current_lat: 13.6892,
    current_lng: 100.6085,
    status: 'available',
    avatar_url: techAvatarNattapong,
  },
  {
    id: '11111111-1111-4111-8111-111111111103',
    full_name: 'วิไลลักษณ์ ใจดี',
    phone: '086-519-4421',
    specialty: 'เครื่องใช้ไฟฟ้า Inverter & IoT',
    business_unit: 'appliance',
    line_user_id: 'Utech_wilailuck_03',
    current_lat: 13.7649,
    current_lng: 100.5682,
    status: 'on_job',
    avatar_url: techAvatarWichai,
  },
];

const nowMs = Date.now();

export const SAMPLE_TICKETS: Ticket[] = [
  {
    id: '22222222-2222-4222-8222-222222222201',
    ticket_code: 'REQ-2026-001',
    title: 'ท่อน้ำทิ้งแอร์รั่วซึมฝ้าเพดาน ห้อง 1204',
    description: 'มีน้ำหยดจากฝ้าห้องนั่งเล่น แจ้งผ่าน LINE LIFF พร้อมแนบภาพจุดรั่ว',
    business_type: 'condo',
    customer_name: 'คุณกิตติยา วงศ์สุวรรณ',
    customer_phone: '082-334-1190',
    customer_line_id: 'Uline_kittiya_88',
    location_address: 'The Metropolis Condo สุขุมวิท 39 ชั้น 12 ห้อง 1204',
    lat: 13.7367,
    lng: 100.5715,
    priority: 'high',
    status_code: 'traveling',
    technician_id: '11111111-1111-4111-8111-111111111101',
    scheduled_at: new Date(nowMs + 45 * 60000).toISOString(),
    image_url: null,
    resolution_notes: null,
    source_channel: 'line_liff',
    created_at: new Date(nowMs - 90 * 60000).toISOString(),
    updated_at: new Date(nowMs - 25 * 60000).toISOString(),
  },
  {
    id: '22222222-2222-4222-8222-222222222202',
    ticket_code: 'REQ-2026-002',
    title: 'ปั๊มไฮดรอลิกไลน์บรรจุภัณฑ์ B แรงดันตก',
    description: 'แรงดันตกเหลือ 45 bar ระหว่างเดินเครื่องกะเช้า ต้องตรวจเช็กวาล์ว',
    business_type: 'factory',
    customer_name: 'บจก. สยามแพ็คเกจจิ้ง (นิคมฯ บางปู)',
    customer_phone: '02-709-4411',
    customer_line_id: 'Uline_siampack_01',
    location_address: 'นิคมอุตสาหกรรมบางปู ซอย 5C สมุทรปราการ',
    lat: 13.5396,
    lng: 100.6542,
    priority: 'urgent',
    status_code: 'assigned',
    technician_id: '11111111-1111-4111-8111-111111111102',
    scheduled_at: new Date(nowMs + 120 * 60000).toISOString(),
    image_url: null,
    resolution_notes: null,
    source_channel: 'web',
    created_at: new Date(nowMs - 140 * 60000).toISOString(),
    updated_at: new Date(nowMs - 60 * 60000).toISOString(),
  },
  {
    id: '22222222-2222-4222-8222-222222222203',
    ticket_code: 'REQ-2026-003',
    title: 'เครื่องซักผ้าฝาหน้า Error Code 4E ไม่จ่ายน้ำ',
    description: 'เปิดเครื่องแล้วน้ำไม่เข้าถัง ตรวจสอบวาล์วน้ำเข้าและบอร์ด',
    business_type: 'appliance',
    customer_name: 'คุณธนากร เจริญสุข',
    customer_phone: '091-882-5501',
    customer_line_id: 'Uline_thanakorn_24',
    location_address: 'หมู่บ้านกลางเมือง ลาดพร้าว 71 ซอยนาคนิวาส 18',
    lat: 13.8024,
    lng: 100.6097,
    priority: 'medium',
    status_code: 'in_progress',
    technician_id: '11111111-1111-4111-8111-111111111103',
    scheduled_at: new Date(nowMs + 30 * 60000).toISOString(),
    image_url: null,
    resolution_notes: null,
    source_channel: 'line_liff',
    created_at: new Date(nowMs - 210 * 60000).toISOString(),
    updated_at: new Date(nowMs - 15 * 60000).toISOString(),
  },
  {
    id: '22222222-2222-4222-8222-222222222204',
    ticket_code: 'REQ-2026-004',
    title: 'ลิฟต์โดยสาร Tower B มีเสียงดังผิดปกติชั้น 8',
    description: 'ผู้พักอาศัยแจ้งมีเสียงสั่นสะเทือนขณะเปิดประตูลิฟต์ ตรวจสอบรางประตูแล้ว',
    business_type: 'condo',
    customer_name: 'นิติบุคคลอาคารชุด ลุมพินี พาร์ค',
    customer_phone: '02-551-9902',
    customer_line_id: 'Uline_juristic_lp',
    location_address: 'Lumpini Park พระราม 9 - รัชดา',
    lat: 13.7582,
    lng: 100.5738,
    priority: 'high',
    status_code: 'completed',
    technician_id: '11111111-1111-4111-8111-111111111101',
    scheduled_at: new Date(nowMs - 180 * 60000).toISOString(),
    image_url: null,
    resolution_notes: 'ปรับตั้งรางประตูลิฟต์และหล่อลื่นลูกปืนชั้น 8 เรียบร้อย ทดสอบวิ่ง 10 รอบปกติ',
    source_channel: 'web',
    created_at: new Date(nowMs - 400 * 60000).toISOString(),
    updated_at: new Date(nowMs - 120 * 60000).toISOString(),
  },
];

export const SAMPLE_NOTIFICATIONS: PushNotificationRecord[] = [
  {
    id: '33333333-3333-4333-8333-333333333301',
    ticket_id: '22222222-2222-4222-8222-222222222201',
    target_type: 'both',
    recipient_name: 'ประเสริฐ สุขสวัสดิ์ & คุณกิตติยา วงศ์สุวรรณ',
    channel: 'Technician App + LINE Push',
    message: 'แจ้งเตือนนัดหมาย REQ-2026-001: ช่างประเสริฐกำลังเดินทางไปยังสุขุมวิท 39 (ETA 15 นาที)',
    scheduled_for: new Date(nowMs + 45 * 60000).toISOString(),
    is_sent: true,
    sent_at: new Date(nowMs - 10 * 60000).toISOString(),
    created_at: new Date(nowMs - 10 * 60000).toISOString(),
  },
  {
    id: '33333333-3333-4333-8333-333333333302',
    ticket_id: '22222222-2222-4222-8222-222222222202',
    target_type: 'technician_app',
    recipient_name: 'ณัฐพงษ์ กิตติคุณ',
    channel: 'Technician App Push',
    message: 'งานด่วน REQ-2026-002: ปั๊มไฮดรอลิกนิคมฯ บางปู นัดเข้าซ่อมในอีก 2 ชั่วโมง',
    scheduled_for: new Date(nowMs + 120 * 60000).toISOString(),
    is_sent: true,
    sent_at: new Date(nowMs - 30 * 60000).toISOString(),
    created_at: new Date(nowMs - 30 * 60000).toISOString(),
  },
];

export const SAMPLE_WEBHOOK_EVENTS: LineWebhookEvent[] = [
  {
    id: '44444444-4444-4444-8444-444444444401',
    event_type: 'liff_submit',
    direction: 'inbound',
    line_user_id: 'Uline_kittiya_88',
    ticket_code: 'REQ-2026-001',
    payload: {
      source: 'LINE_LIFF',
      business_type: 'condo',
      unit: '1204',
      issue: 'ท่อน้ำทิ้งแอร์รั่วซึมฝ้าเพดาน',
    },
    status: 'processed',
    created_at: new Date(nowMs - 90 * 60000).toISOString(),
  },
  {
    id: '44444444-4444-4444-8444-444444444402',
    event_type: 'status_push',
    direction: 'outbound',
    line_user_id: 'Uline_kittiya_88',
    ticket_code: 'REQ-2026-001',
    payload: {
      type: 'flex',
      altText: 'อัปเดตสถานะงานซ่อม REQ-2026-001: กำลังเดินทาง',
      technician: 'ประเสริฐ สุขสวัสดิ์',
    },
    status: 'delivered',
    created_at: new Date(nowMs - 25 * 60000).toISOString(),
  },
];
