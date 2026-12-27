import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BookmarkCheck,
  Check,
  ClipboardEdit,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  FolderArchive,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Power,
  RefreshCw,
  RotateCcw,
  Save,
  Settings2,
  ShieldCheck,
  Table2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { AdminAuthMode, BrandLibraryStorageMode, StoreStateBackend } from '../api/adminApi';
import {
  fetchAdminGasScriptViaApi,
  fetchBrandLibraryViaApi,
  isAdminUnauthorizedError,
} from '../api/adminApi';
import {
  AI_CHI_YU_YUAN_NIE_CATALOG,
  BURI_RULE_DECK,
  VIETNAM_BANKS,
} from '../data/catalog';
import type {
  BrandAvailabilityConfig,
  ProductItem,
  RulePage,
  SavedBrandCatalog,
  ShopSettings,
  StorefrontBrandPage,
  StoreSchedule,
  StoreScheduleStatus,
  SubmittedOrder,
} from '../types/order';
import { AdminOrdersPanel, type AdminOrderFocusTarget } from './AdminOrdersPanel';
import { BrandSchedulePanel, type BrandSchedulePanelHandle } from './BrandSchedulePanel';
import { GoogleSheetArchivePanel } from './GoogleSheetArchivePanel';
import { buildGoogleSheetEditUrl, extractGoogleSheetId } from '../utils/googleSheetUrl';
import {
  calculateCloseAtFromDuration,
  DEFAULT_CLOSED_MESSAGE,
  formatCloseTimeVi,
  formatCountdownVi,
  formatVnd,
  parseCatalogImport,
} from '../utils/orderLogic';

export type ModalTab = 'schedule' | 'orders' | 'sheet_archive' | 'connection' | 'rules' | 'catalog' | 'script';

interface SettingsModalProps {
  open: boolean;
  initialTab?: ModalTab;
  initialOrderFocus?: AdminOrderFocusTarget | null;
  onConsumeOrderFocus?: () => void;
  onOrderUpdated?: () => void;
  allCatalogProducts?: ProductItem[];
  settings: ShopSettings;
  ruleDeck: RulePage[];
  productsCount: number;
  orderHistory: SubmittedOrder[];
  storeSchedule: StoreSchedule;
  scheduleStatus: StoreScheduleStatus;
  authUser: User | null;
  authReady: boolean;
  isAdmin: boolean;
  adminToken: string | null;
  adminAuthMode: AdminAuthMode;
  adminDisplayLabel: string;
  savingSchedule: boolean;
  brandLibrary: SavedBrandCatalog[];
  allBrandPages: StorefrontBrandPage[];
  brandControls: Record<string, BrandAvailabilityConfig>;
  nowMs: number;
  activeBrandId: string;
  savingLibrary: boolean;
  brandLibrarySync: {
    storageMode: BrandLibraryStorageMode;
    folderName: string;
    folderUrl: string;
    cloudMessage: string;
    loading: boolean;
  };
  savingBrandControls: boolean;
  storeStateBackend?: StoreStateBackend | null;
  onSaveBrandControls: (next: Record<string, BrandAvailabilityConfig>) => Promise<boolean>;
  onRefreshBrandLibrary: () => Promise<void>;
  onSaveCurrentBrandToLibrary: (brandName?: string, sheetTab?: string) => Promise<boolean>;
  onActivateBrandFromLibrary: (brand: SavedBrandCatalog) => Promise<boolean>;
  onDeleteBrandFromLibrary: (brand: SavedBrandCatalog) => Promise<boolean>;
  onClaimAdmin: (username: string, password: string) => Promise<void>;
  onLoginAdminWithPassword: (username: string, password: string) => Promise<void>;
  onSignInAdmin: () => Promise<void>;
  onSignOutAdmin: () => Promise<void>;
  onSessionExpired?: () => void;
  onSaveStoreSchedule: (next: StoreSchedule) => Promise<boolean>;
  onClose: () => void;
  onSaveSettings: (next: ShopSettings) => void;
  onSaveRuleDeck: (next: RulePage[]) => void;
  onReplaceCatalog: (items: ProductItem[], newBatchLabel?: string) => void;
  onNotify: (message: string) => void;
}

const DURATION_PRESETS: { label: string; days: number; hours: number; minutes: number }[] = [
  { label: '30 phút', days: 0, hours: 0, minutes: 30 },
  { label: '2 tiếng', days: 0, hours: 2, minutes: 0 },
  { label: '6 tiếng', days: 0, hours: 6, minutes: 0 },
  { label: '12 tiếng', days: 0, hours: 12, minutes: 0 },
  { label: '1 ngày', days: 1, hours: 0, minutes: 0 },
  { label: '2 ngày', days: 2, hours: 0, minutes: 0 },
  { label: '3 ngày', days: 3, hours: 0, minutes: 0 },
  { label: '7 ngày', days: 7, hours: 0, minutes: 0 },
];

