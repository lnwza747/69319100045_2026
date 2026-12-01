import {
  Bell,
  CheckCircle2,
  Database,
  LayoutDashboard,
  Loader2,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Plus,
  Wrench,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { DatabaseSetupView } from './components/DatabaseSetupView';
import { DashboardView } from './components/DashboardView';
import { FieldMapView } from './components/FieldMapView';
import { LineIntegrationView } from './components/LineIntegrationView';
import { NotificationsView } from './components/NotificationsView';
import { TicketDetailDrawer } from './components/TicketDetailDrawer';
import { TicketModal } from './components/TicketModal';
import {
  DEFAULT_STATUSES,
  SAMPLE_NOTIFICATIONS,
  SAMPLE_TECHNICIANS,
  SAMPLE_TICKETS,
  SAMPLE_WEBHOOK_EVENTS,
} from './data/sampleData';
import {
  createTicketInDb,
  deleteTicketInDb,
  getStatusLabel,
  loadWorkspaceFromDb,
  logLineWebhookEventInDb,
  logNotificationInDb,
  seedSampleDataInSupabase,
  updateTechnicianPositionInDb,
  updateTicketInDb,
  uploadTicketImageToStorage,
} from './lib/dbClient';
import type {
  AppView,
  BusinessType,
  DatabaseHealth,
  LineWebhookEvent,
  PushNotificationRecord,
  Technician,
  Ticket,
  TicketPriority,
  TicketStatusCode,
  TicketStatusItem,
} from './types';
import { calculateDistanceKm, formatThaiDateTime } from './utils/geo';
import type { CompressedImageResult } from './utils/imageCompressor';

interface ToastBanner {
  id: string;
  type: 'success' | 'info' | 'error';
  message: string;
}

const NAV_ITEMS: { id: AppView; label: string; shortLabel: string; icon: typeof LayoutDashboard }[] =
  [
    { id: 'dashboard', label: 'ภาพรวมงานซ่อม', shortLabel: 'ภาพรวม', icon: LayoutDashboard },
    { id: 'map', label: 'แผนที่ GPS ช่าง', shortLabel: 'แผนที่', icon: MapIcon },
    { id: 'line', label: 'LINE LIFF & Webhook', shortLabel: 'LINE', icon: MessageSquare },
    { id: 'notifications', label: 'เตือนนัดหมาย Push', shortLabel: 'แจ้งเตือน', icon: Bell },
    { id: 'database', label: 'ฐานข้อมูล & SQL', shortLabel: 'ฐานข้อมูล', icon: Database },
  ];

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [statuses, setStatuses] = useState<TicketStatusItem[]>(DEFAULT_STATUSES);
  const [technicians, setTechnicians] = useState<Technician[]>(SAMPLE_TECHNICIANS);
  const [tickets, setTickets] = useState<Ticket[]>(SAMPLE_TICKETS);
  const [notifications, setNotifications] = useState<PushNotificationRecord[]>(SAMPLE_NOTIFICATIONS);
  const [webhookEvents, setWebhookEvents] = useState<LineWebhookEvent[]>(SAMPLE_WEBHOOK_EVENTS);
  const [dbHealth, setDbHealth] = useState<DatabaseHealth>({
    mode: 'local_fallback',
    connected: false,
    tablesReady: false,
    storageReady: false,
    errorMessage: null,
    lastCheckedAt: null,
  });

  const [loadingWorkspace, setLoadingWorkspace] = useState(true);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [isSubmittingLiff, setIsSubmittingLiff] = useState(false);
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);
  const [isSendingNotification, setIsSendingNotification] = useState(false);

  const [selectedDetailTicket, setSelectedDetailTicket] = useState<Ticket | null>(null);
  const [selectedMapTicketId, setSelectedMapTicketId] = useState<string | null>(
    SAMPLE_TICKETS[0]?.id ?? null
  );
  const [toasts, setToasts] = useState<ToastBanner[]>([]);

  const pushToast = useCallback((type: ToastBanner['type'], message: string) => {
    const id = crypto.randomUUID();
    setToasts((prev) => [...prev.slice(-2), { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshFromSupabase = useCallback(async () => {
    setLoadingWorkspace(true);
    const data = await loadWorkspaceFromDb();
    setStatuses(data.statuses);
    setTechnicians(data.technicians.length > 0 ? data.technicians : SAMPLE_TECHNICIANS);
    setTickets(data.tickets);
    setNotifications(data.notifications);
    setWebhookEvents(data.webhookEvents);
    setDbHealth(data.health);
    setSelectedMapTicketId((prev) => prev || data.tickets[0]?.id || null);
    setLoadingWorkspace(false);
  }, []);

  useEffect(() => {
    void refreshFromSupabase();
  }, [refreshFromSupabase]);

  const generateNextTicketCode = useCallback(() => {
    const seq = tickets.length + 1;
    const suffix = String(seq).padStart(3, '0');
    const rand = Math.floor(10 + Math.random() * 89);
    return `REQ-2026-${suffix}${tickets.some((t) => t.ticket_code === `REQ-2026-${suffix}`) ? `-${rand}` : ''}`;
  }, [tickets]);

  const findBestTechnicianForTicket = useCallback(
    (businessType: BusinessType, lat: number, lng: number): Technician | null => {
      const matching = technicians.filter((t) => t.business_unit === businessType);
      const pool = matching.length > 0 ? matching : technicians;
      if (pool.length === 0) return null;
      return [...pool].sort(
        (a, b) =>
          calculateDistanceKm(a.current_lat, a.current_lng, lat, lng) -
          calculateDistanceKm(b.current_lat, b.current_lng, lat, lng)
      )[0];
    },
    [technicians]
  );

  const handleSeedSampleData = async () => {
    setIsSeeding(true);
    const res = await seedSampleDataInSupabase();
    setIsSeeding(false);
    if (res.ok) {
      pushToast('success', res.message);
      await refreshFromSupabase();
    } else {
      pushToast('error', res.message);
    }
  };

  const handleCreateTicket = async (payload: {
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
  }) => {
    setIsSubmittingTicket(true);
    try {
      let imageUrl: string | null = null;
      if (payload.compressedImage) {
        const uploadRes = await uploadTicketImageToStorage(payload.compressedImage);
        imageUrl = uploadRes.url;
        if (uploadRes.note) {
          pushToast('info', uploadRes.note);
        }
      }

      const ticketCode = generateNextTicketCode();
      const statusCode: TicketStatusCode = payload.technician_id ? 'assigned' : 'new';

      const result = await createTicketInDb(
        {
          ticket_code: ticketCode,
          title: payload.title,
          description: payload.description,
          business_type: payload.business_type,
          customer_name: payload.customer_name,
          customer_phone: payload.customer_phone,
          customer_line_id: payload.customer_line_id,
          location_address: payload.location_address,
          lat: payload.lat,
          lng: payload.lng,
          priority: payload.priority,
          status_code: statusCode,
          technician_id: payload.technician_id,
          scheduled_at: payload.scheduled_at,
          image_url: imageUrl,
          resolution_notes: null,
          source_channel: 'web',
        },
        dbHealth.tablesReady
      );

      setTickets((prev) => [result.ticket, ...prev]);
      setSelectedMapTicketId(result.ticket.id);
      setIsNewModalOpen(false);

      if (result.error) {
        pushToast('info', `บันทึกบนหน้าจอแล้ว (${result.error})`);
      } else {
        pushToast('success', `เปิดใบแจ้งซ่อม ${result.ticket.ticket_code} เรียบร้อยแล้ว`);
      }

      // ส่ง LINE ตอบรับอัตโนมัติถ้ามี LINE ID
      const outboundEvent = await logLineWebhookEventInDb(
        {
          event_type: 'status_push',
          direction: 'outbound',
          line_user_id: result.ticket.customer_line_id,
          ticket_code: result.ticket.ticket_code,
          payload: {
            type: 'flex',
            altText: `รับเรื่องแจ้งซ่อม ${result.ticket.ticket_code} เรียบร้อยแล้ว`,
            status: statusCode,
          },
          status: 'delivered',
        },
        dbHealth.tablesReady
      );
      setWebhookEvents((prev) => [outboundEvent, ...prev]);
    } finally {
      setIsSubmittingTicket(false);
    }
  };

  const handleSubmitLiffTicket = async (payload: {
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
  }): Promise<Ticket | null> => {
    setIsSubmittingLiff(true);
    try {
      let imageUrl: string | null = null;
      if (payload.compressedImage) {
        const uploadRes = await uploadTicketImageToStorage(payload.compressedImage);
        imageUrl = uploadRes.url;
      }

      const bestTech = findBestTechnicianForTicket(
        payload.business_type,
        payload.lat,
        payload.lng
      );
      const ticketCode = generateNextTicketCode();

      const result = await createTicketInDb(
        {
          ticket_code: ticketCode,
          title: payload.title,
          description: payload.description,
          business_type: payload.business_type,
          customer_name: payload.customer_name,
          customer_phone: payload.customer_phone,
          customer_line_id: payload.customer_line_id,
          location_address: payload.location_address,
          lat: payload.lat,
          lng: payload.lng,
          priority: payload.priority,
          status_code: bestTech ? 'assigned' : 'new',
          technician_id: bestTech?.id ?? null,
          scheduled_at: new Date(Date.now() + 90 * 60000).toISOString(),
          image_url: imageUrl,
          resolution_notes: null,
          source_channel: 'line_liff',
        },
        dbHealth.tablesReady
      );

      setTickets((prev) => [result.ticket, ...prev]);
      setSelectedMapTicketId(result.ticket.id);

      // บันทึก Inbound LIFF Webhook และ Outbound LINE Flex Reply
      const inboundEv = await logLineWebhookEventInDb(
        {
          event_type: 'liff_submit',
          direction: 'inbound',
          line_user_id: result.ticket.customer_line_id,
          ticket_code: result.ticket.ticket_code,
          payload: {
            source: 'LINE_LIFF',
            business_type: result.ticket.business_type,
            location: result.ticket.location_address,
            auto_assigned_tech: bestTech?.full_name ?? null,
          },
          status: 'processed',
        },
        dbHealth.tablesReady
      );

      const outboundEv = await logLineWebhookEventInDb(
        {
          event_type: 'status_push',
          direction: 'outbound',
          line_user_id: result.ticket.customer_line_id,
          ticket_code: result.ticket.ticket_code,
          payload: {
            type: 'flex',
            altText: `รับเรื่อง ${result.ticket.ticket_code} แล้ว — จ่ายงานให้ช่าง ${
              bestTech?.full_name ?? 'ทีมช่าง'
            }`,
            technician: bestTech?.full_name ?? 'รอมอบหมาย',
          },
          status: 'delivered',
        },
        dbHealth.tablesReady
      );

      setWebhookEvents((prev) => [outboundEv, inboundEv, ...prev]);

      if (bestTech) {
        const notif = await logNotificationInDb(
          {
            ticket_id: result.ticket.id,
            target_type: 'both',
            recipient_name: `${bestTech.full_name} & ${result.ticket.customer_name}`,
            channel: 'Technician App + LINE Push',
            message: `งานใหม่จาก LINE LIFF (${result.ticket.ticket_code}): ${result.ticket.title} จ่ายงานให้ช่าง ${bestTech.full_name} แล้ว`,
            scheduled_for: result.ticket.scheduled_at,
            is_sent: true,
            sent_at: new Date().toISOString(),
          },
          dbHealth.tablesReady
        );
        setNotifications((prev) => [notif, ...prev]);
      }

      pushToast(
        'success',
        `รับแจ้งซ่อมผ่าน LINE LIFF (${result.ticket.ticket_code}) และส่งต่อช่าง ${
          bestTech?.full_name ?? ''
        } สำเร็จ`
      );
      return result.ticket;
    } finally {
      setIsSubmittingLiff(false);
    }
  };

  const handleUpdateTicket = async (
    ticketId: string,
    updates: Partial<
      Pick<Ticket, 'status_code' | 'technician_id' | 'scheduled_at' | 'resolution_notes'>
    >
  ) => {
    const existing = tickets.find((t) => t.id === ticketId);
    if (!existing) return;

    setUpdatingTicketId(ticketId);
    const res = await updateTicketInDb(ticketId, updates, dbHealth.tablesReady);
    setUpdatingTicketId(null);

    if (!res.ok) {
      pushToast('error', `อัปเดตข้อมูลไม่สำเร็จ: ${res.error}`);
      return;
    }

    const updatedTicket: Ticket = {
      ...existing,
      ...updates,
      updated_at: new Date().toISOString(),
    };

    setTickets((prev) => prev.map((t) => (t.id === ticketId ? updatedTicket : t)));
    if (selectedDetailTicket?.id === ticketId) {
      setSelectedDetailTicket(updatedTicket);
    }

    // ถ้าสถานะเปลี่ยน ให้ส่งอัปเดตสถานะกลับ LINE ลูกค้าอัตโนมัติ
    if (updates.status_code && updates.status_code !== existing.status_code) {
      const statusLabel = getStatusLabel(statuses, updates.status_code).label_th;
      const tech = updatedTicket.technician_id
        ? technicians.find((t) => t.id === updatedTicket.technician_id)
        : null;

      const outboundEv = await logLineWebhookEventInDb(
        {
          event_type: 'status_push',
          direction: 'outbound',
          line_user_id: updatedTicket.customer_line_id,
          ticket_code: updatedTicket.ticket_code,
          payload: {
            type: 'flex',
            altText: `อัปเดตสถานะ ${updatedTicket.ticket_code}: ${statusLabel}`,
            status: updates.status_code,
            technician: tech?.full_name ?? null,
          },
          status: 'delivered',
        },
        dbHealth.tablesReady
      );
      setWebhookEvents((prev) => [outboundEv, ...prev]);

      pushToast(
        'success',
        `อัปเดตสถานะ ${updatedTicket.ticket_code} เป็น "${statusLabel}" และแจ้งกลับ LINE ลูกค้าแล้ว`
      );
    } else {
      pushToast('success', `บันทึกการแก้ไข ${updatedTicket.ticket_code} แล้ว`);
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    const target = tickets.find((t) => t.id === ticketId);
    setUpdatingTicketId(ticketId);
    const res = await deleteTicketInDb(ticketId, dbHealth.tablesReady);
    setUpdatingTicketId(null);
    if (!res.ok) {
      pushToast('error', `ลบใบงานไม่สำเร็จ: ${res.error}`);
      return;
    }
    setTickets((prev) => prev.filter((t) => t.id !== ticketId));
    setSelectedDetailTicket(null);
    pushToast('info', `ลบใบงาน ${target?.ticket_code ?? ''} ออกจากระบบแล้ว`);
  };

  const handleUpdateTechnicianLocation = async (
    techId: string,
    lat: number,
    lng: number,
    status: Technician['status']
  ) => {
    const res = await updateTechnicianPositionInDb(
      techId,
      lat,
      lng,
      status,
      dbHealth.tablesReady
    );
    if (!res.ok) {
      pushToast('error', `อัปเดตพิกัดช่างไม่สำเร็จ: ${res.error}`);
      return;
    }
    setTechnicians((prev) =>
      prev.map((t) =>
        t.id === techId ? { ...t, current_lat: lat, current_lng: lng, status } : t
      )
    );
    pushToast('success', 'อัปเดตพิกัด GPS ช่างภาคสนามเรียบร้อยแล้ว');
  };

  const handleSendPushReminder = async (payload: {
    ticket: Ticket;
    targetType: PushNotificationRecord['target_type'];
    customMessage: string;
  }) => {
    setIsSendingNotification(true);
    try {
      const tech = payload.ticket.technician_id
        ? technicians.find((t) => t.id === payload.ticket.technician_id)
        : null;

      const recipientName =
        payload.targetType === 'both'
          ? `${tech?.full_name ?? 'ทีมช่าง'} & ${payload.ticket.customer_name}`
          : payload.targetType === 'technician_app'
          ? tech?.full_name ?? 'ทีมช่างภาคสนาม'
          : payload.ticket.customer_name;

      const channelLabel =
        payload.targetType === 'both'
          ? 'Technician App + LINE Push'
          : payload.targetType === 'technician_app'
          ? 'Technician App Push'
          : 'LINE Messaging API Push';

      const record = await logNotificationInDb(
        {
          ticket_id: payload.ticket.id,
          target_type: payload.targetType,
          recipient_name: recipientName,
          channel: channelLabel,
          message: payload.customMessage,
          scheduled_for: payload.ticket.scheduled_at,
          is_sent: true,
          sent_at: new Date().toISOString(),
        },
        dbHealth.tablesReady
      );

      setNotifications((prev) => [record, ...prev]);

      if (payload.targetType === 'both' || payload.targetType === 'customer_line') {
        const lineEv = await logLineWebhookEventInDb(
          {
            event_type: 'appointment_reminder',
            direction: 'outbound',
            line_user_id: payload.ticket.customer_line_id,
            ticket_code: payload.ticket.ticket_code,
            payload: {
              type: 'text',
              text: payload.customMessage,
              scheduled_at: formatThaiDateTime(payload.ticket.scheduled_at),
            },
            status: 'delivered',
          },
          dbHealth.tablesReady
        );
        setWebhookEvents((prev) => [lineEv, ...prev]);
      }

      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(`FieldOps TH · ${payload.ticket.ticket_code}`, {
          body: payload.customMessage,
        });
      }

      pushToast('success', `ส่ง Push Notification (${channelLabel}) เรียบร้อยแล้ว`);
    } finally {
      setIsSendingNotification(false);
    }
  };

  const currentNavItem = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Sidebar สำหรับ Desktop (256px) */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-5 border-b border-slate-200 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Wrench className="w-4 h-4" />
          </div>
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            FieldOps TH
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-xs text-slate-500 space-y-1">
          <div className="font-medium text-slate-700">
            {dbHealth.tablesReady ? 'เชื่อมต่อ Supabase สำเร็จ' : 'โหมดข้อมูลตัวอย่างชั่วคราว'}
          </div>
          <div>นิติบุคคล · เครื่องใช้ไฟฟ้า · โรงงาน</div>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-slate-950/40 flex">
          <div className="w-64 bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-slate-900">FieldOps TH</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="ปิดเมนู"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* พื้นที่หลักด้านขวา */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-16 lg:pb-0">
        {/* Top Bar Contract: Breadcrumb ซ้าย + 1 ปุ่ม Action ขวา */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                ระบบแจ้งซ่อมและบริการหลังการขาย
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{currentNavItem.label}</h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsNewModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            แจ้งซ่อมใหม่
          </button>
        </header>

        {/* แถบแจ้งเตือนหากยังไม่ได้รัน SQL บน Supabase */}
        {!loadingWorkspace && !dbHealth.tablesReady && activeView !== 'database' && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              ยังไม่ได้สร้างตารางใน Supabase — ระบบกำลังทำงานด้วยข้อมูลตัวอย่างชั่วคราว (สามารถคัดลอก SQL Script ไปรันทีเดียวจบได้ทันที)
            </span>
            <button
              type="button"
              onClick={() => setActiveView('database')}
              className="font-semibold text-amber-950 underline hover:no-underline whitespace-nowrap shrink-0"
            >
              เปิดสคริปต์ SQL & ตั้งค่าฐานข้อมูล
            </button>
          </div>
        )}

        {/* Main Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          {activeView === 'dashboard' && (
            <DashboardView
              tickets={tickets}
              technicians={technicians}
              statuses={statuses}
              loading={loadingWorkspace}
              updatingTicketId={updatingTicketId}
              onOpenNewTicket={() => setIsNewModalOpen(true)}
              onSelectTicket={(t) => setSelectedDetailTicket(t)}
              onQuickStatusChange={async (id, nextStatus) => {
                await handleUpdateTicket(id, { status_code: nextStatus });
              }}
              onOpenOnMap={(ticketId) => {
                setSelectedMapTicketId(ticketId);
                setActiveView('map');
              }}
            />
          )}

          {activeView === 'map' && (
            <FieldMapView
              tickets={tickets}
              technicians={technicians}
              statuses={statuses}
              selectedTicketId={selectedMapTicketId}
              updatingTicketId={updatingTicketId}
              onSelectTicketId={(id) => setSelectedMapTicketId(id)}
              onUpdateTicketStatus={async (id, nextStatus) => {
                await handleUpdateTicket(id, { status_code: nextStatus });
              }}
              onAssignTechnician={async (ticketId, techId) => {
                await handleUpdateTicket(ticketId, {
                  technician_id: techId || null,
                  status_code: techId ? 'assigned' : 'new',
                });
              }}
              onUpdateTechnicianLocation={handleUpdateTechnicianLocation}
            />
          )}

          {activeView === 'line' && (
            <LineIntegrationView
              tickets={tickets}
              technicians={technicians}
              statuses={statuses}
              webhookEvents={webhookEvents}
              isSubmittingLiff={isSubmittingLiff}
              onSubmitLiffTicket={handleSubmitLiffTicket}
            />
          )}

          {activeView === 'notifications' && (
            <NotificationsView
              tickets={tickets}
              technicians={technicians}
              notifications={notifications}
              isSendingNotification={isSendingNotification}
              onSendReminder={handleSendPushReminder}
            />
          )}

          {activeView === 'database' && (
            <DatabaseSetupView
              health={dbHealth}
              isRefreshing={loadingWorkspace}
              isSeeding={isSeeding}
              onRefreshFromSupabase={refreshFromSupabase}
              onSeedSampleData={handleSeedSampleData}
            />
          )}
        </main>
      </div>

      {/* Bottom Tab Bar สำหรับ Mobile (<= 56px) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 h-14 bg-white border-t border-slate-200 z-30 grid grid-cols-5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                active ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-1">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Modal เปิดใบแจ้งซ่อมใหม่ */}
      <TicketModal
        isOpen={isNewModalOpen}
        technicians={technicians}
        isSubmitting={isSubmittingTicket}
        onClose={() => setIsNewModalOpen(false)}
        onSubmit={handleCreateTicket}
      />

      {/* Drawer รายละเอียดใบงาน */}
      <TicketDetailDrawer
        ticket={selectedDetailTicket}
        statuses={statuses}
        technicians={technicians}
        isUpdating={updatingTicketId !== null}
        onClose={() => setSelectedDetailTicket(null)}
        onUpdateTicket={handleUpdateTicket}
        onDeleteTicket={handleDeleteTicket}
        onOpenOnMap={(ticketId) => {
          setSelectedDetailTicket(null);
          setSelectedMapTicketId(ticketId);
          setActiveView('map');
        }}
      />

      {/* Toast Notifications */}
      <div className="fixed bottom-16 lg:bottom-5 right-4 z-50 space-y-2 max-w-sm w-full pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-md text-xs font-medium bg-white ${
              toast.type === 'error'
                ? 'border-red-200 text-red-800'
                : toast.type === 'success'
                ? 'border-emerald-200 text-emerald-900'
                : 'border-slate-200 text-slate-800'
            }`}
          >
            {loadingWorkspace ? (
              <Loader2 className="w-4 h-4 animate-spin shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2
                className={`w-4 h-4 shrink-0 mt-0.5 ${
                  toast.type === 'error'
                    ? 'text-red-600'
                    : toast.type === 'success'
                    ? 'text-emerald-600'
                    : 'text-blue-600'
                }`}
              />
            )}
            <span className="flex-1 leading-relaxed">{toast.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
