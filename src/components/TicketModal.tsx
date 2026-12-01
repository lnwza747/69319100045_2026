import { Loader2, MapPin, RotateCcw, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { BUSINESS_UNITS } from '../data/sampleData';
import type { BusinessType, Technician, Ticket, TicketPriority } from '../types';
import type { CompressedImageResult } from '../utils/imageCompressor';
import { ImageUploadCompressor } from './ImageUploadCompressor';

interface TicketModalProps {
  isOpen: boolean;
  technicians: Technician[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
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
    technician_id: string | null;
    scheduled_at: string | null;
    compressedImage: CompressedImageResult | null;
  }) => Promise<void>;
}

const PRESET_LOCATIONS: Record<BusinessType, { address: string; lat: number; lng: number }> = {
  condo: {
    address: 'Life Asoke Rama 9 อาคาร A ชั้น 18',
    lat: 13.7538,
    lng: 100.5648,
  },
  appliance: {
    address: 'หมู่บ้านพฤกษาวิลล์ รามคำแหง-วงแหวน',
    lat: 13.7812,
    lng: 100.6742,
  },
  factory: {
    address: 'นิคมอุตสาหกรรมลาดกระบัง โซน EPZ 3',
    lat: 13.7398,
    lng: 100.7931,
  },
};

