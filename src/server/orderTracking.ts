import type {
  TrackedOrderProduct,
  TrackedOrderRecord,
  TrackedOrderStage,
} from '../types/order.ts';

export function parseSheetBool(raw: unknown): boolean {
  if (typeof raw === 'boolean') return raw;
  if (typeof raw === 'number') return raw === 1;
  const s = String(raw ?? '')
    .trim()
    .toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'x' || s === '✓' || s === 'đã xong';
}

export function parseSheetAmountVnd(raw: unknown): number {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw <= 0) return 0;
    return Math.min(1_000_000_000, Math.round(raw));
  }
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return 0;
  const lower = trimmed.toLowerCase();
  if (lower === 'true' || lower === 'false') return 0;

  const cleaned = lower.replace(/[₫đ\s]|vnd/gi, '');
  if (!cleaned) return 0;

  // Vietnamese/European thousands-separated integers like "258.000" or "1,250,000"
  if (/^\d{1,3}([.,]\d{3})+$/.test(cleaned)) {
    const num = Number(cleaned.replace(/[.,]/g, ''));
    return Number.isFinite(num) && num > 0 ? Math.min(1_000_000_000, Math.round(num)) : 0;
  }
  if (/^\d+$/.test(cleaned)) {
    const num = Number(cleaned);
    return Number.isFinite(num) && num > 0 ? Math.min(1_000_000_000, Math.round(num)) : 0;
  }
  if (/^\d+[.,]\d{1,2}$/.test(cleaned)) {
    const num = Number(cleaned.replace(',', '.'));
    return Number.isFinite(num) && num > 0 ? Math.min(1_000_000_000, Math.round(num)) : 0;
  }
  return 0;
}

/**
 * Extracts customer display name and ONLY the last 3 digits of any phone number found.
 * Never returns full phone numbers, URLs, or social handles.
 */
export function extractMaskedCustomerIdentity(rawColA: unknown): {
  customerName: string;
  phoneLast3: string;
  maskedCustomerLabel: string;
} {
  const raw = String(rawColA ?? '').trim();
  if (!raw) {
    return { customerName: 'Khách hàng', phoneLast3: '', maskedCustomerLabel: 'Khách hàng' };
  }

  // Strip bracketed order code suffixes like [BT1912-6MLM6UEY] before inspecting phone digits
  const withoutOrderCode = raw.replace(/\[[^\]]*\]/g, ' ').trim();

  // Prefer digits inside parentheses (standard format "Tên khách (0912345678)")
  let phoneLast3 = '';
  const parenMatch = withoutOrderCode.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1]) {
    const digits = parenMatch[1].replace(/\D/g, '');
    if (digits.length >= 3) {
      phoneLast3 = digits.slice(-3);
    }
  }

  // Fallback: detect any standalone phone-like digit sequence (6+ digits) outside parentheses
  if (!phoneLast3) {
    const loosePhone = withoutOrderCode.match(/\d[\d\s.-]{5,15}\d/);
    if (loosePhone) {
      const digits = loosePhone[0].replace(/\D/g, '');
      if (digits.length >= 3) {
        phoneLast3 = digits.slice(-3);
      }
    }
  }

  // Remove parenthetical contact block, URLs, and long digit runs from the displayed name
  const cleanedName = withoutOrderCode
    .replace(/\([^)]*\)/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\b\d{6,}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);

  const customerName = cleanedName || 'Khách hàng';
  const maskedCustomerLabel = phoneLast3 ? `${customerName} (***${phoneLast3})` : customerName;

  return {
    customerName,
    phoneLast3,
    maskedCustomerLabel,
  };
}

export function computeOrderStage(flags: {
  paid: boolean;
  ordered: boolean;
  shipped: boolean;
  arrived: boolean;
  cancelled: boolean;
  refunded: boolean;
}): TrackedOrderStage {
  if (flags.refunded) return 'refunded';
  if (flags.cancelled) return 'cancelled';
  if (flags.arrived) return 'arrived';
  if (flags.shipped) return 'shipped';
  if (flags.ordered) return 'ordered';
  if (flags.paid) return 'paid';
  return 'pending';
}

