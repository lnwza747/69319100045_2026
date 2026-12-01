import {
  Building2,
  Cpu,
  Factory,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  Search,
  Wrench,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { BUSINESS_UNITS, PRIORITY_LABELS } from '../data/sampleData';
import { getStatusLabel } from '../lib/dbClient';
import type {
  BusinessType,
  Technician,
  Ticket,
  TicketStatusCode,
  TicketStatusItem,
} from '../types';
import { formatThaiDateTime } from '../utils/geo';
import { ResilientImage } from './ResilientImage';

interface DashboardViewProps {
  tickets: Ticket[];
  technicians: Technician[];
  statuses: TicketStatusItem[];
  loading: boolean;
  updatingTicketId: string | null;
  onOpenNewTicket: () => void;
  onSelectTicket: (ticket: Ticket) => void;
  onQuickStatusChange: (ticketId: string, nextStatus: TicketStatusCode) => Promise<void>;
  onOpenOnMap: (ticketId: string) => void;
}

export function DashboardView({
  tickets,
  technicians,
  statuses,
  loading,
  updatingTicketId,
  onOpenNewTicket,
  onSelectTicket,
  onQuickStatusChange,
  onOpenOnMap,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [businessFilter, setBusinessFilter] = useState<'all' | BusinessType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatusCode>('all');

  const kpis = useMemo(() => {
    const total = tickets.length;
    const pendingOrTraveling = tickets.filter((t) =>
      ['new', 'assigned', 'traveling'].includes(t.status_code)
    ).length;
    const inProgress = tickets.filter((t) => t.status_code === 'in_progress').length;
    const completed = tickets.filter((t) => t.status_code === 'completed').length;
    return { total, pendingOrTraveling, inProgress, completed };
  }, [tickets]);

  const businessBreakdown = useMemo(() => {
    return BUSINESS_UNITS.map((unit) => {
      const unitTickets = tickets.filter((t) => t.business_type === unit.code);
      const openCount = unitTickets.filter(
        (t) => t.status_code !== 'completed' && t.status_code !== 'cancelled'
      ).length;
      return {
        ...unit,
        total: unitTickets.length,
        openCount,
      };
    });
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (businessFilter !== 'all' && t.business_type !== businessFilter) return false;
      if (statusFilter !== 'all' && t.status_code !== statusFilter) return false;
      if (!q) return true;
      return (
        t.ticket_code.toLowerCase().includes(q) ||
        t.title.toLowerCase().includes(q) ||
        t.customer_name.toLowerCase().includes(q) ||
        t.location_address.toLowerCase().includes(q)
      );
    });
  }, [tickets, searchQuery, businessFilter, statusFilter]);

  const hasActiveFilter =
    searchQuery.trim() !== '' || businessFilter !== 'all' || statusFilter !== 'all';

  const handleClearFilters = () => {
    setSearchQuery('');
    setBusinessFilter('all');
    setStatusFilter('all');
  };

  const techById = useMemo(() => {
    const map = new Map<string, Technician>();
    technicians.forEach((t) => map.set(t.id, t));
    return map;
  }, [technicians]);

  const renderBusinessIcon = (code: BusinessType) => {
    if (code === 'condo') return <Building2 className="w-4 h-4 text-slate-600" />;
    if (code === 'appliance') return <Cpu className="w-4 h-4 text-slate-600" />;
    return <Factory className="w-4 h-4 text-slate-600" />;
  };

  return (
    <div className="space-y-6">
      {/* แถว KPI 4 คอลัมน์ */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">ใบแจ้งซ่อมทั้งหมด</div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums mt-1">
            {loading ? '—' : kpis.total}
          </div>
          <div className="text-xs text-slate-500 mt-1">รวมทุกกลุ่มธุรกิจบริการ</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">รอดำเนินการ / เดินทาง</div>
          <div className="text-2xl font-semibold text-amber-700 tabular-nums mt-1">
            {loading ? '—' : kpis.pendingOrTraveling}
          </div>
          <div className="text-xs text-slate-500 mt-1">รอจ่ายงานและกำลังเดินทาง</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">กำลังซ่อมบำรุงหน้างาน</div>
          <div className="text-2xl font-semibold text-cyan-700 tabular-nums mt-1">
            {loading ? '—' : kpis.inProgress}
          </div>
          <div className="text-xs text-slate-500 mt-1">ช่างเช็กอินปฏิบัติงานแล้ว</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs text-slate-500">ปิดงานซ่อมเสร็จสิ้น</div>
          <div className="text-2xl font-semibold text-emerald-700 tabular-nums mt-1">
            {loading ? '—' : kpis.completed}
          </div>
          <div className="text-xs text-slate-500 mt-1">แจ้งผลกลับ LINE ลูกค้าแล้ว</div>
        </div>
      </section>

      {/* สรุปตาม 3 กลุ่มธุรกิจเป้าหมาย */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {businessBreakdown.map((unit) => (
          <button
            key={unit.code}
            type="button"
            onClick={() =>
              setBusinessFilter((prev) => (prev === unit.code ? 'all' : unit.code))
            }
            className={`text-left bg-white border rounded-xl p-4 transition-colors ${
              businessFilter === unit.code
                ? 'border-blue-600 ring-1 ring-blue-600/20'
                : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-medium text-slate-900 text-sm">
                {renderBusinessIcon(unit.code)}
                <span>{unit.label}</span>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-600">
                ค้าง {unit.openCount} / {unit.total} งาน
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{unit.description}</p>
          </button>
        ))}
      </section>

      {/* ตารางจัดการใบแจ้งซ่อม */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหารหัสงาน อาการ ชื่อลูกค้า สถานที่..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              <button
                type="button"
                onClick={() => setBusinessFilter('all')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                  businessFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ทั้งหมด
              </button>
              {BUSINESS_UNITS.map((b) => (
                <button
                  key={b.code}
                  type="button"
                  onClick={() => setBusinessFilter(b.code)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors ${
                    businessFilter === b.code
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {b.shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | TicketStatusCode)}
              className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700"
            >
              <option value="all">ทุกสถานะงาน</option>
              {statuses.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.label_th}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap shrink-0 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                ล้างตัวกรอง
              </button>
            )}
          </div>
        </div>

        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="h-10 bg-slate-100 rounded-md animate-pulse" />
            ))}
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <Wrench className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="text-sm font-medium text-slate-800">
              {hasActiveFilter
                ? 'ไม่พบใบแจ้งซ่อมที่ตรงกับเงื่อนไขการค้นหา'
                : 'ยังไม่มีรายการใบแจ้งซ่อมในระบบ'}
            </div>
            <p className="text-xs text-slate-500">
              {hasActiveFilter
                ? 'ลองล้างตัวกรองเพื่อดูใบงานทั้งหมด หรือสร้างใบแจ้งซ่อมใหม่'
                : 'เริ่มต้นเปิดใบแจ้งซ่อมใหม่ หรือรับงานอัตโนมัติผ่าน LINE LIFF'}
            </p>
            <div className="pt-1 flex items-center justify-center gap-2">
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  ล้างตัวกรอง
                </button>
              )}
              <button
                type="button"
                onClick={onOpenNewTicket}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                เปิดใบแจ้งซ่อมใหม่
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4 whitespace-nowrap">รหัสงาน</th>
                  <th className="py-2.5 px-4">รายการแจ้งซ่อม & สถานที่</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">ลูกค้า / ช่องทาง</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">ช่างผู้รับผิดชอบ</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">นัดหมาย</th>
                  <th className="py-2.5 px-4 whitespace-nowrap">อัปเดตสถานะ</th>
                  <th className="py-2.5 px-4 text-right whitespace-nowrap">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredTickets.map((ticket) => {
                  const statusInfo = getStatusLabel(statuses, ticket.status_code);
                  const tech = ticket.technician_id ? techById.get(ticket.technician_id) : undefined;
                  const priorityInfo = PRIORITY_LABELS[ticket.priority];
                  const businessShort =
                    BUSINESS_UNITS.find((b) => b.code === ticket.business_type)?.shortLabel ??
                    ticket.business_type;
                  const isRowUpdating = updatingTicketId === ticket.id;

                  return (
                    <tr
                      key={ticket.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2.5 px-4 align-top whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onSelectTicket(ticket)}
                          className="font-mono text-xs font-medium text-blue-700 hover:underline tabular-nums"
                        >
                          {ticket.ticket_code}
                        </button>
                        <div className={`text-xs mt-0.5 font-medium ${priorityInfo.colorClass}`}>
                          {priorityInfo.label}
                        </div>
                      </td>

                      <td className="py-2.5 px-4 align-top max-w-xs">
                        <button
                          type="button"
                          onClick={() => onSelectTicket(ticket)}
                          className="text-left font-medium text-slate-900 hover:text-blue-700 line-clamp-1"
                        >
                          {ticket.title}
                        </button>
                        <div className="text-xs text-slate-500 mt-0.5 truncate">
                          {businessShort} · {ticket.location_address}
                        </div>
                      </td>

                      <td className="py-2.5 px-4 align-top whitespace-nowrap">
                        <div className="text-slate-800 text-xs font-medium">
                          {ticket.customer_name}
                        </div>
                        <div className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
                          {ticket.source_channel === 'line_liff' ? 'LINE LIFF' : 'Web'} ·{' '}
                          {ticket.customer_phone}
                        </div>
                      </td>

                      <td className="py-2.5 px-4 align-top whitespace-nowrap">
                        {tech ? (
                          <div className="flex items-center gap-2">
                            <ResilientImage
                              src={tech.avatar_url}
                              alt={tech.full_name}
                              className="w-7 h-7 rounded-full shrink-0"
                              fallbackInitials={tech.full_name.slice(0, 2)}
                            />
                            <div className="text-xs">
                              <div className="font-medium text-slate-800">{tech.full_name}</div>
                              <div className="text-slate-500 truncate max-w-[140px]">
                                {tech.specialty}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">รอมอบหมายช่าง</span>
                        )}
                      </td>

                      <td className="py-2.5 px-4 align-top whitespace-nowrap text-xs text-slate-600 tabular-nums">
                        {formatThaiDateTime(ticket.scheduled_at)}
                      </td>

                      <td className="py-2.5 px-4 align-top whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isRowUpdating ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                          ) : (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: statusInfo.color_hex }}
                            />
                          )}
                          <select
                            value={ticket.status_code}
                            disabled={isRowUpdating}
                            onChange={(e) =>
                              void onQuickStatusChange(
                                ticket.id,
                                e.target.value as TicketStatusCode
                              )
                            }
                            aria-label={`เปลี่ยนสถานะ ${ticket.ticket_code}`}
                            className="text-xs font-medium text-slate-800 bg-transparent border border-slate-200 rounded-md px-2 py-1 hover:border-slate-300 focus:outline-none focus:border-blue-600"
                          >
                            {statuses.map((s) => (
                              <option key={s.code} value={s.code}>
                                {s.label_th}
                              </option>
                            ))}
                          </select>
                        </div>
                      </td>

                      <td className="py-2.5 px-4 align-top text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenOnMap(ticket.id)}
                            className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-slate-100 rounded-md transition-colors"
                            title="ดูบนแผนที่ GPS"
                          >
                            <MapPin className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectTicket(ticket)}
                            className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            รายละเอียด
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* รายชื่อทีมช่างภาคสนาม */}
      <section className="bg-white border border-slate-200 rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">ทีมช่างภาคสนาม (Field Technicians)</h3>
            <p className="text-xs text-slate-500">
              แสดงตำแหน่ง GPS ล่าสุดและความเชี่ยวชาญเฉพาะทางของช่างแต่ละกลุ่มธุรกิจ
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            ทั้งหมด {technicians.length} คน
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {technicians.map((tech) => {
            const activeJobs = tickets.filter(
              (t) =>
                t.technician_id === tech.id &&
                t.status_code !== 'completed' &&
                t.status_code !== 'cancelled'
            ).length;
            const statusText =
              tech.status === 'available'
                ? 'พร้อมรับงาน'
                : tech.status === 'on_job'
                ? 'กำลังปฏิบัติงาน'
                : 'ออฟไลน์';

            return (
              <div
                key={tech.id}
                className="flex items-center gap-3 p-3 border border-slate-200 rounded-lg bg-slate-50/40"
              >
                <ResilientImage
                  src={tech.avatar_url}
                  alt={tech.full_name}
                  className="w-12 h-12 rounded-full shrink-0 border border-slate-200"
                  fallbackInitials={tech.full_name.slice(0, 2)}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900 truncate">
                    {tech.full_name}
                  </div>
                  <div className="text-xs text-slate-500 truncate">{tech.specialty}</div>
                  <div className="flex items-center gap-2 text-xs text-slate-600 mt-1 tabular-nums">
                    <span className="font-medium">{statusText}</span>
                    <span aria-hidden="true">·</span>
                    <span>งานค้าง {activeJobs}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
