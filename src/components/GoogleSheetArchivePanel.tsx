import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  Link2,
  Maximize2,
  Minimize2,
  RefreshCw,
  Table2,
} from 'lucide-react';
import {
  buildGoogleSheetEditUrl,
  buildGoogleSheetEmbedUrl,
  extractGoogleSheetGid,
  extractGoogleSheetId,
  type GoogleSheetEmbedMode,
} from '../utils/googleSheetUrl';

interface GoogleSheetArchivePanelProps {
  sheetId: string;
  sheetTab: string;
  expanded: boolean;
  onToggleExpanded: () => void;
  onUpdateSheetLink: (nextSheetId: string) => void;
  onNotify: (message: string) => void;
}

export function GoogleSheetArchivePanel({
  sheetId,
  sheetTab,
  expanded,
  onToggleExpanded,
  onUpdateSheetLink,
  onNotify,
}: GoogleSheetArchivePanelProps) {
  const [embedMode, setEmbedMode] = useState<GoogleSheetEmbedMode>('full');
  const [reloadSeq, setReloadSeq] = useState(0);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [editingLink, setEditingLink] = useState(false);
  const [linkInput, setLinkInput] = useState(sheetId);
  const [linkError, setLinkError] = useState('');
  const [activeGid, setActiveGid] = useState('');

  const cleanSheetId = useMemo(() => extractGoogleSheetId(sheetId), [sheetId]);

  useEffect(() => {
    setLinkInput(sheetId);
  }, [sheetId]);

  const embedUrl = useMemo(
    () => buildGoogleSheetEmbedUrl(cleanSheetId, embedMode, activeGid),
    [cleanSheetId, embedMode, activeGid]
  );

  const externalEditUrl = useMemo(
    () => buildGoogleSheetEditUrl(cleanSheetId, activeGid),
    [cleanSheetId, activeGid]
  );

  useEffect(() => {
    setIframeLoaded(false);
  }, [embedUrl, reloadSeq]);

  const handleSaveSheetLink = (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractGoogleSheetId(linkInput);
    if (!extracted) {
      setLinkError('Link hoặc ID Google Sheet không hợp lệ. Hãy dán link dạng https://docs.google.com/spreadsheets/d/.../edit');
      return;
    }
    const gid = extractGoogleSheetGid(linkInput);
    setActiveGid(gid);
    setLinkError('');
    setEditingLink(false);
    onUpdateSheetLink(extracted);
    setReloadSeq((n) => n + 1);
    onNotify('Đã cập nhật liên kết Google Sheet cho Kho lưu trữ.');
  };

  const handleReload = () => {
    setIframeLoaded(false);
    setReloadSeq((n) => n + 1);
  };

  return (
    <div data-testid="sheet-archive-panel" className="flex flex-col gap-3 h-full">
      {/* Compact Top Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#F5CBD8]">
        <div className="min-w-0">
          <h3 className="font-display text-base sm:text-lg font-bold text-[#3B2118] leading-snug">
            Kho lưu trữ Google Sheet
          </h3>
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#7A554A] mt-0.5">
            <span>Tab nhận đơn: {sheetTab || 'Ăn Khoai Môn'}</span>
            {cleanSheetId && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums truncate max-w-[200px] sm:max-w-[260px]" title={cleanSheetId}>
                  ID: {cleanSheetId}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Interactive View Mode Segmented Control */}
          {cleanSheetId && (
            <div
              role="group"
              aria-label="Chế độ hiển thị Google Sheet"
              className="inline-flex items-center p-0.5 rounded-xl bg-[#FFF0F5] border border-[#F3D2DC]"
            >
              <button
                type="button"
                data-testid="sheet-mode-full"
                onClick={() => setEmbedMode('full')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  embedMode === 'full'
                    ? 'bg-white text-[#D43F6B] shadow-xs'
                    : 'text-[#7A554A] hover:text-[#3B2118]'
                }`}
              >
                Đầy đủ công cụ
              </button>
              <button
                type="button"
                data-testid="sheet-mode-minimal"
                onClick={() => setEmbedMode('minimal')}
                className={`min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  embedMode === 'minimal'
                    ? 'bg-white text-[#D43F6B] shadow-xs'
                    : 'text-[#7A554A] hover:text-[#3B2118]'
                }`}
              >
                Chế độ gọn
              </button>
            </div>
          )}

          <button
            type="button"
            data-testid="sheet-edit-link-btn"
            onClick={() => {
              setEditingLink((prev) => !prev);
              setLinkError('');
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#5C3B31] bg-[#FFF8FA] hover:bg-[#FFEFF4] border border-[#F3D2DC] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{editingLink ? 'Đóng đổi link' : 'Đổi link Sheet'}</span>
          </button>

          {cleanSheetId && (
            <>
              <button
                type="button"
                data-testid="sheet-reload-btn"
                onClick={handleReload}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#5C3B31] bg-[#FFF8FA] hover:bg-[#FFEFF4] border border-[#F3D2DC] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${!iframeLoaded ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Tải lại</span>
              </button>

              <button
                type="button"
                data-testid="sheet-expand-btn"
                onClick={onToggleExpanded}
                className="hidden sm:inline-flex min-h-[38px] items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#5C3B31] bg-[#FFF8FA] hover:bg-[#FFEFF4] border border-[#F3D2DC] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {expanded ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Thu nhỏ khung</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Mở rộng khung</span>
                  </>
                )}
              </button>

              <a
                href={externalEditUrl}
                target="_blank"
                rel="noreferrer"
                data-testid="sheet-open-external"
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_2px_0_#9E2448] rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                <span>Mở Google Sheet</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </>
          )}
        </div>
      </div>

      {/* Inline Change Link Form */}
      {(editingLink || !cleanSheetId) && (
        <form
          onSubmit={handleSaveSheetLink}
          data-testid="sheet-link-form"
          className="rounded-2xl border border-[#F3D2DC] bg-[#FFF8FA] p-3.5 sm:p-4 space-y-2.5"
        >
          <label htmlFor="archive-sheet-url" className="block text-xs font-bold text-[#3B2118]">
            Dán đường link hoặc ID file Google Sheet muốn hiển thị và chỉnh sửa trực tiếp
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="archive-sheet-url"
              type="text"
              value={linkInput}
              onChange={(e) => {
                setLinkInput(e.target.value);
                if (linkError) setLinkError('');
              }}
              placeholder="https://docs.google.com/spreadsheets/d/135sAb2w.../edit"
              className="flex-1 min-w-0 px-3 py-2 text-xs sm:text-sm font-mono bg-white border border-[#F3D2DC] rounded-xl text-[#3B2118] focus:outline-none focus:border-[#D43F6B]"
            />
            <button
              type="submit"
              data-testid="sheet-link-save-btn"
              className="min-h-[40px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Kết nối &amp; mở Sheet</span>
            </button>
          </div>
          {linkError && <p className="text-xs font-semibold text-[#C8235A]">{linkError}</p>}
        </form>
      )}

      {/* Live Embedded Google Sheet Workspace */}
      {cleanSheetId ? (
        <div
          className={`relative w-full ${
            expanded ? 'h-[74dvh] min-h-[540px]' : 'h-[60dvh] min-h-[440px]'
          } rounded-2xl border border-[#F0D5DF] bg-white overflow-hidden`}
        >
          {!iframeLoaded && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-[#FFFBFD] text-[#7A554A] text-xs">
              <RefreshCw className="w-5 h-5 animate-spin text-[#D43F6B]" aria-hidden="true" />
              <span className="font-semibold">Đang tải trực tiếp Google Sheet...</span>
            </div>
          )}
          <iframe
            key={`${cleanSheetId}-${embedMode}-${activeGid}-${reloadSeq}`}
            data-testid="google-sheet-live-iframe"
            title="Google Sheet Kho lưu trữ Buri Tabadi"
            src={embedUrl}
            onLoad={() => setIframeLoaded(true)}
            allow="clipboard-read; clipboard-write"
            referrerPolicy="no-referrer-when-downgrade"
            className="w-full h-full border-0 bg-white"
          />
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#F0C8D6] bg-[#FFF8FA] p-8 text-center space-y-2">
          <Table2 className="w-8 h-8 text-[#D43F6B] mx-auto opacity-80" aria-hidden="true" />
          <p className="text-sm font-bold text-[#3B2118]">Chưa có liên kết Google Sheet</p>
          <p className="text-xs text-[#7A554A] max-w-md mx-auto">
            Dán đường link Google Sheet đơn hàng ở ô phía trên để hiển thị và chỉnh sửa trực tiếp ngay trong tab Kho lưu trữ.
          </p>
        </div>
      )}

      {/* Quiet Direct Editing Tip */}
      {cleanSheetId && (
        <p className="text-[11px] sm:text-xs text-[#7A554A] leading-relaxed">
          Mọi thao tác sửa ô, tích hộp kiểm hoặc thêm dòng trong bảng trên sẽ lưu trực tiếp lên Google Sheet. Nếu trình duyệt chưa đăng nhập đúng tài khoản Google có quyền sửa (hutiuxaobo@gmail.com), hãy bấm <strong>Mở Google Sheet</strong> ở góc trên để mở toàn màn hình.
        </p>
      )}
    </div>
  );
}
