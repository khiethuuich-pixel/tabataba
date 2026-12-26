import type {
  AdminEditableOrderItem,
  AdminEditableOrderRecord,
  AdminOrderUpdatePayload,
  TrackedOrderProduct,
  TrackedOrderRecord,
  TrackedOrderStage,
} from '../types/order.ts';

export const MAX_SHOP_NOTE_LEN = 400;
export const MAX_VAULT_NOTE_LEN = 1500;

export function sanitizeShopNote(raw: unknown, maxLen = MAX_SHOP_NOTE_LEN): string {
  const input = String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/https?:\/\/drive\.google\.com\/\S+/gi, '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/(?<!\d)(\d[\d .-]{7,15}\d)(?!\d)/g, (match) => {
      const digits = match.replace(/\D/g, '');
      return digits.length >= 9 ? `***${digits.slice(-3)}` : match;
    });
  const cleanedLines = input
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && idx < arr.length - 1 && arr[idx - 1].length > 0));
  return cleanedLines.join('\n').trim().slice(0, maxLen);
}

export function isShopNoteHeader(raw: unknown): boolean {
  const norm = String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
  if (!norm) return false;
  return norm.includes('ghi chu') || norm.includes('note');
}

export function isItemExcludedFromTotals(item: { cancelled?: boolean; refunded?: boolean }): boolean {
  return Boolean(item.cancelled || item.refunded);
}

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

function finalizeTrackedOrder(
  order: TrackedOrderRecord,
  sheetTotalAmount: number,
  rawOrderShopNote?: string
): void {
  const items = order.items;
  const activeItems = items.filter((it) => !isItemExcludedFromTotals(it));
  const excludedItems = items.filter((it) => isItemExcludedFromTotals(it));
  const totalQty = activeItems.reduce((sum, it) => sum + it.qty, 0);
  const excludedQty = excludedItems.reduce((sum, it) => sum + it.qty, 0);
  const itemsActiveTotal = activeItems.reduce(
    (sum, it) => sum + (it.unitPrice && it.unitPrice > 0 ? it.unitPrice * it.qty : 0),
    0
  );

  order.totalQty = totalQty;
  if (excludedQty > 0) {
    order.excludedQty = excludedQty;
  } else {
    delete order.excludedQty;
  }

  const flagSource = activeItems.length > 0 ? activeItems : items;
  order.paid = flagSource.some((it) => it.paid);
  order.ordered = flagSource.some((it) => it.ordered);
  order.shipped = flagSource.some((it) => it.shipped);
  order.arrived = flagSource.some((it) => it.arrived);
  order.cancelled = items.length > 0 && items.every((it) => it.cancelled);
  order.refunded = items.length > 0 && items.every((it) => it.refunded);

  if (items.length > 0 && activeItems.length === 0) {
    order.stage = items.every((it) => it.refunded)
      ? 'refunded'
      : items.some((it) => it.refunded)
        ? 'refunded'
        : 'cancelled';
  } else {
    order.stage = computeOrderStage(order);
  }

  if (excludedQty === 0) {
    const resolved = sheetTotalAmount > 0 ? sheetTotalAmount : itemsActiveTotal;
    if (resolved > 0) {
      order.totalAmount = resolved;
    } else {
      delete order.totalAmount;
    }
    delete order.originalTotalAmount;
  } else {
    if (sheetTotalAmount > 0) {
      order.originalTotalAmount = sheetTotalAmount;
    }
    if (activeItems.length === 0) {
      order.totalAmount = 0;
    } else if (itemsActiveTotal > 0) {
      order.totalAmount = itemsActiveTotal;
    } else {
      delete order.totalAmount;
    }
  }

  const cleanedNote = sanitizeShopNote(rawOrderShopNote ?? order.shopNote ?? '');
  if (cleanedNote) {
    order.shopNote = cleanedNote;
  } else {
    delete order.shopNote;
  }
}

/**
 * Parses Google Sheet A..M (+ optional col P "Ghi chú shop") rows into grouped, strictly masked TrackedOrderRecord[].
 * Never includes full phone numbers, bill images (col N), or Google Drive URLs (col O).
 * Excludes cancelled/refunded items from totalQty and totalAmount.
 */
