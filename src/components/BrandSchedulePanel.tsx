import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react';
import { CalendarClock, Check, Clock, RotateCcw, Save, Store } from 'lucide-react';
import type { BrandAvailabilityConfig, StorefrontBrandPage } from '../types/order';
import {
  evaluateBrandAvailability,
  formatCloseTimeVi,
  formatCountdownVi,
} from '../utils/orderLogic';

export interface BrandSchedulePanelHandle {
  saveAll: () => Promise<boolean>;
  isDirty: () => boolean;
}

interface BrandSchedulePanelProps {
  brandPages: StorefrontBrandPage[];
  brandControls: Record<string, BrandAvailabilityConfig>;
  nowMs: number;
  saving?: boolean;
  onSaveBrandControls: (next: Record<string, BrandAvailabilityConfig>) => Promise<boolean>;
  onDirtyChange?: (dirty: boolean) => void;
}

function toDateTimeLocalValue(ms: number | undefined): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseDateTimeLocalValue(val: string): number {
  const trimmed = val.trim();
  if (!trimmed) return 0;
  const parsed = new Date(trimmed).getTime();
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0;
}

function normalizeControlEntry(cfg?: BrandAvailabilityConfig): BrandAvailabilityConfig {
  const openAtMs = cfg?.openAtMs && Number.isFinite(cfg.openAtMs) && cfg.openAtMs > 0 ? Math.round(cfg.openAtMs) : 0;
  const closeAtMs = cfg?.closeAtMs && Number.isFinite(cfg.closeAtMs) && cfg.closeAtMs > 0 ? Math.round(cfg.closeAtMs) : 0;
  return {
    enabled: cfg?.enabled !== false,
    ...(openAtMs > 0 ? { openAtMs } : {}),
    ...(closeAtMs > 0 ? { closeAtMs } : {}),
  };
}

function normalizeControlsMap(
  brandPages: StorefrontBrandPage[],
  controls: Record<string, BrandAvailabilityConfig>
): Record<string, BrandAvailabilityConfig> {
  const result: Record<string, BrandAvailabilityConfig> = {};
  for (const bp of brandPages) {
    result[bp.brandId] = normalizeControlEntry(controls[bp.brandId]);
  }
  return result;
}

const BRAND_QUICK_CLOSE_PRESETS = [
  { label: '+2 giờ', ms: 2 * 3600_000 },
  { label: '+6 giờ', ms: 6 * 3600_000 },
  { label: '+24 giờ', ms: 24 * 3600_000 },
  { label: '+3 ngày', ms: 3 * 24 * 3600_000 },
];

