import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config.js';
import {
  DEFAULT_STATUSES,
  SAMPLE_NOTIFICATIONS,
  SAMPLE_TECHNICIANS,
  SAMPLE_TICKETS,
  SAMPLE_WEBHOOK_EVENTS,
  TECH_LOCAL_AVATARS,
} from '../data/sampleData';
import type {
  DatabaseHealth,
  LineWebhookEvent,
  PushNotificationRecord,
  Technician,
  Ticket,
  TicketStatusCode,
  TicketStatusItem,
} from '../types';
import type { CompressedImageResult } from '../utils/imageCompressor';

// ข้อกำหนด: ห้ามตั้งชื่อตัวแปรว่า supabase โดยเด็ดขาด เพื่อป้องกันการชนกับชื่อ Library หลัก
export const fieldServiceDb: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: false,
  },
});

export interface LoadedWorkspaceData {
  statuses: TicketStatusItem[];
  technicians: Technician[];
  tickets: Ticket[];
  notifications: PushNotificationRecord[];
  webhookEvents: LineWebhookEvent[];
  health: DatabaseHealth;
}

function hydrateTechnicianAvatars(techs: Technician[]): Technician[] {
  return techs.map((t) => ({
    ...t,
    avatar_url: t.avatar_url || TECH_LOCAL_AVATARS[t.id] || null,
  }));
}