export function parseSheetRowsToTrackedOrders(
  matrix: unknown[][],
  sheetTab: string
): TrackedOrderRecord[] {
  if (!Array.isArray(matrix) || matrix.length === 0) return [];

  // Detect and skip header row ("Tên khách" / "Tên sản phẩm") — handle both row 1 and row 3 headers
  let startIdx = 0;
  let hasShopNoteCol = false;
  for (let h = 0; h < Math.min(4, matrix.length); h++) {
    const candidate = matrix[h] || [];
    const h0 = String(candidate[0] ?? '')
      .trim()
      .toLowerCase();
    const h1 = String(candidate[1] ?? '')
      .trim()
      .toLowerCase();
    if (h0.includes('tên khách') || h1.includes('tên sản phẩm')) {
      startIdx = h + 1;
      hasShopNoteCol = isShopNoteHeader(candidate[15]);
      break;
    }
  }

  const orders: TrackedOrderRecord[] = [];
  let currentOrder: TrackedOrderRecord | null = null;
  let currentSheetTotal = 0;

  for (let i = startIdx; i < matrix.length; i++) {
    const row = Array.isArray(matrix[i]) ? matrix[i] : [];
    const colA = String(row[0] ?? '').trim();
    const upperColA = colA.toUpperCase();
    if (upperColA.startsWith('TỔNG SỐ MÓN ORDER') || upperColA.startsWith('HOÀN TIỀN TỪ HÃNG')) {
      break;
    }
    const productName = String(row[1] ?? '').trim().slice(0, 160);
    const textureNote = String(row[2] ?? '').trim().slice(0, 120);
    const rawQty = Number(row[3] ?? 1);
    const qty = Number.isFinite(rawQty) && rawQty > 0 ? Math.min(999, Math.round(rawQty)) : 1;
    const unitPrice = parseSheetAmountVnd(row[4]);
    const rowShopNote = hasShopNoteCol ? sanitizeShopNote(row[15]) : '';

    if (!colA && !productName) {
      continue;
    }

    // Handle both 13+ col layout (A..M: G=6 Đã CK, H=7 Đã đặt hàng, I=8 Hãng đã chuyển, J=9 Đã về kho, L=11 Đã huỷ, M=12 Đã hoàn tiền, P=15 Ghi chú shop)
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
      if (currentOrder) {
        finalizeTrackedOrder(currentOrder, currentSheetTotal);
      }
      const identity = extractMaskedCustomerIdentity(colA);
      currentSheetTotal = colFTotal;
      currentOrder = {
        id: `trk_${i + 1}_${identity.phoneLast3 || 'x'}`,
        customerName: identity.customerName,
        phoneLast3: identity.phoneLast3,
        maskedCustomerLabel: identity.maskedCustomerLabel,
        sheetTab: sheetTab.slice(0, 80),
        totalQty: 0,
        ...(rowShopNote ? { shopNote: rowShopNote } : {}),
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
    const isContinuationRow = !colA;
    const item: TrackedOrderProduct = {
      productName,
      textureNote,
      qty,
      ...(unitPrice > 0 ? { unitPrice } : {}),
      ...(isContinuationRow && rowShopNote ? { shopNote: rowShopNote } : {}),
      stage: itemStage,
      ...flags,
    };
    currentOrder.items.push(item);
  }

  if (currentOrder) {
    finalizeTrackedOrder(currentOrder, currentSheetTotal);
  }

  // Return newest orders first (bottom of Google Sheet = most recent)
  return orders.filter((o) => o.items.length > 0).reverse().slice(0, 300);
}

/**
 * Re-sanitizes tracking objects returned from Google Apps Script to guarantee
 * zero full phone numbers, bounded lengths, valid booleans, and excluded cancelled/refunded totals.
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
    for (const rawIt of rawItems) {
      if (!rawIt || typeof rawIt !== 'object') continue;
      const itObj = rawIt as Record<string, unknown>;
      const productName = String(itObj.productName ?? '').trim().slice(0, 160);
      if (!productName) continue;
      const textureNote = String(itObj.textureNote ?? '').trim().slice(0, 120);
      const q = Number(itObj.qty ?? 1);
      const qty = Number.isFinite(q) && q > 0 ? Math.min(999, Math.round(q)) : 1;
      const unitPrice = parseSheetAmountVnd(itObj.unitPrice);
      const itemShopNote = sanitizeShopNote(itObj.shopNote);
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
        ...(itemShopNote ? { shopNote: itemShopNote } : {}),
        stage: computeOrderStage(itemFlags),
        ...itemFlags,
      });
    }

    if (items.length === 0) continue;
    const rawSheetTotal = parseSheetAmountVnd(obj.originalTotalAmount ?? obj.totalAmount ?? obj.paidAmount);
    const order: TrackedOrderRecord = {
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 64) : `trk_${i + 1}`,
      customerName,
      phoneLast3,
      maskedCustomerLabel,
      sheetTab: (typeof obj.sheetTab === 'string' && obj.sheetTab.trim() ? obj.sheetTab : sheetTab).slice(0, 80),
      totalQty: 0,
      stage: 'pending',
      paid: false,
      ordered: false,
      shipped: false,
      arrived: false,
      cancelled: false,
      refunded: false,
      items,
    };

    finalizeTrackedOrder(order, rawSheetTotal, typeof obj.shopNote === 'string' ? obj.shopNote : '');
    safe.push(order);
    if (safe.length >= 300) break;
  }
  return safe;
}

export function buildAdminOrderItemsSummary(items: AdminEditableOrderItem[], shopNote?: string): string {
  const lines: string[] = [];
  for (const it of items) {
    const statusTags: string[] = [];
    if (it.cancelled) statusTags.push('ĐÃ HUỶ');
    if (it.refunded) statusTags.push('ĐÃ HOÀN TIỀN');
    const tagSuffix = statusTags.length > 0 ? ` [${statusTags.join(' / ')}]` : '';
    const texPart = it.textureNote ? ` (${it.textureNote})` : '';
    const pricePart = it.unitPrice > 0 ? ` — ${Math.round(it.unitPrice).toLocaleString('vi-VN')}đ` : '';
    const notePart = it.shopNote ? ` | Note: ${it.shopNote}` : '';
    lines.push(`• ${it.productName}${texPart} × ${it.qty}${pricePart}${tagSuffix}${notePart}`);
  }
  const cleanShopNote = String(shopNote || '').trim();
  if (cleanShopNote) {
    lines.push(`Ghi chú shop: ${cleanShopNote}`);
  }
  return lines.join('\n').slice(0, MAX_VAULT_NOTE_LEN);
}

export function sanitizeAdminOrdersFromApi(
  rawOrders: unknown,
  sheetTab: string
): AdminEditableOrderRecord[] {
  if (!Array.isArray(rawOrders)) return [];
  const list: AdminEditableOrderRecord[] = [];
  for (let i = 0; i < rawOrders.length; i++) {
    const raw = rawOrders[i];
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    const rawItems = Array.isArray(obj.items) ? obj.items : [];
    const items: AdminEditableOrderItem[] = [];
    for (const rawIt of rawItems.slice(0, 50)) {
      if (!rawIt || typeof rawIt !== 'object') continue;
      const itObj = rawIt as Record<string, unknown>;
      const productName = String(itObj.productName ?? '').trim().slice(0, 160);
      if (!productName) continue;
      const q = Number(itObj.qty ?? 1);
      items.push({
        productName,
        textureNote: String(itObj.textureNote ?? '').trim().slice(0, 160),
        qty: Number.isFinite(q) && q > 0 ? Math.min(999, Math.round(q)) : 1,
        unitPrice: parseSheetAmountVnd(itObj.unitPrice),
        paid: parseSheetBool(itObj.paid),
        ordered: parseSheetBool(itObj.ordered),
        shipped: parseSheetBool(itObj.shipped),
        arrived: parseSheetBool(itObj.arrived),
        cancelled: parseSheetBool(itObj.cancelled),
        refunded: parseSheetBool(itObj.refunded),
        shopNote: String(itObj.shopNote ?? '').trim().slice(0, MAX_SHOP_NOTE_LEN),
      });
    }
    if (items.length === 0) continue;

    const customerLabel = String(obj.customerLabel ?? obj.customerName ?? '').trim().slice(0, 240);
    const identity = extractMaskedCustomerIdentity(customerLabel || String(obj.customerName ?? ''));
    const activeItems = items.filter((it) => !isItemExcludedFromTotals(it));
    const totalActiveQty = activeItems.reduce((sum, it) => sum + it.qty, 0);
    const excludedQty = items
      .filter((it) => isItemExcludedFromTotals(it))
      .reduce((sum, it) => sum + it.qty, 0);
    const totalActiveAmount = activeItems.reduce((sum, it) => sum + it.unitPrice * it.qty, 0);
    const startRowNum = Number(obj.startRow ?? 0);
    const rowCountNum = Number(obj.rowCount ?? items.length);
    const rawBillUrl = typeof obj.billUrl === 'string' ? obj.billUrl.trim() : '';
    let safeBillUrl = '';
    if (rawBillUrl) {
      try {
        const parsed = new URL(rawBillUrl);
        if (parsed.protocol === 'https:') safeBillUrl = parsed.toString().slice(0, 1000);
      } catch {
        safeBillUrl = '';
      }
    }

    const orderCodeMatch = `${customerLabel} ${String(obj.orderCode ?? '')} ${String(obj.auditNote ?? '')}`.match(
      /BT\d{4}-[A-Z0-9]{4,12}/i
    );
    const orderCode =
      typeof obj.orderCode === 'string' && obj.orderCode.trim()
        ? obj.orderCode.trim().toUpperCase().slice(0, 48)
        : orderCodeMatch
          ? orderCodeMatch[0].toUpperCase()
          : '';

    list.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 80) : `adm_${i + 1}`,
      sheetTab: (typeof obj.sheetTab === 'string' && obj.sheetTab.trim() ? obj.sheetTab : sheetTab).slice(0, 80),
      startRow: Number.isFinite(startRowNum) && startRowNum >= 2 ? Math.round(startRowNum) : 0,
      rowCount: Number.isFinite(rowCountNum) && rowCountNum >= 1 ? Math.round(rowCountNum) : items.length,
      orderCode,
      customerLabel,
      customerName: identity.customerName,
      phoneLast3:
        typeof obj.phoneLast3 === 'string' && /^\d{3}$/.test(obj.phoneLast3.trim())
          ? obj.phoneLast3.trim()
          : identity.phoneLast3,
      totalAmount: parseSheetAmountVnd(obj.totalAmount),
      totalActiveQty,
      totalActiveAmount,
      excludedQty,
      billUrl: safeBillUrl,
      auditNote: String(obj.auditNote ?? '').trim().slice(0, 240),
      shopNote: String(obj.shopNote ?? '').trim().slice(0, MAX_SHOP_NOTE_LEN),
      vaultNote: String(obj.vaultNote ?? '').trim().slice(0, MAX_VAULT_NOTE_LEN),
      ...(typeof obj.vaultItemId === 'string' && obj.vaultItemId.trim()
        ? { vaultItemId: obj.vaultItemId.trim().slice(0, 128) }
        : {}),
      items,
    });
    if (list.length >= 300) break;
  }
  return list;
}

export function sanitizeAdminOrderUpdateInput(
  raw: unknown
): { ok: true; payload: AdminOrderUpdatePayload } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'Dữ liệu cập nhật đơn hàng không hợp lệ.' };
  }
  const body = raw as Record<string, unknown>;
  const sheetTab = typeof body.sheetTab === 'string' ? body.sheetTab.trim().slice(0, 80) : '';
  if (!sheetTab || sheetTab.toLowerCase() === 'khoadmin') {
    return { ok: false, error: 'Tab Google Sheet không hợp lệ.' };
  }

  const startRowRaw = Number(body.startRow ?? 0);
  const startRow = Number.isFinite(startRowRaw) ? Math.round(startRowRaw) : 0;
  const trackedId = typeof body.trackedId === 'string' ? body.trackedId.trim().slice(0, 64) : '';
  const originalFirstItem =
    typeof body.originalFirstItem === 'string' ? body.originalFirstItem.trim().slice(0, 160) : '';
  const orderCode = typeof body.orderCode === 'string' ? body.orderCode.trim().toUpperCase().slice(0, 48) : '';
  const expectedCustomerLabel =
    typeof body.expectedCustomerLabel === 'string' ? body.expectedCustomerLabel.trim().slice(0, 240) : '';

  if (startRow < 0 || startRow > 10000 || (startRow < 2 && !trackedId && !orderCode && !expectedCustomerLabel)) {
    return { ok: false, error: 'Vị trí dòng đơn hàng trên Sheet không hợp lệ.' };
  }

  const originalRowCount = Math.round(Number(body.originalRowCount ?? 1));
  if (!Number.isFinite(originalRowCount) || originalRowCount < 1 || originalRowCount > 50) {
    return { ok: false, error: 'Số dòng gốc của đơn hàng không hợp lệ.' };
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0 || rawItems.length > 50) {
    return { ok: false, error: 'Đơn hàng cần có từ 1 đến 50 dòng sản phẩm.' };
  }

  const items: AdminEditableOrderItem[] = [];
  for (const rawIt of rawItems) {
    if (!rawIt || typeof rawIt !== 'object') continue;
    const itObj = rawIt as Record<string, unknown>;
    const productName = typeof itObj.productName === 'string' ? itObj.productName.trim().slice(0, 160) : '';
    if (!productName) {
      return { ok: false, error: 'Mỗi dòng sản phẩm cần có Tên sản phẩm.' };
    }
    const q = Math.round(Number(itObj.qty));
    if (!Number.isFinite(q) || q < 1 || q > 999) {
      return { ok: false, error: `Số lượng của "${productName}" phải từ 1 đến 999.` };
    }
    items.push({
      productName,
      textureNote: typeof itObj.textureNote === 'string' ? itObj.textureNote.trim().slice(0, 160) : '',
      qty: q,
      unitPrice: parseSheetAmountVnd(itObj.unitPrice),
      paid: parseSheetBool(itObj.paid),
      ordered: parseSheetBool(itObj.ordered),
      shipped: parseSheetBool(itObj.shipped),
      arrived: parseSheetBool(itObj.arrived),
      cancelled: parseSheetBool(itObj.cancelled),
      refunded: parseSheetBool(itObj.refunded),
      shopNote:
        typeof itObj.shopNote === 'string'
          ? itObj.shopNote.replace(/\r\n?/g, '\n').trim().slice(0, MAX_SHOP_NOTE_LEN)
          : '',
    });
  }

  if (items.length === 0) {
    return { ok: false, error: 'Đơn hàng cần ít nhất 1 dòng sản phẩm hợp lệ.' };
  }

  let totalAmountOverride: number | null | undefined = undefined;
  if (body.totalAmountOverride === null) {
    totalAmountOverride = null;
  } else if (body.totalAmountOverride !== undefined && body.totalAmountOverride !== '') {
    const parsedOverride = parseSheetAmountVnd(body.totalAmountOverride);
    const numRaw = Number(body.totalAmountOverride);
    totalAmountOverride =
      parsedOverride > 0 ? parsedOverride : Number.isFinite(numRaw) && numRaw === 0 ? 0 : undefined;
  }

  const shopNote =
    typeof body.shopNote === 'string'
      ? body.shopNote.replace(/\r\n?/g, '\n').trim().slice(0, MAX_SHOP_NOTE_LEN)
      : '';
  const vaultNote =
    typeof body.vaultNote === 'string'
      ? body.vaultNote.replace(/\r\n?/g, '\n').trim().slice(0, MAX_VAULT_NOTE_LEN)
      : undefined;
  const gasUrl = typeof body.gasUrl === 'string' ? body.gasUrl.trim() : undefined;

  return {
    ok: true,
    payload: {
      sheetTab,
      startRow,
      originalRowCount,
      orderCode,
      expectedCustomerLabel,
      ...(trackedId ? { trackedId } : {}),
      ...(originalFirstItem ? { originalFirstItem } : {}),
      totalAmountOverride,
      shopNote,
      ...(vaultNote !== undefined ? { vaultNote } : {}),
      items,
      ...(gasUrl ? { gasUrl } : {}),
    },
  };
}

export interface OrderOverrideRecord {
  overrideKey: string;
  sheetTab: string;
  trackedId: string;
  orderCode: string;
  maskedCustomerLabel: string;
  originalFirstItem: string;
  totalAmountOverride: number | null;
  shopNote: string;
  vaultNote: string;
  items: AdminEditableOrderItem[];
  updatedAtMs: number;
  updatedBy: string;
}

function normalizeOverrideToken(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function buildOrderOverrideKey(params: {
  sheetTab: string;
  orderCode?: string;
  trackedId?: string;
  maskedCustomerLabel?: string;
}): string {
  const code = String(params.orderCode || '').trim().toUpperCase();
  if (code) return `code:${code}`;
  const tab = normalizeOverrideToken(params.sheetTab);
  const tid = String(params.trackedId || '').trim().toLowerCase();
  const label = normalizeOverrideToken(params.maskedCustomerLabel || '');
  return `row:${tab}:${tid}:${label}`;
}

export function sanitizeOrderOverridesList(rawList: unknown): OrderOverrideRecord[] {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set<string>();
  const safe: OrderOverrideRecord[] = [];
  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    const sheetTab = typeof obj.sheetTab === 'string' ? obj.sheetTab.trim().slice(0, 80) : '';
    const rawItems = Array.isArray(obj.items) ? obj.items : [];
    const items: AdminEditableOrderItem[] = [];
    for (const rawIt of rawItems.slice(0, 50)) {
      if (!rawIt || typeof rawIt !== 'object') continue;
      const itObj = rawIt as Record<string, unknown>;
      const productName = typeof itObj.productName === 'string' ? itObj.productName.trim().slice(0, 160) : '';
      if (!productName) continue;
      const q = Number(itObj.qty ?? 1);
      items.push({
        productName,
        textureNote: typeof itObj.textureNote === 'string' ? itObj.textureNote.trim().slice(0, 160) : '',
        qty: Number.isFinite(q) && q > 0 ? Math.min(999, Math.round(q)) : 1,
        unitPrice: parseSheetAmountVnd(itObj.unitPrice),
        paid: parseSheetBool(itObj.paid),
        ordered: parseSheetBool(itObj.ordered),
        shipped: parseSheetBool(itObj.shipped),
        arrived: parseSheetBool(itObj.arrived),
        cancelled: parseSheetBool(itObj.cancelled),
        refunded: parseSheetBool(itObj.refunded),
        shopNote:
          typeof itObj.shopNote === 'string'
            ? itObj.shopNote.replace(/\r\n?/g, '\n').trim().slice(0, MAX_SHOP_NOTE_LEN)
            : '',
      });
    }
    if (!sheetTab || items.length === 0) continue;
    const orderCode = typeof obj.orderCode === 'string' ? obj.orderCode.trim().toUpperCase().slice(0, 48) : '';
    const trackedId = typeof obj.trackedId === 'string' ? obj.trackedId.trim().slice(0, 64) : '';
    const maskedCustomerLabel =
      typeof obj.maskedCustomerLabel === 'string' ? obj.maskedCustomerLabel.trim().slice(0, 120) : '';
    const overrideKey =
      typeof obj.overrideKey === 'string' && obj.overrideKey.trim()
        ? obj.overrideKey.trim().slice(0, 220)
        : buildOrderOverrideKey({ sheetTab, orderCode, trackedId, maskedCustomerLabel });
    if (seen.has(overrideKey)) continue;
    seen.add(overrideKey);

    let totalAmountOverride: number | null = null;
    if (obj.totalAmountOverride !== null && obj.totalAmountOverride !== undefined && obj.totalAmountOverride !== '') {
      const parsed = parseSheetAmountVnd(obj.totalAmountOverride);
      const rawNum = Number(obj.totalAmountOverride);
      totalAmountOverride = parsed > 0 ? parsed : Number.isFinite(rawNum) && rawNum === 0 ? 0 : null;
    }

    safe.push({
      overrideKey,
      sheetTab,
      trackedId,
      orderCode,
      maskedCustomerLabel,
      originalFirstItem:
        typeof obj.originalFirstItem === 'string' ? obj.originalFirstItem.trim().slice(0, 160) : '',
      totalAmountOverride,
      shopNote:
        typeof obj.shopNote === 'string'
          ? obj.shopNote.replace(/\r\n?/g, '\n').trim().slice(0, MAX_SHOP_NOTE_LEN)
          : '',
      vaultNote:
        typeof obj.vaultNote === 'string'
          ? obj.vaultNote.replace(/\r\n?/g, '\n').trim().slice(0, MAX_VAULT_NOTE_LEN)
          : '',
      items,
      updatedAtMs: Number(obj.updatedAtMs) > 0 ? Math.round(Number(obj.updatedAtMs)) : Date.now(),
      updatedBy: typeof obj.updatedBy === 'string' ? obj.updatedBy.trim().slice(0, 128) : 'admin',
    });
    if (safe.length >= 500) break;
  }
  return safe.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export function findMatchingOrderOverride(
  overrides: OrderOverrideRecord[],
  target: {
    sheetTab: string;
    orderCode?: string;
    trackedId?: string;
    maskedCustomerLabel: string;
    firstItemName?: string;
  }
): OrderOverrideRecord | null {
  if (overrides.length === 0) return null;
  const targetCode = String(target.orderCode || '').trim().toUpperCase();
  if (targetCode) {
    const byCode = overrides.find((ov) => ov.orderCode && ov.orderCode.toUpperCase() === targetCode);
    if (byCode) return byCode;
  }

  const normTab = normalizeOverrideToken(target.sheetTab);
  const normLabel = normalizeOverrideToken(target.maskedCustomerLabel);
  const normId = String(target.trackedId || '').trim().toLowerCase();

  if (normId) {
    const byRowAndLabel = overrides.find(
      (ov) =>
        normalizeOverrideToken(ov.sheetTab) === normTab &&
        ov.trackedId.toLowerCase() === normId &&
        (!ov.maskedCustomerLabel || normalizeOverrideToken(ov.maskedCustomerLabel) === normLabel)
    );
    if (byRowAndLabel) return byRowAndLabel;
  }

  const normFirst = normalizeOverrideToken(target.firstItemName || '');
  if (normFirst && normLabel) {
    const byLabelAndItem = overrides.find(
      (ov) =>
        normalizeOverrideToken(ov.sheetTab) === normTab &&
        normalizeOverrideToken(ov.maskedCustomerLabel) === normLabel &&
        normalizeOverrideToken(ov.originalFirstItem) === normFirst
    );
    if (byLabelAndItem) return byLabelAndItem;
  }

  return null;
}

export function applyOrderOverrideToTrackedOrder(
  order: TrackedOrderRecord,
  override: OrderOverrideRecord
): TrackedOrderRecord {
  const safeItems: TrackedOrderProduct[] = override.items.map((it) => {
    const itemFlags = {
      paid: Boolean(it.paid),
      ordered: Boolean(it.ordered),
      shipped: Boolean(it.shipped),
      arrived: Boolean(it.arrived),
      cancelled: Boolean(it.cancelled),
      refunded: Boolean(it.refunded),
    };
    const cleanItemNote = sanitizeShopNote(it.shopNote);
    return {
      productName: it.productName.slice(0, 160),
      textureNote: it.textureNote.slice(0, 120),
      qty: it.qty,
      ...(it.unitPrice > 0 ? { unitPrice: it.unitPrice } : {}),
      ...(cleanItemNote ? { shopNote: cleanItemNote } : {}),
      stage: computeOrderStage(itemFlags),
      ...itemFlags,
    };
  });

  const next: TrackedOrderRecord = {
    ...order,
    items: safeItems,
  };
  const fallbackSheetTotal =
    override.totalAmountOverride !== null
      ? override.totalAmountOverride
      : order.originalTotalAmount ?? order.totalAmount ?? 0;

  finalizeTrackedOrder(next, fallbackSheetTotal, override.shopNote);
  // If Admin explicitly entered a manual totalAmount override, respect it for active orders
  if (override.totalAmountOverride !== null) {
    next.totalAmount = override.totalAmountOverride;
  }
  return next;
}

export function applyOrderOverrideToAdminOrder(
  order: AdminEditableOrderRecord,
  override: OrderOverrideRecord
): AdminEditableOrderRecord {
  const activeItems = override.items.filter((it) => !isItemExcludedFromTotals(it));
  const totalActiveQty = activeItems.reduce((sum, it) => sum + it.qty, 0);
  const excludedQty = override.items
    .filter((it) => isItemExcludedFromTotals(it))
    .reduce((sum, it) => sum + it.qty, 0);
  const totalActiveAmount = activeItems.reduce((sum, it) => sum + it.unitPrice * it.qty, 0);
  return {
    ...order,
    items: override.items.map((it) => ({ ...it })),
    totalActiveQty,
    excludedQty,
    totalActiveAmount,
    totalAmount:
      override.totalAmountOverride !== null ? override.totalAmountOverride : totalActiveAmount,
    shopNote: override.shopNote,
    vaultNote: override.vaultNote || order.vaultNote,
    hasOverlay: true,
  };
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
