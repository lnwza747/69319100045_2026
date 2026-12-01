import { Check, Loader2, MapPin, Phone, Send, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BUSINESS_UNITS, PRIORITY_LABELS } from '../data/sampleData';
import { getStatusLabel } from '../lib/dbClient';
import type { Technician, Ticket, TicketStatusCode, TicketStatusItem } from '../types';
import { formatThaiDateTime } from '../utils/geo';
import { ResilientImage } from './ResilientImage';

interface TicketDetailDrawerProps {
  ticket: Ticket | null;
  statuses: TicketStatusItem[];
  technicians: Technician[];
  isUpdating: boolean;
  onClose: () => void;
  onUpdateTicket: (
    ticketId: string,
    updates: Partial<Pick<Ticket, 'status_code' | 'technician_id' | 'scheduled_at' | 'resolution_notes'>>
  ) => Promise<void>;
  onDeleteTicket: (ticketId: string) => Promise<void>;
  onOpenOnMap: (ticketId: string) => void;
}

export function TicketDetailDrawer({
  ticket,
  statuses,
  technicians,
  isUpdating,
  onClose,
  onUpdateTicket,
  onDeleteTicket,
  onOpenOnMap,
}: TicketDetailDrawerProps) {
  const [statusCode, setStatusCode] = useState<TicketStatusCode>('new');
  const [techId, setTechId] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [scheduledLocal, setScheduledLocal] = useState<string>('');

  useEffect(() => {
    if (!ticket) return;
    setStatusCode(ticket.status_code);
    setTechId(ticket.technician_id ?? '');
    setNotes(ticket.resolution_notes ?? '');
    if (ticket.scheduled_at) {
      const d = new Date(ticket.scheduled_at);
      const localIso = new Date(d.getTime() - d.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);
      setScheduledLocal(localIso);
    } else {
      setScheduledLocal('');
    }
  }, [ticket]);

  if (!ticket) return null;

  const statusInfo = getStatusLabel(statuses, ticket.status_code);
  const businessLabel =
    BUSINESS_UNITS.find((b) => b.code === ticket.business_type)?.label ?? ticket.business_type;
  const priorityInfo = PRIORITY_LABELS[ticket.priority];

  const handleSave = async () => {
    await onUpdateTicket(ticket.id, {
      status_code: statusCode,
      technician_id: techId || null,
      resolution_notes: notes.trim() || null,
      scheduled_at: scheduledLocal ? new Date(scheduledLocal).toISOString() : null,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/40 flex justify-end">
      <div className="bg-white w-full max-w-lg h-full border-l border-slate-200 flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span>{ticket.ticket_code}</span>
              <span aria-hidden="true">·</span>
              <span>{ticket.source_channel === 'line_liff' ? 'LINE LIFF' : 'Web Portal'}</span>
            </div>
            <h3 className="text-base font-semibold text-slate-900 truncate mt-0.5">
              {ticket.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
            aria-label="ปิดรายละเอียด"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* รูปภาพหน้างานพร้อม Fallback */}
          <div>
            <div className="text-xs font-medium text-slate-500 mb-1.5">รูปภาพหน้างานที่แนบมา</div>
            <ResilientImage
              src={ticket.image_url}
              alt={`ภาพประกอบงาน ${ticket.ticket_code}`}
              className="w-full h-48 rounded-lg border border-slate-200"
              emptyLabel="ไม่มีภาพประกอบสำหรับใบงานนี้"
              errorLabel="ไม่สามารถโหลดรูปภาพได้ (ไฟล์อาจถูกลบหรือลิงก์ไม่ถูกต้อง)"
            />
          </div>

          {/* ข้อมูลเมตาแบบข้อความเรียบ */}
          <div className="grid grid-cols-2 gap-y-3 gap-x-4 py-3 border-y border-slate-200 text-sm">
            <div>
              <div className="text-xs text-slate-500">กลุ่มธุรกิจ</div>
              <div className="font-medium text-slate-800">{businessLabel}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">ระดับความเร่งด่วน</div>
              <div className={`font-medium ${priorityInfo.colorClass}`}>{priorityInfo.label}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">ผู้แจ้ง / ลูกค้า</div>
              <div className="font-medium text-slate-800">{ticket.customer_name}</div>
              <div className="text-xs text-slate-500 font-mono tabular-nums inline-flex items-center gap-1 mt-0.5">
                <Phone className="w-3 h-3" />
                {ticket.customer_phone}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">LINE User ID</div>
              <div className="font-mono text-xs text-slate-800 mt-0.5 break-all">
                {ticket.customer_line_id || 'ไม่ได้ระบุ'}
              </div>
            </div>
            <div className="col-span-2">
              <div className="text-xs text-slate-500">สถานที่และพิกัด GPS</div>
              <div className="text-slate-800 mt-0.5">{ticket.location_address}</div>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {ticket.lat.toFixed(5)}, {ticket.lng.toFixed(5)}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenOnMap(ticket.id)}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  ดูบนแผนที่ GPS ช่าง
                </button>
              </div>
            </div>
          </div>

          {ticket.description && (
            <div>
              <div className="text-xs font-medium text-slate-500 mb-1">รายละเอียดอาการ</div>
              <p className="text-sm text-slate-700 leading-relaxed">{ticket.description}</p>
            </div>
          )}

          {/* อัปเดตสถานะ & ส่ง LINE แจ้งกลับ */}
          <div className="space-y-3 pt-2 border-t border-slate-200">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">อัปเดตงานและแจ้ง LINE ลูกค้า</span>
              <span className="text-xs text-slate-500 tabular-nums">
                สถานะปัจจุบัน: <strong style={{ color: statusInfo.color_hex }}>{statusInfo.label_th}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">สถานะงานซ่อม</label>
                <select
                  value={statusCode}
                  onChange={(e) => setStatusCode(e.target.value as TicketStatusCode)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {statuses.map((s) => (
                    <option key={s.code} value={s.code}>
                      {s.label_th}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  ช่างผู้รับผิดชอบ
                </label>
                <select
                  value={techId}
                  onChange={(e) => setTechId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">ยังไม่มอบหมาย</option>
                  {technicians.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.full_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                เวลานัดหมาย ({formatThaiDateTime(ticket.scheduled_at)})
              </label>
              <input
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                บันทึกผลการตรวจเช็ก / ปิดงานซ่อม
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="บันทึกอะไหล่ที่เปลี่ยน ผลการแก้ไข หรือข้อความส่งกลับ LINE..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void onDeleteTicket(ticket.id)}
            disabled={isUpdating}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            ลบใบงาน
          </button>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isUpdating}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
          >
            {isUpdating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : statusCode !== ticket.status_code ? (
              <Send className="w-4 h-4" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            {statusCode !== ticket.status_code
              ? 'บันทึก & แจ้งสถานะกลับ LINE'
              : 'บันทึกการแก้ไข'}
          </button>
        </div>
      </div>
    </div>
  );
}
