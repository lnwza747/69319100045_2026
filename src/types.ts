export type BusinessType = 'condo' | 'appliance' | 'factory';

export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TicketStatusCode =
  | 'new'
  | 'assigned'
  | 'traveling'
  | 'in_progress'
  | 'completed'
  | 'cancelled';

export interface TicketStatusItem {
  code: TicketStatusCode;
  label_th: string;
  color_hex: string;
  sort_order: number;
  description?: string;
}

export interface Technician {
  id: string;
  full_name: string;
  phone: string;
  specialty: string;
  business_unit: BusinessType;
  line_user_id: string;
  current_lat: number;
  current_lng: number;
  status: 'available' | 'on_job' | 'offline';
  avatar_url: string | null;
  created_at?: string;
}

export interface Ticket {
  id: string;
  ticket_code: string;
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
  status_code: TicketStatusCode;
  technician_id: string | null;
  scheduled_at: string | null;
  image_url: string | null;
  resolution_notes: string | null;
  source_channel: 'web' | 'line_liff';
  created_at: string;
  updated_at: string;
}

export interface PushNotificationRecord {
  id: string;
  ticket_id: string | null;
  target_type: 'technician_app' | 'customer_line' | 'both';
  recipient_name: string;
  channel: string;
  message: string;
  scheduled_for: string | null;
  is_sent: boolean;
  sent_at: string;
  created_at: string;
}

export interface LineWebhookEvent {
  id: string;
  event_type: 'liff_submit' | 'status_push' | 'appointment_reminder' | 'webhook_receive';
  direction: 'inbound' | 'outbound';
  line_user_id: string;
  ticket_code: string;
  payload: Record<string, unknown>;
  status: string;
  created_at: string;
}

export type AppView = 'dashboard' | 'map' | 'line' | 'notifications' | 'database';

export interface DatabaseHealth {
  mode: 'supabase' | 'local_fallback';
  connected: boolean;
  tablesReady: boolean;
  storageReady: boolean;
  errorMessage: string | null;
  lastCheckedAt: string | null;
}
