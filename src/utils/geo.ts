export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function estimateEtaMinutes(distanceKm: number): number {
  // ประมาณการความเร็วเฉลี่ยในเขตเมือง/นิคมอุตสาหกรรม 28 กม./ชม. + เวลาเตรียมตัว 5 นาที
  return Math.max(5, Math.round((distanceKm / 28) * 60 + 5));
}

export function buildGoogleMapsDirectionsUrl(
  destLat: number,
  destLng: number,
  originLat?: number,
  originLng?: number
): string {
  const destination = `${destLat},${destLng}`;
  if (originLat !== undefined && originLng !== undefined) {
    return `https://www.google.com/maps/dir/?api=1&origin=${originLat},${originLng}&destination=${destination}&travelmode=driving`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=driving`;
}

export function formatThaiDateTime(isoString: string | null | undefined): string {
  if (!isoString) return 'ยังไม่กำหนด';
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return 'รูปแบบเวลาไม่ถูกต้อง';
    return d.toLocaleString('th-TH', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'ยังไม่กำหนด';
  }
}