export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (csvText[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/**
 * Parses Google Sheet A..M rows (skipping header row if detected) into grouped, strictly masked TrackedOrderRecord[].
 * Never includes full phone numbers, prices, bill images, or Google Drive URLs.
 */
export function parseSheetRowsToTrackedOrders(
  matrix: unknown[][],
  sheetTab: string
): TrackedOrderRecord[] {
  if (!Array.isArray(matrix) || matrix.length === 0) return [];

  // Detect and skip header row ("Tên khách" / "Tên sản phẩm")
  let startIdx = 0;
  const firstRow = matrix[0] || [];
  const h0 = String(firstRow[0] ?? '')
    .trim()
    .toLowerCase();
  const h1 = String(firstRow[1] ?? '')
    .trim()
    .toLowerCase();
  if (h0.includes('tên khách') || h1.includes('tên sản phẩm')) {
    startIdx = 1;
  }

  const orders: TrackedOrderRecord[] = [];
  let currentOrder: TrackedOrderRecord | null = null;
  let currentSheetTotal = 0;
  let currentItemsTotal = 0;

  const finalizeCurrentOrderAmount = () => {
    if (!currentOrder) return;
    const resolvedTotal = currentSheetTotal > 0 ? currentSheetTotal : currentItemsTotal;
    if (resolvedTotal > 0) {
      currentOrder.totalAmount = resolvedTotal;
    }
  };

  for (let i = startIdx; i < matrix.length; i++) {
    const row = Array.isArray(matrix[i]) ? matrix[i] : [];
    const colA = String(row[0] ?? '').trim();
    const productName = String(row[1] ?? '').trim().slice(0, 160);
    const textureNote = String(row[2] ?? '').trim().slice(0, 120);
    const rawQty = Number(row[3] ?? 1);
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? Math.min(999, Math.round(rawQty)) : 1;
    const unitPrice = parseSheetAmountVnd(row[4]);

    if (!colA && !productName) {
      continue;
    }

    // Handle both 13-col layout (A..M: G=6 Đã CK, H=7 Đã đặt hàng, I=8 Hãng đã chuyển, J=9 Đã về kho, L=11 Đã huỷ, M=12 Đã hoàn tiền)
    // and legacy 12-col rows (where Col F was boolean Đã CK instead of Tổng tiền/khách)
    const colFStr = String(row[5] ?? '')
      .trim()
      .toLowerCase();
    const isLegacy12Col = colFStr === 'true' || colFStr === 'false';
    const colFTotal = isLegacy12Col ? 0 : parseSheetAmountVnd(row[5]);

    const flags = isLegacy12Col
      ? {
          paid: parseSheetBool(row[5]),
          ordered: parseSheetBool(row[6]),
          shipped: parseSheetBool(row[7]),
          arrived: parseSheetBool(row[8]),
          cancelled: parseSheetBool(row[10]),
          refunded: parseSheetBool(row[11]),
        }
      : {
          paid: parseSheetBool(row[6]),
          ordered: parseSheetBool(row[7]),
          shipped: parseSheetBool(row[8]),
          arrived: parseSheetBool(row[9]),
          cancelled: parseSheetBool(row[11]),
          refunded: parseSheetBool(row[12]),
        };

    if (colA) {
      finalizeCurrentOrderAmount();
      const identity = extractMaskedCustomerIdentity(colA);
      currentSheetTotal = colFTotal;
      currentItemsTotal = 0;
      currentOrder = {
        id: `trk_${i + 1}_${identity.phoneLast3 || 'x'}`,
        customerName: identity.customerName,
        phoneLast3: identity.phoneLast3,
        maskedCustomerLabel: identity.maskedCustomerLabel,
        sheetTab: sheetTab.slice(0, 80),
        totalQty: 0,
        ...(colFTotal > 0 ? { totalAmount: colFTotal } : {}),
        stage: computeOrderStage(flags),
        ...flags,
        items: [],
      };
      orders.push(currentOrder);
    } else if (colFTotal > 0 && currentSheetTotal === 0) {
      currentSheetTotal = colFTotal;
    }

    if (!currentOrder || !productName) continue;

    const itemStage = computeOrderStage(flags);
    const item: TrackedOrderProduct = {
      productName,
      textureNote,
      qty,
      ...(unitPrice > 0 ? { unitPrice } : {}),
      stage: itemStage,
      ...flags,
    };
    currentOrder.items.push(item);
    currentOrder.totalQty += qty;
    if (unitPrice > 0) {
      currentItemsTotal += unitPrice * qty;
    }

    // Aggregate order-level flags across its items (keep furthest active progress if any item is marked)
    currentOrder.paid = currentOrder.paid || flags.paid;
    currentOrder.ordered = currentOrder.ordered || flags.ordered;
    currentOrder.shipped = currentOrder.shipped || flags.shipped;
    currentOrder.arrived = currentOrder.arrived || flags.arrived;
    if (currentOrder.items.every((it) => it.cancelled)) {
      currentOrder.cancelled = true;
    }
    if (currentOrder.items.every((it) => it.refunded)) {
      currentOrder.refunded = true;
    }
    currentOrder.stage = computeOrderStage(currentOrder);
  }

  finalizeCurrentOrderAmount();

  // Return newest orders first (bottom of Google Sheet = most recent)
  return orders.filter((o) => o.items.length > 0).reverse().slice(0, 300);
}

/**
 * Re-sanitizes tracking objects returned from Google Apps Script to guarantee
 * zero full phone numbers, bounded lengths, and valid booleans.
 */
export function sanitizeTrackedOrdersFromApi(
  rawOrders: unknown,
  sheetTab: string
): TrackedOrderRecord[] {
  if (!Array.isArray(rawOrders)) return [];
  const safe: TrackedOrderRecord[] = [];
  for (let i = 0; i < rawOrders.length; i++) {
    const raw = rawOrders[i];
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;

    // Re-mask even if Apps Script already masked, ensuring defense-in-depth
    const rawName = String(obj.customerName ?? obj.maskedCustomerLabel ?? '').trim();
    const rawPhoneLast3 = String(obj.phoneLast3 ?? '')
      .replace(/\D/g, '')
      .slice(-3);
    const fallbackIdentity = extractMaskedCustomerIdentity(rawName);
    const customerName = fallbackIdentity.customerName;
    const phoneLast3 = rawPhoneLast3.length === 3 ? rawPhoneLast3 : fallbackIdentity.phoneLast3;
    const maskedCustomerLabel = phoneLast3 ? `${customerName} (***${phoneLast3})` : customerName;

    const rawItems = Array.isArray(obj.items) ? obj.items : [];
    const items: TrackedOrderProduct[] = [];
    let totalQty = 0;
    let itemsSubtotal = 0;
    for (const rawIt of rawItems) {
      if (!rawIt || typeof rawIt !== 'object') continue;
      const itObj = rawIt as Record<string, unknown>;
      const productName = String(itObj.productName ?? '').trim().slice(0, 160);
      if (!productName) continue;
      const textureNote = String(itObj.textureNote ?? '').trim().slice(0, 120);
      const q = Number(itObj.qty ?? 1);
      const qty = Number.isFinite(q) && q > 0 ? Math.min(999, Math.round(q)) : 1;
      const unitPrice = parseSheetAmountVnd(itObj.unitPrice);
      const itemFlags = {
        paid: parseSheetBool(itObj.paid),
        ordered: parseSheetBool(itObj.ordered),
        shipped: parseSheetBool(itObj.shipped),
        arrived: parseSheetBool(itObj.arrived),
        cancelled: parseSheetBool(itObj.cancelled),
        refunded: parseSheetBool(itObj.refunded),
      };
      items.push({
        productName,
        textureNote,
        qty,
        ...(unitPrice > 0 ? { unitPrice } : {}),
        stage: computeOrderStage(itemFlags),
        ...itemFlags,
      });
      totalQty += qty;
      if (unitPrice > 0) {
        itemsSubtotal += unitPrice * qty;
      }
    }

    if (items.length === 0) continue;
    const rawOrderAmount = parseSheetAmountVnd(obj.totalAmount ?? obj.paidAmount);
    const totalAmount = rawOrderAmount > 0 ? rawOrderAmount : itemsSubtotal;
    const flags = {
      paid: parseSheetBool(obj.paid) || items.some((x) => x.paid),
      ordered: parseSheetBool(obj.ordered) || items.some((x) => x.ordered),
      shipped: parseSheetBool(obj.shipped) || items.some((x) => x.shipped),
      arrived: parseSheetBool(obj.arrived) || items.some((x) => x.arrived),
      cancelled: parseSheetBool(obj.cancelled) || items.every((x) => x.cancelled),
      refunded: parseSheetBool(obj.refunded) || items.every((x) => x.refunded),
    };

    safe.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : `trk_${i + 1}`,
      customerName,
      phoneLast3,
      maskedCustomerLabel,
      sheetTab: (typeof obj.sheetTab === 'string' && obj.sheetTab.trim() ? obj.sheetTab : sheetTab).slice(0, 80),
      totalQty,
      ...(totalAmount > 0 ? { totalAmount } : {}),
      stage: computeOrderStage(flags),
      ...flags,
      items,
    });
    if (safe.length >= 300) break;
  }
  return safe;
}

export function parseAllowedGoogleSheetId(rawSheetId: unknown): string | null {
  const s = typeof rawSheetId === 'string' ? rawSheetId.trim() : '';
  if (!s) return null;
  if (/^[a-zA-Z0-9_-]{20,80}$/.test(s)) {
    return s;
  }
  // Allow pasting a full docs.google.com/spreadsheets/d/<id>/edit URL safely
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:' && parsed.hostname === 'docs.google.com') {
      const m = parsed.pathname.match(/\/spreadsheets\/d\/([a-zA-Z0-9_-]{20,80})/);
      if (m && m[1]) return m[1];
    }
  } catch {
    return null;
  }
  return null;
}
