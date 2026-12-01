import { BellRing, CalendarClock, CheckCircle2, Loader2, Send } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { PushNotificationRecord, Technician, Ticket } from '../types';
import { formatThaiDateTime } from '../utils/geo';

interface NotificationsViewProps {
  tickets: Ticket[];
  technicians: Technician[];
  notifications: PushNotificationRecord[];
  isSendingNotification: boolean;
  onSendReminder: (payload: {
    ticket: Ticket;
    targetType: PushNotificationRecord['target_type'];
    customMessage: string;
  }) => Promise<void>;
}

export function NotificationsView({
  tickets,
  technicians,
  notifications,
  isSendingNotification,
  onSendReminder,
}: NotificationsViewProps) {
  const scheduledTickets = useMemo(() => {
    return tickets
      .filter((t) => t.status_code !== 'completed' && t.status_code !== 'cancelled')
      .sort((a, b) => {
        const aTime = a.scheduled_at ? new Date(a.scheduled_at).getTime() : Number.MAX_SAFE_INTEGER;
        const bTime = b.scheduled_at ? new Date(b.scheduled_at).getTime() : Number.MAX_SAFE_INTEGER;
        return aTime - bTime;
      });
  }, [tickets]);

  const [selectedTicketId, setSelectedTicketId] = useState<string>(
    scheduledTickets[0]?.id ?? ''
  );
  const [targetType, setTargetType] =
    useState<PushNotificationRecord['target_type']>('both');
  const [customMessage, setCustomMessage] = useState<string>('');
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);

  const selectedTicket =
    scheduledTickets.find((t) => t.id === selectedTicketId) ?? scheduledTickets[0] ?? null;

  const assignedTech = selectedTicket?.technician_id
    ? technicians.find((t) => t.id === selectedTicket.technician_id) ?? null
    : null;

  const defaultMessage = selectedTicket
    ? `แจ้งเตือนนัดหมาย ${selectedTicket.ticket_code}: "${selectedTicket.title}" เวลานัด ${formatThaiDateTime(
        selectedTicket.scheduled_at
      )}${assignedTech ? ` โดยช่าง ${assignedTech.full_name}` : ''}`
    : '';

  const handleRequestBrowserPush = async () => {
    if (!('Notification' in window)) {
      setPermissionNotice('เบราว์เซอร์นี้ไม่รองรับ Web Push Notification');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setPermissionNotice('เปิดสิทธิ์แจ้งเตือนบนอุปกรณ์เรียบร้อยแล้ว');
    } else {
      setPermissionNotice('ไม่ได้รับอนุญาตแจ้งเตือนจากเบราว์เซอร์ (ระบบจะแสดงการแจ้งเตือนในหน้าจอแทน)');
    }
  };

  const handleDispatch = async () => {
    if (!selectedTicket) return;
    await onSendReminder({
      ticket: selectedTicket,
      targetType,
      customMessage: customMessage.trim() || defaultMessage,
    });
    setCustomMessage('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* ซ้าย: ส่ง Push Notification เตือนนัดหมาย */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              จัดการ Push Notification นัดหมาย
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              ส่งแจ้งเตือนพร้อมกันไปยังแอปช่างภาคสนามและ LINE ของลูกค้า
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleRequestBrowserPush()}
            className="px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 inline-flex items-center gap-1"
          >
            <BellRing className="w-3.5 h-3.5" />
            เปิดแจ้งเตือนอุปกรณ์
          </button>
        </div>

        {permissionNotice && (
          <div className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
            {permissionNotice}
          </div>
        )}

        {selectedTicket ? (
          <div className="space-y-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                เลือกใบงานที่ต้องการเตือนนัดหมาย
              </label>
              <select
                value={selectedTicket.id}
                onChange={(e) => setSelectedTicketId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {scheduledTickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.ticket_code} — {t.title} ({formatThaiDateTime(t.scheduled_at)})
                  </option>
                ))}
              </select>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">เวลานัดหมาย</span>
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {formatThaiDateTime(selectedTicket.scheduled_at)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">ช่างผู้รับผิดชอบ</span>
                <span className="font-medium text-slate-800">
                  {assignedTech ? assignedTech.full_name : 'ยังไม่มอบหมายช่าง'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">LINE ลูกค้า</span>
                <span className="font-mono text-slate-800">
                  {selectedTicket.customer_line_id || 'ไม่มีข้อมูล'}
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                ช่องทางปลายทาง
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {(
                  [
                    { id: 'both', label: 'ส่งทั้งแอปช่างภาคสนาม + LINE ลูกค้า (แนะนำ)' },
                    { id: 'technician_app', label: 'ส่งเฉพาะแอปช่างภาคสนาม' },
                    { id: 'customer_line', label: 'ส่งเฉพาะ LINE ลูกค้า' },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                      targetType === opt.id
                        ? 'border-blue-600 bg-blue-50 text-blue-900 font-medium'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="targetType"
                      checked={targetType === opt.id}
                      onChange={() => setTargetType(opt.id)}
                      className="accent-blue-600"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ข้อความแจ้งเตือน (เว้นว่างเพื่อใช้ข้อความมาตรฐาน)
              </label>
              <textarea
                rows={3}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                placeholder={defaultMessage}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <button
              type="button"
              disabled={isSendingNotification}
              onClick={() => void handleDispatch()}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {isSendingNotification ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              ส่ง Push Notification เตือนนัดหมายทันที
            </button>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-slate-500">
            ไม่มีงานซ่อมที่ค้างนัดหมายในขณะนี้
          </div>
        )}
      </div>

      {/* ขวา: ประวัติการส่ง Push Notification */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              ประวัติการแจ้งเตือน (Push Notification Delivery Log)
            </h3>
            <p className="text-xs text-slate-500">
              บันทึกในตาราง notifications บน Supabase
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {notifications.length} รายการ
          </span>
        </div>

        <div className="divide-y divide-slate-200 max-h-[540px] overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              ยังไม่มีประวัติการส่ง Push Notification
            </div>
          ) : (
            notifications.map((item) => (
              <div key={item.id} className="p-4 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-medium text-slate-900">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{item.channel}</span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-600">{item.recipient_name}</span>
                  </div>
                  <span className="text-slate-500 font-mono tabular-nums inline-flex items-center gap-1">
                    <CalendarClock className="w-3.5 h-3.5" />
                    {formatThaiDateTime(item.sent_at)}
                  </span>
                </div>
                <p className="text-sm text-slate-700 leading-relaxed">{item.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