function toDatetimeLocalValue(epochMs: number): string {
  if (!epochMs || epochMs <= 0) return '';
  const d = new Date(epochMs);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatDurationSummaryVi(days: number, hours: number, minutes: number): string {
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} ngày`);
  if (hours > 0) parts.push(`${hours} giờ`);
  if (minutes > 0) parts.push(`${minutes} phút`);
  return parts.join(' ');
}

export function SettingsModal({
  open,
  initialTab,
  initialOrderFocus,
  onConsumeOrderFocus,
  onOrderUpdated,
  allCatalogProducts = [],
  settings,
  ruleDeck,
  productsCount,
  orderHistory,
  storeSchedule,
  scheduleStatus,
  authUser,
  authReady,
  isAdmin,
  adminToken,
  adminAuthMode,
  adminDisplayLabel,
  savingSchedule,
  brandLibrary,
  allBrandPages,
  brandControls,
  nowMs,
  activeBrandId,
  savingLibrary,
  brandLibrarySync,
  savingBrandControls,
  storeStateBackend,
  onSaveBrandControls,
  onRefreshBrandLibrary,
  onSaveCurrentBrandToLibrary,
  onActivateBrandFromLibrary,
  onDeleteBrandFromLibrary,
  onClaimAdmin,
  onLoginAdminWithPassword,
  onSignInAdmin,
  onSignOutAdmin,
  onSessionExpired,
  onSaveStoreSchedule,
  onClose,
  onSaveSettings,
  onSaveRuleDeck,
  onReplaceCatalog,
  onNotify,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<ModalTab>(initialTab || 'schedule');
  const [sheetArchiveExpanded, setSheetArchiveExpanded] = useState(false);
  const [draft, setDraft] = useState<ShopSettings>(settings);
  const [draftRules, setDraftRules] = useState<RulePage[]>(ruleDeck);
  const [editingRuleIdx, setEditingRuleIdx] = useState(0);
  const [importText, setImportText] = useState('');
  const [importBatchName, setImportBatchName] = useState('');
  const [importError, setImportError] = useState('');
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [confirmDeleteBrandId, setConfirmDeleteBrandId] = useState<string | null>(null);

  // Storefront opening timer draft fields
  const [durationDays, setDurationDays] = useState<number>(2);
  const [durationHours, setDurationHours] = useState<number>(0);
  const [durationMinutes, setDurationMinutes] = useState<number>(0);
  const [exactCloseInput, setExactCloseInput] = useState<string>(() =>
    toDatetimeLocalValue(storeSchedule.closeAtMs)
  );
  const [scheduleBatchLabel, setScheduleBatchLabel] = useState<string>(
    storeSchedule.batchLabel || settings.batchLabel
  );
  const [closedMessageDraft, setClosedMessageDraft] = useState<string>(
    storeSchedule.closedMessage || DEFAULT_CLOSED_MESSAGE
  );
  const [exactCloseTouched, setExactCloseTouched] = useState<boolean>(false);
  const brandPanelRef = useRef<BrandSchedulePanelHandle | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [gasCheckBusy, setGasCheckBusy] = useState(false);
  const [gasCheckResult, setGasCheckResult] = useState<{
    supported: boolean;
    message: string;
  } | null>(null);
  const [detectedSheetName, setDetectedSheetName] = useState<string>('');
  const [personalizedAppsScript, setPersonalizedAppsScript] = useState<string>('');
  const [vaultKeyLine, setVaultKeyLine] = useState<string>('');
  const [scriptLoading, setScriptLoading] = useState<boolean>(false);
  const [scriptLoadError, setScriptLoadError] = useState<string>('');
  const [copiedVaultKey, setCopiedVaultKey] = useState<boolean>(false);
  const [scriptReloadNonce, setScriptReloadNonce] = useState<number>(0);

  const wasOpenRef = useRef(false);
  const onSessionExpiredRef = useRef(onSessionExpired);
  onSessionExpiredRef.current = onSessionExpired;

  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      return;
    }
    if (wasOpenRef.current) return;
    wasOpenRef.current = true;
    if (initialTab) {
      setActiveTab(initialTab);
    }
    setDraft(settings);
    setDraftRules(ruleDeck);
    setLoginError('');
    setGasCheckResult(null);
    setScheduleBatchLabel(storeSchedule.batchLabel || settings.batchLabel);
    setClosedMessageDraft(storeSchedule.closedMessage || DEFAULT_CLOSED_MESSAGE);
    setExactCloseInput(
      toDatetimeLocalValue(
        storeSchedule.closeAtMs > Date.now()
          ? storeSchedule.closeAtMs
          : Date.now() + 2 * 24 * 60 * 60 * 1000
      )
    );
    setExactCloseTouched(false);
  }, [open, initialTab, settings, ruleDeck, storeSchedule]);

  useEffect(() => {
    if (!open || !isAdmin || !adminToken) {
      setPersonalizedAppsScript('');
      setVaultKeyLine('');
      setScriptLoading(false);
      setScriptLoadError(
        open && isAdmin && !adminToken
          ? 'Hãy đăng nhập bằng ID & Mật khẩu Admin để lấy khóa bảo mật Google Drive.'
          : ''
      );
      return;
    }
    let active = true;
    setScriptLoading(true);
    setScriptLoadError('');
    void fetchAdminGasScriptViaApi(adminToken)
      .then((res) => {
        if (!active) return;
        setPersonalizedAppsScript(res.script);
        setVaultKeyLine(res.vaultKeyLine);
      })
      .catch((err) => {
        if (!active) return;
        setPersonalizedAppsScript('');
        setVaultKeyLine('');
        if (isAdminUnauthorizedError(err)) {
          onSessionExpiredRef.current?.();
          return;
        }
        setScriptLoadError(
          err instanceof Error
            ? err.message
            : 'Không thể tải Mã Apps Script kèm khóa bảo mật Admin lúc này.'
        );
      })
      .finally(() => {
        if (active) setScriptLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, isAdmin, adminToken, scriptReloadNonce]);

  if (!open) return null;

  const isScriptReady = Boolean(
    personalizedAppsScript && !personalizedAppsScript.includes('__ADMIN_VAULT_KEY__')
  );

  const previewCloseAtMs = calculateCloseAtFromDuration(
    Date.now(),
    durationDays,
    durationHours,
    durationMinutes
  );
  const hasValidDuration = durationDays > 0 || durationHours > 0 || durationMinutes > 0;
  const durationSummary = formatDurationSummaryVi(durationDays, durationHours, durationMinutes);

  const handleApplyDurationTimer = async () => {
    if (!isAdmin) return;
    if (!hasValidDuration) {
      onNotify('Bạn nhập ít nhất 1 phút thời gian mở web nha.');
      return;
    }
    const closeAtMs = calculateCloseAtFromDuration(
      Date.now(),
      durationDays,
      durationHours,
      durationMinutes
    );
    await onSaveStoreSchedule({
      mode: 'timed',
      closeAtMs,
      batchLabel: scheduleBatchLabel.trim() || settings.batchLabel,
      closedMessage: closedMessageDraft.trim() || DEFAULT_CLOSED_MESSAGE,
    });
  };

  const handleApplyExactCloseTime = async () => {
    if (!isAdmin) return;
    const parsedMs = new Date(exactCloseInput).getTime();
    if (!Number.isFinite(parsedMs) || parsedMs <= Date.now()) {
      onNotify('Thời điểm đóng web phải lớn hơn thời gian hiện tại nha.');
      return;
    }
    await onSaveStoreSchedule({
      mode: 'timed',
      closeAtMs: parsedMs,
      batchLabel: scheduleBatchLabel.trim() || settings.batchLabel,
      closedMessage: closedMessageDraft.trim() || DEFAULT_CLOSED_MESSAGE,
    });
  };

  const handleManualCloseNow = async () => {
    if (!isAdmin) return;
    await onSaveStoreSchedule({
      mode: 'manual_closed',
      closeAtMs: 0,
      batchLabel: scheduleBatchLabel.trim() || settings.batchLabel,
      closedMessage: closedMessageDraft.trim() || DEFAULT_CLOSED_MESSAGE,
    });
  };

  const handleOpenAlways = async () => {
    if (!isAdmin) return;
    await onSaveStoreSchedule({
      mode: 'always_open',
      closeAtMs: 0,
      batchLabel: scheduleBatchLabel.trim() || settings.batchLabel,
      closedMessage: closedMessageDraft.trim() || DEFAULT_CLOSED_MESSAGE,
    });
  };

  const handleSaveScheduleTab = async () => {
    if (!isAdmin) return;
    const brandDirty = brandPanelRef.current?.isDirty() ?? false;
    const nextBatch = scheduleBatchLabel.trim() || settings.batchLabel;
    const nextClosedMsg = closedMessageDraft.trim() || DEFAULT_CLOSED_MESSAGE;
    const metaDirty =
      nextBatch !== (storeSchedule.batchLabel || settings.batchLabel) ||
      nextClosedMsg !== (storeSchedule.closedMessage || DEFAULT_CLOSED_MESSAGE);

    if (brandDirty || (!metaDirty && !exactCloseTouched)) {
      const ok = (await brandPanelRef.current?.saveAll()) ?? true;
      if (!ok) return;
    }

    if (exactCloseTouched && exactCloseInput) {
      const parsedMs = new Date(exactCloseInput).getTime();
      if (!Number.isFinite(parsedMs) || parsedMs <= Date.now()) {
        onNotify('Vui lòng chọn thời điểm đóng web ở tương lai nha.');
        return;
      }
      const saved = await onSaveStoreSchedule({
        mode: 'timed',
        closeAtMs: Math.round(parsedMs),
        batchLabel: nextBatch,
        closedMessage: nextClosedMsg,
      });
      if (saved) setExactCloseTouched(false);
      return;
    }

    if (metaDirty) {
      await onSaveStoreSchedule({
        ...storeSchedule,
        batchLabel: nextBatch,
        closedMessage: nextClosedMsg,
      });
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const user = loginUsername.trim();
    const pass = loginPassword;
    if (!user || !pass) {
      setLoginError('Vui lòng nhập đầy đủ ID và mật khẩu Admin.');
      return;
    }
    setAuthBusy(true);
    try {
      if (adminAuthMode === 'needs_claim') {
        await onClaimAdmin(user, pass);
      } else {
        await onLoginAdminWithPassword(user, pass);
      }
      setLoginPassword('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Sai ID hoặc mật khẩu Admin.');
    } finally {
      setAuthBusy(false);
    }
  };
  void onSignInAdmin;

  const sheetOpenUrl = buildGoogleSheetEditUrl(draft.sheetId);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const normalizedSheetId = extractGoogleSheetId(draft.sheetId) || draft.sheetId.trim();
    const nextDraft: ShopSettings = {
      ...draft,
      gasUrl: draft.gasUrl.trim(),
      sheetId: normalizedSheetId,
    };
    setDraft(nextDraft);
    onSaveSettings(nextDraft);
    onNotify('Đã lưu cấu hình Buri Tabadi & Google Sheet.');
    onClose();
  };

  const handleFetchCatalogFromSheet = async () => {
    if (!isAdmin) return;
    setImportError('');
    setSyncingSheet(true);
    try {
      if (draft.gasUrl.trim()) {
        const res = await fetch(draft.gasUrl.trim());
        const data = await res.json();
        if (data && Array.isArray(data.products) && data.products.length > 0) {
          onReplaceCatalog(data.products, draft.sheetTab || 'Google Sheet');
          onNotify(`Đã tải ${data.products.length} mẫu từ Google Apps Script.`);
          return;
        }
        setImportError(data?.message || 'Tab SanPham trên Apps Script chưa có sản phẩm mở bán.');
        return;
      }

      const cleanSheetId = extractGoogleSheetId(draft.sheetId);
      if (cleanSheetId) {
        const csvUrl = `https://docs.google.com/spreadsheets/d/${cleanSheetId}/gviz/tq?tqx=out:csv&sheet=SanPham`;
        const res = await fetch(csvUrl);
        if (!res.ok) throw new Error('Không thể đọc tab SanPham');
        const csvText = await res.text();
        const parsed = parseCatalogImport(csvText, draft.sheetTab || 'SanPham');
        if (parsed.length > 0) {
          onReplaceCatalog(parsed, draft.sheetTab || 'Google Sheet');
          onNotify(`Đã tải ${parsed.length} mẫu từ tab SanPham của Google Sheet.`);
          return;
        }
        setImportError('Không tìm thấy dữ liệu hợp lệ trong tab SanPham (cần có tab tên SanPham công khai).');
      }
    } catch {
      setImportError(
        'Không thể tải tự động từ Google Sheet. Hãy đảm bảo bạn đã tạo tab SanPham hoặc dán link Apps Script (/exec).'
      );
    } finally {
      setSyncingSheet(false);
    }
  };

  const handleManualImport = () => {
    if (!isAdmin) return;
    setImportError('');
    try {
      const parsed = parseCatalogImport(importText, importBatchName.trim() || 'Đợt mới');
      if (parsed.length === 0) {
        setImportError('Không đọc được mẫu nào. Hãy dán đúng định dạng CSV (Mã, Tên, Nhóm, Gram, Giá) hoặc JSON.');
        return;
      }
      onReplaceCatalog(parsed, importBatchName.trim() || draft.batchLabel);
      setImportText('');
      onNotify(`Đã nạp ${parsed.length} mẫu mới vào trang đặt hàng.`);
    } catch {
      setImportError('Dữ liệu JSON không hợp lệ. Vui lòng kiểm tra lại cú pháp.');
    }
  };

  const handleResetDefaultCatalog = () => {
    if (!isAdmin) return;
    onReplaceCatalog(AI_CHI_YU_YUAN_NIE_CATALOG, 'Ăn Khoai Môn');
    setDraft((prev) => ({ ...prev, batchLabel: 'Ăn Khoai Môn', sheetTab: 'Ăn Khoai Môn' }));
    onNotify('Đã khôi phục đầy đủ 58 mẫu Ăn Khoai Môn.');
  };

  const handleCopyScript = async () => {
    if (!isScriptReady) {
      onNotify('Chưa tải xong khóa bảo mật Admin. Hãy bấm "Tải lại mã có khóa" hoặc đăng nhập lại trước khi copy.');
      return;
    }
    try {
      await navigator.clipboard.writeText(personalizedAppsScript);
      setCopiedScript(true);
      onNotify('Đã copy toàn bộ mã Google Apps Script v4 (đã gắn sẵn khóa bảo mật Google Drive).');
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      onNotify('Không thể copy tự động, hãy chọn và copy đoạn mã.');
    }
  };

  const handleCopyVaultKeyLine = async () => {
    if (!isScriptReady || !vaultKeyLine) {
      onNotify('Chưa tải xong khóa bảo mật Admin. Hãy bấm "Tải lại mã có khóa" trước nhé.');
      return;
    }
    try {
      await navigator.clipboard.writeText(vaultKeyLine);
      setCopiedVaultKey(true);
      onNotify('Đã copy dòng ADMIN_VAULT_KEY! Bạn chỉ cần dán thay dòng 13 (var ADMIN_VAULT_KEY) trong Apps Script rồi vào Deploy → Manage deployments → Edit → chọn New version → Deploy.');
      setTimeout(() => setCopiedVaultKey(false), 2500);
    } catch {
      onNotify('Không thể copy tự động, hãy bấm "Copy Apps Script v4".');
    }
  };

  const handleCheckGasVersion = async () => {
    const targetUrl = draft.gasUrl.trim();
    if (!targetUrl) {
      setGasCheckResult({
        supported: false,
        message: 'Hãy dán link Web App (/exec) vào mục Sheet & VietQR trước khi kiểm tra.',
      });
      return;
    }
    setGasCheckBusy(true);
    try {
      const res = await fetch('/api/orders/check-gas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gasUrl: targetUrl }),
      });
      const data = (await res.json().catch(() => null)) as {
        billImageSupported?: boolean;
        vaultSupported?: boolean;
        trackerSupported?: boolean;
        orderEditSupported?: boolean;
        shopNoteSupported?: boolean;
        sheetLayoutV2?: boolean;
        ownerEmailMatched?: boolean;
        sheetAccessible?: boolean;
        spreadsheetId?: string;
        spreadsheetName?: string;
        message?: string;
      } | null;
      const isFullySupported =
        data?.billImageSupported === true &&
        data?.vaultSupported === true &&
        data?.trackerSupported === true &&
        data?.sheetLayoutV2 !== false &&
        data?.ownerEmailMatched !== false &&
        data?.sheetAccessible !== false;
      if (data?.spreadsheetName) {
        setDetectedSheetName(data.spreadsheetName);
      }
      if (data?.spreadsheetId) {
        const cleanDetectedId = extractGoogleSheetId(data.spreadsheetId) || data.spreadsheetId.trim();
        const nextSyncedSettings: ShopSettings = {
          ...draft,
          gasUrl: isFullySupported ? targetUrl : draft.gasUrl,
          sheetId: cleanDetectedId || draft.sheetId,
        };
        setDraft(nextSyncedSettings);
        if (
          isAdmin &&
          (nextSyncedSettings.sheetId !== settings.sheetId ||
            (isFullySupported && nextSyncedSettings.gasUrl !== settings.gasUrl))
        ) {
          onSaveSettings(nextSyncedSettings);
        }
      }

      if (isFullySupported && isAdmin && adminToken) {
        try {
          const driveCheck = await fetchBrandLibraryViaApi(adminToken, targetUrl);
          if (driveCheck.storageMode === 'key_mismatch') {
            setGasCheckResult({
              supported: false,
              message:
                'Apps Script đã kết nối Sheet, nhưng khóa ADMIN_VAULT_KEY bên trong Apps Script chưa khớp máy chủ (thường do lần trước copy lúc phiên đăng nhập bị hết hạn). Hãy bấm "Copy dòng khóa ADMIN_VAULT_KEY" ở tab Mã Apps Script → dán thay dòng ADMIN_VAULT_KEY trong Apps Script → Deploy → Manage deployments → Edit → New version → Deploy.',
            });
            return;
          }
          if (driveCheck.storageMode === 'google_drive') {
            void onRefreshBrandLibrary();
            setGasCheckResult({
              supported: true,
              message: `${data?.message || 'Apps Script v4 sẵn sàng.'} · Khóa Google Drive đã khớp 100%!`,
            });
            return;
          }
        } catch (driveErr) {
          if (isAdminUnauthorizedError(driveErr)) {
            onSessionExpired?.();
            return;
          }
        }
      }

      setGasCheckResult({
        supported: isFullySupported,
        message:
          data?.message || 'Không thể đọc trạng thái Apps Script lúc này. Vui lòng thử lại.',
      });
    } catch {
      setGasCheckResult({
        supported: false,
        message: 'Không thể kết nối máy chủ để kiểm tra Apps Script lúc này.',
      });
    } finally {
      setGasCheckBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#3B2118]/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Cài đặt Shop và Google Sheet"
      onClick={onClose}
    >
      <div
        className={`w-full ${
          !isAdmin
            ? 'max-w-lg'
            : activeTab === 'sheet_archive'
              ? sheetArchiveExpanded
                ? 'max-w-[96vw]'
                : 'max-w-6xl'
              : activeTab === 'orders'
                ? 'max-w-6xl'
                : 'max-w-4xl'
        } ${
          isAdmin && activeTab === 'sheet_archive' && sheetArchiveExpanded
            ? 'max-h-[96dvh]'
            : 'max-h-[92dvh] sm:max-h-[90dvh]'
        } bg-white border-t-2 sm:border-2 border-[#F5CBD8] sm:shadow-[0_6px_0_#FCE3EB] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden animate-sheet-up transition-[max-width] duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Bottom Sheet Grab Handle */}
        <div className="sm:hidden pt-2.5 pb-0.5 bg-[#FFF8FA] flex justify-center shrink-0">
          <div className="w-10 h-1.5 rounded-full bg-[#E8C2CE]" aria-hidden="true" />
        </div>

        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-dashed border-[#F5CBD8] bg-[#FFF8FA] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#3B2118]">
              {isAdmin ? 'Cài đặt Buri Tabadi & Google Sheet' : 'Khu vực quản trị Admin'}
            </h2>
            <p className="text-xs text-[#7A554A] line-clamp-1 sm:line-clamp-none">
              {isAdmin
                ? 'Hẹn giờ mở/đóng web, sửa đơn & ghi chú shop, kết nối Google Sheet, VietQR và danh mục hãng'
                : 'Chỉ chủ shop sau khi đăng nhập Admin mới xem và chỉnh sửa được cài đặt'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cài đặt"
            className="w-11 h-11 shrink-0 inline-flex items-center justify-center rounded-xl text-[#5C3B31] hover:bg-[#FFEFF4] active:scale-95 transition-all cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Modal Tabs (Admin-only) */}
        {isAdmin && (
          <div className="px-3 sm:px-6 pt-1 border-b border-[#F5CBD8] flex items-center gap-3 sm:gap-5 overflow-x-auto no-scrollbar snap-x bg-white shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('schedule')}
              className={`min-h-[44px] py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer ${
                activeTab === 'schedule'
                  ? 'border-[#D43F6B] text-[#D43F6B]'
                  : 'border-transparent text-[#7A554A] hover:text-[#3B2118]'
              }`}
            >
              <Clock className="w-4 h-4" aria-hidden="true" />
              <span>Hẹn giờ mở web</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('orders')}
              data-testid="admin-tab-orders"
              className={`min-h-[44px] py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer ${
                activeTab === 'orders'
                  ? 'border-[#D43F6B] text-[#D43F6B]'
                  : 'border-transparent text-[#7A554A] hover:text-[#3B2118]'
              }`}
            >
              <ClipboardEdit className="w-4 h-4" aria-hidden="true" />
              <span>Sửa đơn</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('sheet_archive')}
              data-testid="admin-tab-sheet-archive"
              className={`min-h-[44px] py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer ${
                activeTab === 'sheet_archive'
                  ? 'border-[#D43F6B] text-[#D43F6B]'
                  : 'border-transparent text-[#7A554A] hover:text-[#3B2118]'
              }`}
            >
              <Table2 className="w-4 h-4" aria-hidden="true" />
              <span>Kho lưu trữ</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('connection')}
              className={`min-h-[44px] py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer ${
                activeTab === 'connection'
                  ? 'border-[#D43F6B] text-[#D43F6B]'
                  : 'border-transparent text-[#7A554A] hover:text-[#3B2118]'
              }`}
            >
              <Settings2 className="w-4 h-4" aria-hidden="true" />
              <span>Sheet &amp; VietQR</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('rules')}
              className={`min-h-[44px] py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer ${
                activeTab === 'rules'
                  ? 'border-[#D43F6B] text-[#D43F6B]'
                  : 'border-transparent text-[#7A554A] hover:text-[#3B2118]'
              }`}
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
              <span>Sửa nội dung Lưu ý</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('catalog')}
              className={`min-h-[44px] py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer ${
                activeTab === 'catalog'
                  ? 'border-[#D43F6B] text-[#D43F6B]'
                  : 'border-transparent text-[#7A554A] hover:text-[#3B2118]'
              }`}
            >
              <FolderArchive className="w-4 h-4" aria-hidden="true" />
              <span>Thư viện hãng ({brandLibrary.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('script')}
              className={`min-h-[44px] py-2.5 text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 snap-start cursor-pointer ${
                activeTab === 'script'
                  ? 'border-[#D43F6B] text-[#D43F6B]'
                  : 'border-transparent text-[#7A554A] hover:text-[#3B2118]'
              }`}
            >
              <Code2 className="w-4 h-4" aria-hidden="true" />
              <span>Mã Apps Script</span>
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6">
          {(!isAdmin || activeTab === 'schedule') && (
            <div className="space-y-5">
              {/* Live Storefront Status Banner */}
              <div
                className={`rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  scheduleStatus.isOpen
                    ? 'bg-[#EEF9F3] border-[#BFE6D0] text-[#145C39]'
                    : 'bg-[#FFF0F5] border-[#F5B5C9] text-[#A62B50]'
                }`}
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-bold uppercase tracking-wide inline-flex items-center gap-1.5">
                    {scheduleStatus.isOpen ? (
                      <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>
                      {scheduleStatus.reason === 'timed_open'
                        ? 'Web đang mở (có hẹn giờ tự đóng)'
                        : scheduleStatus.reason === 'always_open'
                          ? 'Web đang mở không giới hạn'
                          : scheduleStatus.reason === 'expired'
                            ? 'Web đã tự động đóng (hết giờ)'
                            : 'Web đang đóng thủ công'}
                    </span>
                  </p>
                  {scheduleStatus.reason === 'timed_open' && (
                    <p className="text-sm font-bold tabular-nums">
                      Còn lại: <span className="font-mono">{formatCountdownVi(scheduleStatus.remainingMs)}</span>{' '}
                      <span className="font-normal text-xs opacity-85">
                        (Đóng lúc {formatCloseTimeVi(storeSchedule.closeAtMs)})
                      </span>
                    </p>
                  )}
                  {scheduleStatus.reason === 'expired' && storeSchedule.closeAtMs > 0 && (
                    <p className="text-xs opacity-90">
                      Đã chốt sổ tự động lúc {formatCloseTimeVi(storeSchedule.closeAtMs)}
                    </p>
                  )}
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {scheduleStatus.isOpen ? (
                      <button
                        type="button"
                        data-testid="banner-close-web-btn"
                        disabled={savingSchedule}
                        onClick={() => void handleManualCloseNow()}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#C82838] bg-white hover:bg-[#FEE2E2] border border-[#F5C6C6] disabled:opacity-60 rounded-xl transition-colors cursor-pointer"
                      >
                        <Power className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{savingSchedule ? 'Đang lưu...' : 'Đóng web ngay'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        data-testid="banner-open-web-btn"
                        disabled={savingSchedule}
                        onClick={() => void handleOpenAlways()}
                        className="min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#18804E] hover:bg-[#14653E] shadow-[0_2px_0_#0F4D2F] active:translate-y-[1px] disabled:opacity-60 rounded-xl transition-all cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{savingSchedule ? 'Đang mở...' : 'Mở web ngay'}</span>
                      </button>
                    )}
                    <span className="text-xs font-semibold truncate max-w-[180px]">
                      {adminDisplayLabel}
                    </span>
                    <button
                      type="button"
                      onClick={() => void onSignOutAdmin()}
                      className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold bg-white/80 hover:bg-white border border-current/20 rounded-xl cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Thoát</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Admin Authentication Gate (Zero-Popup ID & Password + Optional Google) */}
              {!authReady && adminAuthMode === 'loading' ? (
                <div className="rounded-2xl border border-[#F5CBD8] bg-[#FFF8FA] p-6 text-center text-sm text-[#7A554A]">
                  Đang kiểm tra trạng thái đăng nhập Admin...
                </div>
              ) : !isAdmin ? (
                <div className="rounded-2xl border-2 border-dashed border-[#F79AB3] bg-[#FFF8FA] p-5 sm:p-6 space-y-5">
                  <div className="text-center space-y-1.5 max-w-md mx-auto">
                    <div className="mx-auto w-11 h-11 rounded-2xl bg-[#FFEFF4] border border-[#F5C5D4] text-[#D43F6B] flex items-center justify-center">
                      {adminAuthMode === 'needs_claim' ? (
                        <KeyRound className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                      )}
                    </div>
                    <h3 className="font-display text-lg font-bold text-[#3B2118]">
                      {adminAuthMode === 'needs_claim'
                        ? 'Thiết lập tài khoản Admin lần đầu'
                        : 'Đăng nhập chủ shop (Admin)'}
                    </h3>
                    <p className="text-xs sm:text-sm text-[#5C3B31] leading-relaxed">
                      {adminAuthMode === 'needs_claim'
                        ? 'Nhập ID và mật khẩu chủ shop bạn muốn dùng một lần duy nhất. Hệ thống sẽ mã hóa an toàn trên máy chủ và khóa form tạo mới ngay sau đó.'
                        : 'Đăng nhập trực tiếp bằng ID và mật khẩu chủ shop — không cần mở popup Google, dùng mượt trên mọi điện thoại.'}
                    </p>
                  </div>

                  {authUser && (
                    <div className="max-w-sm mx-auto rounded-xl border border-[#F5C6C6] bg-[#FEF2F2] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#991B1B]">
                      <span className="truncate">
                        Gmail <strong>{authUser.email}</strong> không có quyền Admin.
                      </span>
                      <button
                        type="button"
                        onClick={() => void onSignOutAdmin()}
                        className="shrink-0 font-bold underline cursor-pointer"
                      >
                        Thoát
                      </button>
                    </div>
                  )}

                  <form
                    onSubmit={(e) => void handlePasswordSubmit(e)}
                    className="max-w-sm mx-auto space-y-3.5"
                    data-testid="admin-login-form"
                  >
                    <div>
                      <label htmlFor="admin-login-id" className="block text-xs font-bold text-[#5C3B31] mb-1">
                        ID Admin
                      </label>
                      <input
                        id="admin-login-id"
                        type="text"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        value={loginUsername}
                        onChange={(e) => {
                          setLoginUsername(e.target.value);
                          if (loginError) setLoginError('');
                        }}
                        placeholder="Nhập ID Admin"
                        className="w-full px-3.5 py-2.5 text-base sm:text-sm bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                      />
                    </div>

                    <div>
                      <label htmlFor="admin-login-pass" className="block text-xs font-bold text-[#5C3B31] mb-1">
                        Mật khẩu
                      </label>
                      <div className="relative">
                        <input
                          id="admin-login-pass"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete={adminAuthMode === 'needs_claim' ? 'new-password' : 'current-password'}
                          autoCapitalize="none"
                          autoCorrect="off"
                          spellCheck={false}
                          value={loginPassword}
                          onChange={(e) => {
                            setLoginPassword(e.target.value);
                            if (loginError) setLoginError('');
                          }}
                          placeholder="Nhập mật khẩu Admin"
                          className="w-full pl-3.5 pr-12 py-3 sm:py-2.5 text-base sm:text-sm bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                          className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-lg text-[#7A554A] hover:bg-[#FFEFF4] cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    {loginError && (
                      <p
                        role="alert"
                        className="text-xs font-semibold text-[#C82838] bg-[#FEF2F2] border border-[#F5C6C6] rounded-xl px-3 py-2"
                      >
                        {loginError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={authBusy}
                      className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] active:scale-[0.99] disabled:opacity-60 rounded-2xl transition-all cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {authBusy
                          ? 'Đang xác thực...'
                          : adminAuthMode === 'needs_claim'
                            ? 'Tạo & đăng nhập Admin'
                            : 'Đăng nhập Admin'}
                      </span>
                    </button>

                    {adminAuthMode === 'env_configured' && (
                      <p className="text-[11px] text-center text-[#7A554A]">
                        Đang dùng tài khoản Admin đã lưu trong mục Secrets.
                      </p>
                    )}
                  </form>
                </div>
              ) : (
                /* Verified Admin Schedule Controls */
                <div className="space-y-5">
                  {storeStateBackend === 'redis' ? (
                    <div
                      data-testid="redis-status-connected"
                      className="rounded-xl border border-[#BFE6D0] bg-[#EEF9F3] px-3.5 py-2.5 text-xs font-semibold text-[#145C39]"
                    >
                      Đã kết nối <strong>Vercel Redis</strong> — mọi thay đổi bật/tắt &amp; hẹn giờ hãng sẽ lưu vĩnh viễn và đồng bộ ngay cho mọi khách (không cần copy Google Apps Script).
                    </div>
                  ) : storeStateBackend === 'fallback' ? (
                    <div
                      data-testid="redis-status-fallback"
                      className="rounded-xl border border-[#F2DC9B] bg-[#FFF9E6] px-3.5 py-2.5 text-xs font-semibold text-[#7A4B11] leading-relaxed"
                    >
                      Chưa gắn <strong>Vercel Redis</strong> nên trạng thái đang lưu tạm. Vào <strong>Vercel → Storage → Create / Connect Database → Upstash Redis (Free)</strong> để lưu vĩnh viễn (không cần copy Apps Script).
                    </div>
                  ) : null}

                  {/* 0. Per-Brand On/Off Toggles & Individual Open/Close Timers */}
                  <BrandSchedulePanel
                    ref={brandPanelRef}
                    brandPages={allBrandPages}
                    brandControls={brandControls}
                    nowMs={nowMs}
                    saving={savingBrandControls}
                    onSaveBrandControls={onSaveBrandControls}
                  />

                  {/* 1. Quick Duration Presets + Custom Days/Hours/Minutes */}
                  <div className="rounded-2xl border-2 border-[#F5CBD8] bg-[#FFFBFD] p-4 sm:p-5 space-y-4">
                    <div>
                      <h3 className="text-sm font-bold text-[#3B2118]">
                        1. Đặt thời gian mở web từ bây giờ (hết giờ tự đóng)
                      </h3>
                      <p className="text-xs text-[#7A554A] mt-0.5">
                        Chọn nhanh mốc thời gian hoặc tự điền số ngày, giờ, phút cho đợt order này.
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {DURATION_PRESETS.map((preset) => {
                        const selected =
                          durationDays === preset.days &&
                          durationHours === preset.hours &&
                          durationMinutes === preset.minutes;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            onClick={() => {
                              setDurationDays(preset.days);
                              setDurationHours(preset.hours);
                              setDurationMinutes(preset.minutes);
                            }}
                            className={`min-h-[40px] px-3.5 py-2 text-xs font-bold rounded-xl border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-[#D43F6B] text-white border-[#D43F6B]'
                                : 'bg-[#FFEFF4] text-[#5C3B31] border-[#F5C5D4] hover:bg-[#FFE0EA]'
                            }`}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                      <div>
                        <label htmlFor="timer-days" className="block text-xs font-bold text-[#5C3B31] mb-1">
                          Số ngày
                        </label>
                        <input
                          id="timer-days"
                          type="number"
                          min={0}
                          max={365}
                          value={durationDays}
                          onChange={(e) => setDurationDays(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                        />
                      </div>
                      <div>
                        <label htmlFor="timer-hours" className="block text-xs font-bold text-[#5C3B31] mb-1">
                          Số giờ
                        </label>
                        <input
                          id="timer-hours"
                          type="number"
                          min={0}
                          max={23}
                          value={durationHours}
                          onChange={(e) => setDurationHours(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                        />
                      </div>
                      <div>
                        <label htmlFor="timer-minutes" className="block text-xs font-bold text-[#5C3B31] mb-1">
                          Số phút
                        </label>
                        <input
                          id="timer-minutes"
                          type="number"
                          min={0}
                          max={59}
                          value={durationMinutes}
                          onChange={(e) => setDurationMinutes(Math.max(0, Number(e.target.value) || 0))}
                          className="w-full px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <p className="text-xs text-[#5C3B31] tabular-nums">
                        {hasValidDuration ? (
                          <>
                            Dự kiến tự đóng lúc:{' '}
                            <strong className="text-[#D43F6B] font-mono">
                              {formatCloseTimeVi(previewCloseAtMs)}
                            </strong>
                          </>
                        ) : (
                          <span className="text-[#C82838] font-semibold">
                            Hãy nhập ít nhất 1 phút để hẹn giờ tự đóng.
                          </span>
                        )}
                      </p>

                      <button
                        type="button"
                        disabled={!hasValidDuration || savingSchedule}
                        onClick={() => void handleApplyDurationTimer()}
                        className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] disabled:opacity-50 disabled:shadow-none rounded-2xl transition-all whitespace-nowrap cursor-pointer"
                      >
                        <Clock className="w-4 h-4" aria-hidden="true" />
                        <span>{savingSchedule ? 'Đang lưu...' : 'Áp dụng & Mở web'}</span>
                      </button>
                    </div>
                  </div>

                  {/* 2. Exact Closing Date & Time Picker */}
                  <div className="rounded-2xl border border-[#F5CBD8] bg-[#FFF8FA] p-4 space-y-3">
                    <h3 className="text-sm font-bold text-[#3B2118]">
                      2. Hoặc chọn chính xác ngày giờ đóng web
                    </h3>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <input
                        type="datetime-local"
                        aria-label="Chọn ngày giờ đóng web cố định"
                        value={exactCloseInput}
                        onChange={(e) => {
                          setExactCloseInput(e.target.value);
                          setExactCloseTouched(true);
                        }}
                        className="flex-1 min-w-0 px-3 py-2.5 text-base sm:text-sm font-mono bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                      />
                      <button
                        type="button"
                        disabled={savingSchedule || !exactCloseInput}
                        onClick={() => void handleApplyExactCloseTime()}
                        className="min-h-[48px] px-4 py-2.5 text-xs sm:text-sm font-bold text-white bg-[#3B2118] hover:bg-[#523024] disabled:opacity-50 rounded-xl whitespace-nowrap cursor-pointer"
                      >
                        Đặt giờ đóng này
                      </button>
                    </div>
                  </div>

                  {/* 3. Batch Name & Custom Closed Notice */}
                  <div className="space-y-3">
                    <div>
                      <label htmlFor="schedule-batch-label" className="block text-xs font-bold text-[#5C3B31] mb-1">
                        Tên đợt order hiển thị trên đồng hồ &amp; trang đóng web
                      </label>
                      <input
                        id="schedule-batch-label"
                        type="text"
                        maxLength={120}
                        value={scheduleBatchLabel}
                        onChange={(e) => setScheduleBatchLabel(e.target.value)}
                        className="w-full px-3 py-2.5 text-base sm:text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                      />
                    </div>
                    <div>
                      <label htmlFor="schedule-closed-msg" className="block text-xs font-bold text-[#5C3B31] mb-1">
                        Lời nhắn hiển thị cho khách khi web đóng (tối đa 500 ký tự)
                      </label>
                      <textarea
                        id="schedule-closed-msg"
                        rows={2}
                        maxLength={500}
                        value={closedMessageDraft}
                        onChange={(e) => setClosedMessageDraft(e.target.value)}
                        className="w-full px-3 py-2.5 text-base sm:text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                      />
                    </div>
                  </div>

                  {/* 4. Instant Open / Timed Open / Close Quick Controls */}
                  <div className="pt-3 border-t border-dashed border-[#F5CBD8] space-y-2.5">
                    <h3 className="text-sm font-bold text-[#3B2118]">
                      4. Bật / tắt web nhanh
                    </h3>
                    <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2.5">
                      <button
                        type="button"
                        data-testid="close-web-now-btn"
                        disabled={savingSchedule || scheduleStatus.reason === 'manual_closed'}
                        onClick={() => void handleManualCloseNow()}
                        className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#C82838] bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#F5C6C6] disabled:opacity-60 rounded-2xl transition-colors cursor-pointer"
                      >
                        <Power className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {scheduleStatus.reason === 'manual_closed'
                            ? 'Web đang đóng'
                            : 'Đóng web ngay lập tức'}
                        </span>
                      </button>

                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
                        {scheduleStatus.reason !== 'timed_open' && hasValidDuration && (
                          <button
                            type="button"
                            data-testid="open-web-timed-btn"
                            disabled={savingSchedule}
                            onClick={() => void handleApplyDurationTimer()}
                            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] disabled:opacity-50 rounded-2xl transition-colors cursor-pointer"
                          >
                            <Clock className="w-4 h-4" aria-hidden="true" />
                            <span>{`Mở web (hẹn ${durationSummary})`}</span>
                          </button>
                        )}

                        {scheduleStatus.reason === 'timed_open' ? (
                          <button
                            type="button"
                            data-testid="open-always-btn"
                            disabled={savingSchedule}
                            onClick={() => void handleOpenAlways()}
                            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-bold text-[#145C39] bg-[#EEF9F3] hover:bg-[#DCF4E7] border border-[#BFE6D0] disabled:opacity-50 rounded-2xl transition-colors cursor-pointer"
                          >
                            <Unlock className="w-4 h-4" aria-hidden="true" />
                            <span>Mở không giới hạn (tắt hẹn giờ)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            data-testid="open-web-now-btn"
                            disabled={savingSchedule || scheduleStatus.reason === 'always_open'}
                            onClick={() => void handleOpenAlways()}
                            className={`min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs sm:text-sm font-bold rounded-2xl transition-all cursor-pointer disabled:opacity-60 ${
                              scheduleStatus.isOpen
                                ? 'text-[#145C39] bg-[#EEF9F3] border border-[#BFE6D0]'
                                : 'text-white bg-[#18804E] hover:bg-[#14653E] shadow-[0_3px_0_#0F4D2F] active:translate-y-[1px]'
                            }`}
                          >
                            <Unlock className="w-4 h-4" aria-hidden="true" />
                            <span>
                              {savingSchedule
                                ? 'Đang mở web...'
                                : scheduleStatus.reason === 'always_open'
                                  ? 'Đang mở web'
                                  : 'Mở web ngay'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {isAdmin && activeTab === 'orders' && (
            <AdminOrdersPanel
              adminToken={adminToken}
              defaultSheetTab={draft.sheetTab || settings.sheetTab}
              gasUrl={draft.gasUrl || settings.gasUrl}
              allBrandPages={allBrandPages}
              products={allCatalogProducts}
              focusTarget={initialOrderFocus}
              onConsumeFocus={onConsumeOrderFocus}
              onSessionExpired={onSessionExpired}
              onOrderUpdated={onOrderUpdated}
              onOpenScriptTab={() => setActiveTab('script')}
              onNotify={onNotify}
            />
          )}

          {isAdmin && activeTab === 'sheet_archive' && (
            <GoogleSheetArchivePanel
              sheetId={draft.sheetId || settings.sheetId}
              sheetTab={draft.sheetTab || settings.sheetTab}
              expanded={sheetArchiveExpanded}
              onToggleExpanded={() => setSheetArchiveExpanded((prev) => !prev)}
              onUpdateSheetLink={(nextSheetId) => {
                const cleanId = extractGoogleSheetId(nextSheetId) || nextSheetId.trim();
                const nextSettings = { ...draft, sheetId: cleanId };
                setDraft(nextSettings);
                onSaveSettings(nextSettings);
              }}
              onNotify={onNotify}
            />
          )}

          {isAdmin && activeTab === 'connection' && (
            <form id="settings-form" onSubmit={handleSave} className="space-y-6">
              {/* Google Sheet Section */}
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[#3B2118]">1. Kết nối Google Sheet</h3>
                  {sheetOpenUrl && (
                    <a
                      href={sheetOpenUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#D43F6B] hover:underline"
                    >
                      <span>Mở {detectedSheetName || 'Buri Tabadi - Order'}</span>
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="cfg-batch" className="block text-xs font-bold text-[#5C3B31] mb-1">
                      Tên hãng / đợt mở bán
                    </label>
                    <input
                      id="cfg-batch"
                      type="text"
                      value={draft.batchLabel}
                      onChange={(e) => setDraft({ ...draft, batchLabel: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="cfg-tab" className="block text-xs font-bold text-[#5C3B31] mb-1">
                      Tên tab nhận đơn trên Sheet
                    </label>
                    <input
                      id="cfg-tab"
                      type="text"
                      value={draft.sheetTab}
                      onChange={(e) => setDraft({ ...draft, sheetTab: e.target.value })}
                      placeholder="VD: ORDER hoặc Đợt tháng 12"
                      className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <label htmlFor="cfg-gas" className="block text-xs font-bold text-[#5C3B31]">
                      Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec)
                    </label>
                    <button
                      type="button"
                      disabled={gasCheckBusy}
                      onClick={() => void handleCheckGasVersion()}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#D43F6B] hover:underline disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${gasCheckBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                      <span>{gasCheckBusy ? 'Đang kiểm tra...' : 'Kiểm tra bản Script'}</span>
                    </button>
                  </div>
                  <input
                    id="cfg-gas"
                    type="url"
                    value={draft.gasUrl}
                    onChange={(e) => {
                      setDraft({ ...draft, gasUrl: e.target.value });
                      setGasCheckResult(null);
                    }}
                    placeholder="Dán link Web App sau khi Deploy từ tab Mã Apps Script"
                    className="w-full px-3 py-2 text-sm font-mono bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                  />
                  {gasCheckResult && (
                    <p
                      className={`mt-2 text-xs font-semibold rounded-xl px-3 py-2 border ${
                        gasCheckResult.supported
                          ? 'bg-[#EEF9F3] border-[#BFE6D0] text-[#145C39]'
                          : 'bg-[#FFF0F5] border-[#F5B5C9] text-[#A62B50]'
                      }`}
                    >
                      {gasCheckResult.message}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="cfg-sheet-id" className="block text-xs font-bold text-[#5C3B31] mb-1">
                    Google Sheet ID (tự cập nhật &amp; đồng bộ Kho lưu trữ khi bấm Kiểm tra bản Script)
                  </label>
                  <input
                    id="cfg-sheet-id"
                    type="text"
                    value={draft.sheetId}
                    onChange={(e) => {
                      const rawVal = e.target.value;
                      const extracted = extractGoogleSheetId(rawVal);
                      setDraft({ ...draft, sheetId: extracted || rawVal.trim() });
                    }}
                    placeholder="Dán Sheet ID hoặc nguyên link https://docs.google.com/spreadsheets/d/.../edit"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                  />
                </div>
              </div>

              {/* VietQR Bank Info */}
              <div className="pt-5 border-t border-dashed border-[#F5CBD8] space-y-4">
                <h3 className="text-sm font-bold text-[#3B2118]">2. Tài khoản nhận tiền VietQR</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="cfg-bank" className="block text-xs font-bold text-[#5C3B31] mb-1">
                      Ngân hàng
                    </label>
                    <select
                      id="cfg-bank"
                      value={draft.bankId}
                      onChange={(e) => setDraft({ ...draft, bankId: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    >
                      {VIETNAM_BANKS.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cfg-stk" className="block text-xs font-bold text-[#5C3B31] mb-1">
                      Số tài khoản
                    </label>
                    <input
                      id="cfg-stk"
                      type="text"
                      value={draft.bankAccount}
                      onChange={(e) => setDraft({ ...draft, bankAccount: e.target.value })}
                      className="w-full px-3 py-2 text-sm font-mono bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    />
                  </div>

                  <div>
                    <label htmlFor="cfg-holder" className="block text-xs font-bold text-[#5C3B31] mb-1">
                      Chủ tài khoản (không dấu)
                    </label>
                    <input
                      id="cfg-holder"
                      type="text"
                      value={draft.bankHolder}
                      onChange={(e) => setDraft({ ...draft, bankHolder: e.target.value })}
                      className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    />
                  </div>
                </div>
              </div>

              {/* Pagination & Fee Config */}
              <div className="pt-5 border-t border-dashed border-[#F5CBD8] space-y-4">
                <h3 className="text-sm font-bold text-[#3B2118]">3. Phân trang động & Phí cân</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="cfg-pagesize" className="block text-xs font-bold text-[#5C3B31] mb-1">
                      Số mẫu tối đa mỗi trang (nhóm ít mẫu tự gom 1 trang)
                    </label>
                    <select
                      id="cfg-pagesize"
                      value={draft.pageSize}
                      onChange={(e) => setDraft({ ...draft, pageSize: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    >
                      <option value={8}>8 mẫu / trang</option>
                      <option value={12}>12 mẫu / trang (Khuyên dùng)</option>
                      <option value={16}>16 mẫu / trang</option>
                      <option value={24}>24 mẫu / trang</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="cfg-fee" className="block text-xs font-bold text-[#5C3B31] mb-1">
                      Phí cân hiển thị tham khảo (₫/kg)
                    </label>
                    <input
                      id="cfg-fee"
                      type="number"
                      min={0}
                      step={1000}
                      value={draft.weightFeePerKg}
                      onChange={(e) =>
                        setDraft({ ...draft, weightFeePerKg: Math.max(0, Number(e.target.value) || 0) })
                      }
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                    />
                  </div>
                </div>
              </div>

              {/* Local Order History Preview */}
              {orderHistory.length > 0 && (
                <div className="pt-5 border-t border-dashed border-[#F5CBD8] space-y-2.5">
                  <h3 className="text-sm font-bold text-[#3B2118]">
                    Đơn đã xác nhận trên máy này ({orderHistory.length})
                  </h3>
                  <div className="divide-y divide-[#FCE6EE] border-2 border-[#F5CBD8] rounded-2xl overflow-hidden">
                    {orderHistory.slice(0, 5).map((ord) => (
                      <div key={ord.orderCode} className="px-4 py-2.5 bg-[#FFF8FA] flex items-center justify-between gap-3 text-xs">
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-[#D43F6B]">{ord.orderCode}</span>
                          <span className="mx-1.5 text-[#E2B5C3]">·</span>
                          <span className="font-bold text-[#3B2118]">{ord.customer.name}</span>
                          <span className="mx-1.5 text-[#E2B5C3]">·</span>
                          <span className="text-[#7A554A]">{ord.summary.totalQty} món</span>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-[#18804E] shrink-0">
                          {formatVnd(ord.paidAmount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </form>
          )}

          {isAdmin && activeTab === 'rules' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1 p-1 bg-[#FFEBF1] border border-[#F5CBD8] rounded-xl">
                  {draftRules.map((pg, i) => (
                    <button
                      key={pg.id}
                      type="button"
                      onClick={() => setEditingRuleIdx(i)}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                        editingRuleIdx === i
                          ? 'bg-white text-[#D43F6B] shadow-xs'
                          : 'text-[#6A483E] hover:text-[#3B2118]'
                      }`}
                    >
                      {pg.tabLabel}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setDraftRules(BURI_RULE_DECK);
                    onSaveRuleDeck(BURI_RULE_DECK);
                    onNotify('Đã khôi phục nội dung lưu ý mặc định của Buri Tabadi.');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#5C3B31] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] rounded-xl cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mặc định</span>
                </button>
              </div>

              {draftRules[editingRuleIdx] && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#5C3B31] mb-1">Tiêu đề trang</label>
                      <input
                        type="text"
                        value={draftRules[editingRuleIdx].title}
                        onChange={(e) => {
                          const next = draftRules.map((p, idx) =>
                            idx === editingRuleIdx ? { ...p, title: e.target.value } : p
                          );
                          setDraftRules(next);
                        }}
                        className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#5C3B31] mb-1">Dòng mô tả ngắn</label>
                      <input
                        type="text"
                        value={draftRules[editingRuleIdx].subtitle}
                        onChange={(e) => {
                          const next = draftRules.map((p, idx) =>
                            idx === editingRuleIdx ? { ...p, subtitle: e.target.value } : p
                          );
                          setDraftRules(next);
                        }}
                        className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    {draftRules[editingRuleIdx].items.map((item, itemIdx) => (
                      <div key={itemIdx} className="p-3.5 rounded-2xl bg-[#FFF8FA] border border-[#F5CBD8] space-y-2">
                        <input
                          type="text"
                          aria-label={`Tiêu đề mục ${itemIdx + 1}`}
                          value={item.heading}
                          onChange={(e) => {
                            const next = draftRules.map((p, pIdx) =>
                              pIdx === editingRuleIdx
                                ? {
                                    ...p,
                                    items: p.items.map((it, j) =>
                                      j === itemIdx ? { ...it, heading: e.target.value } : it
                                    ),
                                  }
                                : p
                            );
                            setDraftRules(next);
                          }}
                          className="w-full px-3 py-1.5 text-xs sm:text-sm font-bold bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                        />
                        <textarea
                          rows={4}
                          aria-label={`Nội dung mục ${itemIdx + 1}`}
                          value={item.text}
                          onChange={(e) => {
                            const next = draftRules.map((p, pIdx) =>
                              pIdx === editingRuleIdx
                                ? {
                                    ...p,
                                    items: p.items.map((it, j) =>
                                      j === itemIdx ? { ...it, text: e.target.value } : it
                                    ),
                                  }
                                : p
                            );
                            setDraftRules(next);
                          }}
                          className="w-full px-3 py-1.5 text-xs sm:text-sm bg-white border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#F47A9A]"
                        />
                        {!item.isCalloutBox && (
                          <div className="space-y-1">
                            <label className="block text-[11px] font-bold text-[#B02458]">
                              Khung nhấn mạnh màu hồng (để trống nếu không hiện)
                            </label>
                            <input
                              type="text"
                              aria-label={`Khung nhấn mạnh mục ${itemIdx + 1}`}
                              value={item.highlightNote || ''}
                              placeholder="Ví dụ: không nhận cọc"
                              onChange={(e) => {
                                const val = e.target.value;
                                const next = draftRules.map((p, pIdx) =>
                                  pIdx === editingRuleIdx
                                    ? {
                                        ...p,
                                        items: p.items.map((it, j) =>
                                          j === itemIdx
                                            ? { ...it, highlightNote: val || undefined }
                                            : it
                                        ),
                                      }
                                    : p
                                );
                                setDraftRules(next);
                              }}
                              className="w-full px-3 py-1.5 text-xs sm:text-sm font-semibold bg-[#FFF0F5] border border-[#F4A6BE] rounded-xl text-[#B02458] focus:outline-none focus:bg-white focus:border-[#D43F6B]"
                            />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {isAdmin && activeTab === 'catalog' && (
            <div className="space-y-6">
              <BrandSchedulePanel
                brandPages={allBrandPages}
                brandControls={brandControls}
                nowMs={nowMs}
                saving={savingBrandControls}
                onSaveBrandControls={onSaveBrandControls}
              />

              {/* Saved Brand Catalog Library — Stored strictly in hutiuxaobo@gmail.com Google Drive */}
              <div className="p-4 sm:p-5 rounded-2xl bg-[#FFF8FA] border-2 border-[#F5CBD8] space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-[#3B2118] flex items-center gap-2">
                      <FolderArchive className="w-4 h-4 text-[#D43F6B]" aria-hidden="true" />
                      <span>Thư viện các hãng đã bán ({brandLibrary.length} hãng)</span>
                    </h3>
                    <p className="text-xs text-[#7A554A] mt-0.5 leading-relaxed">
                      Lưu trực tiếp vào <strong className="text-[#3B2118]">Google Drive của hutiuxaobo@gmail.com</strong> (thư mục{' '}
                      <span className="font-mono">{brandLibrarySync.folderName || 'Buri Tabadi - Thu Vien Hang'}</span>), không lưu trên web. Khi muốn mở lại hãng cũ, bấm <strong>Mở bán hãng này</strong> là toàn bộ web và tên tab Sheet tự đổi ngay.
                    </p>
                  </div>

                  {isAdmin ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={savingLibrary || brandLibrarySync.loading}
                        onClick={() => void onRefreshBrandLibrary()}
                        data-testid="brand-library-refresh-drive"
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#5C3B31] bg-white hover:bg-[#FFEFF4] border border-[#F3D2DC] disabled:opacity-50 rounded-xl cursor-pointer shrink-0"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${brandLibrarySync.loading ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Tải từ Drive</span>
                      </button>

                      {brandLibrarySync.folderUrl && (
                        <a
                          href={brandLibrarySync.folderUrl}
                          target="_blank"
                          rel="noreferrer"
                          data-testid="brand-library-open-drive"
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#D43F6B] bg-white hover:bg-[#FFEFF4] border border-[#F3D2DC] rounded-xl shrink-0"
                        >
                          <span>Mở thư mục Drive</span>
                          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      )}

                      <button
                        type="button"
                        disabled={savingLibrary}
                        onClick={() => void onSaveCurrentBrandToLibrary(settings.batchLabel, settings.sheetTab)}
                        data-testid="brand-library-save-drive"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] disabled:opacity-50 rounded-xl cursor-pointer shrink-0"
                      >
                        <Save className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{savingLibrary ? 'Đang lưu lên Drive...' : `Lưu "${settings.batchLabel}" lên Drive`}</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveTab('schedule')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] rounded-xl cursor-pointer shrink-0"
                    >
                      <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Đăng nhập Admin (ID & Pass)</span>
                    </button>
                  )}
                </div>

                {isAdmin && brandLibrarySync.storageMode === 'google_drive' && (
                  <p
                    data-testid="brand-library-drive-status"
                    className="text-xs font-semibold text-[#145C39] bg-[#EEF9F3] border border-[#BFE6D0] rounded-xl px-3.5 py-2"
                  >
                    Đã kết nối Google Drive của hutiuxaobo@gmail.com (thư mục {brandLibrarySync.folderName}) — dữ liệu thư viện hãng không lưu trên web.
                  </p>
                )}

                {isAdmin &&
                  (brandLibrarySync.storageMode === 'needs_script_update' ||
                    brandLibrarySync.storageMode === 'key_mismatch' ||
                    brandLibrarySync.storageMode === 'drive_error') && (
                    <div
                      data-testid="brand-library-drive-warning"
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs text-[#9C2348] bg-[#FFF0F5] border border-[#F5B5C9] rounded-xl px-3.5 py-2.5"
                    >
                      <p className="font-semibold leading-relaxed">
                        {brandLibrarySync.cloudMessage ||
                          'Cần cập nhật Mã Apps Script v4 mới nhất trên tài khoản hutiuxaobo@gmail.com để lưu Thư viện hãng lên Google Drive.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab('script')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Mở tab Mã Apps Script</span>
                      </button>
                    </div>
                  )}

                {!isAdmin && (
                  <p className="text-xs text-[#7A554A] bg-white border border-dashed border-[#F3C0D0] rounded-xl px-3.5 py-2.5">
                    Đăng nhập bằng <strong>ID &amp; Mật khẩu Admin</strong> ở tab <strong>Hẹn giờ mở web</strong> để lưu thêm hãng mới lên Google Drive và đồng bộ sang toàn bộ máy khách.
                  </p>
                )}

                <div className="space-y-2.5" data-testid="brand-library-list">
                  {brandLibrary.map((brand) => {
                    const isActive =
                      brand.brandId === activeBrandId ||
                      brand.brandName.toLowerCase() === settings.batchLabel.toLowerCase();
                    const confirmingDelete = confirmDeleteBrandId === brand.brandId;

                    return (
                      <div
                        key={brand.brandId}
                        className={`p-3.5 rounded-2xl border-2 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                          isActive ? 'border-[#D43F6B] shadow-[0_2px_0_#FCE3EB]' : 'border-[#F3D2DC]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-[#3B2118] truncate">{brand.brandName}</p>
                            {isActive && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#157347] bg-[#EDFAF3] border border-[#BDE9CF] px-2 py-0.5 rounded-full">
                                <BookmarkCheck className="w-3 h-3" aria-hidden="true" />
                                Đang mở bán
                              </span>
                            )}
                            {brand.driveFileUrl ? (
                              <a
                                href={brand.driveFileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#155E95] bg-[#EEF6FD] border border-[#C4DFF7] hover:underline px-2 py-0.5 rounded-full"
                              >
                                <span>Google Drive</span>
                                <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                              </a>
                            ) : brand.isBuiltIn ? (
                              <span className="text-[11px] font-semibold text-[#8A5F54] bg-[#FFF2F6] border border-[#F5CBD8] px-2 py-0.5 rounded-full">
                                Catalog gốc
                              </span>
                            ) : null}
                          </div>
                          <p className="text-xs text-[#7A554A] mt-1">
                            {brand.itemCount} mẫu · Tab Sheet: <strong className="text-[#3B2118]">{brand.sheetTab}</strong>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {!isActive && (
                            <button
                              type="button"
                              disabled={savingLibrary}
                              onClick={() => void onActivateBrandFromLibrary(brand)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] disabled:opacity-50 rounded-xl cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Mở bán hãng này</span>
                            </button>
                          )}

                          {isActive && isAdmin && (
                            <button
                              type="button"
                              disabled={savingLibrary}
                              onClick={() => void onActivateBrandFromLibrary(brand)}
                              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#5C3B31] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] disabled:opacity-50 rounded-xl cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Đồng bộ lại</span>
                            </button>
                          )}

                          {!brand.isBuiltIn && isAdmin && !confirmingDelete && (
                            <button
                              type="button"
                              disabled={savingLibrary}
                              onClick={() => setConfirmDeleteBrandId(brand.brandId)}
                              aria-label={`Xóa hãng ${brand.brandName}`}
                              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-bold text-[#C82838] bg-[#FFF5F7] hover:bg-[#FFE6EC] border border-[#F5C0CB] rounded-xl cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Xóa</span>
                            </button>
                          )}

                          {!brand.isBuiltIn && isAdmin && confirmingDelete && (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingLibrary}
                                onClick={async () => {
                                  await onDeleteBrandFromLibrary(brand);
                                  setConfirmDeleteBrandId(null);
                                }}
                                className="px-2.5 py-1.5 text-xs font-bold text-white bg-[#C82838] hover:bg-[#A61E2C] rounded-lg cursor-pointer"
                              >
                                Xác nhận xóa
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteBrandId(null)}
                                className="px-2.5 py-1.5 text-xs font-bold text-[#5C3B31] bg-[#F8EDF1] rounded-lg cursor-pointer"
                              >
                                Hủy
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#FFF8FA] border border-dashed border-[#F79AB3]">
                <div>
                  <p className="text-sm font-bold text-[#3B2118]">
                    Đồng bộ trực tiếp từ tab SanPham trên Google Sheet
                  </p>
                  <p className="text-xs text-[#7A554A] mt-0.5">
                    Lấy danh sách mới nhất từ Google Apps Script hoặc tab SanPham công khai (hiện đang mở {productsCount} mẫu).
                  </p>
                </div>
                <button
                  type="button"
                  disabled={syncingSheet}
                  onClick={handleFetchCatalogFromSheet}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[#3B2118] hover:bg-[#523024] disabled:opacity-50 rounded-xl cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${syncingSheet ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>{syncingSheet ? 'Đang tải...' : 'Tải từ Sheet'}</span>
                </button>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#3B2118]">
                  Hoặc nạp nhanh danh mục hãng mới (CSV / JSON)
                </h3>
                <p className="text-xs text-[#7A554A]">
                  Mỗi dòng CSV theo thứ tự: <code className="font-mono bg-[#FFEFF4] px-1.5 py-0.5 rounded text-[#3B2118]">Mã, Tên sản phẩm, Nhóm, Gram, Giá VND, Ghi chú chất, Link ảnh</code>
                </p>

                <input
                  type="text"
                  value={importBatchName}
                  onChange={(e) => setImportBatchName(e.target.value)}
                  placeholder="Tên hãng / đợt mới (VD: Pangyaya đợt 2)"
                  className="w-full px-3 py-2 text-sm bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                />

                <textarea
                  rows={5}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={`PYY-01, Khoai lang cắn dở, Pangyaya đợt 2, 180, 157000, Bùn kẹo bông\nPYY-02, Bánh gừng, Pangyaya đợt 2, 150, 148000, Kem nếp sữa`}
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#FFF8FA] border-2 border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:bg-white focus:border-[#F47A9A]"
                />

                {importError && (
                  <p role="alert" className="text-xs font-semibold text-[#C82838]">
                    {importError}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleResetDefaultCatalog}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-[#5C3B31] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] rounded-xl cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Khôi phục 58 mẫu Ăn Khoai Môn</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleManualImport}
                    className="px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] rounded-xl cursor-pointer"
                  >
                    Nạp &amp; lưu lên Google Drive
                  </button>
                </div>
              </div>
            </div>
          )}

          {isAdmin && activeTab === 'script' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex-1 min-w-[240px]">
                  <h3 className="text-sm font-bold text-[#3B2118]">
                    Mã Google Apps Script v4 — Google Drive &amp; Sheet của hutiuxaobo@gmail.com
                  </h3>
                  <p className="text-xs text-[#7A554A] mt-1 leading-relaxed">
                    Cách cài đặt 1 lần để web tự động lấy &amp; lưu dữ liệu trên Google Drive và Google Sheet của{' '}
                    <strong className="text-[#D43F6B]">hutiuxaobo@gmail.com</strong>:
                    <br />
                    1. Đăng nhập Google bằng mail <strong>hutiuxaobo@gmail.com</strong>, mở Google Sheet đơn hàng trên Drive của mail đó → vào <strong>Tiện ích mở rộng (Extensions) → Apps Script</strong>.
                    <br />
                    2. Bấm <strong>Copy Apps Script v4</strong> (đã gắn sẵn khóa bảo mật Admin) rồi dán đè toàn bộ vào Apps Script.
                    <br />
                    3. Bấm <strong>Lưu (Ctrl+S)</strong> → chọn hàm <strong>capQuyenDriveVaSheet</strong> → bấm <strong>Run</strong> 1 lần để tạo thư mục Drive (<strong>Buri Tabadi - Bill Chuyen Khoan</strong>, <strong>Buri Tabadi - Thu Vien Hang</strong>) và định dạng chuẩn Google Sheet.
                    <br />
                    4. Bấm <strong>Deploy → Manage deployments → Edit</strong> (hoặc <strong>New deployment</strong> → Web app, Execute as: <strong>Me (hutiuxaobo@gmail.com)</strong>, Who has access: <strong>Anyone</strong>, Version: <strong>New version</strong>) → bấm <strong>Deploy</strong>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={gasCheckBusy}
                    onClick={() => void handleCheckGasVersion()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#D43F6B] bg-[#FFEFF4] hover:bg-[#FFE0EA] border border-[#F5C5D4] rounded-xl disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${gasCheckBusy ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{gasCheckBusy ? 'Đang kiểm tra...' : 'Kiểm tra bản Script'}</span>
                  </button>
                  {isScriptReady && vaultKeyLine && (
                    <button
                      type="button"
                      onClick={() => void handleCopyVaultKeyLine()}
                      data-testid="copy-vault-key-line-btn"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#145C39] bg-[#EEF9F3] hover:bg-[#DFF3E8] border border-[#BFE6D0] rounded-xl cursor-pointer"
                    >
                      {copiedVaultKey ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#145C39]" aria-hidden="true" />
                          <span>Đã copy dòng khóa</span>
                        </>
                      ) : (
                        <>
                          <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy dòng khóa ADMIN_VAULT_KEY</span>
                        </>
                      )}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={!isScriptReady || scriptLoading}
                    onClick={() => void handleCopyScript()}
                    data-testid="copy-apps-script-btn"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#3B2118] hover:bg-[#523024] disabled:opacity-50 rounded-xl cursor-pointer"
                  >
                    {copiedScript ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                        <span>Đã copy</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{scriptLoading ? 'Đang tạo khóa...' : 'Copy Apps Script v4'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {isScriptReady ? (
                <p
                  data-testid="apps-script-key-ready"
                  className="text-xs font-semibold rounded-xl px-3.5 py-2.5 border bg-[#EEF9F3] border-[#BFE6D0] text-[#145C39]"
                >
                  Đã gắn sẵn khóa bảo mật Google Drive hợp lệ của máy chủ. Nếu bạn đã dán bản v4 rồi mà bị báo &ldquo;Khóa bảo mật Google Drive không khớp&rdquo;, chỉ cần bấm <strong>Copy dòng khóa ADMIN_VAULT_KEY</strong> → dán thay dòng <code>var ADMIN_VAULT_KEY = ...;</code> ở đầu Apps Script → bấm <strong>Lưu → Deploy → Manage deployments → Edit → New version → Deploy</strong>.
                </p>
              ) : (
                <div
                  data-testid="apps-script-key-missing"
                  className="flex flex-wrap items-center justify-between gap-2.5 text-xs font-semibold rounded-xl px-3.5 py-2.5 border bg-[#FFF0F5] border-[#F5B5C9] text-[#A62B50]"
                >
                  <span>
                    {scriptLoading
                      ? 'Đang tải Mã Apps Script kèm khóa bảo mật Admin từ máy chủ...'
                      : scriptLoadError || 'Chưa tải được khóa bảo mật Admin — không copy bản trống để tránh lỗi lệch khóa Google Drive.'}
                  </span>
                  {!scriptLoading && (
                    <button
                      type="button"
                      onClick={() => setScriptReloadNonce((n) => n + 1)}
                      className="px-3 py-1.5 text-xs font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] rounded-lg cursor-pointer"
                    >
                      Tải lại mã có khóa
                    </button>
                  )}
                </div>
              )}

              {gasCheckResult && (
                <p
                  className={`text-xs font-semibold rounded-xl px-3.5 py-2.5 border ${
                    gasCheckResult.supported
                      ? 'bg-[#EEF9F3] border-[#BFE6D0] text-[#145C39]'
                      : 'bg-[#FFF0F5] border-[#F5B5C9] text-[#A62B50]'
                  }`}
                >
                  {gasCheckResult.message}
                </p>
              )}

              <pre className="p-4 rounded-2xl bg-[#3B2118] text-[#FFEFF4] text-[11px] font-mono leading-relaxed overflow-x-auto max-h-80">
                <code>
                  {isScriptReady
                    ? personalizedAppsScript
                    : scriptLoading
                      ? '// Đang tải Mã Apps Script v4 kèm khóa bảo mật Admin từ máy chủ...'
                      : '// Chưa lấy được khóa bảo mật Admin. Hãy đăng nhập lại Admin hoặc bấm "Tải lại mã có khóa".'}
                </code>
              </pre>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 sm:px-6 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-dashed border-[#F5CBD8] bg-[#FFF8FA] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 py-2 text-sm font-bold text-[#7A554A] hover:text-[#3B2118] rounded-xl cursor-pointer"
          >
            Đóng
          </button>
          {isAdmin && activeTab === 'schedule' && (
            <button
              type="button"
              data-testid="save-schedule-tab-btn"
              disabled={savingSchedule || savingBrandControls}
              onClick={() => void handleSaveScheduleTab()}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] disabled:opacity-60 rounded-xl transition-all cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{savingSchedule || savingBrandControls ? 'Đang lưu...' : 'Lưu cài đặt'}</span>
            </button>
          )}
          {isAdmin && activeTab === 'connection' && (
            <button
              type="submit"
              form="settings-form"
              className="min-h-[44px] px-5 py-2 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] rounded-xl transition-all cursor-pointer"
            >
              Lưu cài đặt
            </button>
          )}
          {isAdmin && activeTab === 'rules' && (
            <button
              type="button"
              onClick={() => {
                if (!isAdmin) return;
                onSaveRuleDeck(draftRules);
                onNotify('Đã cập nhật nội dung lưu ý Trang 1.');
                onClose();
              }}
              className="min-h-[44px] px-5 py-2 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] rounded-xl transition-all cursor-pointer"
            >
              Lưu nội dung lưu ý
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
