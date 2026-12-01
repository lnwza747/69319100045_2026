import L from 'leaflet';
import {
  Crosshair,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Route,
  UserCheck,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BUSINESS_UNITS } from '../data/sampleData';
import { getStatusLabel } from '../lib/dbClient';
import type { Technician, Ticket, TicketStatusCode, TicketStatusItem } from '../types';
import {
  buildGoogleMapsDirectionsUrl,
  calculateDistanceKm,
  estimateEtaMinutes,
} from '../utils/geo';

interface FieldMapViewProps {
  tickets: Ticket[];
  technicians: Technician[];
  statuses: TicketStatusItem[];
  selectedTicketId: string | null;
  updatingTicketId: string | null;
  onSelectTicketId: (ticketId: string) => void;
  onUpdateTicketStatus: (ticketId: string, nextStatus: TicketStatusCode) => Promise<void>;
  onAssignTechnician: (ticketId: string, techId: string) => Promise<void>;
  onUpdateTechnicianLocation: (
    techId: string,
    lat: number,
    lng: number,
    status: Technician['status']
  ) => Promise<void>;
}

export function FieldMapView({
  tickets,
  technicians,
  statuses,
  selectedTicketId,
  updatingTicketId,
  onSelectTicketId,
  onUpdateTicketStatus,
  onAssignTechnician,
  onUpdateTechnicianLocation,
}: FieldMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [tileWarning, setTileWarning] = useState(false);
  const [updatingGps, setUpdatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const activeTickets = useMemo(
    () => tickets.filter((t) => t.status_code !== 'cancelled'),
    [tickets]
  );

  const selectedTicket = useMemo(() => {
    return (
      activeTickets.find((t) => t.id === selectedTicketId) ??
      activeTickets[0] ??
      null
    );
  }, [activeTickets, selectedTicketId]);

  const assignedTech = useMemo(() => {
    if (!selectedTicket?.technician_id) return null;
    return technicians.find((t) => t.id === selectedTicket.technician_id) ?? null;
  }, [selectedTicket, technicians]);

  const nearestTech = useMemo(() => {
    if (!selectedTicket || technicians.length === 0) return null;
    let best = technicians[0];
    let bestDist = calculateDistanceKm(
      best.current_lat,
      best.current_lng,
      selectedTicket.lat,
      selectedTicket.lng
    );
    for (const tech of technicians.slice(1)) {
      const d = calculateDistanceKm(
        tech.current_lat,
        tech.current_lng,
        selectedTicket.lat,
        selectedTicket.lng
      );
      if (d < bestDist) {
        best = tech;
        bestDist = d;
      }
    }
    return { tech: best, distanceKm: bestDist };
  }, [selectedTicket, technicians]);

  const activeRouteDistance = useMemo(() => {
    if (!selectedTicket || !assignedTech) return null;
    const km = calculateDistanceKm(
      assignedTech.current_lat,
      assignedTech.current_lng,
      selectedTicket.lat,
      selectedTicket.lng
    );
    return {
      km,
      etaMin: estimateEtaMinutes(km),
    };
  }, [selectedTicket, assignedTech]);

  // สร้าง Leaflet Map ครั้งเดียว
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [13.745, 100.565],
      zoom: 11,
      zoomControl: true,
    });

    const tileLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    });

    tileLayer.on('tileerror', () => {
      setTileWarning(true);
    });

    tileLayer.addTo(map);
    const layerGroup = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // อัปเดตหมุด Ticket, หมุดช่าง และเส้นทาง GPS
  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // วาดหมุดใบงาน
    activeTickets.forEach((ticket) => {
      const isSelected = selectedTicket?.id === ticket.id;
      const statusInfo = getStatusLabel(statuses, ticket.status_code);
      const pinColor = ticket.status_code === 'completed' ? '#16a34a' : statusInfo.color_hex;

      const icon = L.divIcon({
        className: 'custom-ticket-marker',
        html: `<div style="display:flex;align-items:center;gap:4px;background:${
          isSelected ? '#0f172a' : '#ffffff'
        };color:${isSelected ? '#ffffff' : '#0f172a'};border:2px solid ${pinColor};border-radius:8px;padding:3px 7px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.18);font-family:Kanit,sans-serif;">
          <span style="width:7px;height:7px;border-radius:9999px;background:${pinColor};display:inline-block;"></span>
          <span>${ticket.ticket_code}</span>
        </div>`,
        iconSize: [110, 26],
        iconAnchor: [55, 13],
      });

      const marker = L.marker([ticket.lat, ticket.lng], { icon });
      marker.on('click', () => onSelectTicketId(ticket.id));
      marker.bindTooltip(`${ticket.title}<br/>${ticket.location_address}`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.addTo(group);
    });

    // วาดหมุดช่างภาคสนาม
    technicians.forEach((tech) => {
      const isAssigned = assignedTech?.id === tech.id;
      const icon = L.divIcon({
        className: 'custom-tech-marker',
        html: `<div style="display:flex;align-items:center;gap:5px;background:#1e3a8a;color:#ffffff;border:2px solid ${
          isAssigned ? '#fbbf24' : '#ffffff'
        };border-radius:9999px;padding:3px 9px;font-size:11px;font-weight:500;white-space:nowrap;box-shadow:0 2px 6px rgba(15,23,42,0.25);font-family:Kanit,sans-serif;">
          <span>ช่าง: ${tech.full_name.split(' ')[0]}</span>
        </div>`,
        iconSize: [100, 26],
        iconAnchor: [50, 13],
      });

      const marker = L.marker([tech.current_lat, tech.current_lng], { icon });
      marker.bindTooltip(`${tech.full_name} (${tech.specialty})`, {
        direction: 'top',
        offset: [0, -10],
      });
      marker.addTo(group);
    });

    // วาดเส้นทางนำทาง GPS ระหว่างช่างที่ได้รับมอบหมายกับหน้างานที่เลือก
    if (selectedTicket && assignedTech) {
      const polyline = L.polyline(
        [
          [assignedTech.current_lat, assignedTech.current_lng],
          [selectedTicket.lat, selectedTicket.lng],
        ],
        {
          color: '#2563eb',
          weight: 3,
          dashArray: '6, 6',
          opacity: 0.85,
        }
      );
      polyline.addTo(group);

      const bounds = L.latLngBounds([
        [assignedTech.current_lat, assignedTech.current_lng],
        [selectedTicket.lat, selectedTicket.lng],
      ]);
      map.fitBounds(bounds, { padding: [55, 55], maxZoom: 14 });
    } else if (selectedTicket) {
      map.setView([selectedTicket.lat, selectedTicket.lng], 13);
    }
  }, [activeTickets, technicians, selectedTicket, assignedTech, statuses, onSelectTicketId]);

  const handleSimulateMoveCloser = async () => {
    if (!selectedTicket || !assignedTech) return;
    setUpdatingGps(true);
    setGpsError(null);
    const nextLat =
      assignedTech.current_lat + (selectedTicket.lat - assignedTech.current_lat) * 0.45;
    const nextLng =
      assignedTech.current_lng + (selectedTicket.lng - assignedTech.current_lng) * 0.45;
    await onUpdateTechnicianLocation(assignedTech.id, nextLat, nextLng, 'on_job');
    setUpdatingGps(false);
  };

  const handleUseDeviceGps = () => {
    if (!assignedTech) {
      setGpsError('กรุณามอบหมายช่างให้ใบงานนี้ก่อนอัปเดตพิกัด');
      return;
    }
    if (!navigator.geolocation) {
      setGpsError('เบราว์เซอร์ไม่รองรับ GPS Geolocation');
      return;
    }
    setUpdatingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await onUpdateTechnicianLocation(
          assignedTech.id,
          pos.coords.latitude,
          pos.coords.longitude,
          'on_job'
        );
        setUpdatingGps(false);
      },
      () => {
        setGpsError('ไม่สามารถอ่านค่า GPS จากอุปกรณ์ได้ (ตรวจสอบสิทธิ์ Location)');
        setUpdatingGps(false);
      },
      { timeout: 6000 }
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
      {/* แผนที่ GPS ภาคสนาม */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col min-h-[460px] lg:min-h-[600px]">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              แผนที่ GPS ภาคสนาม & เส้นทางนำทางช่าง (Field Service Map)
            </h2>
            <p className="text-xs text-slate-500">
              คลิกที่หมุดใบงานบนแผนที่เพื่อคำนวณระยะทางจากพิกัดช่างล่าสุด
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
            <span>ใบงาน {activeTickets.length} จุด</span>
            <span aria-hidden="true">·</span>
            <span>ช่างภาคสนาม {technicians.length} คน</span>
          </div>
        </div>

        <div className="relative flex-1 min-h-[380px]">
          <div ref={mapContainerRef} className="w-full h-full min-h-[380px] bg-slate-100" />

          {tileWarning && (
            <div className="absolute top-3 left-3 right-3 z-10 bg-amber-50 border border-amber-200 text-amber-800 text-xs px-3 py-2 rounded-lg">
              ไม่สามารถโหลดภาพพื้นหลังแผนที่ OpenStreetMap ได้ในเครือข่ายนี้ แต่หมุด GPS และเส้นทางคำนวณระยะทางยังทำงานปกติ
            </div>
          )}

          {selectedTicket && activeRouteDistance && assignedTech && (
            <div className="absolute bottom-3 left-3 right-3 sm:right-auto z-10 bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg px-3.5 py-2.5 shadow-sm max-w-md">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-900">
                <Route className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  เส้นทางช่าง {assignedTech.full_name} → {selectedTicket.ticket_code}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 mt-1 tabular-nums">
                <span>
                  ระยะทาง <strong className="text-slate-900">{activeRouteDistance.km} กม.</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  คาดว่าจะถึงใน <strong className="text-blue-700">{activeRouteDistance.etaMin} นาที</strong>
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* แผงควบคุมการนำทางและอัปเดตงานช่าง */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              เลือกใบงานภาคสนาม
            </label>
            <select
              value={selectedTicket?.id ?? ''}
              onChange={(e) => onSelectTicketId(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              {activeTickets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.ticket_code} — {t.title}
                </option>
              ))}
            </select>
          </div>

          {selectedTicket ? (
            <>
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <div className="text-xs text-slate-500">
                  {BUSINESS_UNITS.find((b) => b.code === selectedTicket.business_type)?.label} ·{' '}
                  {selectedTicket.customer_name}
                </div>
                <div className="text-sm font-semibold text-slate-900">{selectedTicket.title}</div>
                <div className="flex items-start gap-1.5 text-xs text-slate-600">
                  <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                  <span>{selectedTicket.location_address}</span>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-500">
                  พิกัดหน้างาน: {selectedTicket.lat.toFixed(5)}, {selectedTicket.lng.toFixed(5)}
                </div>
              </div>

              <div className="border-t border-slate-200 pt-3 space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  มอบหมายช่างภาคสนาม
                </label>
                <select
                  value={selectedTicket.technician_id ?? ''}
                  onChange={(e) => void onAssignTechnician(selectedTicket.id, e.target.value)}
                  disabled={updatingTicketId === selectedTicket.id}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">ยังไม่มอบหมาย</option>
                  {technicians.map((tech) => {
                    const dist = calculateDistanceKm(
                      tech.current_lat,
                      tech.current_lng,
                      selectedTicket.lat,
                      selectedTicket.lng
                    );
                    return (
                      <option key={tech.id} value={tech.id}>
                        {tech.full_name} (ห่าง {dist} กม.)
                      </option>
                    );
                  })}
                </select>
                {!selectedTicket.technician_id && nearestTech && (
                  <button
                    type="button"
                    onClick={() =>
                      void onAssignTechnician(selectedTicket.id, nearestTech.tech.id)
                    }
                    className="w-full py-1.5 px-3 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    จ่ายงานให้ช่างที่ใกล้สุด: {nearestTech.tech.full_name} ({nearestTech.distanceKm}{' '}
                    กม.)
                  </button>
                )}
              </div>

              {/* ปุ่มนำทาง GPS & อัปเดตพิกัด */}
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <a
                  href={buildGoogleMapsDirectionsUrl(
                    selectedTicket.lat,
                    selectedTicket.lng,
                    assignedTech?.current_lat,
                    assignedTech?.current_lng
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors inline-flex items-center justify-center gap-2"
                >
                  <Navigation className="w-4 h-4" />
                  เปิดนำทาง GPS (Google Maps)
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSimulateMoveCloser()}
                    disabled={updatingGps || !assignedTech}
                    className="py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    {updatingGps ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Route className="w-3.5 h-3.5" />
                    )}
                    จำลองช่างเคลื่อนที่
                  </button>

                  <button
                    type="button"
                    onClick={handleUseDeviceGps}
                    disabled={updatingGps || !assignedTech}
                    className="py-2 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    ใช้ GPS เครื่องนี้
                  </button>
                </div>

                {gpsError && (
                  <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {gpsError}
                  </div>
                )}
              </div>

              {/* อัปเดตสถานะหน้างานภาคสนาม (พร้อมแจ้ง LINE อัตโนมัติ) */}
              <div className="border-t border-slate-200 pt-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700">
                    อัปเดตสถานะหน้างาน (ส่ง LINE อัตโนมัติ)
                  </span>
                  {updatingTicketId === selectedTicket.id && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { code: 'traveling', label: 'กำลังเดินทาง' },
                      { code: 'in_progress', label: 'เช็กอินซ่อม' },
                      { code: 'completed', label: 'ปิดงานเสร็จ' },
                    ] as const
                  ).map((step) => {
                    const active = selectedTicket.status_code === step.code;
                    return (
                      <button
                        key={step.code}
                        type="button"
                        disabled={updatingTicketId === selectedTicket.id}
                        onClick={() => void onUpdateTicketStatus(selectedTicket.id, step.code)}
                        className={`py-2 px-2 text-xs font-medium rounded-lg border transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {step.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="text-xs text-slate-500 py-6 text-center">
              ยังไม่มีใบงานที่เปิดอยู่สำหรับแสดงบนแผนที่
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