export const BrandSchedulePanel = forwardRef<BrandSchedulePanelHandle, BrandSchedulePanelProps>(
  function BrandSchedulePanel(
    {
      brandPages,
      brandControls,
      nowMs,
      saving = false,
      onSaveBrandControls,
      onDirtyChange,
    },
    ref
  ) {
    const [draftControls, setDraftControls] = useState<Record<string, BrandAvailabilityConfig>>(() =>
      normalizeControlsMap(brandPages, brandControls)
    );
    const [expandedBrandId, setExpandedBrandId] = useState<string | null>(null);
    const [timeDrafts, setTimeDrafts] = useState<Record<string, { open: string; close: string }>>({});
    const [scheduleError, setScheduleError] = useState<string>('');
    const [justSaved, setJustSaved] = useState(false);

    const savedSnapshot = useMemo(
      () => normalizeControlsMap(brandPages, brandControls),
      [brandPages, brandControls]
    );

    const mergedDraftPreview = useMemo(() => {
      const next = normalizeControlsMap(brandPages, draftControls);
      for (const [brandId, inputs] of Object.entries(timeDrafts)) {
        if (!next[brandId]) continue;
        const openAtMs = parseDateTimeLocalValue(inputs.open);
        const closeAtMs = parseDateTimeLocalValue(inputs.close);
        next[brandId] = {
          enabled: next[brandId].enabled !== false,
          ...(openAtMs > 0 ? { openAtMs } : {}),
          ...(closeAtMs > 0 ? { closeAtMs } : {}),
        };
      }
      return next;
    }, [brandPages, draftControls, timeDrafts]);

    const isDirty = useMemo(
      () => JSON.stringify(mergedDraftPreview) !== JSON.stringify(savedSnapshot),
      [mergedDraftPreview, savedSnapshot]
    );

    useEffect(() => {
      onDirtyChange?.(isDirty);
    }, [isDirty, onDirtyChange]);

    // Keep local draft synced when external brandControls changes and user has no unsaved edits
    const savedKey = JSON.stringify(savedSnapshot);
    useEffect(() => {
      if (!isDirty) {
        setDraftControls(savedSnapshot);
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [savedKey]);

    const visibleCount = brandPages.filter(
      (bp) => (mergedDraftPreview[bp.brandId]?.enabled ?? true) !== false
    ).length;

    const validateAndBuildNextControls = ():
      | { ok: true; next: Record<string, BrandAvailabilityConfig> }
      | { ok: false; error: string; errorBrandId: string } => {
      const next = normalizeControlsMap(brandPages, draftControls);
      for (const [brandId, inputs] of Object.entries(timeDrafts)) {
        const bp = brandPages.find((item) => item.brandId === brandId);
        if (!bp || !next[brandId]) continue;
        const openAtMs = parseDateTimeLocalValue(inputs.open);
        const closeAtMs = parseDateTimeLocalValue(inputs.close);
        if (openAtMs > 0 && closeAtMs > 0 && closeAtMs <= openAtMs) {
          return {
            ok: false,
            error: `Giờ đóng hãng ${bp.brandName} phải sau giờ mở hãng nha.`,
            errorBrandId: brandId,
          };
        }
        next[brandId] = {
          enabled: next[brandId].enabled !== false,
          ...(openAtMs > 0 ? { openAtMs } : {}),
          ...(closeAtMs > 0 ? { closeAtMs } : {}),
        };
      }
      return { ok: true, next };
    };

    const commitSaveAll = async (): Promise<boolean> => {
      const built = validateAndBuildNextControls();
      if (!built.ok) {
        setExpandedBrandId(built.errorBrandId);
        setScheduleError(built.error);
        return false;
      }
      setScheduleError('');
      const ok = await onSaveBrandControls(built.next);
      if (ok) {
        setDraftControls(built.next);
        setTimeDrafts({});
        setExpandedBrandId(null);
        setJustSaved(true);
        window.setTimeout(() => setJustSaved(false), 3000);
      }
      return ok;
    };

    useImperativeHandle(
      ref,
      () => ({
        saveAll: commitSaveAll,
        isDirty: () => isDirty,
      }),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [draftControls, timeDrafts, brandPages, isDirty, onSaveBrandControls]
    );

    const handleExpandBrand = (brandId: string) => {
      if (expandedBrandId === brandId) {
        setExpandedBrandId(null);
        setScheduleError('');
        return;
      }
      const cfg = mergedDraftPreview[brandId];
      setTimeDrafts((prev) => ({
        ...prev,
        [brandId]: prev[brandId] ?? {
          open: toDateTimeLocalValue(cfg?.openAtMs),
          close: toDateTimeLocalValue(cfg?.closeAtMs),
        },
      }));
      setScheduleError('');
      setExpandedBrandId(brandId);
    };

    const handleToggleBrand = (brandId: string) => {
      setJustSaved(false);
      setDraftControls((prev) => {
        const cur = prev[brandId] || { enabled: true };
        return {
          ...prev,
          [brandId]: {
            ...cur,
            enabled: cur.enabled === false,
          },
        };
      });
    };

    const handleUpdateTimeInput = (brandId: string, field: 'open' | 'close', value: string) => {
      setJustSaved(false);
      if (scheduleError) setScheduleError('');
      setTimeDrafts((prev) => {
        const cur = prev[brandId] || {
          open: toDateTimeLocalValue(mergedDraftPreview[brandId]?.openAtMs),
          close: toDateTimeLocalValue(mergedDraftPreview[brandId]?.closeAtMs),
        };
        return {
          ...prev,
          [brandId]: {
            ...cur,
            [field]: value,
          },
        };
      });
    };

    const handleSaveSingleBrandSchedule = async (brandId: string) => {
      const inputs = timeDrafts[brandId] || { open: '', close: '' };
      const openAtMs = parseDateTimeLocalValue(inputs.open);
      const closeAtMs = parseDateTimeLocalValue(inputs.close);
      if (openAtMs > 0 && closeAtMs > 0 && closeAtMs <= openAtMs) {
        setScheduleError('Giờ đóng hãng phải sau giờ mở hãng nha.');
        return;
      }
      const built = validateAndBuildNextControls();
      if (!built.ok) {
        setExpandedBrandId(built.errorBrandId);
        setScheduleError(built.error);
        return;
      }
      built.next[brandId] = {
        enabled: built.next[brandId].enabled !== false,
        ...(openAtMs > 0 ? { openAtMs } : {}),
        ...(closeAtMs > 0 ? { closeAtMs } : {}),
      };
      setScheduleError('');
      const ok = await onSaveBrandControls(built.next);
      if (ok) {
        setDraftControls(built.next);
        setTimeDrafts({});
        setExpandedBrandId(null);
        setJustSaved(true);
        window.setTimeout(() => setJustSaved(false), 3000);
      }
    };

    const handleClearBrandSchedule = (brandId: string) => {
      setJustSaved(false);
      setScheduleError('');
      setTimeDrafts((prev) => {
        const copy = { ...prev };
        delete copy[brandId];
        return copy;
      });
      setDraftControls((prev) => {
        const cur = prev[brandId] || { enabled: true };
        return {
          ...prev,
          [brandId]: {
            enabled: cur.enabled !== false,
          },
        };
      });
      setExpandedBrandId(null);
    };

    const handleApplyQuickClose = (brandId: string, durationMs: number) => {
      const cur = timeDrafts[brandId] || {
        open: toDateTimeLocalValue(mergedDraftPreview[brandId]?.openAtMs),
        close: '',
      };
      const baseMs = parseDateTimeLocalValue(cur.open) || Date.now();
      handleUpdateTimeInput(brandId, 'close', toDateTimeLocalValue(baseMs + durationMs));
    };

    const handleResetDrafts = () => {
      setDraftControls(savedSnapshot);
      setTimeDrafts({});
      setScheduleError('');
      setExpandedBrandId(null);
      setJustSaved(false);
    };

    return (
      <section
        aria-label="Quản lý bật tắt và hẹn giờ riêng từng hãng"
        data-testid="admin-brand-controls-panel"
        className="rounded-2xl border-2 border-[#F5CBD8] bg-[#FFFBFD] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[#3B2118] flex items-center gap-2">
              <Store className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
              <span>Bật / tắt &amp; hẹn giờ đóng mở riêng từng hãng</span>
            </h3>
            <p className="text-xs text-[#7A554A] mt-0.5 leading-relaxed">
              Chỉnh bật/ẩn hoặc khung giờ đóng mở cho các hãng, rồi bấm <strong>Lưu cài đặt</strong> bên dưới để lưu cố định (không mất khi tải lại trang).
            </p>
          </div>
          <span className="font-mono tabular-nums text-xs font-bold text-[#9E1F4E] bg-[#FFEFF4] border border-[#F5C5D4] px-2.5 py-1 rounded-full shrink-0">
            Đang hiện {visibleCount}/{brandPages.length} hãng
          </span>
        </div>

        <div className="space-y-2.5">
          {brandPages.map((bp) => {
            const cfg = mergedDraftPreview[bp.brandId] || { enabled: true };
            const status = evaluateBrandAvailability(cfg, nowMs);
            const isExpanded = expandedBrandId === bp.brandId;
            const hasSchedule = Boolean(status.openAtMs > 0 || status.closeAtMs > 0);
            const openInputVal =
              timeDrafts[bp.brandId]?.open ?? toDateTimeLocalValue(cfg.openAtMs);
            const closeInputVal =
              timeDrafts[bp.brandId]?.close ?? toDateTimeLocalValue(cfg.closeAtMs);

            let statusLabel = 'Đang mở';
            let statusClass = 'text-[#157347] bg-[#EDFAF3] border-[#BDE9CF]';
            if (status.reason === 'hidden') {
              statusLabel = 'Đang ẩn';
              statusClass = 'text-[#7A554A] bg-[#F7F1F3] border-[#E8D5DC]';
            } else if (status.reason === 'scheduled_upcoming') {
              statusLabel = `Sắp mở · ${formatCloseTimeVi(status.openAtMs)}`;
              statusClass = 'text-[#9A5B13] bg-[#FFF8E6] border-[#F2DC9B]';
            } else if (status.reason === 'timed_open') {
              statusLabel = `Đang mở · Còn ${formatCountdownVi(status.remainingMs)}`;
              statusClass = 'text-[#157347] bg-[#EDFAF3] border-[#BDE9CF]';
            } else if (status.reason === 'expired') {
              statusLabel = `Đã đóng · ${formatCloseTimeVi(status.closeAtMs)}`;
              statusClass = 'text-[#B42318] bg-[#FEF2F2] border-[#F5C6C6]';
            }

            return (
              <div
                key={bp.brandId}
                data-testid={`admin-brand-row-${bp.brandId}`}
                className={`rounded-2xl border-2 bg-white transition-colors ${
                  cfg.enabled === false
                    ? 'border-[#EEDCE2] opacity-85'
                    : 'border-[#F5CBD8]'
                }`}
              >
                <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-[#3B2118]">{bp.brandName}</p>
                      <span
                        data-testid={`admin-brand-status-${bp.brandId}`}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-bold rounded-full border tabular-nums ${statusClass}`}
                      >
                        {statusLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#7A554A] tabular-nums">
                      {bp.products.length} mẫu
                      {status.openAtMs > 0 ? ` · Mở: ${formatCloseTimeVi(status.openAtMs)}` : ''}
                      {status.closeAtMs > 0 ? ` · Đóng: ${formatCloseTimeVi(status.closeAtMs)}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleExpandBrand(bp.brandId)}
                      data-testid={`brand-schedule-btn-${bp.brandId}`}
                      className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                        isExpanded || hasSchedule
                          ? 'bg-[#FFEFF4] border-[#F47A9A] text-[#D43F6B]'
                          : 'bg-white border-[#F3D2DC] text-[#5C3B31] hover:bg-[#FFF5F8]'
                      }`}
                    >
                      <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{hasSchedule ? 'Sửa giờ' : 'Hẹn giờ'}</span>
                    </button>

                    <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                      <span className="text-xs font-bold text-[#5C3B31]">
                        {cfg.enabled !== false ? 'Mở' : 'Ẩn'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={cfg.enabled !== false}
                        aria-label={`Bật hoặc ẩn hãng ${bp.brandName}`}
                        data-testid={`brand-toggle-${bp.brandId}`}
                        disabled={saving}
                        onClick={() => handleToggleBrand(bp.brandId)}
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B] ${
                          cfg.enabled !== false
                            ? 'bg-[#D43F6B] border-[#D43F6B]'
                            : 'bg-[#E5D3D9] border-[#D9C2CA]'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            cfg.enabled !== false ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </label>
                  </div>
                </div>

                {isExpanded && (
                  <div
                    data-testid={`brand-schedule-editor-${bp.brandId}`}
                    className="px-3.5 pb-4 pt-3 border-t border-dashed border-[#F5CBD8] bg-[#FFF8FA] rounded-b-2xl space-y-3"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`brand-open-${bp.brandId}`}
                          className="block text-xs font-bold text-[#5C3B31] mb-1"
                        >
                          Giờ mở hãng (để trống = mở ngay)
                        </label>
                        <input
                          id={`brand-open-${bp.brandId}`}
                          data-testid={`brand-open-input-${bp.brandId}`}
                          type="datetime-local"
                          value={openInputVal}
                          onChange={(e) => handleUpdateTimeInput(bp.brandId, 'open', e.target.value)}
                          className="w-full px-3 py-2 text-base sm:text-xs font-mono bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`brand-close-${bp.brandId}`}
                          className="block text-xs font-bold text-[#5C3B31] mb-1"
                        >
                          Giờ đóng hãng (để trống = không tự đóng)
                        </label>
                        <input
                          id={`brand-close-${bp.brandId}`}
                          data-testid={`brand-close-input-${bp.brandId}`}
                          type="datetime-local"
                          value={closeInputVal}
                          onChange={(e) => handleUpdateTimeInput(bp.brandId, 'close', e.target.value)}
                          className="w-full px-3 py-2 text-base sm:text-xs font-mono bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-bold text-[#7A554A] mr-1 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[#D43F6B]" aria-hidden="true" />
                        Đặt nhanh giờ đóng:
                      </span>
                      {BRAND_QUICK_CLOSE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => handleApplyQuickClose(bp.brandId, preset.ms)}
                          className="px-2.5 py-1 text-[11px] font-bold text-[#5C3B31] bg-white hover:bg-[#FFEFF4] border border-[#F3D2DC] rounded-lg cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    {scheduleError && (
                      <p
                        role="alert"
                        className="text-xs font-semibold text-[#C82838] bg-[#FEF2F2] border border-[#F5C6C6] rounded-xl px-3 py-2"
                      >
                        {scheduleError}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleClearBrandSchedule(bp.brandId)}
                        data-testid={`brand-schedule-clear-${bp.brandId}`}
                        className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#7A554A] bg-white hover:bg-[#FFEFF4] border border-[#F3D2DC] rounded-xl cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Xóa hẹn giờ</span>
                      </button>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedBrandId(null);
                            setScheduleError('');
                          }}
                          className="min-h-[38px] px-3 py-1.5 text-xs font-bold text-[#5C3B31] hover:bg-[#FFEFF4] rounded-xl cursor-pointer"
                        >
                          Đóng lại
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleSaveSingleBrandSchedule(bp.brandId)}
                          data-testid={`brand-schedule-save-${bp.brandId}`}
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] disabled:opacity-60 rounded-xl cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Lưu lịch hãng</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Explicit Save Settings Bar for Brand Controls & Schedules */}
        <div className="pt-3 border-t border-dashed border-[#F5CBD8] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="text-xs font-semibold">
            {isDirty ? (
              <span
                data-testid="brand-controls-dirty-indicator"
                className="text-[#9A5B13] bg-[#FFF8E6] border border-[#F2DC9B] px-2.5 py-1 rounded-lg inline-block"
              >
                Bạn có thay đổi chưa lưu — bấm Lưu cài đặt để giữ cố định
              </span>
            ) : justSaved ? (
              <span
                data-testid="brand-controls-saved-indicator"
                className="text-[#157347] bg-[#EDFAF3] border border-[#BDE9CF] px-2.5 py-1 rounded-lg inline-flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Đã lưu cài đặt đóng/mở hãng!</span>
              </span>
            ) : (
              <span className="text-[#7A554A]">
                Trạng thái hiện tại đã được lưu an toàn.
              </span>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            {isDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={handleResetDrafts}
                className="min-h-[42px] px-3.5 py-2 text-xs font-bold text-[#7A554A] bg-white hover:bg-[#FFEFF4] border border-[#F3D2DC] rounded-xl cursor-pointer"
              >
                Hoàn tác
              </button>
            )}
            <button
              type="button"
              data-testid="save-brand-controls-btn"
              disabled={saving}
              onClick={() => void commitSaveAll()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] disabled:opacity-60 rounded-2xl transition-all cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{saving ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }
);