export function TicketModal({
  isOpen,
  technicians,
  isSubmitting,
  onClose,
  onSubmit,
}: TicketModalProps) {
  const [businessType, setBusinessType] = useState<BusinessType>('condo');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerLineId, setCustomerLineId] = useState('');
  const [locationAddress, setLocationAddress] = useState(PRESET_LOCATIONS.condo.address);
  const [lat, setLat] = useState<string>(String(PRESET_LOCATIONS.condo.lat));
  const [lng, setLng] = useState<string>(String(PRESET_LOCATIONS.condo.lng));
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [technicianId, setTechnicianId] = useState<string>('');
  const [scheduledAt, setScheduledAt] = useState<string>('');
  const [compressedImage, setCompressedImage] = useState<CompressedImageResult | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleResetFields = () => {
    setBusinessType('condo');
    setTitle('');
    setDescription('');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerLineId('');
    setLocationAddress('');
    setLat('13.7563');
    setLng('100.5018');
    setPriority('medium');
    setTechnicianId('');
    setScheduledAt('');
    setCompressedImage(null);
    setFormError(null);
  };

  const handleBusinessChange = (next: BusinessType) => {
    setBusinessType(next);
    const preset = PRESET_LOCATIONS[next];
    if (!locationAddress || Object.values(PRESET_LOCATIONS).some((p) => p.address === locationAddress)) {
      setLocationAddress(preset.address);
      setLat(String(preset.lat));
      setLng(String(preset.lng));
    }
  };

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) {
      setFormError('อุปกรณ์นี้ไม่รองรับ GPS Geolocation');
      return;
    }
    setLocatingGps(true);
    setFormError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(5));
        setLng(pos.coords.longitude.toFixed(5));
        setLocatingGps(false);
      },
      () => {
        setFormError('ไม่สามารถดึงพิกัด GPS ปัจจุบันได้ กรุณากรอกพิกัดหรือใช้พิกัดพื้นที่ตัวอย่าง');
        setLocatingGps(false);
      },
      { timeout: 6000 }
    );
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !customerName.trim() || !customerPhone.trim() || !locationAddress.trim()) {
      setFormError('กรุณากรอกหัวข้ออาการ ชื่อผู้แจ้ง เบอร์ติดต่อ และสถานที่ให้ครบถ้วน');
      return;
    }

    const parsedLat = Number(lat);
    const parsedLng = Number(lng);
    if (Number.isNaN(parsedLat) || Number.isNaN(parsedLng)) {
      setFormError('พิกัด Latitude / Longitude ต้องเป็นตัวเลขที่ถูกต้อง');
      return;
    }

    await onSubmit({
      title: title.trim(),
      description: description.trim(),
      business_type: businessType,
      customer_name: customerName.trim(),
      customer_phone: customerPhone.trim(),
      customer_line_id: customerLineId.trim() || `Uline_${Date.now().toString().slice(-4)}`,
      location_address: locationAddress.trim(),
      lat: parsedLat,
      lng: parsedLng,
      priority,
      technician_id: technicianId || null,
      scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      compressedImage,
    });
    handleResetFields();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-lg">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">เปิดใบแจ้งซ่อมใหม่ (Helpdesk Ticket)</h2>
            <p className="text-xs text-slate-500">
              รองรับนิติบุคคลอาคารชุด ศูนย์เครื่องใช้ไฟฟ้า และซ่อมบำรุงโรงงาน
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="p-5 overflow-y-auto space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">
              ประเภทธุรกิจบริการ
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {BUSINESS_UNITS.map((unit) => (
                <button
                  key={unit.code}
                  type="button"
                  onClick={() => handleBusinessChange(unit.code)}
                  className={`px-3 py-2.5 rounded-lg border text-left transition-colors ${
                    businessType === unit.code
                      ? 'border-blue-600 bg-blue-50 text-blue-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-sm font-medium">{unit.shortLabel}</div>
                  <div className="text-xs text-slate-500 truncate">{unit.label}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                หัวข้ออาการ / งานซ่อม *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="เช่น แอร์ไม่เย็น น้ำหยด, ปั๊มน้ำอาคารขัดข้อง, มอเตอร์สายพานร้อนผิดปกติ"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ชื่อผู้แจ้ง / ลูกค้า *
              </label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="เช่น คุณสมชาย / นิติฯ อาคาร A"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                เบอร์โทรศัพท์ติดต่อ *
              </label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="08X-XXX-XXXX"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                LINE User ID (สำหรับแจ้งเตือนกลับ)
              </label>
              <input
                type="text"
                value={customerLineId}
                onChange={(e) => setCustomerLineId(e.target.value)}
                placeholder="เว้นว่างเพื่อสร้างรหัส LINE อัตโนมัติ"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                ระดับความเร่งด่วน
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              >
                <option value="low">ต่ำ — ตรวจเช็กตามรอบ</option>
                <option value="medium">ปกติ — ภายใน 24 ชม.</option>
                <option value="high">เร่งด่วน — ภายใน 4 ชม.</option>
                <option value="urgent">ฉุกเฉิน — เข้าหน้างานทันที</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                สถานที่ / อาคาร / เลขห้อง / โรงงาน *
              </label>
              <input
                type="text"
                value={locationAddress}
                onChange={(e) => setLocationAddress(e.target.value)}
                placeholder="ระบุที่อยู่หรือจุดที่ต้องเข้าซ่อม"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                พิกัด GPS (Latitude)
              </label>
              <input
                type="text"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                พิกัด GPS (Longitude)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={lng}
                  onChange={(e) => setLng(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleUseCurrentGps}
                  disabled={locatingGps}
                  className="px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 inline-flex items-center gap-1"
                >
                  {locatingGps ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5" />
                  )}
                  GPS ฉัน
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                มอบหมายช่างภาคสนาม
              </label>
              <select
                value={technicianId}
                onChange={(e) => setTechnicianId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="">ยังไม่ระบุ (รอมอบหมาย)</option>
                {technicians.map((tech) => (
                  <option key={tech.id} value={tech.id}>
                    {tech.full_name} ({tech.specialty})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                เวลานัดหมายเข้าซ่อม (สำหรับแจ้งเตือน Push)
              </label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">
                รายละเอียดเพิ่มเติม
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="อาการเบื้องต้น รหัส Error หรือหมายเหตุการเข้าพื้นที่..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div className="sm:col-span-2">
              <ImageUploadCompressor
                value={compressedImage}
                onChange={setCompressedImage}
                compact
              />
            </div>
          </div>

          {formError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={handleResetFields}
              disabled={isSubmitting}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              ล้างค่าฟอร์ม
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                บันทึกใบแจ้งซ่อม
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
