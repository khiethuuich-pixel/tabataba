export type GoogleSheetEmbedMode = 'full' | 'minimal';

const SHEET_ID_PATTERN = /^[a-zA-Z0-9_-]{20,120}$/;

/**
 * Extracts a safe Google Spreadsheet ID from either a raw ID or a docs.google.com URL.
 * Returns empty string if input is not a valid spreadsheet ID / URL.
 */
export function extractGoogleSheetId(raw: string | undefined | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (SHEET_ID_PATTERN.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    const host = parsed.hostname.toLowerCase();
    if (host !== 'docs.google.com') return '';
    // Reject published /spreadsheets/d/e/2PACX-... links (not editable sheet IDs)
    if (/\/spreadsheets\/d\/e\//i.test(parsed.pathname)) return '';
    const match = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,120})(?:\/|$)/);
    if (match && match[1] && SHEET_ID_PATTERN.test(match[1])) {
      return match[1];
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Extracts an optional numeric worksheet gid from a Google Sheets URL (query or hash).
 */
export function extractGoogleSheetGid(raw: string | undefined | null): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  const match = trimmed.match(/[?&#]gid=(\d{1,20})\b/);
  return match && match[1] ? match[1] : '';
}

export function buildGoogleSheetEditUrl(sheetId: string, gid?: string): string {
  const cleanId = extractGoogleSheetId(sheetId);
  if (!cleanId) return '';
  const cleanGid = gid && /^\d{1,20}$/.test(gid.trim()) ? gid.trim() : '';
  return cleanGid
    ? `https://docs.google.com/spreadsheets/d/${cleanId}/edit#gid=${cleanGid}`
    : `https://docs.google.com/spreadsheets/d/${cleanId}/edit`;
}

export function buildGoogleSheetEmbedUrl(
  sheetId: string,
  mode: GoogleSheetEmbedMode = 'full',
  gid?: string
): string {
  const cleanId = extractGoogleSheetId(sheetId);
  if (!cleanId) return '';
  const cleanGid = gid && /^\d{1,20}$/.test(gid.trim()) ? gid.trim() : '';
  const params = new URLSearchParams();
  if (mode === 'minimal') {
    params.set('rm', 'minimal');
  }
  const query = params.toString();
  const base = `https://docs.google.com/spreadsheets/d/${cleanId}/edit${query ? `?${query}` : ''}`;
  return cleanGid ? `${base}#gid=${cleanGid}` : base;
}