export async function loadWorkspaceFromDb(): Promise<LoadedWorkspaceData> {
  const checkedAt = new Date().toISOString();
  try {
    const [statusRes, techRes, ticketRes, notifRes, webhookRes] = await Promise.all([
      fieldServiceDb.from('ticket_status').select('*').order('sort_order', { ascending: true }),
      fieldServiceDb.from('technicians').select('*').order('created_at', { ascending: true }),
      fieldServiceDb.from('tickets').select('*').order('created_at', { ascending: false }),
      fieldServiceDb.from('notifications').select('*').order('created_at', { ascending: false }).limit(40),
      fieldServiceDb
        .from('line_webhook_events')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(40),
    ]);

    const firstError =
      statusRes.error || techRes.error || ticketRes.error || notifRes.error || webhookRes.error;

    if (firstError) {
      return {
        statuses: DEFAULT_STATUSES,
        technicians: SAMPLE_TECHNICIANS,
        tickets: SAMPLE_TICKETS,
        notifications: SAMPLE_NOTIFICATIONS,
        webhookEvents: SAMPLE_WEBHOOK_EVENTS,
        health: {
          mode: 'local_fallback',
          connected: true,
          tablesReady: false,
          storageReady: false,
          errorMessage: `ยังไม่พบตารางใน Supabase (${firstError.message}) — กรุณารันสคริปต์ SQL ในแท็บ "ฐานข้อมูล & SQL"`,
          lastCheckedAt: checkedAt,
        },
      };
    }

    // ตรวจสอบ Bucket ใน Storage
    const bucketRes = await fieldServiceDb.storage.from('ticket-images').list('', { limit: 1 });
    const storageReady = !bucketRes.error;

    const statuses =
      statusRes.data && statusRes.data.length > 0
        ? (statusRes.data as TicketStatusItem[])
        : DEFAULT_STATUSES;
    const technicians = hydrateTechnicianAvatars((techRes.data ?? []) as Technician[]);
    const tickets = (ticketRes.data ?? []) as Ticket[];
    const notifications = (notifRes.data ?? []) as PushNotificationRecord[];
    const webhookEvents = (webhookRes.data ?? []) as LineWebhookEvent[];

    return {
      statuses,
      technicians,
      tickets,
      notifications,
      webhookEvents,
      health: {
        mode: 'supabase',
        connected: true,
        tablesReady: true,
        storageReady,
        errorMessage: storageReady
          ? null
          : 'ตารางพร้อมใช้งานแล้ว แต่ไม่พบ Storage Bucket "ticket-images" (จะใช้ภาพบีบอัดสำรองอัตโนมัติ)',
        lastCheckedAt: checkedAt,
      },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'ไม่สามารถเชื่อมต่อ Supabase ได้';
    return {
      statuses: DEFAULT_STATUSES,
      technicians: SAMPLE_TECHNICIANS,
      tickets: SAMPLE_TICKETS,
      notifications: SAMPLE_NOTIFICATIONS,
      webhookEvents: SAMPLE_WEBHOOK_EVENTS,
      health: {
        mode: 'local_fallback',
        connected: false,
        tablesReady: false,
        storageReady: false,
        errorMessage: `เชื่อมต่อฐานข้อมูลไม่สำเร็จ: ${message}`,
        lastCheckedAt: checkedAt,
      },
    };
  }
}

export async function seedSampleDataInSupabase(): Promise<{ ok: boolean; message: string }> {
  // ลองเรียก Postgres Function seed_field_service_sample_data() ก่อน
  const rpcRes = await fieldServiceDb.rpc('seed_field_service_sample_data');
  if (!rpcRes.error) {
    return { ok: true, message: 'เรียกฟังก์ชั่นสร้างข้อมูลตัวอย่างใน Supabase สำเร็จแล้ว' };
  }

  // ถ้ายังไม่มี RPC แต่มีตารางแล้ว ให้ Insert ผ่าน Client API
  try {
    const { error: statusErr } = await fieldServiceDb
      .from('ticket_status')
      .upsert(DEFAULT_STATUSES, { onConflict: 'code' });
    if (statusErr) throw statusErr;

    const techRows = SAMPLE_TECHNICIANS.map(({ avatar_url: _omit, ...rest }) => rest);
    const { error: techErr } = await fieldServiceDb
      .from('technicians')
      .upsert(techRows, { onConflict: 'id' });
    if (techErr) throw techErr;

    const { error: ticketErr } = await fieldServiceDb
      .from('tickets')
      .upsert(SAMPLE_TICKETS, { onConflict: 'ticket_code' });
    if (ticketErr) throw ticketErr;

    const { error: notifErr } = await fieldServiceDb
      .from('notifications')
      .upsert(SAMPLE_NOTIFICATIONS, { onConflict: 'id' });
    if (notifErr) throw notifErr;

    const { error: webhookErr } = await fieldServiceDb
      .from('line_webhook_events')
      .upsert(SAMPLE_WEBHOOK_EVENTS, { onConflict: 'id' });
    if (webhookErr) throw webhookErr;

    return { ok: true, message: 'เพิ่มข้อมูลตัวอย่างทั้ง 5 ตารางเข้าสู่ Supabase สำเร็จ' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'กรุณารันสคริปต์ SQL สร้างตารางก่อน';
    return { ok: false, message: `ไม่สามารถเพิ่มข้อมูลตัวอย่างได้: ${msg}` };
  }
}

export async function uploadTicketImageToStorage(
  compressed: CompressedImageResult
): Promise<{ url: string; storedInBucket: boolean; note?: string }> {
  try {
    const filePath = `uploads/${compressed.fileName}`;
    const { error: uploadErr } = await fieldServiceDb.storage
      .from('ticket-images')
      .upload(filePath, compressed.blob, {
        contentType: compressed.mimeType,
        upsert: true,
      });

    if (uploadErr) {
      return {
        url: compressed.dataUrl,
        storedInBucket: false,
        note: `อัปโหลดเข้า Storage Bucket ไม่สำเร็จ (${uploadErr.message}) — ใช้ข้อมูลภาพที่บีบอัดแล้วบันทึกแทน`,
      };
    }

    const { data } = fieldServiceDb.storage.from('ticket-images').getPublicUrl(filePath);
    return {
      url: data.publicUrl,
      storedInBucket: true,
    };
  } catch {
    return {
      url: compressed.dataUrl,
      storedInBucket: false,
      note: 'บันทึกเป็นภาพบีบอัดแบบออฟไลน์ชั่วคราว',
    };
  }
}

export async function createTicketInDb(
  ticket: Omit<Ticket, 'id' | 'created_at' | 'updated_at'>,
  isSupabaseReady: boolean
): Promise<{ ticket: Ticket; savedToDb: boolean; error?: string }> {
  const nowIso = new Date().toISOString();
  const localTicket: Ticket = {
    ...ticket,
    id: crypto.randomUUID(),
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (!isSupabaseReady) {
    return { ticket: localTicket, savedToDb: false };
  }

  const { data, error } = await fieldServiceDb
    .from('tickets')
    .insert({
      ticket_code: ticket.ticket_code,
      title: ticket.title,
      description: ticket.description,
      business_type: ticket.business_type,
      customer_name: ticket.customer_name,
      customer_phone: ticket.customer_phone,
      customer_line_id: ticket.customer_line_id,
      location_address: ticket.location_address,
      lat: ticket.lat,
      lng: ticket.lng,
      priority: ticket.priority,
      status_code: ticket.status_code,
      technician_id: ticket.technician_id,
      scheduled_at: ticket.scheduled_at,
      image_url: ticket.image_url,
      resolution_notes: ticket.resolution_notes,
      source_channel: ticket.source_channel,
    })
    .select()
    .single();

  if (error || !data) {
    return {
      ticket: localTicket,
      savedToDb: false,
      error: error?.message ?? 'ไม่สามารถบันทึกใบแจ้งซ่อมลง Supabase ได้',
    };
  }

  return { ticket: data as Ticket, savedToDb: true };
}

export async function updateTicketInDb(
  ticketId: string,
  updates: Partial<Pick<Ticket, 'status_code' | 'technician_id' | 'scheduled_at' | 'resolution_notes'>>,
  isSupabaseReady: boolean
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseReady) {
    return { ok: true };
  }

  const { error } = await fieldServiceDb
    .from('tickets')
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq('id', ticketId);

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}

export async function deleteTicketInDb(
  ticketId: string,
  isSupabaseReady: boolean
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseReady) {
    return { ok: true };
  }
  const { error } = await fieldServiceDb.from('tickets').delete().eq('id', ticketId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function updateTechnicianPositionInDb(
  techId: string,
  lat: number,
  lng: number,
  status: Technician['status'],
  isSupabaseReady: boolean
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseReady) return { ok: true };
  const { error } = await fieldServiceDb
    .from('technicians')
    .update({ current_lat: lat, current_lng: lng, status })
    .eq('id', techId);
  if (error) return { ok: false, error: error.message };
  return { ok: true };
}

export async function logNotificationInDb(
  payload: Omit<PushNotificationRecord, 'id' | 'created_at'>,
  isSupabaseReady: boolean
): Promise<PushNotificationRecord> {
  const localRecord: PushNotificationRecord = {
    ...payload,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };

  if (!isSupabaseReady) return localRecord;

  const { data, error } = await fieldServiceDb
    .from('notifications')
    .insert({
      ticket_id: payload.ticket_id,
      target_type: payload.target_type,
      recipient_name: payload.recipient_name,
      channel: payload.channel,
      message: payload.message,
      scheduled_for: payload.scheduled_for,
      is_sent: payload.is_sent,
      sent_at: payload.sent_at,
    })
    .select()
    .single();

  if (error || !data) return localRecord;
  return data as PushNotificationRecord;
}

export async function logLineWebhookEventInDb(
  event: Omit<LineWebhookEvent, 'id' | 'created_at'>,
  isSupabaseReady: boolean
): Promise<LineWebhookEvent> {
  const localEvent: LineWebhookEvent = {
    ...event,
    id: crypto.randomUUID(),
    created_at: new Date().toISOString(),
  };

  if (!isSupabaseReady) return localEvent;

  const { data, error } = await fieldServiceDb
    .from('line_webhook_events')
    .insert({
      event_type: event.event_type,
      direction: event.direction,
      line_user_id: event.line_user_id,
      ticket_code: event.ticket_code,
      payload: event.payload,
      status: event.status,
    })
    .select()
    .single();

  if (error || !data) return localEvent;
  return data as LineWebhookEvent;
}

export function getStatusLabel(statuses: TicketStatusItem[], code: TicketStatusCode): TicketStatusItem {
  return (
    statuses.find((s) => s.code === code) ?? {
      code,
      label_th: code,
      color_hex: '#64748b',
      sort_order: 99,
    }
  );
}
