import {
  Check,
  CheckCircle2,
  Copy,
  Database,
  Loader2,
  RefreshCw,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import { useState } from 'react';
import setupSqlText from '../../supabase_setup.sql?raw';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config.js';
import type { DatabaseHealth } from '../types';

interface DatabaseSetupViewProps {
  health: DatabaseHealth;
  isRefreshing: boolean;
  isSeeding: boolean;
  onRefreshFromSupabase: () => Promise<void>;
  onSeedSampleData: () => Promise<void>;
}

export function DatabaseSetupView({
  health,
  isRefreshing,
  isSeeding,
  onRefreshFromSupabase,
  onSeedSampleData,
}: DatabaseSetupViewProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const maskedKey =
    SUPABASE_ANON_KEY.length > 16
      ? `${SUPABASE_ANON_KEY.slice(0, 18)}...${SUPABASE_ANON_KEY.slice(-6)}`
      : SUPABASE_ANON_KEY;

  const handleCopySql = async () => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(setupSqlText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคลิกในกล่องโค้ดแล้วกด Ctrl+A / Ctrl+C');
    }
  };

  return (
    <div className="space-y-5">
      {/* การ์ดสถานะการเชื่อมต่อ Supabase จาก config.js */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Database className="w-5 h-5 text-slate-700" />
              <h2 className="text-base font-semibold text-slate-900">
                การเชื่อมต่อฐานข้อมูล Supabase & สคริปต์ SQL
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              อ่านค่าจากไฟล์ <span className="font-mono text-slate-700">src/config.js</span> (ใช้ชื่อตัวแปร{' '}
              <span className="font-mono text-slate-700">fieldServiceDb</span> แทนชื่อ supabase)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void onRefreshFromSupabase()}
              disabled={isRefreshing || isSeeding}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-60"
            >
              {isRefreshing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              ตรวจสอบ & ซิงค์ข้อมูล
            </button>

            <button
              type="button"
              onClick={() => void onSeedSampleData()}
              disabled={isSeeding || isRefreshing}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-60"
            >
              {isSeeding ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              สร้างข้อมูลตัวอย่างลง Supabase
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-200 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">SUPABASE_URL</div>
            <div className="font-mono text-slate-900 mt-0.5 truncate">{SUPABASE_URL}</div>
            <div className="text-slate-500 mt-1 font-mono truncate">KEY: {maskedKey}</div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">สถานะตาราง (Tables & RLS)</div>
            <div className="mt-1 flex items-center gap-1.5 font-medium">
              {health.tablesReady ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">พร้อมใช้งานครบ 5 ตาราง</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span className="text-amber-700">ยังไม่พบตารางใน Supabase (ใช้โหมดสำรองชั่วคราว)</span>
                </>
              )}
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <div className="text-slate-500">สถานะ Storage Bucket (ticket-images)</div>
            <div className="mt-1 flex items-center gap-1.5 font-medium">
              {health.storageReady ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">Public Access & Policies พร้อมอัปโหลด</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span className="text-amber-700">กรุณารันสคริปต์ SQL เพื่อสร้าง Bucket</span>
                </>
              )}
            </div>
          </div>
        </div>

        {health.errorMessage && (
          <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
            {health.errorMessage}
          </div>
        )}
      </section>

      {/* โค้ด SQL ทีเดียวจบ */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              สคริปต์ SQL สำหรับรันใน Supabase SQL Editor ทีเดียวจบ
            </h3>
            <p className="text-xs text-slate-500">
              รวมตาราง ticket_status, technicians, tickets, notifications, line_webhook_events + RLS แยก 4 Policy ทุกตาราง + Storage Bucket & Policies + ฟังก์ชั่นสร้างข้อมูลตัวอย่าง
            </p>
          </div>

          <button
            type="button"
            onClick={() => void handleCopySql()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'คัดลอก SQL แล้ว' : 'คัดลอก SQL Script ทั้งหมด'}
          </button>
        </div>

        {copyError && (
          <div className="px-4 py-2 text-xs text-red-700 bg-red-50 border-b border-red-200">
            {copyError}
          </div>
        )}

        <pre className="p-4 text-xs font-mono text-slate-800 bg-slate-50 overflow-x-auto max-h-[520px] leading-relaxed select-all">
          {setupSqlText}
        </pre>
      </section>
    </div>
  );
}
