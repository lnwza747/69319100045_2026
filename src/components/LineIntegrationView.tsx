import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Loader2,
  MessageSquare,
  RotateCcw,
  Send,
  Smartphone,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BUSINESS_UNITS } from '../data/sampleData';
import { getStatusLabel } from '../lib/dbClient';
import type {
  BusinessType,
  LineWebhookEvent,
  Technician,
  Ticket,
  TicketPriority,
  TicketStatusItem,
} from '../types';
import { formatThaiDateTime } from '../utils/geo';
import type { CompressedImageResult } from '../utils/imageCompressor';
import { ImageUploadCompressor } from './ImageUploadCompressor';

interface LineIntegrationViewProps {
  tickets: Ticket[];
  technicians: Technician[];
  statuses: TicketStatusItem[];
  webhookEvents: LineWebhookEvent[];
  isSubmittingLiff: boolean;
  onSubmitLiffTicket: (payload: {
    title: string;
    description: string;
    business_type: BusinessType;
    customer_name: string;
    customer_phone: string;
    customer_line_id: string;
    location_address: string;
    lat: number;
    lng: number;
    priority: TicketPriority;
    compressedImage: CompressedImageResult | null;
  }) => Promise<Ticket | null>;
}

export function LineIntegrationView({
  tickets,
  technicians,
  statuses,
  webhookEvents,
  isSubmittingLiff,
  onSubmitLiffTicket,
}: LineIntegrationViewProps) {
  const [businessType, setBusinessType] = useState<BusinessType>('condo');
  const [customerName, setCustomerName] = useState('คุณพิมพ์ชนก ศิริวัฒน์');
  const [customerPhone, setCustomerPhone] = useState('085-912-3304');
  const [customerLineId, setCustomerLineId] = useState('Uline_pimchanok_99');
  const [title, setTitle] = useState('ไฟทางเดินหน้าห้องกระพริบและเบรกเกอร์ตัด');
  const [locationAddress, setLocationAddress] = useState('Noble Ploenchit Tower C ชั้น 15 ห้อง 1508');
  const [description, setDescription] = useState('แจ้งผ่าน LINE LIFF ขอให้ช่างเข้าตรวจเช็กช่วงบ่าย');
  const [priority, setPriority] = useState<TicketPriority>('high');
  const [compressedImage, setCompressedImage] = useState<CompressedImageResult | null>(null);
  const [directionFilter, setDirectionFilter] = useState<'all' | 'inbound' | 'outbound'>('all');
  const [liffSuccessCode, setLiffSuccessCode] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const handleResetLiff = () => {
    setCustomerName('');
    setCustomerPhone('');
    setCustomerLineId('');
    setTitle('');
    setLocationAddress('');
    setDescription('');
    setCompressedImage(null);
    setFormError(null);
    setLiffSuccessCode(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setLiffSuccessCode(null);
    if (!title.trim() || !customerName.trim() || !locationAddress.trim()) {
      setFormError('กรุณากรอกชื่อผู้แจ้ง อาการที่พบ และสถานที่ให้ครบถ้วน');
      return;
    }

    const baseLat = businessType === 'factory' ? 13.541 : businessType === 'appliance' ? 13.791 : 13.743;
    const baseLng = businessType === 'factory' ? 100.659 : businessType === 'appliance' ? 100.618 : 100.549;

    const created = await onSubmitLiffTicket({
      title: title.trim(),
      description: description.trim(),
      business_type: businessType,
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim() || '080-000-0000',
      customer_line_id: customerLineId.trim() || `Uline_${Date.now().toString().slice(-5)}`,
      location_address: locationAddress.trim(),
      lat: baseLat + (Math.random() - 0.5) * 0.015,
      lng: baseLng + (Math.random() - 0.5) * 0.015,
      priority,
      compressedImage,
    });

    if (created) {
      setLiffSuccessCode(created.ticket_code);
      setCompressedImage(null);
    }
  };

  const latestTicket = tickets[0] ?? null;
  const latestTicketStatus = latestTicket
    ? getStatusLabel(statuses, latestTicket.status_code)
    : null;
  const latestTech = latestTicket?.technician_id
    ? technicians.find((t) => t.id === latestTicket.technician_id)
    : null;

  const filteredEvents = webhookEvents.filter((ev) =>
    directionFilter === 'all' ? true : ev.direction === directionFilter
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* ซ้าย: แบบฟอร์ม LINE LIFF แจ้งซ่อม */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="bg-emerald-700 text-white px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4" />
            <div>
              <div className="text-sm font-semibold">LINE LIFF — แบบฟอร์มแจ้งซ่อมลูกค้า</div>
              <div className="text-xs text-emerald-100">
                ส่งข้อมูลเข้า Webhook → จ่ายงานช่างอัตโนมัติ
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetLiff}
            className="text-xs text-emerald-100 hover:text-white inline-flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            ล้างค่า
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-4 space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              กลุ่มบริการ (Business Unit)
            </label>
            <select
              value={businessType}
              onChange={(e) => setBusinessType(e.target.value as BusinessType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {BUSINESS_UNITS.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                ชื่อผู้แจ้งใน LINE *
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">เบอร์ติดต่อ</label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                LINE User ID (LIFF Profile)
              </label>
              <input
                type="text"
                value={customerLineId}
                onChange={(e) => setCustomerLineId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ความเร่งด่วน</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="low">ต่ำ</option>
                <option value="medium">ปกติ</option>
                <option value="high">เร่งด่วน</option>
                <option value="urgent">ฉุกเฉิน</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              อาการเสีย / หัวข้อแจ้งซ่อม *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              สถานที่ / ห้องชุด / จุดติดตั้ง *
            </label>
            <input
              type="text"
              value={locationAddress}
              onChange={(e) => setLocationAddress(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">หมายเหตุ</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <ImageUploadCompressor value={compressedImage} onChange={setCompressedImage} compact />

          {formError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </div>
          )}

          {liffSuccessCode && (
            <div className="flex items-start gap-2 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <div>
                <div className="font-semibold">
                  รับเรื่องผ่าน LINE LIFF สำเร็จ ({liffSuccessCode})
                </div>
                <div className="text-emerald-700 mt-0.5">
                  ระบบส่งต่อข้อมูลให้ช่างที่ตรงสายงานและยิงข้อความยืนยันกลับไปยัง LINE ผู้แจ้งแล้ว
                </div>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmittingLiff}
            className="w-full py-2.5 px-4 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {isSubmittingLiff ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            ส่งคำร้องแจ้งซ่อมผ่าน LINE LIFF
          </button>
        </form>
      </div>

      {/* ขวา: ตัวอย่าง LINE Flex Message และ Webhook Event Log */}
      <div className="lg:col-span-7 space-y-5">
        {/* ตัวอย่าง LINE Status Flex Message ที่ตอบกลับลูกค้าอัตโนมัติ */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                ข้อความแจ้งสถานะอัตโนมัติกลับไปยัง LINE ผู้แจ้ง (LINE Messaging API)
              </h3>
              <p className="text-xs text-slate-500">
                อัปเดตอัตโนมัติทุกครั้งที่รับเรื่องผ่าน LIFF หรือเมื่อช่างเปลี่ยนสถานะงานซ่อม
              </p>
            </div>
            <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0" />
          </div>

          {latestTicket && latestTicketStatus ? (
            <div className="bg-slate-100 rounded-xl p-4">
              <div className="max-w-sm bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
                <div className="px-4 py-2.5 bg-slate-900 text-white flex items-center justify-between text-xs">
                  <span className="font-medium">แจ้งเตือนสถานะงานซ่อม</span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {latestTicket.ticket_code}
                  </span>
                </div>
                <div className="p-4 space-y-2.5 text-xs">
                  <div className="text-sm font-semibold text-slate-900">{latestTicket.title}</div>
                  <div className="flex items-center justify-between py-1.5 border-y border-slate-100">
                    <span className="text-slate-500">สถานะล่าสุด</span>
                    <span
                      className="font-semibold"
                      style={{ color: latestTicketStatus.color_hex }}
                    >
                      {latestTicketStatus.label_th}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">ผู้รับผิดชอบ</span>
                    <span className="font-medium text-slate-800">
                      {latestTech ? `${latestTech.full_name} (${latestTech.phone})` : 'กำลังจัดคิวช่าง'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">LINE ID ปลายทาง</span>
                    <span className="font-mono text-slate-700">{latestTicket.customer_line_id}</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500 py-4 text-center">ยังไม่มีข้อมูลใบงาน</div>
          )}
        </section>

        {/* Webhook Event Stream */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                บันทึกการทำงาน Webhook & LINE API
              </h3>
              <p className="text-xs text-slate-500">
                เก็บ Log ทั้งขาเข้า (LIFF / Webhook) และขาออก (LINE Push Notification)
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'ทั้งหมด' },
                  { id: 'inbound', label: 'ขาเข้า (LIFF)' },
                  { id: 'outbound', label: 'ขาออก (LINE Push)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDirectionFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    directionFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200 max-h-[380px] overflow-y-auto">
            {filteredEvents.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                ยังไม่มีประวัติ Webhook ในหมวดนี้
              </div>
            ) : (
              filteredEvents.map((ev) => (
                <div key={ev.id} className="p-3.5 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-medium text-slate-900">
                      {ev.direction === 'inbound' ? (
                        <ArrowDownLeft className="w-3.5 h-3.5 text-blue-600" />
                      ) : (
                        <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      <span>
                        {ev.direction === 'inbound' ? 'Inbound Webhook' : 'Outbound LINE Push'} ·{' '}
                        <span className="font-mono">{ev.ticket_code}</span>
                      </span>
                    </div>
                    <span className="text-slate-500 tabular-nums">
                      {formatThaiDateTime(ev.created_at)}
                    </span>
                  </div>
                  <div className="text-slate-600 font-mono text-[11px] bg-slate-50 border border-slate-200 rounded-md p-2 overflow-x-auto">
                    {JSON.stringify(ev.payload)}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
