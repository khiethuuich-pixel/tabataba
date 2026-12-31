import type {
  GroupMeta,
  ProductItem,
  RulePage,
  SavedBrandCatalog,
  ShopSettings,
  StorefrontBrandPage,
} from '../types/order.ts';
import {
  DODO_CATALOG,
  DO_BOP_CUA_BAN_Q_CATALOG,
  LO_LAC_LAC_CATALOG,
  NEW_BRAND_STOREFRONT_PAGES,
  TOYCLUB_0707_CATALOG,
} from './newBrandCatalogs.ts';

export {
  DODO_CATALOG,
  DO_BOP_CUA_BAN_Q_CATALOG,
  LO_LAC_LAC_CATALOG,
  NEW_BRAND_STOREFRONT_PAGES,
  TOYCLUB_0707_CATALOG,
};

export const BURI_LOGO_IMAGE = './assets/aistudio/image_52522cca.png';
export const BURI_PAYMENT_QR_IMAGE = './assets/aistudio/image_558462bd.png';
export const HOMIE_EXAMPLE_IMAGE_1 = './assets/aistudio/image_da4bf88c.png';
export const HOMIE_EXAMPLE_IMAGE_2 = './assets/aistudio/image_8dec8bf0.png';

export interface VietnamBankOption {
  id: string;
  name: string;
  bin: string;
}

export const VIETNAM_BANKS: VietnamBankOption[] = [
  { id: 'VCB', name: 'Vietcombank', bin: '970436' },
  { id: 'MBB', name: 'MB Bank', bin: '970422' },
  { id: 'TCB', name: 'Techcombank', bin: '970407' },
  { id: 'ACB', name: 'ACB', bin: '970416' },
  { id: 'BIDV', name: 'BIDV', bin: '970418' },
  { id: 'VTB', name: 'VietinBank', bin: '970415' },
  { id: 'TPB', name: 'TPBank', bin: '970423' },
  { id: 'VPB', name: 'VPBank', bin: '970432' },
  { id: 'SHB', name: 'SHB', bin: '970443' },
  { id: 'OCB', name: 'OCB', bin: '970448' },
  { id: 'VIB', name: 'VIB', bin: '970441' },
  { id: 'MSB', name: 'MSB', bin: '970426' },
  { id: 'SACOMBANK', name: 'Sacombank', bin: '970403' },
];

export const LEGACY_RETIRED_GAS_URLS = new Set<string>([
  'https://script.google.com/macros/s/AKfycbzKFzznHXqXKrfaEI8k9HeaYr8vuBYpkgTo-QsuGry5WNj6DHLgpo0zHgI_n1oY3UGI/exec',
  'https://script.google.com/macros/s/AKfycbyd2Mmf3wOyRAMW2OGYTFCWwBm-by8Eq1sKd6QMIo_12p6vIdsrNdEY5RCLDwmE3yKvWQ/exec',
  'https://script.google.com/macros/s/AKfycbyVbNrQrzG2eZNj-bAq22U2ZNVpTwW0a57PlwkuuwoqdfMCOtcCoDlizRtUDoATxk9sEg/exec',
  'https://script.google.com/macros/s/AKfycbyvmUI2tuC0WsgDOVbMZsjP3JNaOLm-GupQuTeAanMh7ziLSv4gKu1q9EHyClyy8Pw8Vg/exec',
]);

export const LEGACY_RETIRED_SHEET_IDS = new Set<string>([
  '1FIZ5VAM2yFn0ZMCId_hguACY0_KDIWwUrKQxkGjrlZ0',
]);

export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  brandName: 'Buri Tabadi',
  batchLabel: 'Ăn Khoai Môn',
  sheetId: '135sAb2wRLb8PEdXvYkQMLkh1bvys_XGhuAb9zL0ShYY',
  sheetTab: 'ORDER',
  gasUrl:
    'https://script.google.com/macros/s/AKfycby0U1_Fkg6sn7R92S_ETFR7z2ClnC8Fq45g1R5o3wveHqi0UAuQrY7xF815iAcaWb_FAg/exec',
  bankId: 'VCB',
  bankAccount: '9898902025',
  bankHolder: 'NGUYEN MY DUYEN',
  pageSize: 12,
  weightFeePerKg: 25000,
  paymentMode: 'strict_manual',
  brandControls: {
    brand_lo_lac_lac: { enabled: false },
    brand_0707toyclub: { enabled: true },
    brand_do_bop_cua_ban_q: { enabled: false },
    brand_dodo: { enabled: false },
    brand_an_khoai_mon: { enabled: true },
  },
};

export const GROUP_META_MAP: Record<string, GroupMeta> = {
  'Phô mai sữa dừa': {
    name: 'Phô mai sữa dừa',
    order: 1,
    textureDescription: 'Kem nếp sữa · Hồi chậm',
    imageSrc: './assets/products/m01.jpg',
    surfaceTint: '#FFF4EC',
  },
  'Sữa Hokkaido': {
    name: 'Sữa Hokkaido',
    order: 2,
    textureDescription: 'Bùn kem dưỡng siêu mềm · Hồi chậm',
    imageSrc: './assets/products/m16.jpg',
    surfaceTint: '#FFF6E8',
  },
  'Sữa lạnh rượu gạo': {
    name: 'Sữa lạnh rượu gạo',
    order: 3,
    textureDescription: 'Kem nếp sữa · Túi mềm · Hồi chậm',
    imageSrc: './assets/products/m30.jpg',
    surfaceTint: '#F5F7FF',
  },
  'Sữa bò': {
    name: 'Sữa bò',
    order: 4,
    textureDescription: 'Kem khô · Hồi chậm',
    imageSrc: './assets/products/m38.jpg',
    surfaceTint: '#FFF8F0',
  },
  'Sữa đậm': {
    name: 'Sữa đậm',
    order: 5,
    textureDescription: 'Kem khô · Hồi chậm',
    imageSrc: './assets/products/m49.jpg',
    surfaceTint: '#FFF3F6',
  },
  '3 chất (Kem · Bùn · Nougat)': {
    name: '3 chất (Kem · Bùn · Nougat)',
    order: 10,
    textureDescription: 'Có đủ 3 lựa chọn chất: Kem mềm (3500–6500) · Bùn dính (5500–8500) · Nougat (7000–10000)',
    imageSrc: './assets/products/d05.jpg',
    surfaceTint: '#FFF4F7',
  },
  'Kem mềm · Bùn dính': {
    name: 'Kem mềm · Bùn dính',
    order: 11,
    textureDescription: 'Lựa chọn 2 chất: Kem mềm (3500–6500) · Bùn dính (5000–8500)',
    imageSrc: './assets/products/d01.jpg',
    surfaceTint: '#FFF6F0',
  },
  'Bùn dính': {
    name: 'Bùn dính',
    order: 12,
    textureDescription: 'Chất Bùn dính (lực tay 5500–8500)',
    imageSrc: './assets/products/d15.jpg',
    surfaceTint: '#FFF8F2',
  },
  'Chất khác': {
    name: 'Chất khác',
    order: 13,
    textureDescription: 'Kem mềm · Nougat, chỉ Kem mềm hoặc chất theo mô tả clip hãng',
    imageSrc: './assets/products/d23.jpg',
    surfaceTint: '#F6F7FF',
  },
  'Bùn kem sữa': {
    name: 'Bùn kem sữa',
    order: 20,
    textureDescription: 'Bản nướng · Không lực cản · Hợp tay yếu',
    imageSrc: './assets/products/l01.jpg',
    surfaceTint: '#FFF4F7',
  },
  'Bùn kẹo sữa': {
    name: 'Bùn kẹo sữa',
    order: 21,
    textureDescription: 'Bản nướng · Lực cản vừa · Tay trung bình',
    imageSrc: './assets/products/l05.jpg',
    surfaceTint: '#FFF8EE',
  },
  'Kem nếp · Bùn dính': {
    name: 'Kem nếp · Bùn dính',
    order: 30,
    textureDescription: 'Hợp lực tay nhỏ. Phụ kiện theo ảnh.',
    imageSrc: './assets/products/t07.jpg',
    surfaceTint: '#FFF4F7',
  },
  'Cát không gian': {
    name: 'Cát không gian',
    order: 31,
    textureDescription: 'Phủ lông, không lực cản · Nhẹ như không khí.',
    imageSrc: './assets/products/t12.jpg',
    surfaceTint: '#F5F7FF',
  },
  'Phô mai cứng · Bùn kháng lực': {
    name: 'Phô mai cứng · Bùn kháng lực',
    order: 32,
    textureDescription: 'Hợp lực tay lớn. Phụ kiện theo ảnh.',
    imageSrc: './assets/products/t18.jpg',
    surfaceTint: '#FFF8EE',
  },
  'Kem sữa bông siêu mềm': {
    name: 'Kem sữa bông siêu mềm',
    order: 33,
    textureDescription: 'Kem sữa bông siêu mềm · Hồi rất chậm.',
    imageSrc: './assets/products/t25.jpg',
    surfaceTint: '#FFF6F0',
  },
  'Kem nếp sữa': {
    name: 'Kem nếp sữa',
    order: 34,
    textureDescription: 'Chất kem nếp sữa.',
    imageSrc: './assets/products/t04.jpg',
    surfaceTint: '#FFF8F2',
  },
  'Marshmallow': {
    name: 'Marshmallow',
    order: 35,
    textureDescription: 'Chất / dòng marshmallow.',
    imageSrc: './assets/products/t03.jpg',
    surfaceTint: '#FFF3F6',
  },
  'Bùn gạo nếp': {
    name: 'Bùn gạo nếp',
    order: 36,
    textureDescription: 'Chất bùn gạo nếp.',
    imageSrc: './assets/products/t33.jpg',
    surfaceTint: '#FFF6E8',
  },
  'Bản nướng': {
    name: 'Bản nướng',
    order: 37,
    textureDescription: 'Lực tay: 4500 bóp chạm đáy. Rất dính, hồi rất chậm.',
    imageSrc: './assets/products/t06.jpg',
    surfaceTint: '#FFF4EC',
  },
  'Chưa ghi rõ / Khác': {
    name: 'Chưa ghi rõ / Khác',
    order: 38,
    textureDescription: 'Màu sắc thay đổi theo ánh sáng, chất ngẫu nhiên hoặc hãng chưa ghi rõ chất.',
    imageSrc: './assets/products/t01.jpg',
    surfaceTint: '#F6F7FF',
  },
};

export const AI_CHI_YU_YUAN_NIE_CATALOG: ProductItem[] = [
  // Nhóm 1: Phô mai sữa dừa (M01 - M15)
  { id: 'M01', code: 'MẪU 01', name: 'Ngôi sao', group: 'Phô mai sữa dừa', weight: 120, price: 106000, imageUrl: './assets/products/m01.jpg', inStock: true },
  { id: 'M02', code: 'MẪU 02', name: 'Toast phô mai dừa', group: 'Phô mai sữa dừa', weight: 170, price: 131000, imageUrl: './assets/products/m02.jpg', inStock: true },
  { id: 'M03', code: 'MẪU 03', name: 'Phô mai dừa lớn', group: 'Phô mai sữa dừa', weight: 340, price: 187000, packagingNote: 'Túi nhám', imageUrl: './assets/products/m03.jpg', inStock: true },
  { id: 'M04', code: 'MẪU 04', name: 'Bánh gạo nhỏ', group: 'Phô mai sữa dừa', weight: 110, price: 96000, imageUrl: './assets/products/m04.jpg', inStock: true },
  { id: 'M05', code: 'MẪU 05', name: 'Cuộn cá', group: 'Phô mai sữa dừa', weight: 170, price: 131000, imageUrl: './assets/products/m05.jpg', inStock: true },
  { id: 'M06', code: 'MẪU 06', name: 'Đầu mèo', group: 'Phô mai sữa dừa', weight: 170, price: 131000, imageUrl: './assets/products/m06.jpg', inStock: true },
  { id: 'M07', code: 'MẪU 07', name: 'Swiss roll đôi', group: 'Phô mai sữa dừa', weight: 195, price: 147000, imageUrl: './assets/products/m07.jpg', inStock: true },
  { id: 'M08', code: 'MẪU 08', name: 'Cuộn su kem', group: 'Phô mai sữa dừa', weight: 175, price: 142000, packagingNote: 'Túi thực phẩm', imageUrl: './assets/products/m08.jpg', inStock: true },
  { id: 'M09', code: 'MẪU 09', name: 'Trái tim xếp tầng', group: 'Phô mai sữa dừa', weight: 180, price: 137000, imageUrl: './assets/products/m09.jpg', inStock: true },
  { id: 'M10', code: 'MẪU 10', name: 'Oreo dừa', group: 'Phô mai sữa dừa', weight: 185, price: 142000, imageUrl: './assets/products/m10.jpg', inStock: true },
  { id: 'M11', code: 'MẪU 11', name: 'Bánh chữ cái nhỏ', group: 'Phô mai sữa dừa', weight: 120, price: 121000, imageUrl: './assets/products/m11.jpg', inStock: true },
  { id: 'M12', code: 'MẪU 12', name: 'Bàn chân mèo', group: 'Phô mai sữa dừa', weight: 185, price: 142000, imageUrl: './assets/products/m12.jpg', inStock: true },
  { id: 'M13', code: 'MẪU 13', name: 'Bánh kem dừa', group: 'Phô mai sữa dừa', weight: 175, price: 137000, imageUrl: './assets/products/m13.jpg', inStock: true },
  { id: 'M14', code: 'MẪU 14', name: 'Cuộn kem đôi', group: 'Phô mai sữa dừa', weight: 180, price: 137000, packagingNote: 'Túi nhám', imageUrl: './assets/products/m14.jpg', inStock: true },
  { id: 'M15', code: 'MẪU 15', name: 'Cái muỗng dừa', group: 'Phô mai sữa dừa', weight: 195, price: 147000, imageUrl: './assets/products/m15.jpg', inStock: true },

  // Nhóm 2: Sữa Hokkaido (M16 - M29)
  { id: 'M16', code: 'MẪU 16', name: 'Hộp sữa', group: 'Sữa Hokkaido', weight: 170, price: 137000, imageUrl: './assets/products/m16.jpg', inStock: true },
  { id: 'M17', code: 'MẪU 17', name: 'Phô mai Cheese', group: 'Sữa Hokkaido', weight: 150, price: 126000, imageUrl: './assets/products/m17.jpg', inStock: true },
  { id: 'M18', code: 'MẪU 18', name: 'Toast lớn sữa siêu đậm', group: 'Sữa Hokkaido', weight: 260, price: 172000, imageUrl: './assets/products/m18.jpg', inStock: true },
  { id: 'M19', code: 'MẪU 19', name: 'Pudding Meiji lớn', group: 'Sữa Hokkaido', weight: 200, price: 152000, imageUrl: './assets/products/m19.jpg', inStock: true },
  { id: 'M20', code: 'MẪU 20', name: 'Toast ngôi nhà sữa đặc', group: 'Sữa Hokkaido', weight: 170, price: 131000, imageUrl: './assets/products/m20.jpg', inStock: true },
  { id: 'M21', code: 'MẪU 21', name: 'Cốc cà phê bánh pancake', group: 'Sữa Hokkaido', weight: 175, price: 137000, imageUrl: './assets/products/m21.jpg', inStock: true },
  { id: 'M22', code: 'MẪU 22', name: 'Bánh cake sữa', group: 'Sữa Hokkaido', weight: 240, price: 162000, imageUrl: './assets/products/m22.jpg', inStock: true },
  { id: 'M23', code: 'MẪU 23', name: 'Toast vuông nhỏ', group: 'Sữa Hokkaido', weight: 125, price: 111000, imageUrl: './assets/products/m23.jpg', inStock: true },
  { id: 'M24', code: 'MẪU 24', name: 'Sữa chua khô', group: 'Sữa Hokkaido', weight: 160, price: 126000, imageUrl: './assets/products/m24.jpg', inStock: true },
  { id: 'M25', code: 'MẪU 25', name: 'Sữa tươi thanh trùng', group: 'Sữa Hokkaido', weight: 110, price: 96000, imageUrl: './assets/products/m25.jpg', inStock: true },
  { id: 'M26', code: 'MẪU 26', name: 'Kem sữa', group: 'Sữa Hokkaido', weight: 175, price: 137000, imageUrl: './assets/products/m26.jpg', inStock: true },
  { id: 'M27', code: 'MẪU 27', name: 'Chocolate trắng', group: 'Sữa Hokkaido', weight: 170, price: 131000, imageUrl: './assets/products/m27.jpg', inStock: true },
  { id: 'M28', code: 'MẪU 28', name: 'Bánh gạo xếp tầng', group: 'Sữa Hokkaido', weight: 190, price: 142000, imageUrl: './assets/products/m28.jpg', inStock: true },
  { id: 'M29', code: 'MẪU 29', name: 'Chocolate nhân chảy', group: 'Sữa Hokkaido', weight: 170, price: 131000, imageUrl: './assets/products/m29.jpg', inStock: true },

  // Nhóm 3: Sữa lạnh rượu gạo (M30 - M37)
  { id: 'M30', code: 'MẪU 30', name: 'Miếng sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 215, price: 157000, imageUrl: './assets/products/m30.jpg', inStock: true },
  { id: 'M31', code: 'MẪU 31', name: 'Cuộn ốc quế, bánh bao, Swiss roll', group: 'Sữa lạnh rượu gạo', weight: 190, price: 142000, imageUrl: './assets/products/m31.jpg', inStock: true },
  { id: 'M32', code: 'MẪU 32', name: 'Swiss roll đôi', group: 'Sữa lạnh rượu gạo', weight: 140, price: 121000, imageUrl: './assets/products/m32.jpg', inStock: true },
  { id: 'M33', code: 'MẪU 33', name: 'Pudding nhỏ', group: 'Sữa lạnh rượu gạo', weight: 100, price: 96000, imageUrl: './assets/products/m33.jpg', inStock: true },
  { id: 'M34', code: 'MẪU 34', name: 'Cuộn sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 170, price: 131000, imageUrl: './assets/products/m34.jpg', inStock: true },
  { id: 'M35', code: 'MẪU 35', name: 'Gối xếp tầng', group: 'Sữa lạnh rượu gạo', weight: 100, price: 96000, imageUrl: './assets/products/m35.jpg', inStock: true },
  { id: 'M36', code: 'MẪU 36', name: 'Bàn chân mèo', group: 'Sữa lạnh rượu gạo', weight: 180, price: 137000, imageUrl: './assets/products/m36.jpg', inStock: true },
  { id: 'M37', code: 'MẪU 37', name: 'Phô mai sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 130, price: 111000, imageUrl: './assets/products/m37.jpg', inStock: true },

  // Nhóm 4: Sữa bò (M38 - M48)
  { id: 'M38', code: 'MẪU 38', name: 'Miếng sữa Meiji', group: 'Sữa bò', weight: 100, price: 96000, imageUrl: './assets/products/m38.jpg', inStock: true },
  { id: 'M39', code: 'MẪU 39', name: 'Bánh gạo sữa', group: 'Sữa bò', weight: 185, price: 142000, imageUrl: './assets/products/m39.jpg', inStock: true },
  { id: 'M40', code: 'MẪU 40', name: 'Marshmallow sữa', group: 'Sữa bò', weight: 170, price: 131000, imageUrl: './assets/products/m40.jpg', inStock: true },
  { id: 'M41', code: 'MẪU 41', name: 'Bình sữa', group: 'Sữa bò', weight: 170, price: 131000, imageUrl: './assets/products/m41.jpg', inStock: true },
  { id: 'M42', code: 'MẪU 42', name: 'Bánh bao sữa', group: 'Sữa bò', weight: 175, price: 137000, imageUrl: './assets/products/m42.jpg', inStock: true },
  { id: 'M43', code: 'MẪU 43', name: 'Bánh cuộn hoa sữa', group: 'Sữa bò', weight: 175, price: 131000, imageUrl: './assets/products/m43.jpg', inStock: true },
  { id: 'M44', code: 'MẪU 44', name: 'Kem ốc quế sữa', group: 'Sữa bò', weight: 175, price: 131000, imageUrl: './assets/products/m44.jpg', inStock: true },
  { id: 'M45', code: 'MẪU 45', name: 'Đầu gấu lông xù', group: 'Sữa bò', weight: 180, price: 137000, imageUrl: './assets/products/m45.jpg', inStock: true },
  { id: 'M46', code: 'MẪU 46', name: 'Toast', group: 'Sữa bò', weight: 100, price: 96000, imageUrl: './assets/products/m46.jpg', inStock: true },
  { id: 'M47', code: 'MẪU 47', name: 'Taiyaki', group: 'Sữa bò', weight: 170, price: 131000, imageUrl: './assets/products/m47.jpg', inStock: true },
  { id: 'M48', code: 'MẪU 48', name: 'Nơ', group: 'Sữa bò', weight: 80, price: 91000, imageUrl: './assets/products/m48.jpg', inStock: true },

  // Nhóm 5: Sữa đậm (M49 - M58)
  { id: 'M49', code: 'MẪU 49', name: 'Toast dài sữa mềm mịn', group: 'Sữa đậm', weight: 190, price: 142000, imageUrl: './assets/products/m49.jpg', inStock: true },
  { id: 'M50', code: 'MẪU 50', name: 'Đậu hũ phô mai', group: 'Sữa đậm', weight: 180, price: 137000, imageUrl: './assets/products/m50.jpg', inStock: true },
  { id: 'M51', code: 'MẪU 51', name: 'Chocolate Meiji', group: 'Sữa đậm', weight: 180, price: 137000, imageUrl: './assets/products/m51.jpg', inStock: true },
  { id: 'M52', code: 'MẪU 52', name: 'Bánh xoắn sữa Hokkaido', group: 'Sữa đậm', weight: 180, price: 137000, imageUrl: './assets/products/m52.jpg', inStock: true },
  { id: 'M53', code: 'MẪU 53', name: 'Toast sữa siêu đậm', group: 'Sữa đậm', weight: 185, price: 142000, imageUrl: './assets/products/m53.jpg', inStock: true },
  { id: 'M54', code: 'MẪU 54', name: 'Bánh cracker sữa Hokkaido', group: 'Sữa đậm', weight: 120, price: 111000, imageUrl: './assets/products/m54.jpg', inStock: true },
  { id: 'M55', code: 'MẪU 55', name: 'Bánh quy tròn sữa siêu đậm', group: 'Sữa đậm', weight: 85, price: 91000, imageUrl: './assets/products/m55.jpg', inStock: true },
  { id: 'M56', code: 'MẪU 56', name: 'Ngôi sao Meiji', group: 'Sữa đậm', weight: 195, price: 147000, imageUrl: './assets/products/m56.jpg', inStock: true },
  { id: 'M57', code: 'MẪU 57', name: 'Thanh chocolate trắng sữa', group: 'Sữa đậm', weight: 185, price: 142000, packagingNote: 'Túi nhám', imageUrl: './assets/products/m57.jpg', inStock: true },
  { id: 'M58', code: 'MẪU 58', name: 'Bánh quy chocolate Butter', group: 'Sữa đậm', weight: 200, price: 147000, imageUrl: './assets/products/m58.jpg', inStock: true },
];

export const STOREFRONT_BRAND_PAGES: StorefrontBrandPage[] = [
  ...NEW_BRAND_STOREFRONT_PAGES,
  {
    brandId: 'brand_an_khoai_mon',
    brandName: 'Ăn Khoai Môn',
    sheetTab: 'Ăn Khoai Môn',
    subtitle: '58 mẫu chia 5 nhóm chất · Kem nếp sữa, Bùn kem dưỡng siêu mềm, Kem khô hồi chậm.',
    products: AI_CHI_YU_YUAN_NIE_CATALOG,
  },
];

export const BUILT_IN_BRAND_LIBRARY: SavedBrandCatalog[] = [
  {
    brandId: 'brand_lo_lac_lac',
    brandName: 'Lộ Lạc Lạc',
    sheetTab: 'Lộ Lạc Lạc',
    itemCount: LO_LAC_LAC_CATALOG.length,
    products: LO_LAC_LAC_CATALOG,
    updatedAtMs: 1798243200000,
    isBuiltIn: true,
  },
  {
    brandId: 'brand_0707toyclub',
    brandName: '0707TOYCLUB',
    sheetTab: '0707TOYCLUB',
    itemCount: TOYCLUB_0707_CATALOG.filter((p) => p.inStock !== false).length,
    products: TOYCLUB_0707_CATALOG,
    updatedAtMs: 1798675200000,
    isBuiltIn: true,
  },
  {
    brandId: 'brand_do_bop_cua_ban_q',
    brandName: 'Đồ bóp của bạn Q',
    sheetTab: 'Đồ bóp của bạn Q',
    itemCount: DO_BOP_CUA_BAN_Q_CATALOG.length,
    products: DO_BOP_CUA_BAN_Q_CATALOG,
    updatedAtMs: 1766188800000,
    isBuiltIn: true,
  },
  {
    brandId: 'brand_dodo',
    brandName: 'DODO',
    sheetTab: 'DODO',
    itemCount: DODO_CATALOG.length,
    products: DODO_CATALOG,
    updatedAtMs: 1766188700000,
    isBuiltIn: true,
  },
  {
    brandId: 'brand_an_khoai_mon',
    brandName: 'Ăn Khoai Môn',
    sheetTab: 'Ăn Khoai Môn',
    itemCount: AI_CHI_YU_YUAN_NIE_CATALOG.length,
    products: AI_CHI_YU_YUAN_NIE_CATALOG,
    updatedAtMs: 1766620800000,
    isBuiltIn: true,
  },
];

export const BURI_RULE_DECK: RulePage[] = [
  {
    id: 'r1',
    index: 0,
    tabLabel: 'Trang 1/3',
    pagerLabel: 'Trang 1 / 3',
    title: 'VỀ VIỆC THANH TOÁN VÀ GIÁ ORDER',
    subtitle: '',
    items: [
      {
        sectionTitle: 'VỀ VIỆC THANH TOÁN',
        heading: '1. Chuyển khoản đủ 100%',
        text: 'Hàng order Buri chỉ nhận chuyển khoản đủ, không nhận cọc. Sau khi đóng order thì Buri đã chốt đơn với hãng nên không hỗ trợ huỷ đơn, hoàn tiền. Các cục dàng cân nhắc kĩ trước khi đặt nhé!',
      },
      {
        heading: '2. Đối với người dưới 18 tuổi',
        text: 'Nếu bạn dưới 18 tuổi, hãy trao đổi trước với phụ huynh trước khi đặt hàng và có trách nhiệm với đơn hàng của mình. ==Sau khi hoàn tất đặt hàng theo thoả thuận, Buri xin phép không giải quyết các khiếu nại hoàn tiền hoặc huỷ đơn đến từ phía phụ huynh các bạn.== Nên hãy cân nhắc thật kỹ trước khi đặt hàng nhé!',
      },
      {
        sectionTitle: 'GIÁ ORDER',
        heading: '',
        text: 'Giá order sẽ thay đổi tuỳ theo tỉ giá đổi tiền, hiện tại Buri đang nhận mốc giá ổn định nhất có thể cho mọi người, nhưng nếu tỉ giá tăng lên cao thì Buri cũng phải điều chỉnh lại giá nhận order. Vậy nên, giá giữa các đợt order có thể sẽ khác nhau, không thể cam kết chắc chắn. Nên các cục dàng cần cân nhắc trước khi mua hàng nha.',
        highlightNote:
          'Giá order chưa bao gồm phí cân và các khoản ship khác (phí cân hiện tại là 25.000/kg)',
      },
    ],
  },
  {
    id: 'r2',
    index: 1,
    tabLabel: 'Trang 2/3',
    pagerLabel: 'Trang 2 / 3',
    title: 'THỜI GIAN NHẬN HÀNG & HÌNH THỨC MỞ BÁN CỦA CÁC HÃNG',
    subtitle: '',
    items: [
      {
        sectionTitle: 'HÌNH THỨC MỞ BÁN',
        sectionNote: '(phần này có liên quan đến thời gian nhận hàng)',
        heading: '1. Mở bán có giới hạn:',
        text: '- Giới hạn số lượng: ví dụ hãng thông báo chỉ mở bán 200 cái, hết là hết (không cam kết săn được hình thức này)\n- Giới hạn thời gian: Không giới hạn số lượng sản phẩm nhưng chỉ mở bán trong 5 - 10 phút. Đóng link là không còn order được, cần chờ đợt sau. (Sẽ có hãng không mở thêm đợt sau, còn các hãng có mở thêm thì thường đợt sau sẽ cách vài tháng so với đợt đầu)',
      },
      {
        heading: '2. Mở bán lâu dài',
        text: 'Còn link sản phẩm là còn đặt được, nếu hãng đã gỡ link có nghĩa là không còn mua được nha. Và các hãng bán lâu dài cũng sẽ cần thời gian sản xuất hàng - không phải đặt là có hàng gửi đi liền.',
      },
      {
        sectionTitle: 'THỜI GIAN NHẬN HÀNG ORDER LÀ BAO LÂU?',
        heading: '',
        text: 'Các hãng taba sản xuất hàng theo đơn đặt, không sản xuất sẵn (kể cả hãng bán theo hình thức lâu dài). Vậy nên hàng order ==MẶC ĐỊNH VỀ LÂU== (có thể kéo dài hơn 2 tháng)\nThời gian nhận hàng còn bị ảnh hưởng bởi các yếu tố khác như: kẹt biên, kiểm hoá, thời tiết,... và **Buri không can thiệp vào các yếu tố này** được. Các cục dàng cần cân nhắc kỹ khả năng chờ hàng trước khi đặt nhé.\nTuy nhiên không có nghĩa lúc nào hàng cũng sẽ về lâu, nếu hãng gửi hàng nhanh và vận chuyển thuận lợi thì hàng hoàn toàn có thể về sớm.',
      },
      {
        heading: '',
        text: 'Buri không giải đáp các khiếu nại về thời gian nhận hàng vì đã thông báo đầy đủ các vấn đề về thời gian nhận hàng tại đây',
        isCalloutBox: true,
      },
      {
        heading: 'Khi Buri đóng order',
        text: 'Web đăng kí mua hàng sẽ tự đóng, Buri không nhận thêm đơn. Các cục dàng đợi Buri thông báo nhận đợt sau nhé.',
        isCalloutBox: true,
      },
      {
        heading: '',
        text: 'Buri không nhận order theo yêu cầu',
        isCalloutBox: true,
      },
    ],
  },
  {
    id: 'r3',
    index: 2,
    tabLabel: 'Trang 3/3',
    pagerLabel: 'Trang 3 / 3',
    title: 'Về tình trạng sản phẩm',
    subtitle: '',
    isAppendix: true,
    items: [
      {
        heading: 'Tình trạng taba',
        text: 'Taba là hàng thủ công - mặc định có lỗi (kể cả từ khâu sản xuất): bụi nhẹ, lem màu, cấn nhẹ, hình vẽ không đồng đều,...\nNếu các cục dàng có social của hãng có thể lên xem xác nhận thông tin. Kể cả hãng cũng sẽ thông báo trước là hàng mặc định có lỗi nhỏ trên trang của họ. Cho nên, các cục dàng cần cân nhắc kĩ trước khi đặt hàng **vì Buri không chịu trách nhiệm với lỗi từ nhà sản xuất.**',
      },
      {
        heading: 'Tình trạng bao bì',
        text: 'Khoảng thời gian từ tháng 10 đến tháng 2, thời tiết bên Trung sẽ trở nên lạnh hơn do vào đông và một số nơi còn có tuyết - cho nên bao bì của taba vào mùa này rất dễ bị rách, bục, lủng túi. **Đây là điều Buri không thể kiểm soát**, nên nếu hãng có gửi kèm túi thay thì Buri sẽ gửi đầy đủ cho bạn nhé',
      },
      {
        heading: 'Về chất của taba trong quá trình vận chuyển',
        text: 'Các loại chất thuộc dạng lỏng mềm như: sữa chua, kem siêu mềm, kem lỏng, nước, kem nước,... rất dễ xảy ra tình trạng cấn, nứt nhẹ khi vận chuyển. Nên các cục dàng hãy cân nhắc kĩ trước khi đặt hàng loại chất này.\nVới các chất khác, cho đến nay tình trạng hàng hoá đến tay Buri vẫn rất ổn nhưng không thể cam kết trước là sẽ không xảy ra tình trạng bị cấn, nứt vì điều này còn phụ thuộc vào các khâu vận chuyển.\nNếu có vấn đề xảy ra, Buri chỉ có thể hỗ trợ bạn liên hệ với hãng để xử lí nhưng cách xử lí như thế nào còn phụ thuộc vào hãng, không thể chỉ mình Buri quyết định.',
      },
      {
        heading: '',
        text: 'Nên nếu xảy ra vấn đề mà hãng không đưa ra được phương pháp giải quyết phù hợp thì Buri cũng không thể làm gì hơn. Cục dàng cân nhắc thật kĩ nhé',
        isCalloutBox: true,
      },
    ],
  },
];

export const BURI_APPS_SCRIPT_CODE = `/**
 * BURI TABADI — Google Apps Script v4 (Drive & Sheet của hutiuxaobo@gmail.com)
 * - Tự động lấy & lưu dữ liệu trực tiếp trên Google Drive và Google Sheet thuộc tài khoản hutiuxaobo@gmail.com
 * - Tự động ghi đơn hàng chuẩn 13 cột A..M + cột N nhúng thẳng Hình Bill CK + cột O Link Drive & Đối chiếu
 * - Tự động sao lưu vĩnh viễn toàn bộ Bill + Thông tin khách vào tab riêng "KhoAdmin" + thư mục Drive của hutiuxaobo@gmail.com
 * - Cung cấp dữ liệu ẩn danh (Tên + 3 số cuối SĐT, sản phẩm, ghi chú chất) cho Tab 5 Theo dõi đơn hàng
 */

var SCRIPT_VERSION = 'v4-hutiuxaobo-drive-sheet';
var EXPECTED_OWNER_EMAIL = 'hutiuxaobo@gmail.com';
var DEFAULT_SPREADSHEET_NAME = 'Buri Tabadi - Order';
var TARGET_SHEET_ID = ''; // Tùy chọn: điền ID Google Sheet của hutiuxaobo@gmail.com nếu chạy Script độc lập
var ADMIN_VAULT_KEY = '__ADMIN_VAULT_KEY__';
var BILL_DRIVE_FOLDER_NAME = 'Buri Tabadi - Bill Chuyen Khoan';
var VAULT_DRIVE_FOLDER_NAME = 'Buri Tabadi - Kho Admin';
var BRAND_LIBRARY_DRIVE_FOLDER_NAME = 'Buri Tabadi - Thu Vien Hang';
var VAULT_TAB_NAME = 'KhoAdmin';
var STORE_SETTINGS_PROP_KEY = 'BURI_STORE_SETTINGS_V1';
var STORE_SCHEDULE_PROP_KEY = 'BURI_STORE_SCHEDULE_V1';
var STORE_RULE_DECK_PROP_KEY = 'BURI_STORE_RULE_DECK_V1';

var HEADERS = [
  'Tên khách',
  'Tên sản phẩm',
  'Ghi chú chất',
  'Số lượng',
  'Giá ord',
  'Tổng tiền/khách',
  'Đã CK',
  'Đã đặt hàng',
  'Hãng đã chuyển phát',
  'Đã về kho',
  'Tổng số món/khách',
  'Đã huỷ',
  'Đã hoàn tiền',
  'Hình Bill CK',
  'Link Bill & Đối chiếu',
  'Ghi chú shop'
];

var VAULT_HEADERS = [
  'itemId',
  'category',
  'title',
  'customerName',
  'customerContact',
  'orderCode',
  'amountVnd',
  'txRef',
  'itemsSummary',
  'note',
  'status',
  'imageUrl',
  'billDriveUrl',
  'driveFileId',
  'createdBy',
  'createdAtMs',
  'updatedAtMs'
];

function getRunningOwnerEmail() {
  try {
    return String(Session.getEffectiveUser().getEmail() || '').trim();
  } catch (e) {
    return '';
  }
}

function isExpectedOwnerEmail(email) {
  var actual = String(email || '').trim().toLowerCase();
  var expected = String(EXPECTED_OWNER_EMAIL || '').trim().toLowerCase();
  if (!expected) return true;
  if (!actual) return true;
  return actual === expected;
}

function isFileOwnedByExpectedUser(fileOrFolder) {
  try {
    if (typeof fileOrFolder.isTrashed === 'function' && fileOrFolder.isTrashed()) {
      return false;
    }
    var owner = fileOrFolder.getOwner();
    if (!owner) return false;
    return isExpectedOwnerEmail(owner.getEmail());
  } catch (e) {
    return false;
  }
}

function cacheTargetSheetId(sheetId) {
  try {
    if (sheetId) {
      PropertiesService.getScriptProperties().setProperty('BURI_TARGET_SHEET_ID', String(sheetId));
    }
  } catch (propErr) {
    // Bỏ qua nếu không lưu được ScriptProperties
  }
}

function tryOpenOwnedSpreadsheetById(sheetId, requireExpectedOwner) {
  var id = String(sheetId || '').trim();
  if (!id || id === '__TARGET_SHEET_ID__') return null;
  try {
    var file = DriveApp.getFileById(id);
    if (file.isTrashed()) return null;
    if (requireExpectedOwner && !isFileOwnedByExpectedUser(file)) {
      return null;
    }
    var opened = SpreadsheetApp.openById(id);
    if (opened) {
      opened.getSheets(); // Xác thực có quyền đọc/truy cập thực sự
      return opened;
    }
  } catch (openErr) {
    return null;
  }
  return null;
}

function getTargetSpreadsheet() {
  // 1. Ưu tiên mở đúng Google Sheet đang gắn Apps Script nếu truy cập được, chưa bị xóa và không thuộc mail khác
  var active = null;
  try {
    active = SpreadsheetApp.getActiveSpreadsheet();
  } catch (activeAccessErr) {
    active = null;
  }
  if (active) {
    var activeAllowed = true;
    try {
      active.getSheets();
      var activeFile = DriveApp.getFileById(active.getId());
      if (activeFile.isTrashed()) {
        activeAllowed = false;
      } else {
        var activeOwner = activeFile.getOwner();
        var activeOwnerEmail = activeOwner ? String(activeOwner.getEmail() || '').trim() : '';
        if (activeOwnerEmail && !isExpectedOwnerEmail(activeOwnerEmail)) {
          activeAllowed = false;
        }
      }
    } catch (activeErr) {
      // Nếu anonymous Web App không đọc được metadata chủ sở hữu nhưng active.getSheets() vẫn đọc được thì vẫn dùng active
      try {
        active.getSheets();
      } catch (readErr) {
        activeAllowed = false;
      }
    }
    if (activeAllowed) {
      cacheTargetSheetId(active.getId());
      return active;
    }
  }

  // 2. Nếu có điền TARGET_SHEET_ID hợp lệ và tài khoản đang chạy truy cập được
  var customSs = tryOpenOwnedSpreadsheetById(TARGET_SHEET_ID, false);
  if (customSs) {
    cacheTargetSheetId(customSs.getId());
    return customSs;
  }

  // 3. Mở lại đúng file Google Sheet đã lưu sẵn trong ScriptProperties của hutiuxaobo@gmail.com
  try {
    var savedId = PropertiesService.getScriptProperties().getProperty('BURI_TARGET_SHEET_ID');
    var cachedSs = tryOpenOwnedSpreadsheetById(savedId, true);
    if (cachedSs) return cachedSs;
  } catch (cacheErr) {
    // Tiếp tục tìm trong Drive của hutiuxaobo@gmail.com
  }

  // 4. Tìm file Google Sheet "Buri Tabadi - Order" nằm trong My Drive của hutiuxaobo@gmail.com (bỏ qua thùng rác & file share)
  try {
    var rootFiles = DriveApp.getRootFolder().getFilesByName(DEFAULT_SPREADSHEET_NAME);
    while (rootFiles.hasNext()) {
      var fRoot = rootFiles.next();
      if (fRoot.getMimeType() === MimeType.GOOGLE_SHEETS && isFileOwnedByExpectedUser(fRoot)) {
        var rootSs = tryOpenOwnedSpreadsheetById(fRoot.getId(), true);
        if (rootSs) {
          cacheTargetSheetId(rootSs.getId());
          return rootSs;
        }
      }
    }
  } catch (rootSearchErr) {
    // Chuyển sang bước tìm kiếm tiếp theo
  }

  // 5. Tìm trong toàn bộ Drive chỉ những file do chính tài khoản này sở hữu ("me" in owners) và chưa xóa
  try {
    var safeQueryName = DEFAULT_SPREADSHEET_NAME.replace(/'/g, "\\\\'");
    var ownedFiles = DriveApp.searchFiles(
      "title = '" +
        safeQueryName +
        "' and mimeType = 'application/vnd.google-apps.spreadsheet' and 'me' in owners and trashed = false"
    );
    while (ownedFiles.hasNext()) {
      var fOwned = ownedFiles.next();
      if (isFileOwnedByExpectedUser(fOwned)) {
        var ownedSs = tryOpenOwnedSpreadsheetById(fOwned.getId(), true);
        if (ownedSs) {
          cacheTargetSheetId(ownedSs.getId());
          return ownedSs;
        }
      }
    }
  } catch (ownedSearchErr) {
    // Chuyển sang tạo mới
  }

  // 6. Nếu tài khoản hutiuxaobo@gmail.com chưa có file Sheet nào -> tự tạo mới ngay trong My Drive của hutiuxaobo@gmail.com
  try {
    var createdSs = SpreadsheetApp.create(DEFAULT_SPREADSHEET_NAME);
    cacheTargetSheetId(createdSs.getId());
    return createdSs;
  } catch (createErr) {
    if (active) return active;
    throw createErr;
  }
}

// Chạy hàm này 1 lần trên thanh công cụ Apps Script (nút Run) khi đang đăng nhập mail hutiuxaobo@gmail.com
function capQuyenDriveVaSheet() {
  var runningEmail = getRunningOwnerEmail();
  if (runningEmail && !isExpectedOwnerEmail(runningEmail)) {
    throw new Error(
      'Đang chạy bằng tài khoản ' +
        runningEmail +
        ' (chưa phải ' +
        EXPECTED_OWNER_EMAIL +
        '). Hãy đăng nhập Google bằng mail ' +
        EXPECTED_OWNER_EMAIL +
        ' rồi mở lại Apps Script và bấm Run!'
    );
  }
  var ss = getTargetSpreadsheet();
  getOrCreateDriveFolder(BILL_DRIVE_FOLDER_NAME);
  getOrCreateDriveFolder(VAULT_DRIVE_FOLDER_NAME);
  getOrCreateDriveFolder(BRAND_LIBRARY_DRIVE_FOLDER_NAME);
  getOrCreateVaultTab(ss);
  dinhDangLaiSheet();
  Logger.log(
    'Đã cấp quyền & định dạng chuẩn Sheet thành công (' +
      SCRIPT_VERSION +
      ') cho tài khoản: ' +
      (runningEmail || EXPECTED_OWNER_EMAIL) +
      ' | Google Sheet: ' +
      ss.getName() +
      ' (' +
      ss.getUrl() +
      ')'
  );
}

/**
 * Chạy 1 lần để tự động định dạng toàn bộ các tab đơn hàng hiện có theo mẫu chuẩn Buri Tabadi:
 * - Dòng 1: BURI TABADI - ORDER
 * - Dòng 2: Order: <Tên đợt/hãng>
 * - Dòng 3: Đủ 15 cột chi tiết từ web (cố định 3 dòng đầu)
 * - Giữ nguyên toàn bộ đơn đã có + sửa lỗi #ERROR! ở cột Link Bill
 * - Dòng TỔNG SỐ MÓN ORDER (=SUM) + mục HOÀN TIỀN TỪ HÃNG / NGÂN HÀNG ở bên dưới
 */
function dinhDangLaiSheet() {
  var ss = getTargetSpreadsheet();
  var sheets = ss.getSheets();
  var formattedCount = 0;
  for (var i = 0; i < sheets.length; i++) {
    var sh = sheets[i];
    if (sh.getName() === VAULT_TAB_NAME) continue;
    ensureFormattedOrderTab(sh);
    formattedCount++;
  }
  backfillHistoricalOrdersToVault(ss, true);
  ensureAutoRescueTrigger(ss);
  Logger.log('Đã định dạng chuẩn mẫu Buri Tabadi, bật tự động chống trôi đơn và đồng bộ toàn bộ đơn cũ + ảnh bill cho ' + formattedCount + ' tab đơn hàng.');
}

function ensureAutoRescueTrigger(ss) {
  try {
    var triggers = ScriptApp.getProjectTriggers();
    for (var i = 0; i < triggers.length; i++) {
      if (triggers[i].getHandlerFunction() === 'tuDongDonDonTroi') {
        return true;
      }
    }
    ScriptApp.newTrigger('tuDongDonDonTroi').forSpreadsheet(ss).onChange().create();
    return true;
  } catch (trigErr) {
    return false;
  }
}

function tuDongDonDonTroi() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return;
  try {
    var ss = getTargetSpreadsheet();
    var sheets = ss.getSheets();
    for (var i = 0; i < sheets.length; i++) {
      var sh = sheets[i];
      if (sh.getName() === VAULT_TAB_NAME) continue;
      var headerRow = findOrderHeaderRow(sh);
      var summaryRow = findSummaryRow(sh, headerRow);
      var beforeLastRow = sh.getLastRow();
      if (summaryRow >= 4 && beforeLastRow > summaryRow) {
        var newSum = rescueStrandedOrdersBelowFooter(sh, summaryRow);
        if (newSum !== summaryRow || sh.getLastRow() !== beforeLastRow) {
          styleOrderDataRows(sh, 4, newSum - 4);
          repairBrokenHyperlinkCells(sh, 4, newSum - 1);
          styleSummaryAndRefundSection(sh, newSum);
        }
      }
    }
  } catch (autoErr) {
    // Bỏ qua lỗi tạm thời trong trigger nền
  } finally {
    lock.releaseLock();
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateDriveFolder(folderName) {
  // Chỉ tìm & tạo thư mục trực tiếp trong My Drive của hutiuxaobo@gmail.com (bỏ qua thùng rác & thư mục share từ mail khác)
  var root = DriveApp.getRootFolder();
  var rootFolders = root.getFoldersByName(folderName);
  while (rootFolders.hasNext()) {
    var folder = rootFolders.next();
    if (!folder.isTrashed() && isFileOwnedByExpectedUser(folder)) {
      return folder;
    }
  }
  return root.createFolder(folderName);
}

function isValidVaultKey(providedKey) {
  var expected = String(ADMIN_VAULT_KEY || '').trim();
  var actual = String(providedKey || '').trim();
  if (!expected || expected.indexOf('__') === 0 || expected.length < 16) {
    return false;
  }
  if (actual.length !== expected.length) {
    return false;
  }
  var diff = 0;
  for (var i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ actual.charCodeAt(i);
  }
  return diff === 0;
}

var SUMMARY_ROW_LABEL = 'TỔNG SỐ MÓN ORDER';
var REFUND_SECTION_LABEL = 'HOÀN TIỀN TỪ HÃNG / NGÂN HÀNG';
var ORDER_COL_WIDTHS = [240, 220, 200, 82, 100, 120, 88, 96, 118, 88, 110, 80, 96, 165, 230, 240];

function isSummaryOrFooterRow(colAVal) {
  var s = String(colAVal || '').trim().toUpperCase();
  return s.indexOf('TỔNG SỐ MÓN ORDER') === 0 || s.indexOf('HOÀN TIỀN TỪ HÃNG') === 0;
}

function findOrderHeaderRow(sheet) {
  var maxScan = Math.min(5, Math.max(1, sheet.getLastRow()));
  var vals = sheet.getRange(1, 1, maxScan, 1).getValues();
  for (var r = 0; r < vals.length; r++) {
    var cell = String(vals[r][0] || '').trim().toLowerCase();
    if (cell === 'tên khách') return r + 1;
  }
  return 3;
}

function findSummaryRow(sheet, headerRow) {
  var lastRow = sheet.getLastRow();
  var start = (headerRow || 3) + 1;
  if (lastRow < start) return -1;
  var colA = sheet.getRange(start, 1, lastRow - start + 1, 1).getValues();
  for (var i = 0; i < colA.length; i++) {
    var text = String(colA[i][0] || '').trim().toUpperCase();
    if (text.indexOf('TỔNG SỐ MÓN ORDER') === 0) {
      return start + i;
    }
  }
  return -1;
}

function findRefundSectionRow(sheet, startRow) {
  var lastRow = sheet.getLastRow();
  var start = Math.max(1, startRow || 4);
  if (lastRow < start) return -1;
  var colA = sheet.getRange(start, 1, lastRow - start + 1, 1).getValues();
  for (var i = 0; i < colA.length; i++) {
    var text = String(colA[i][0] || '').trim().toUpperCase();
    if (text.indexOf('HOÀN TIỀN TỪ HÃNG') === 0) {
      return start + i;
    }
  }
  return -1;
}

function setLocaleSafeBillLink(sheet, rowIndex, viewUrl, auditLabel) {
  var cell = sheet.getRange(rowIndex, 15);
  var safeUrl = String(viewUrl || '').replace(/"/g, '').trim();
  var labelText = safeUrl ? 'Xem Bill ' + auditLabel : 'Đã duyệt: ' + auditLabel;
  if (safeUrl && typeof SpreadsheetApp.newRichTextValue === 'function') {
    var rich = SpreadsheetApp.newRichTextValue()
      .setText(labelText)
      .setLinkUrl(safeUrl)
      .build();
    cell.setRichTextValue(rich);
  } else if (safeUrl) {
    cell.setValue(labelText + ' (' + safeUrl + ')');
  } else {
    cell.setValue(labelText);
  }
  cell.setWrap(true).setVerticalAlignment('middle');
}

function repairBrokenHyperlinkCells(sheet, startRow, endRow) {
  if (endRow < startRow) return;
  var range = sheet.getRange(startRow, 15, endRow - startRow + 1, 1);
  var formulas = range.getFormulas();
  for (var i = 0; i < formulas.length; i++) {
    var f = String(formulas[i][0] || '').trim();
    if (!f || f.toUpperCase().indexOf('=HYPERLINK(') !== 0) continue;
    var m = f.match(/=HYPERLINK\\(\\s*"([^"]+)"\\s*[,;]\\s*"([^"]*)"\\s*\\)/i);
    if (m && m[1]) {
      var label = m[2] ? m[2].replace(/^Xem Bill\\s*/i, '') : 'CK';
      setLocaleSafeBillLink(sheet, startRow + i, m[1], label);
    }
  }
}

function styleOrderDataRows(sheet, startRow, numRows) {
  if (numRows <= 0) return;
  var colCount = HEADERS.length;
  var fullRange = sheet.getRange(startRow, 1, numRows, colCount);
  fullRange
    .setFontFamily('Arial')
    .setFontSize(10)
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#F0D5DF', SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange(startRow, 1, numRows, 3).setWrap(true).setHorizontalAlignment('left');
  sheet.getRange(startRow, 4, numRows, 1).setHorizontalAlignment('center');
  sheet.getRange(startRow, 5, numRows, 2).setHorizontalAlignment('right');
  sheet.getRange(startRow, 7, numRows, 7).setHorizontalAlignment('center');
  sheet.getRange(startRow, 14, numRows, 1).setHorizontalAlignment('center');
  sheet.getRange(startRow, 15, numRows, 1).setWrap(true).setHorizontalAlignment('left');
  if (colCount >= 16) {
    sheet.getRange(startRow, 16, numRows, 1).setWrap(true).setHorizontalAlignment('left');
  }
}

function isShopNoteHeaderText(raw) {
  var norm = String(raw || '')
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
  if (!norm) return false;
  return norm.indexOf('ghi chu') !== -1 || norm.indexOf('note') !== -1;
}

function ensureShopNoteHeader(sheet, headerRow) {
  var hRow = headerRow || findOrderHeaderRow(sheet);
  if (sheet.getMaxColumns() < 16) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), 16 - sheet.getMaxColumns());
  }
  var cell = sheet.getRange(hRow, 16);
  var currentText = String(cell.getValue() || '').trim();
  if (!currentText) {
    cell
      .setValue('Ghi chú shop')
      .setBackground('#D43F6B')
      .setFontColor('#FFFFFF')
      .setFontFamily('Arial')
      .setFontSize(10)
      .setFontWeight('bold')
      .setHorizontalAlignment('center')
      .setVerticalAlignment('middle')
      .setWrap(true)
      .setBorder(true, true, true, true, true, true, '#B52B55', SpreadsheetApp.BorderStyle.SOLID);
  }
  if (sheet.getColumnWidth(16) < 240) {
    sheet.setColumnWidth(16, 240);
  }
}

function styleSummaryAndRefundSection(sheet, summaryRow) {
  var colCount = HEADERS.length;
  var sumRange = sheet.getRange(summaryRow, 1, 1, colCount);
  sumRange
    .setBackground('#FFEFF4')
    .setFontColor('#9E1F4E')
    .setFontFamily('Arial')
    .setFontSize(10)
    .setFontWeight('bold')
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, false, false, '#D43F6B', SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange(summaryRow, 1).setValue(SUMMARY_ROW_LABEL).setHorizontalAlignment('left');
  var lastDataRow = Math.max(4, summaryRow - 1);
  sheet
    .getRange(summaryRow, 4)
    .setFormula('=SUM(D4:D' + lastDataRow + ')')
    .setHorizontalAlignment('center');
  sheet.setRowHeight(summaryRow, 30);

  var refundRow = findRefundSectionRow(sheet, summaryRow + 1);
  if (refundRow === -1) {
    refundRow = summaryRow + 2;
    sheet.getRange(refundRow, 1).setValue(REFUND_SECTION_LABEL);
  }
  sheet
    .getRange(refundRow, 1, 1, colCount)
    .setBackground('#FFF0F5')
    .setFontColor('#9E1F4E')
    .setFontFamily('Arial')
    .setFontSize(10)
    .setFontWeight('bold')
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, false, false, '#F5CBD8', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(refundRow, 28);
}

function rescueStrandedOrdersBelowFooter(sheet, summaryRow) {
  var lastRow = sheet.getLastRow();
  if (summaryRow < 4 || lastRow <= summaryRow) return summaryRow;
  var colCount = HEADERS.length;
  var scanCount = lastRow - summaryRow;
  var values = sheet.getRange(summaryRow + 1, 1, scanCount, colCount).getValues();
  var formulasO = sheet.getRange(summaryRow + 1, 15, scanCount, 1).getFormulas();
  var strandedRows = [];
  var insideStrandedOrder = false;

  for (var i = 0; i < values.length; i++) {
    var rowNum = summaryRow + 1 + i;
    var row = values[i];
    var colA = String(row[0] || '').trim();
    var colB = String(row[1] || '').trim();
    var colD = Number(row[3]) || 0;
    var colE = String(row[4] || '').trim();
    var colG = row[6];
    var colO = String(row[14] || '').trim();
    var formulaO = String(formulasO[i][0] || '').trim().toUpperCase();

    if (isSummaryOrFooterRow(colA)) {
      insideStrandedOrder = false;
      continue;
    }

    var isPrimaryWebOrder =
      /\\[BT\\d{4}-[A-Z0-9]{4,12}\\]/i.test(colA) ||
      colO.indexOf('Xem Bill') === 0 ||
      colO.indexOf('Đã duyệt:') === 0 ||
      formulaO.indexOf('=HYPERLINK(') === 0 ||
      (colG === true && colB !== '' && (colD > 0 || colE !== ''));

    if (isPrimaryWebOrder) {
      strandedRows.push(rowNum);
      insideStrandedOrder = true;
      continue;
    }

    if (insideStrandedOrder && colA === '' && colB !== '' && colG === true) {
      strandedRows.push(rowNum);
      continue;
    }

    insideStrandedOrder = false;
  }

  if (!strandedRows.length) return summaryRow;

  var insertRow = findNextOrderInsertRow(sheet, summaryRow);
  var neededEnd = insertRow + strandedRows.length - 1;
  if (neededEnd >= summaryRow) {
    var extraRows = neededEnd - summaryRow + 5;
    sheet.insertRowsBefore(summaryRow, extraRows);
    sheet.getRange(summaryRow, 7, extraRows, 4).insertCheckboxes();
    sheet.getRange(summaryRow, 12, extraRows, 2).insertCheckboxes();
    summaryRow += extraRows;
    for (var s = 0; s < strandedRows.length; s++) {
      strandedRows[s] += extraRows;
    }
  }

  for (var k = 0; k < strandedRows.length; k++) {
    var srcRow = strandedRows[k];
    var destRow = insertRow + k;
    sheet.getRange(srcRow, 1, 1, colCount).copyTo(sheet.getRange(destRow, 1, 1, colCount));
    var srcHeight = sheet.getRowHeight(srcRow);
    if (srcHeight > 25) {
      sheet.setRowHeight(destRow, srcHeight);
    }
  }

  for (var d = strandedRows.length - 1; d >= 0; d--) {
    sheet.deleteRow(strandedRows[d]);
  }

  return summaryRow;
}

function unmergeIntersectingRanges(range) {
  if (!range) return;
  if (typeof range.getMergedRanges === 'function') {
    var mergedRanges = range.getMergedRanges();
    for (var i = 0; i < mergedRanges.length; i++) {
      mergedRanges[i].breakApart();
    }
    return;
  }
  try {
    range.breakApart();
  } catch (e) {}
}

function ensureFormattedOrderTab(sheet) {
  var colCount = HEADERS.length;
  var tabName = sheet.getName();
  var lastRow = sheet.getLastRow();

  // Nếu là tab thủ công 12 cột sẵn có theo mẫu cũ (cột F là "Đã CK"), giữ nguyên cấu trúc 12 cột để không xáo trộn dữ liệu cũ
  if (lastRow >= 3) {
    var existingRow3F = String(sheet.getRange(3, 6).getValue() || '').trim().toLowerCase();
    if (existingRow3F === 'đã ck') {
      var existingSum = findSummaryRow(sheet, 3);
      return existingSum !== -1 ? existingSum : lastRow + 1;
    }
  }

  if (sheet.getMaxColumns() < colCount) {
    sheet.insertColumnsAfter(sheet.getMaxColumns(), colCount - sheet.getMaxColumns());
  }

  if (lastRow === 0) {
    sheet.getRange(1, 1).setValue('BURI TABADI - ORDER');
    sheet.getRange(2, 1).setValue('Order: ' + tabName);
    sheet.getRange(3, 1, 1, colCount).setValues([HEADERS]);
  } else {
    var row1A = String(sheet.getRange(1, 1).getValue() || '').trim().toLowerCase();
    if (row1A === 'tên khách') {
      // Nâng cấp tab cũ (tiêu đề đang ở dòng 1) sang mẫu chuẩn giống file 2 (tiêu đề ở dòng 3) mà không mất dữ liệu
      sheet.insertRowsBefore(1, 2);
      sheet.getRange(1, 1).setValue('BURI TABADI - ORDER');
      sheet.getRange(2, 1).setValue('Order: ' + tabName);
    } else if (row1A.indexOf('buri tabadi') !== 0) {
      sheet.getRange(1, 1).setValue('BURI TABADI - ORDER');
      if (!String(sheet.getRange(2, 1).getValue() || '').trim()) {
        sheet.getRange(2, 1).setValue('Order: ' + tabName);
      }
    }
    sheet.getRange(3, 1, 1, colCount).setValues([HEADERS]);
  }

  // Định dạng Dòng 1: BURI TABADI - ORDER
  var row1Range = sheet.getRange(1, 1, 1, colCount);
  unmergeIntersectingRanges(row1Range);
  row1Range
    .merge()
    .setValue('BURI TABADI - ORDER')
    .setBackground('#F8CFD9')
    .setFontColor('#9E1F4E')
    .setFontFamily('Arial')
    .setFontSize(14)
    .setFontWeight('bold')
    .setHorizontalAlignment('left')
    .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 36);

  // Định dạng Dòng 2: Order: <Tên đợt/hãng>
  var row2Range = sheet.getRange(2, 1, 1, colCount);
  unmergeIntersectingRanges(row2Range);
  row2Range
    .merge()
    .setValue('Order: ' + tabName)
    .setBackground('#FFF0F5')
    .setFontColor('#C82E61')
    .setFontFamily('Arial')
    .setFontSize(11)
    .setFontWeight('bold')
    .setHorizontalAlignment('left')
    .setVerticalAlignment('middle');
  sheet.setRowHeight(2, 26);

  // Định dạng Dòng 3: Tiêu đề 15 cột (giữ đủ chi tiết từ web)
  sheet
    .getRange(3, 1, 1, colCount)
    .setBackground('#D43F6B')
    .setFontColor('#FFFFFF')
    .setFontFamily('Arial')
    .setFontSize(10)
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setWrap(true)
    .setBorder(true, true, true, true, true, true, '#B52B55', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(3, 34);
  sheet.setFrozenRows(3);

  for (var c = 0; c < ORDER_COL_WIDTHS.length; c++) {
    if (sheet.getColumnWidth(c + 1) < ORDER_COL_WIDTHS[c]) {
      sheet.setColumnWidth(c + 1, ORDER_COL_WIDTHS[c]);
    }
  }

  // Kiểm tra dòng TỔNG SỐ MÓN ORDER; nếu chưa có thì tạo sẵn khoảng trống mẫu + checkbox như file 2
  var summaryRow = findSummaryRow(sheet, 3);
  if (summaryRow === -1) {
    var existingEnd = Math.max(3, sheet.getLastRow());
    var templateEnd = Math.max(existingEnd + 15, 28);
    if (templateEnd > existingEnd) {
      var blankCount = templateEnd - existingEnd;
      sheet.getRange(existingEnd + 1, 7, blankCount, 4).insertCheckboxes();
      sheet.getRange(existingEnd + 1, 12, blankCount, 2).insertCheckboxes();
    }
    summaryRow = templateEnd + 1;
  }

  summaryRow = rescueStrandedOrdersBelowFooter(sheet, summaryRow);

  if (summaryRow > 4) {
    styleOrderDataRows(sheet, 4, summaryRow - 4);
    repairBrokenHyperlinkCells(sheet, 4, summaryRow - 1);
  }
  styleSummaryAndRefundSection(sheet, summaryRow);
  return summaryRow;
}

function findNextOrderInsertRow(sheet, summaryRow) {
  if (summaryRow <= 4) return 4;
  var count = summaryRow - 4;
  var vals = sheet.getRange(4, 1, count, 2).getValues();
  var lastUsedOffset = -1;
  for (var i = 0; i < vals.length; i++) {
    if (String(vals[i][0] || '').trim() || String(vals[i][1] || '').trim()) {
      lastUsedOffset = i;
    }
  }
  return 4 + lastUsedOffset + 1;
}

function getOrCreateTab(ss, tabName) {
  var name = String(tabName || 'ORDER').trim();
  if (name === VAULT_TAB_NAME) name = 'ORDER';
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
  }
  ensureFormattedOrderTab(sheet);
  return sheet;
}

function getOrCreateVaultTab(ss) {
  var sheet = ss.getSheetByName(VAULT_TAB_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(VAULT_TAB_NAME);
    sheet.appendRow(VAULT_HEADERS);
    sheet.getRange(1, 1, 1, VAULT_HEADERS.length).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function isDuplicateOrderCode(sheet, orderCode) {
  var code = String(orderCode || '').trim().toUpperCase();
  if (!code) return false;
  var headerRow = findOrderHeaderRow(sheet);
  var summaryRow = findSummaryRow(sheet, headerRow);
  var startRow = headerRow + 1;
  var endRow = summaryRow > startRow ? summaryRow - 1 : sheet.getLastRow();
  if (endRow < startRow) return false;
  var numRows = endRow - startRow + 1;
  var colA = sheet.getRange(startRow, 1, numRows, 1).getValues();
  var colO = sheet.getRange(startRow, 15, numRows, 1).getValues();
  for (var i = 0; i < numRows; i++) {
    var aText = String(colA[i][0] || '').toUpperCase();
    var oText = String(colO[i][0] || '').toUpperCase();
    if (aText.indexOf(code) !== -1 || oText.indexOf(code) !== -1) {
      return true;
    }
  }
  return false;
}

function formatVndBasic(amount) {
  var num = Math.round(Number(amount) || 0);
  return num.toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.') + 'đ';
}

function extractDriveFileIdFromUrl(url) {
  var raw = String(url || '').trim();
  if (!raw) return '';
  var m = raw.match(/\\/d\\/([a-zA-Z0-9_-]{10,120})/) || raw.match(/[?&]id=([a-zA-Z0-9_-]{10,120})/);
  return m && m[1] ? m[1] : '';
}

function saveImageToDriveFolder(base64Data, mimeType, filePrefix, label, folderName, allowLinkView) {
  if (!base64Data) return null;
  var folder = getOrCreateDriveFolder(folderName);
  var safeMime = String(mimeType || 'image/jpeg').toLowerCase();
  var ext = safeMime === 'image/png' ? 'png' : safeMime === 'image/webp' ? 'webp' : 'jpg';
  var safePrefix = String(filePrefix || 'ITEM').replace(/[^A-Za-z0-9_-]/g, '') || 'ITEM';
  var safeLabel = String(label || '')
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  var fileName = safePrefix + (safeLabel ? '_' + safeLabel : '') + '.' + ext;

  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, safeMime, fileName);
  var file = folder.createFile(blob);
  if (allowLinkView) {
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      // Tài khoản khóa chia sẻ công khai — Admin vẫn xem trực tiếp qua proxy máy chủ
    }
  }
  var fileId = file.getId();
  return {
    fileId: fileId,
    viewUrl: 'https://drive.google.com/file/d/' + fileId + '/view',
    thumbUrl: 'https://drive.google.com/thumbnail?sz=w800&id=' + fileId
  };
}

function saveBillImageToDrive(base64Data, mimeType, orderCode, customerName) {
  return saveImageToDriveFolder(
    base64Data,
    mimeType,
    orderCode || 'ORDER',
    customerName || '',
    BILL_DRIVE_FOLDER_NAME,
    true
  );
}

function insertBillCellImage(sheet, rowIndex, thumbBase64, fullBase64, mimeType, savedBill, codeLabel, auditLabel) {
  var cell = sheet.getRange(rowIndex, 14);
  var inserted = false;

  var inlineData = thumbBase64 || (fullBase64 && fullBase64.length <= 220000 ? fullBase64 : '');
  if (inlineData && typeof SpreadsheetApp.newCellImage === 'function') {
    try {
      var inlineMime = thumbBase64 ? 'image/jpeg' : String(mimeType || 'image/jpeg').toLowerCase();
      var cellImg = SpreadsheetApp.newCellImage()
        .setSourceUrl('data:' + inlineMime + ';base64,' + inlineData)
        .setAltTextTitle('Bill ' + codeLabel)
        .setAltTextDescription(auditLabel)
        .build();
      cell.setValue(cellImg);
      inserted = true;
    } catch (inlineErr) {
      inserted = false;
    }
  }

  if (!inserted && savedBill && savedBill.thumbUrl && typeof SpreadsheetApp.newCellImage === 'function') {
    try {
      var driveImg = SpreadsheetApp.newCellImage()
        .setSourceUrl(savedBill.thumbUrl)
        .setAltTextTitle('Bill ' + codeLabel)
        .setAltTextDescription(auditLabel)
        .build();
      cell.setValue(driveImg);
      inserted = true;
    } catch (driveImgErr) {
      inserted = false;
    }
  }

  if (!inserted && savedBill && savedBill.thumbUrl) {
    var safeUrl = savedBill.thumbUrl.replace(/"/g, '');
    cell.setFormula('=IMAGE("' + safeUrl + '")');
    inserted = true;
  }

  if (inserted) {
    sheet.setRowHeight(rowIndex, 120);
    if (sheet.getColumnWidth(14) < 160) {
      sheet.setColumnWidth(14, 160);
    }
  }
  return inserted;
}

function rowToVaultObject(r) {
  var driveFileId = String(r[13] || '').trim();
  return {
    itemId: String(r[0] || '').trim(),
    category: String(r[1] || 'admin_note').trim() || 'admin_note',
    title: String(r[2] || '').trim(),
    customerName: String(r[3] || '').trim(),
    customerContact: String(r[4] || '').trim(),
    orderCode: String(r[5] || '').trim(),
    amountVnd: Math.max(0, Math.round(Number(r[6]) || 0)),
    txRef: String(r[7] || '').trim(),
    itemsSummary: String(r[8] || '').trim(),
    note: String(r[9] || '').trim(),
    status: String(r[10] || 'verified').trim() || 'verified',
    imageUrl: String(r[11] || '').trim(),
    billDriveUrl: String(r[12] || '').trim(),
    hasServerImage: Boolean(driveFileId),
    createdBy: String(r[14] || 'admin').trim() || 'admin',
    createdAtMs: Number(r[15]) || 0,
    updatedAtMs: Number(r[16]) || Number(r[15]) || 0
  };
}

function vaultObjectToRow(item, driveFileId) {
  return [
    String(item.itemId || '').trim(),
    String(item.category || 'admin_note').trim(),
    String(item.title || '').trim(),
    String(item.customerName || '').trim(),
    String(item.customerContact || '').trim(),
    String(item.orderCode || '').trim(),
    Math.max(0, Math.round(Number(item.amountVnd) || 0)),
    String(item.txRef || '').trim(),
    String(item.itemsSummary || '').trim(),
    String(item.note || '').trim(),
    String(item.status || 'verified').trim(),
    String(item.imageUrl || '').trim(),
    String(item.billDriveUrl || '').trim(),
    String(driveFileId || '').trim(),
    String(item.createdBy || 'admin').trim(),
    Number(item.createdAtMs) || Date.now(),
    Number(item.updatedAtMs) || Date.now()
  ];
}

function readAllVaultRows(ss) {
  var sheet = getOrCreateVaultTab(ss);
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, VAULT_HEADERS.length).getValues();
  var items = [];
  for (var i = 0; i < values.length; i++) {
    var obj = rowToVaultObject(values[i]);
    if (obj.itemId && obj.title) {
      items.push(obj);
    }
  }
  items.sort(function (a, b) {
    return (b.updatedAtMs || 0) - (a.updatedAtMs || 0);
  });
  return items.slice(0, 300);
}

function buildBillDriveIndex() {
  var byOrderCode = {};
  var byFileId = {};
  var allOrderFiles = [];
  try {
    var folder = getOrCreateDriveFolder(BILL_DRIVE_FOLDER_NAME);
    var files = folder.getFiles();
    while (files.hasNext()) {
      var f = files.next();
      if (f.isTrashed()) continue;
      var fid = f.getId();
      var fname = String(f.getName() || '');
      var entry = {
        fileId: fid,
        name: fname,
        viewUrl: 'https://drive.google.com/file/d/' + fid + '/view',
        thumbUrl: 'https://drive.google.com/thumbnail?sz=w800&id=' + fid,
        createdAtMs: typeof f.getDateCreated === 'function' ? f.getDateCreated().getTime() : Date.now()
      };
      byFileId[fid] = entry;
      var m = fname.match(/BT\\d{4}-[A-Z0-9]{4,12}/i);
      if (m && m[0]) {
        var code = m[0].toUpperCase();
        if (!byOrderCode[code]) byOrderCode[code] = entry;
        entry.orderCode = code;
        allOrderFiles.push(entry);
      }
    }
  } catch (driveIdxErr) {
    // Bỏ qua nếu chưa cấp quyền Drive
  }
  return { byOrderCode: byOrderCode, byFileId: byFileId, allOrderFiles: allOrderFiles };
}

function ensureDriveFileLinkView(fileId) {
  if (!fileId) return;
  try {
    DriveApp.getFileById(fileId).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // Bỏ qua nếu tài khoản giới hạn chia sẻ công khai
  }
}

function backfillHistoricalOrdersToVault(ss, repairSheetCells) {
  var vaultSheet = getOrCreateVaultTab(ss);
  var vaultLastRow = vaultSheet.getLastRow();
  var vaultRaw = vaultLastRow >= 2 ? vaultSheet.getRange(2, 1, vaultLastRow - 1, VAULT_HEADERS.length).getValues() : [];
  var existingRowByCode = {};
  var existingRowById = {};
  var existingFileIds = {};

  for (var e = 0; e < vaultRaw.length; e++) {
    var vRowNum = e + 2;
    var vItemId = String(vaultRaw[e][0] || '').trim();
    var vCode = String(vaultRaw[e][5] || '').trim().toUpperCase();
    var vImgUrl = String(vaultRaw[e][11] || '').trim();
    var vBillUrl = String(vaultRaw[e][12] || '').trim();
    var vFileId = String(vaultRaw[e][13] || '').trim() || extractDriveFileIdFromUrl(vBillUrl || vImgUrl);
    var rec = {
      rowNum: vRowNum,
      itemId: vItemId,
      orderCode: vCode,
      imageUrl: vImgUrl,
      billDriveUrl: vBillUrl,
      driveFileId: vFileId
    };
    if (vItemId) existingRowById[vItemId] = rec;
    if (vCode) existingRowByCode[vCode] = rec;
    if (vFileId) existingFileIds[vFileId] = true;
  }

  var driveIndex = buildBillDriveIndex();
  var allSheets = ss.getSheets();
  var appendedRows = [];
  var baseTime = Date.now() - 60000;

  for (var s = 0; s < allSheets.length; s++) {
    var tab = allSheets[s];
    if (tab.getName() === VAULT_TAB_NAME) continue;
    var headerRow = findOrderHeaderRow(tab);
    var dataStartRow = headerRow + 1;
    var lastRow = tab.getLastRow();
    if (lastRow < dataStartRow) continue;
    var maxCol = Math.min(15, Math.max(6, tab.getLastColumn()));
    var rowCount = lastRow - dataStartRow + 1;
    var vals = tab.getRange(dataStartRow, 1, rowCount, maxCol).getValues();
    var formulasN = maxCol >= 14 ? tab.getRange(dataStartRow, 14, rowCount, 1).getFormulas() : [];
    var formulasO = maxCol >= 15 ? tab.getRange(dataStartRow, 15, rowCount, 1).getFormulas() : [];
    var richTextsO = maxCol >= 15 ? tab.getRange(dataStartRow, 15, rowCount, 1).getRichTextValues() : [];

    var i = 0;
    while (i < vals.length) {
      var colA = String(vals[i][0] || '').trim();
      if (isSummaryOrFooterRow(colA)) {
        i++;
        continue;
      }
      var colB = String(vals[i][1] || '').trim();
      if (!colA || !colB) {
        i++;
        continue;
      }

      // Gom tất cả các dòng sản phẩm thuộc cùng 1 đơn khách
      var itemsList = [];
      var startIdx = i;
      var sheetRowNum = startIdx + dataStartRow;
      var amountRaw = String(vals[i][5] || '').replace(/[^\\d]/g, '');
      var amountVnd = Number(amountRaw) || 0;
      var colNVal = maxCol >= 14 ? vals[i][13] : '';
      var colNFormula = maxCol >= 14 && formulasN[i] ? String(formulasN[i][0] || '').trim() : '';
      var colOVal = maxCol >= 15 ? String(vals[i][14] || '').trim() : '';
      var colOFormula = maxCol >= 15 && formulasO[i] ? String(formulasO[i][0] || '').trim() : '';
      var colORichUrl =
        maxCol >= 15 && richTextsO[i] && richTextsO[i][0] && typeof richTextsO[i][0].getLinkUrl === 'function'
          ? String(richTextsO[i][0].getLinkUrl() || '').trim()
          : '';

      while (i < vals.length) {
        var rowACheck = String(vals[i][0] || '').trim();
        if (isSummaryOrFooterRow(rowACheck)) break;
        if (i > startIdx && rowACheck) break;
        var pName = String(vals[i][1] || '').trim();
        var pTex = String(vals[i][2] || '').trim();
        var pQty = Number(vals[i][3]) || 1;
        var pPrice = String(vals[i][4] || '').trim();
        if (pName) {
          itemsList.push('• ' + pName + (pTex ? ' (' + pTex + ')' : '') + ' × ' + pQty + (pPrice ? ' — ' + pPrice : ''));
        }
        i++;
      }

      var codeMatch = (colA + ' ' + colOVal + ' ' + colOFormula).match(/BT\\d{4}-[A-Z0-9]{4,12}/i);
      var orderCode = codeMatch ? codeMatch[0].toUpperCase() : '';
      var fallbackId = 'sheet_' + tab.getSheetId() + '_r' + sheetRowNum;
      var itemId = orderCode ? 'ord_' + orderCode.replace(/[^A-Za-z0-9_-]/g, '') : fallbackId;

      // Tìm ảnh bill cũ từ mọi nguồn: RichText cột O -> Formula cột O -> Text cột O -> Formula cột N -> Thư mục Drive BuriTabadi_BillChuyenKhoan
      var formulaOMatch = colOFormula.match(/https:\\/\\/drive\\.google\\.com\\/[^"\\s)]+/i);
      var valOMatch = colOVal.match(/https:\\/\\/drive\\.google\\.com\\/[^"\\s)]+/i);
      var formulaNMatch = colNFormula.match(/https:\\/\\/drive\\.google\\.com\\/[^"\\s)]+/i);
      var driveEntry = orderCode && driveIndex.byOrderCode[orderCode] ? driveIndex.byOrderCode[orderCode] : null;
      var rawDriveUrl =
        colORichUrl ||
        (formulaOMatch ? formulaOMatch[0] : '') ||
        (valOMatch ? valOMatch[0] : '') ||
        (formulaNMatch ? formulaNMatch[0] : '') ||
        (driveEntry ? driveEntry.viewUrl : '');
      var driveFileId = extractDriveFileIdFromUrl(rawDriveUrl) || (driveEntry ? driveEntry.fileId : '');
      var driveUrl = driveFileId ? 'https://drive.google.com/file/d/' + driveFileId + '/view' : rawDriveUrl;
      var thumbUrl = driveFileId ? 'https://drive.google.com/thumbnail?sz=w800&id=' + driveFileId : '';

      var existingRec = (orderCode && existingRowByCode[orderCode]) || existingRowById[itemId] || existingRowById[fallbackId];
      if (!driveFileId && existingRec && existingRec.driveFileId) {
        driveFileId = existingRec.driveFileId;
        driveUrl = existingRec.billDriveUrl || ('https://drive.google.com/file/d/' + driveFileId + '/view');
        thumbUrl = existingRec.imageUrl || ('https://drive.google.com/thumbnail?sz=w800&id=' + driveFileId);
      }

      // Khôi phục ảnh bill ở cột N & link ở cột O ngay trên tab đơn hàng (nếu bị thiếu hoặc lỗi #ERROR!)
      if (repairSheetCells && driveFileId && maxCol >= 15) {
        ensureDriveFileLinkView(driveFileId);
        var auditShort = orderCode || String(vals[startIdx][5] || 'CK');
        if (!colORichUrl || colOVal === '#ERROR!' || colOFormula.toUpperCase().indexOf('=HYPERLINK(') === 0) {
          setLocaleSafeBillLink(tab, sheetRowNum, driveUrl, auditShort);
        }
        var hasColNImage =
          (colNFormula && colNFormula.toUpperCase().indexOf('=IMAGE(') === 0) ||
          (colNVal && typeof colNVal === 'object');
        if (!hasColNImage) {
          insertBillCellImage(
            tab,
            sheetRowNum,
            '',
            '',
            'image/jpeg',
            { fileId: driveFileId, viewUrl: driveUrl, thumbUrl: thumbUrl },
            auditShort,
            'Bill ' + auditShort
          );
        }
      }

      if (existingRec) {
        // Nếu đơn cũ đã nằm trong KhoAdmin nhưng trước đó bị thiếu ảnh/link Drive -> tự động vá lại ngay!
        if (driveFileId && (!existingRec.driveFileId || !existingRec.imageUrl || !existingRec.billDriveUrl)) {
          vaultSheet.getRange(existingRec.rowNum, 12, 1, 3).setValues([[thumbUrl, driveUrl, driveFileId]]);
          existingRec.driveFileId = driveFileId;
          existingRec.imageUrl = thumbUrl;
          existingRec.billDriveUrl = driveUrl;
          existingFileIds[driveFileId] = true;
        }
        continue;
      }

      var nameClean = colA.replace(/\\[.*?\\]/g, '').trim();
      var phoneMatch = nameClean.match(/\\(([^)]+)\\)/);
      var customerContact = phoneMatch ? phoneMatch[1].trim() : '';
      var customerName = nameClean.replace(/\\([^)]*\\)/g, '').trim() || colA;

      var createdRec = {
        rowNum: -1,
        itemId: itemId,
        orderCode: orderCode,
        imageUrl: thumbUrl,
        billDriveUrl: driveUrl,
        driveFileId: driveFileId
      };
      existingRowById[itemId] = createdRec;
      if (orderCode) existingRowByCode[orderCode] = createdRec;
      if (driveFileId) existingFileIds[driveFileId] = true;

      var ts = driveEntry && driveEntry.createdAtMs ? driveEntry.createdAtMs : baseTime + startIdx * 1000;
      appendedRows.push(
        vaultObjectToRow(
          {
            itemId: itemId,
            category: 'order_bill',
            title: 'Đơn ' + (orderCode || ('#' + sheetRowNum)) + ' — ' + customerName,
            customerName: customerName,
            customerContact: customerContact,
            orderCode: orderCode,
            amountVnd: amountVnd,
            txRef: '',
            itemsSummary: itemsList.join('\\n').slice(0, 1500),
            note: 'Tự đồng bộ từ tab "' + tab.getName() + '"',
            status: 'verified',
            imageUrl: thumbUrl,
            billDriveUrl: driveUrl,
            createdBy: 'sheet_sync',
            createdAtMs: ts,
            updatedAtMs: ts
          },
          driveFileId
        )
      );
    }
  }

  // Vá thêm các dòng KhoAdmin cũ bị mất mã file Drive bằng cách tra trực tiếp theo orderCode trong thư mục BuriTabadi_BillChuyenKhoan
  for (var v = 0; v < vaultRaw.length; v++) {
    var existingCode = String(vaultRaw[v][5] || '').trim().toUpperCase();
    var existingFid = String(vaultRaw[v][13] || '').trim();
    if (!existingFid && existingCode && driveIndex.byOrderCode[existingCode]) {
      var foundDrive = driveIndex.byOrderCode[existingCode];
      vaultSheet.getRange(v + 2, 12, 1, 3).setValues([[foundDrive.thumbUrl, foundDrive.viewUrl, foundDrive.fileId]]);
      existingFileIds[foundDrive.fileId] = true;
    }
  }

  // Đồng bộ cả các ảnh bill cũ nằm sẵn trong thư mục Drive BuriTabadi_BillChuyenKhoan nếu chưa có trong KhoAdmin
  for (var df = 0; df < driveIndex.allOrderFiles.length; df++) {
    var dFile = driveIndex.allOrderFiles[df];
    if (!dFile.orderCode) continue;
    if (existingRowByCode[dFile.orderCode] || existingFileIds[dFile.fileId]) continue;
    var dItemId = 'ord_' + dFile.orderCode.replace(/[^A-Za-z0-9_-]/g, '');
    if (existingRowById[dItemId]) continue;
    var parsedCust = dFile.name
      .replace(/\\.[^.]+$/, '')
      .replace(/^BT\\d{4}-[A-Z0-9]{4,12}[_-]?/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    var custDisplay = parsedCust || 'Khách đặt đơn';
    existingRowByCode[dFile.orderCode] = { rowNum: -1, itemId: dItemId, orderCode: dFile.orderCode, driveFileId: dFile.fileId };
    existingRowById[dItemId] = existingRowByCode[dFile.orderCode];
    existingFileIds[dFile.fileId] = true;
    appendedRows.push(
      vaultObjectToRow(
        {
          itemId: dItemId,
          category: 'order_bill',
          title: 'Đơn ' + dFile.orderCode + ' — ' + custDisplay,
          customerName: custDisplay,
          customerContact: '',
          orderCode: dFile.orderCode,
          amountVnd: 0,
          txRef: '',
          itemsSummary: '',
          note: 'Tự khôi phục ảnh bill cũ từ thư mục Drive ' + BILL_DRIVE_FOLDER_NAME,
          status: 'verified',
          imageUrl: dFile.thumbUrl,
          billDriveUrl: dFile.viewUrl,
          createdBy: 'drive_sync',
          createdAtMs: dFile.createdAtMs || baseTime,
          updatedAtMs: dFile.createdAtMs || baseTime
        },
        dFile.fileId
      )
    );
  }

  if (appendedRows.length > 0) {
    vaultSheet
      .getRange(vaultSheet.getLastRow() + 1, 1, appendedRows.length, VAULT_HEADERS.length)
      .setValues(appendedRows);
  }
}

function appendVerifiedOrderToVault(ss, data, rows, savedBill) {
  try {
    var vaultSheet = getOrCreateVaultTab(ss);
    var orderCode = String(data.order_code || '').trim().toUpperCase();
    var itemId = orderCode
      ? 'ord_' + orderCode.replace(/[^A-Za-z0-9_-]/g, '')
      : 'ord_' + Date.now().toString(36);

    var existing = readAllVaultRows(ss);
    for (var i = 0; i < existing.length; i++) {
      if (
        existing[i].itemId === itemId ||
        (orderCode && existing[i].orderCode.toUpperCase() === orderCode)
      ) {
        return;
      }
    }

    var summaryLines = [];
    for (var r = 0; r < rows.length; r++) {
      var row = Array.isArray(rows[r]) ? rows[r] : [];
      var prod = String(row[1] || '').trim();
      var tex = String(row[2] || '').trim();
      var qty = Number(row[3]) || 1;
      var price = String(row[4] || '').trim();
      if (prod) {
        summaryLines.push('• ' + prod + (tex ? ' (' + tex + ')' : '') + ' × ' + qty + (price ? ' — ' + price : ''));
      }
    }

    var customerName = String(data.customer_name || '').trim() || 'Khách đặt đơn';
    var now = Date.now();
    var newRow = vaultObjectToRow(
      {
        itemId: itemId,
        category: 'order_bill',
        title: 'Đơn ' + (orderCode || 'mới') + ' — ' + customerName,
        customerName: customerName,
        customerContact: String(data.customer_contact || '').trim(),
        orderCode: orderCode,
        amountVnd: Math.max(0, Math.round(Number(data.paid_amount || data.order_subtotal || 0))),
        txRef: String(data.tx_ref || '').trim(),
        itemsSummary: summaryLines.join('\\n').slice(0, 1500),
        note: String(data.customer_note || '').trim(),
        status: 'verified',
        imageUrl: savedBill && savedBill.thumbUrl ? savedBill.thumbUrl : '',
        billDriveUrl: savedBill && savedBill.viewUrl ? savedBill.viewUrl : '',
        createdBy: 'order_sync',
        createdAtMs: now,
        updatedAtMs: now
      },
      savedBill && savedBill.fileId ? savedBill.fileId : ''
    );
    vaultSheet.appendRow(newRow);
  } catch (vaultErr) {
    // Không làm gián đoạn đơn hàng chính nếu ghi KhoAdmin gặp lỗi tạm thời
  }
}

function handleAdminVaultAction(action, data) {
  if (!isValidVaultKey(data.vault_key)) {
    return jsonResponse({
      ok: false,
      code: 'UNAUTHORIZED_VAULT_KEY',
      message: 'Khóa bảo mật Kho Admin không khớp. Hãy copy lại Mã Apps Script v4 trong tab Admin và bấm Deploy phiên bản mới.'
    });
  }

  var ss = getTargetSpreadsheet();
  var vaultSheet = getOrCreateVaultTab(ss);

  if (action === 'vault_list') {
    backfillHistoricalOrdersToVault(ss);
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      vault_supported: true,
      items: readAllVaultRows(ss)
    });
  }

  if (action === 'vault_create') {
    var item = data.item || {};
    var itemId = String(item.itemId || '').trim() || ('vlt_' + Date.now().toString(36));
    var driveFileId = extractDriveFileIdFromUrl(item.billDriveUrl || item.imageUrl || '');
    var imageUrl = String(item.imageUrl || '').trim();
    var billDriveUrl = String(item.billDriveUrl || '').trim();

    if (data.image_base64) {
      var isOrderBill = String(item.category || '') === 'order_bill';
      var saved = saveImageToDriveFolder(
        data.image_base64,
        data.image_mime || 'image/jpeg',
        itemId,
        item.title || item.customerName || 'vault',
        isOrderBill ? BILL_DRIVE_FOLDER_NAME : VAULT_DRIVE_FOLDER_NAME,
        isOrderBill
      );
      if (saved) {
        driveFileId = saved.fileId;
        billDriveUrl = saved.viewUrl;
        if (isOrderBill && !imageUrl) {
          imageUrl = saved.thumbUrl;
        }
      }
    }

    var now = Date.now();
    var normalizedItem = {
      itemId: itemId,
      category: String(item.category || 'admin_note').trim(),
      title: String(item.title || '').trim(),
      customerName: String(item.customerName || '').trim(),
      customerContact: String(item.customerContact || '').trim(),
      orderCode: String(item.orderCode || '').trim(),
      amountVnd: Math.max(0, Math.round(Number(item.amountVnd) || 0)),
      txRef: String(item.txRef || '').trim(),
      itemsSummary: String(item.itemsSummary || '').trim(),
      note: String(item.note || '').trim(),
      status: String(item.status || 'verified').trim(),
      imageUrl: imageUrl,
      billDriveUrl: billDriveUrl,
      hasServerImage: Boolean(driveFileId),
      createdBy: String(item.createdBy || 'admin').trim(),
      createdAtMs: Number(item.createdAtMs) || now,
      updatedAtMs: now
    };

    vaultSheet.appendRow(vaultObjectToRow(normalizedItem, driveFileId));
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      vault_supported: true,
      item: normalizedItem,
      items: readAllVaultRows(ss)
    });
  }

  if (action === 'vault_update') {
    var targetId = String(data.itemId || '').trim();
    var patch = data.item || {};
    var lastRow = vaultSheet.getLastRow();
    if (!targetId || lastRow < 2) {
      return jsonResponse({ ok: false, message: 'Không tìm thấy mục cần cập nhật.' });
    }
    var rows = vaultSheet.getRange(2, 1, lastRow - 1, VAULT_HEADERS.length).getValues();
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i][0] || '').trim() === targetId) {
        var existingDriveId = String(rows[i][13] || '').trim();
        var updated = {
          itemId: targetId,
          category: String(patch.category || rows[i][1] || 'admin_note').trim(),
          title: String(patch.title || rows[i][2] || '').trim(),
          customerName: patch.customerName !== undefined ? String(patch.customerName).trim() : String(rows[i][3] || ''),
          customerContact: patch.customerContact !== undefined ? String(patch.customerContact).trim() : String(rows[i][4] || ''),
          orderCode: patch.orderCode !== undefined ? String(patch.orderCode).trim() : String(rows[i][5] || ''),
          amountVnd: patch.amountVnd !== undefined ? Math.max(0, Math.round(Number(patch.amountVnd) || 0)) : Math.max(0, Math.round(Number(rows[i][6]) || 0)),
          txRef: patch.txRef !== undefined ? String(patch.txRef).trim() : String(rows[i][7] || ''),
          itemsSummary: patch.itemsSummary !== undefined ? String(patch.itemsSummary).trim() : String(rows[i][8] || ''),
          note: patch.note !== undefined ? String(patch.note).trim() : String(rows[i][9] || ''),
          status: String(patch.status || rows[i][10] || 'verified').trim(),
          imageUrl: patch.imageUrl !== undefined ? String(patch.imageUrl).trim() : String(rows[i][11] || ''),
          billDriveUrl: patch.billDriveUrl !== undefined ? String(patch.billDriveUrl).trim() : String(rows[i][12] || ''),
          hasServerImage: Boolean(existingDriveId),
          createdBy: String(rows[i][14] || 'admin'),
          createdAtMs: Number(rows[i][15]) || Date.now(),
          updatedAtMs: Date.now()
        };
        vaultSheet.getRange(i + 2, 1, 1, VAULT_HEADERS.length).setValues([vaultObjectToRow(updated, existingDriveId)]);
        return jsonResponse({
          ok: true,
          version: SCRIPT_VERSION,
          vault_supported: true,
          item: updated,
          items: readAllVaultRows(ss)
        });
      }
    }
    return jsonResponse({ ok: false, message: 'Không tìm thấy mục cần cập nhật.' });
  }

  if (action === 'vault_delete') {
    var delId = String(data.itemId || '').trim();
    var delLastRow = vaultSheet.getLastRow();
    if (delId && delLastRow >= 2) {
      var delRows = vaultSheet.getRange(2, 1, delLastRow - 1, VAULT_HEADERS.length).getValues();
      for (var d = delRows.length - 1; d >= 0; d--) {
        if (String(delRows[d][0] || '').trim() === delId) {
          var delCategory = String(delRows[d][1] || '').trim();
          var delDriveId = String(delRows[d][13] || '').trim();
          if (delDriveId && delCategory !== 'order_bill') {
            try {
              DriveApp.getFileById(delDriveId).setTrashed(true);
            } catch (trashErr) {
              // Bỏ qua nếu ảnh đã bị xóa thủ công trên Drive
            }
          }
          vaultSheet.deleteRow(d + 2);
          break;
        }
      }
    }
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      vault_supported: true,
      items: readAllVaultRows(ss)
    });
  }

  if (action === 'vault_get_image') {
    var imgItemId = String(data.itemId || '').trim();
    var imgLastRow = vaultSheet.getLastRow();
    if (!imgItemId || imgLastRow < 2) {
      return jsonResponse({ ok: false, message: 'Không tìm thấy ảnh.' });
    }
    var imgRows = vaultSheet.getRange(2, 1, imgLastRow - 1, VAULT_HEADERS.length).getValues();
    for (var m = 0; m < imgRows.length; m++) {
      if (String(imgRows[m][0] || '').trim() === imgItemId) {
        var fileId = String(imgRows[m][13] || '').trim() || extractDriveFileIdFromUrl(imgRows[m][12] || imgRows[m][11]);
        if (!fileId) {
          var rowOrderCode = String(imgRows[m][5] || '').trim().toUpperCase();
          if (rowOrderCode) {
            var idx = buildBillDriveIndex();
            if (idx.byOrderCode[rowOrderCode]) {
              var recovered = idx.byOrderCode[rowOrderCode];
              fileId = recovered.fileId;
              vaultSheet.getRange(m + 2, 12, 1, 3).setValues([[recovered.thumbUrl, recovered.viewUrl, recovered.fileId]]);
            }
          }
        }
        if (!fileId) {
          return jsonResponse({ ok: false, message: 'Mục này không có tệp ảnh trên Drive.' });
        }
        try {
          var file = DriveApp.getFileById(fileId);
          var blob = file.getBlob();
          var contentType = String(blob.getContentType() || 'image/jpeg').toLowerCase();
          if (contentType !== 'image/jpeg' && contentType !== 'image/png' && contentType !== 'image/webp') {
            contentType = 'image/jpeg';
          }
          return jsonResponse({
            ok: true,
            mimeType: contentType,
            base64: Utilities.base64Encode(blob.getBytes())
          });
        } catch (fileErr) {
          return jsonResponse({ ok: false, message: 'Không đọc được tệp ảnh từ Drive.' });
        }
      }
    }
    return jsonResponse({ ok: false, message: 'Không tìm thấy mục ảnh tương ứng.' });
  }

  return jsonResponse({ ok: false, message: 'Hành động Kho Admin không hợp lệ.' });
}

function sanitizeBrandIdForDrive(rawId) {
  var id = String(rawId || '').trim();
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id)) return '';
  return id;
}

function readAllBrandLibraryFromDrive(folder) {
  var brands = [];
  var files = folder.getFiles();
  while (files.hasNext()) {
    var f = files.next();
    if (f.isTrashed()) continue;
    if (!isFileOwnedByExpectedUser(f)) continue;
    var fname = String(f.getName() || '');
    if (!/\\.json$/i.test(fname)) continue;
    try {
      var text = f.getBlob().getDataAsString('UTF-8');
      var parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') continue;
      var bid = sanitizeBrandIdForDrive(parsed.brandId || fname.replace(/\\.json$/i, ''));
      if (!bid) continue;
      var prods = Array.isArray(parsed.products) ? parsed.products.slice(0, 250) : [];
      if (prods.length === 0) continue;
      var bName = String(parsed.brandName || bid).trim().slice(0, 120);
      var sTab = String(parsed.sheetTab || bName).trim().slice(0, 120);
      var updatedAtMs = Number(parsed.updatedAtMs) || (f.getLastUpdated ? f.getLastUpdated().getTime() : Date.now());
      brands.push({
        brandId: bid,
        brandName: bName,
        sheetTab: sTab,
        itemCount: prods.length,
        products: prods,
        updatedAtMs: updatedAtMs,
        isBuiltIn: false,
        driveFileUrl: f.getUrl()
      });
    } catch (parseErr) {
      // Bỏ qua tệp JSON lỗi định dạng
    }
  }
  brands.sort(function (a, b) {
    return (Number(b.updatedAtMs) || 0) - (Number(a.updatedAtMs) || 0);
  });
  return brands;
}

function findBrandDriveFile(folder, brandId) {
  var targetName = brandId + '.json';
  var files = folder.getFilesByName(targetName);
  while (files.hasNext()) {
    var f = files.next();
    if (!f.isTrashed() && isFileOwnedByExpectedUser(f)) {
      return f;
    }
  }
  return null;
}

function handleBrandLibraryAction(action, data) {
  if (!isValidVaultKey(data.vault_key)) {
    return jsonResponse({
      ok: false,
      code: 'UNAUTHORIZED_VAULT_KEY',
      message: 'Khóa bảo mật Google Drive không khớp. Hãy copy lại Mã Apps Script v4 trong tab Admin và bấm Deploy phiên bản mới.'
    });
  }

  var runningEmail = getRunningOwnerEmail();
  if (runningEmail && !isExpectedOwnerEmail(runningEmail)) {
    return jsonResponse({
      ok: false,
      code: 'OWNER_MISMATCH',
      message: 'Apps Script đang chạy bằng ' + runningEmail + ', chưa phải ' + EXPECTED_OWNER_EMAIL + '.'
    });
  }

  var folder = getOrCreateDriveFolder(BRAND_LIBRARY_DRIVE_FOLDER_NAME);
  var folderUrl = folder.getUrl();

  if (action === 'brand_library_list') {
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      brand_library_supported: true,
      owner_email: runningEmail || EXPECTED_OWNER_EMAIL,
      folder_name: BRAND_LIBRARY_DRIVE_FOLDER_NAME,
      folder_url: folderUrl,
      brands: readAllBrandLibraryFromDrive(folder)
    });
  }

  if (action === 'brand_library_save') {
    var brand = data.brand || {};
    var brandId = sanitizeBrandIdForDrive(brand.brandId);
    if (!brandId) {
      return jsonResponse({ ok: false, brand_library_supported: true, message: 'Mã hãng không hợp lệ.' });
    }
    var products = Array.isArray(brand.products) ? brand.products.slice(0, 250) : [];
    if (products.length === 0) {
      return jsonResponse({ ok: false, brand_library_supported: true, message: 'Hãng cần có ít nhất 1 sản phẩm.' });
    }
    var brandName = String(brand.brandName || '').trim().slice(0, 120) || brandId;
    var sheetTab = String(brand.sheetTab || brandName).trim().slice(0, 120);
    var record = {
      brandId: brandId,
      brandName: brandName,
      sheetTab: sheetTab,
      itemCount: products.length,
      products: products,
      updatedAtMs: Date.now(),
      isBuiltIn: false
    };
    var jsonContent = JSON.stringify(record, null, 2);
    var existing = findBrandDriveFile(folder, brandId);
    var savedFile = null;
    if (existing) {
      existing.setContent(jsonContent);
      savedFile = existing;
    } else {
      savedFile = folder.createFile(brandId + '.json', jsonContent, MimeType.PLAIN_TEXT);
    }
    record.driveFileUrl = savedFile ? savedFile.getUrl() : '';
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      brand_library_supported: true,
      owner_email: runningEmail || EXPECTED_OWNER_EMAIL,
      folder_name: BRAND_LIBRARY_DRIVE_FOLDER_NAME,
      folder_url: folderUrl,
      brand: record,
      brands: readAllBrandLibraryFromDrive(folder)
    });
  }

  if (action === 'brand_library_delete') {
    var delId = sanitizeBrandIdForDrive(data.brandId);
    if (!delId) {
      return jsonResponse({ ok: false, brand_library_supported: true, message: 'Mã hãng cần xóa không hợp lệ.' });
    }
    var targetFile = findBrandDriveFile(folder, delId);
    if (targetFile) {
      targetFile.setTrashed(true);
    }
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      brand_library_supported: true,
      owner_email: runningEmail || EXPECTED_OWNER_EMAIL,
      folder_name: BRAND_LIBRARY_DRIVE_FOLDER_NAME,
      folder_url: folderUrl,
      brands: readAllBrandLibraryFromDrive(folder)
    });
  }

  return jsonResponse({ ok: false, brand_library_supported: true, message: 'Hành động Thư viện hãng không hợp lệ.' });
}

function maskCustomerForTracker(rawColA) {
  var raw = String(rawColA || '').trim();
  if (!raw) return { customerName: 'Khách hàng', phoneLast3: '', maskedCustomerLabel: 'Khách hàng' };
  var withoutCode = raw.replace(/\\[[^\\]]*\\]/g, ' ').trim();
  var phoneLast3 = '';
  var parenMatch = withoutCode.match(/\\(([^)]+)\\)/);
  if (parenMatch && parenMatch[1]) {
    var digits = parenMatch[1].replace(/\\D/g, '');
    if (digits.length >= 3) phoneLast3 = digits.slice(-3);
  }
  if (!phoneLast3) {
    var loose = withoutCode.match(/\\d[\\d\\s.-]{5,15}\\d/);
    if (loose) {
      var d2 = loose[0].replace(/\\D/g, '');
      if (d2.length >= 3) phoneLast3 = d2.slice(-3);
    }
  }
  var nameClean = withoutCode
    .replace(/\\([^)]*\\)/g, ' ')
    .replace(/https?:\\/\\/\\S+/gi, ' ')
    .replace(/\\b\\d{6,}\\b/g, ' ')
    .replace(/\\s+/g, ' ')
    .trim()
    .slice(0, 80);
  var customerName = nameClean || 'Khách hàng';
  return {
    customerName: customerName,
    phoneLast3: phoneLast3,
    maskedCustomerLabel: phoneLast3 ? customerName + ' (***' + phoneLast3 + ')' : customerName
  };
}

function toTrackerBool(val) {
  if (val === true || val === 1) return true;
  var s = String(val || '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'yes' || s === 'x' || s === '✓';
}

function sanitizePublicShopNoteGas(raw) {
  var input = String(raw || '')
    .replace(/\\r\\n?/g, '\\n')
    .replace(/https?:\\/\\/drive\\.google\\.com\\/\\S+/gi, '')
    .replace(/https?:\\/\\/\\S+/gi, '')
    .replace(/\\d[\\d .-]{7,15}\\d/g, function (match) {
      var digits = match.replace(/\\D/g, '');
      return digits.length >= 9 ? '***' + digits.slice(-3) : match;
    });
  var parts = input.split('\\n');
  var out = [];
  for (var i = 0; i < parts.length; i++) {
    var line = parts[i].replace(/[ \\t]+/g, ' ').trim();
    if (line) out.push(line);
  }
  return out.join('\\n').slice(0, 400);
}

function toTrackerAmountGas(val) {
  if (typeof val === 'number') {
    return isFinite(val) && val > 0 ? Math.round(val) : 0;
  }
  var s = String(val || '').trim().toLowerCase();
  if (!s || s === 'true' || s === 'false') return 0;
  var cleaned = s.replace(/[₫đ\\s]|vnd/gi, '');
  if (/^\\d{1,3}([.,]\\d{3})+$/.test(cleaned)) {
    var n = Number(cleaned.replace(/[.,]/g, ''));
    return isFinite(n) && n > 0 ? Math.round(n) : 0;
  }
  var rawNum = Number(cleaned.replace(/,/g, '.'));
  return isFinite(rawNum) && rawNum > 0 ? Math.round(rawNum) : 0;
}

function finalizeTrackerOrderGas(order) {
  var items = order.items || [];
  var activeItems = [];
  var excludedQty = 0;
  var activeQty = 0;
  var activeSubtotal = 0;
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    if (it.cancelled || it.refunded) {
      excludedQty += it.qty;
    } else {
      activeItems.push(it);
      activeQty += it.qty;
      if (it.unitPrice > 0) activeSubtotal += it.unitPrice * it.qty;
    }
  }
  var flagSrc = activeItems.length > 0 ? activeItems : items;
  order.paid = flagSrc.some(function (x) { return x.paid; });
  order.ordered = flagSrc.some(function (x) { return x.ordered; });
  order.shipped = flagSrc.some(function (x) { return x.shipped; });
  order.arrived = flagSrc.some(function (x) { return x.arrived; });
  order.cancelled = items.length > 0 && items.every(function (x) { return x.cancelled; });
  order.refunded = items.length > 0 && items.every(function (x) { return x.refunded; });
  order.totalQty = activeQty;
  if (excludedQty > 0) {
    order.excludedQty = excludedQty;
    if (order._sheetTotal > 0) {
      order.originalTotalAmount = order._sheetTotal;
    }
    order.totalAmount = activeItems.length === 0 ? 0 : activeSubtotal;
  } else {
    order.totalAmount = order._sheetTotal > 0 ? order._sheetTotal : activeSubtotal;
  }
  delete order._sheetTotal;
  return order;
}

function buildPublicOrderTrackerResponse(ss, requestedTab) {
  var tabName = String(requestedTab || 'ORDER').trim();
  if (!tabName || tabName.toLowerCase() === VAULT_TAB_NAME.toLowerCase()) {
    tabName = 'ORDER';
  }
  var sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    var allTabs = ss.getSheets();
    for (var t = 0; t < allTabs.length; t++) {
      if (allTabs[t].getName() !== VAULT_TAB_NAME) {
        sheet = allTabs[t];
        tabName = sheet.getName();
        break;
      }
    }
  }
  var headerRow = sheet ? findOrderHeaderRow(sheet) : 3;
  var dataStartRow = headerRow + 1;
  if (!sheet || sheet.getLastRow() < dataStartRow) {
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      tracker_supported: true,
      shop_note_supported: true,
      sheet_tab: tabName,
      orders: []
    });
  }

  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  var numRows = lastRow - dataStartRow + 1;
  var maxCol = Math.min(13, Math.max(6, lastCol));
  var values = sheet.getRange(dataStartRow, 1, numRows, maxCol).getValues();
  // Read column P (16) ONLY if header is a shop note column; never read N (14) or O (15)
  var hasShopNoteCol = lastCol >= 16 && isShopNoteHeaderText(sheet.getRange(headerRow, 16).getValue());
  var shopNotesCol = hasShopNoteCol ? sheet.getRange(dataStartRow, 16, numRows, 1).getValues() : null;

  var orders = [];
  var current = null;

  for (var i = 0; i < values.length; i++) {
    var r = values[i];
    var colA = String(r[0] || '').trim();
    if (isSummaryOrFooterRow(colA)) break;
    var productName = String(r[1] || '').trim().slice(0, 160);
    var textureNote = String(r[2] || '').trim().slice(0, 120);
    var qty = Math.max(1, Math.round(Number(r[3]) || 1));
    var unitPrice = toTrackerAmountGas(r[4]);
    var rowShopNote = shopNotesCol ? sanitizePublicShopNoteGas(shopNotesCol[i][0]) : '';
    if (!colA && !productName) continue;

    var colF = String(r[5] || '').trim().toLowerCase();
    var isLegacy12 = colF === 'true' || colF === 'false';
    var colFTotal = isLegacy12 ? 0 : toTrackerAmountGas(r[5]);
    var flags = isLegacy12
      ? {
          paid: toTrackerBool(r[5]),
          ordered: toTrackerBool(r[6]),
          shipped: toTrackerBool(r[7]),
          arrived: toTrackerBool(r[8]),
          cancelled: toTrackerBool(r[10]),
          refunded: toTrackerBool(r[11])
        }
      : {
          paid: toTrackerBool(r[6]),
          ordered: toTrackerBool(r[7]),
          shipped: toTrackerBool(r[8]),
          arrived: toTrackerBool(r[9]),
          cancelled: toTrackerBool(r[11]),
          refunded: toTrackerBool(r[12])
        };

    if (colA) {
      var idInfo = maskCustomerForTracker(colA);
      current = {
        id: 'trk_' + (i + dataStartRow) + '_' + (idInfo.phoneLast3 || 'x'),
        customerName: idInfo.customerName,
        phoneLast3: idInfo.phoneLast3,
        maskedCustomerLabel: idInfo.maskedCustomerLabel,
        sheetTab: tabName,
        _sheetTotal: colFTotal,
        shopNote: rowShopNote,
        paid: flags.paid,
        ordered: flags.ordered,
        shipped: flags.shipped,
        arrived: flags.arrived,
        cancelled: flags.cancelled,
        refunded: flags.refunded,
        items: []
      };
      orders.push(current);
    } else if (current && colFTotal > 0 && !current._sheetTotal) {
      current._sheetTotal = colFTotal;
    }

    if (!current || !productName) continue;
    var itemObj = {
      productName: productName,
      textureNote: textureNote,
      qty: qty,
      unitPrice: unitPrice,
      paid: flags.paid,
      ordered: flags.ordered,
      shipped: flags.shipped,
      arrived: flags.arrived,
      cancelled: flags.cancelled,
      refunded: flags.refunded
    };
    if (!colA && rowShopNote) {
      itemObj.shopNote = rowShopNote;
    }
    current.items.push(itemObj);
  }

  var nonEmpty = [];
  for (var j = orders.length - 1; j >= 0; j--) {
    if (orders[j].items.length > 0) {
      nonEmpty.push(finalizeTrackerOrderGas(orders[j]));
      if (nonEmpty.length >= 300) break;
    }
  }

  return jsonResponse({
    ok: true,
    version: SCRIPT_VERSION,
    tracker_supported: true,
    shop_note_supported: true,
    sheet_tab: tabName,
    orders: nonEmpty
  });
}

function listNonVaultTabNames(ss) {
  var names = [];
  var allTabs = ss.getSheets();
  for (var i = 0; i < allTabs.length; i++) {
    var name = allTabs[i].getName();
    if (name !== VAULT_TAB_NAME) names.push(name);
  }
  return names;
}

function readVaultIndexForAdminOrders(ss) {
  var byOrderCode = {};
  var byItemId = {};
  var vaultSheet = getOrCreateVaultTab(ss);
  var lastRow = vaultSheet.getLastRow();
  if (lastRow < 2) return { byOrderCode: byOrderCode, byItemId: byItemId };
  var rows = vaultSheet.getRange(2, 1, lastRow - 1, VAULT_HEADERS.length).getValues();
  for (var i = 0; i < rows.length; i++) {
    var obj = rowToVaultObject(rows[i]);
    obj._rowNum = i + 2;
    if (obj.itemId) byItemId[obj.itemId] = obj;
    if (obj.orderCode) byOrderCode[obj.orderCode.toUpperCase()] = obj;
  }
  return { byOrderCode: byOrderCode, byItemId: byItemId };
}

function readAdminOrdersFromSheet(ss, requestedTab) {
  var availableTabs = listNonVaultTabNames(ss);
  var tabName = String(requestedTab || 'ORDER').trim();
  if (!tabName || tabName.toLowerCase() === VAULT_TAB_NAME.toLowerCase()) {
    tabName = availableTabs[0] || 'ORDER';
  }
  var sheet = ss.getSheetByName(tabName);
  if (!sheet && availableTabs.length > 0) {
    tabName = availableTabs[0];
    sheet = ss.getSheetByName(tabName);
  }
  if (!sheet) {
    return { tabName: tabName, availableTabs: availableTabs, orders: [] };
  }
  var headerRow = findOrderHeaderRow(sheet);
  var dataStartRow = headerRow + 1;
  var lastRow = sheet.getLastRow();
  if (lastRow < dataStartRow) {
    return { tabName: tabName, availableTabs: availableTabs, orders: [] };
  }

  var lastCol = sheet.getLastColumn();
  var numRows = lastRow - dataStartRow + 1;
  var maxCol = Math.min(13, Math.max(6, lastCol));
  var values = sheet.getRange(dataStartRow, 1, numRows, maxCol).getValues();
  var colOVals = lastCol >= 15 ? sheet.getRange(dataStartRow, 15, numRows, 1).getValues() : null;
  var colOFormulas = lastCol >= 15 ? sheet.getRange(dataStartRow, 15, numRows, 1).getFormulas() : null;
  var colORich = lastCol >= 15 ? sheet.getRange(dataStartRow, 15, numRows, 1).getRichTextValues() : null;
  var hasShopNoteCol = lastCol >= 16 && isShopNoteHeaderText(sheet.getRange(headerRow, 16).getValue());
  var colPVals = hasShopNoteCol ? sheet.getRange(dataStartRow, 16, numRows, 1).getValues() : null;
  var vaultIndex = readVaultIndexForAdminOrders(ss);
  var sheetId = sheet.getSheetId();

  var orders = [];
  var current = null;

  for (var i = 0; i < values.length; i++) {
    var rowNum = dataStartRow + i;
    var r = values[i];
    var colA = String(r[0] || '').trim();
    if (isSummaryOrFooterRow(colA)) break;
    var productName = String(r[1] || '').trim();
    var textureNote = String(r[2] || '').trim();
    var qty = Math.max(1, Math.round(Number(r[3]) || 1));
    var unitPrice = toTrackerAmountGas(r[4]);
    var rowShopNote = colPVals ? String(colPVals[i][0] || '').trim().slice(0, 400) : '';
    if (!colA && !productName) continue;

    var colF = String(r[5] || '').trim().toLowerCase();
    var isLegacy12 = colF === 'true' || colF === 'false';
    var colFTotal = isLegacy12 ? 0 : toTrackerAmountGas(r[5]);
    var flags = isLegacy12
      ? {
          paid: toTrackerBool(r[5]),
          ordered: toTrackerBool(r[6]),
          shipped: toTrackerBool(r[7]),
          arrived: toTrackerBool(r[8]),
          cancelled: toTrackerBool(r[10]),
          refunded: toTrackerBool(r[11])
        }
      : {
          paid: toTrackerBool(r[6]),
          ordered: toTrackerBool(r[7]),
          shipped: toTrackerBool(r[8]),
          arrived: toTrackerBool(r[9]),
          cancelled: toTrackerBool(r[11]),
          refunded: toTrackerBool(r[12])
        };

    if (colA) {
      var idInfo = maskCustomerForTracker(colA);
      var auditText = colOVals ? String(colOVals[i][0] || '').trim() : '';
      var formulaO = colOFormulas && colOFormulas[i] ? String(colOFormulas[i][0] || '').trim() : '';
      var richUrl =
        colORich && colORich[i] && colORich[i][0] && typeof colORich[i][0].getLinkUrl === 'function'
          ? String(colORich[i][0].getLinkUrl() || '').trim()
          : '';
      var urlMatch = (richUrl + ' ' + formulaO + ' ' + auditText).match(/https:\\/\\/drive\\.google\\.com\\/[^"\\s)]+/i);
      var billUrl = richUrl || (urlMatch ? urlMatch[0] : '');
      var codeMatch = (colA + ' ' + auditText + ' ' + formulaO).match(/BT\\d{4}-[A-Z0-9]{4,12}/i);
      var orderCode = codeMatch ? codeMatch[0].toUpperCase() : '';
      var fallbackId = 'sheet_' + sheetId + '_r' + rowNum;
      var matchedVault =
        (orderCode && vaultIndex.byOrderCode[orderCode]) ||
        vaultIndex.byItemId[fallbackId] ||
        null;

      current = {
        id: 'adm_' + rowNum + '_' + (idInfo.phoneLast3 || 'x'),
        sheetTab: tabName,
        startRow: rowNum,
        rowCount: 0,
        orderCode: orderCode,
        customerLabel: colA,
        customerName: idInfo.customerName,
        phoneLast3: idInfo.phoneLast3,
        totalAmount: colFTotal,
        billUrl: billUrl,
        auditNote: auditText.slice(0, 240),
        shopNote: rowShopNote,
        vaultNote: matchedVault ? String(matchedVault.note || '') : '',
        vaultItemId: matchedVault ? String(matchedVault.itemId || '') : '',
        items: []
      };
      orders.push(current);
    } else if (current && colFTotal > 0 && !current.totalAmount) {
      current.totalAmount = colFTotal;
    }

    if (!current) continue;
    current.rowCount = rowNum - current.startRow + 1;
    if (productName) {
      current.items.push({
        productName: productName.slice(0, 160),
        textureNote: textureNote.slice(0, 160),
        qty: qty,
        unitPrice: unitPrice,
        paid: flags.paid,
        ordered: flags.ordered,
        shipped: flags.shipped,
        arrived: flags.arrived,
        cancelled: flags.cancelled,
        refunded: flags.refunded,
        shopNote: colA ? '' : rowShopNote
      });
    }
  }

  var nonEmpty = [];
  for (var j = orders.length - 1; j >= 0; j--) {
    if (orders[j].items.length > 0) {
      nonEmpty.push(orders[j]);
      if (nonEmpty.length >= 300) break;
    }
  }
  return { tabName: tabName, availableTabs: availableTabs, orders: nonEmpty };
}

function findTargetOrderRowBlock(sheet, headerRow, summaryRow, expectedStartRow, orderCode, expectedCustomerLabel) {
  var dataStartRow = headerRow + 1;
  var endRow = summaryRow > dataStartRow ? summaryRow - 1 : sheet.getLastRow();
  if (endRow < dataStartRow) return null;
  var numRows = endRow - dataStartRow + 1;
  var colA = sheet.getRange(dataStartRow, 1, numRows, 1).getValues();
  var colO = sheet.getLastColumn() >= 15 ? sheet.getRange(dataStartRow, 15, numRows, 1).getValues() : null;
  var targetCode = String(orderCode || '').trim().toUpperCase();
  var targetLabel = String(expectedCustomerLabel || '').trim();

  function measureBlock(idx) {
    var count = 1;
    while (idx + count < colA.length) {
      var nextA = String(colA[idx + count][0] || '').trim();
      if (nextA || isSummaryOrFooterRow(nextA)) break;
      count++;
    }
    return {
      startRow: dataStartRow + idx,
      rowCount: count,
      customerLabel: String(colA[idx][0] || '').trim()
    };
  }

  // 1. Check expected startRow first
  var expIdx = expectedStartRow - dataStartRow;
  if (expIdx >= 0 && expIdx < colA.length) {
    var expA = String(colA[expIdx][0] || '').trim();
    var expO = colO ? String(colO[expIdx][0] || '').trim() : '';
    if (expA) {
      var codeHit = targetCode && (expA.toUpperCase().indexOf(targetCode) !== -1 || expO.toUpperCase().indexOf(targetCode) !== -1);
      var labelHit = targetLabel && expA === targetLabel;
      if (codeHit || labelHit || (!targetCode && !targetLabel)) {
        return measureBlock(expIdx);
      }
    }
  }

  // 2. Fallback scan by orderCode (preferred) if rows shifted
  if (targetCode) {
    for (var i = 0; i < colA.length; i++) {
      var aVal = String(colA[i][0] || '').trim();
      if (!aVal || isSummaryOrFooterRow(aVal)) continue;
      var oVal = colO ? String(colO[i][0] || '').trim() : '';
      if (aVal.toUpperCase().indexOf(targetCode) !== -1 || oVal.toUpperCase().indexOf(targetCode) !== -1) {
        return measureBlock(i);
      }
    }
  }

  // 3. Fallback scan by exact customerLabel
  if (targetLabel) {
    for (var k = 0; k < colA.length; k++) {
      var ak = String(colA[k][0] || '').trim();
      if (!ak || isSummaryOrFooterRow(ak)) continue;
      if (ak === targetLabel) {
        return measureBlock(k);
      }
    }
  }

  return null;
}

function syncUpdatedOrderToVault(ss, sheet, oldStartRow, customerLabel, orderCode, items, shopNote, vaultNote, hasVaultNote) {
  var vaultSheet = getOrCreateVaultTab(ss);
  var lastRow = vaultSheet.getLastRow();
  var sheetId = sheet.getSheetId();
  var targetCode = String(orderCode || '').trim().toUpperCase();
  var fallbackId = 'sheet_' + sheetId + '_r' + oldStartRow;

  var summaryLines = [];
  var allArrived = items.length > 0;
  var anyOrderedOrShipped = false;
  var activeAmount = 0;
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var tags = [];
    if (it.cancelled) tags.push('ĐÃ HUỶ');
    if (it.refunded) tags.push('ĐÃ HOÀN TIỀN');
    if (!it.cancelled && !it.refunded) {
      if (!it.arrived) allArrived = false;
      if (it.ordered || it.shipped) anyOrderedOrShipped = true;
      activeAmount += (it.unitPrice || 0) * it.qty;
    }
    var tagStr = tags.length > 0 ? ' [' + tags.join(' / ') + ']' : '';
    var texStr = it.textureNote ? ' (' + it.textureNote + ')' : '';
    var priceStr = it.unitPrice > 0 ? ' — ' + formatVndBasic(it.unitPrice) : '';
    var noteStr = it.shopNote ? ' | Note: ' + it.shopNote : '';
    summaryLines.push('• ' + it.productName + texStr + ' × ' + it.qty + priceStr + tagStr + noteStr);
  }
  if (shopNote) {
    summaryLines.push('Ghi chú shop: ' + shopNote);
  }
  var itemsSummary = summaryLines.join('\\n').slice(0, 1500);
  var nextStatus = allArrived && items.some(function (x) { return !x.cancelled && !x.refunded; })
    ? 'delivered'
    : anyOrderedOrShipped
      ? 'ordered'
      : 'verified';

  if (lastRow >= 2) {
    var rows = vaultSheet.getRange(2, 1, lastRow - 1, VAULT_HEADERS.length).getValues();
    for (var r = 0; r < rows.length; r++) {
      var rItemId = String(rows[r][0] || '').trim();
      var rCode = String(rows[r][5] || '').trim().toUpperCase();
      if ((targetCode && rCode === targetCode) || rItemId === fallbackId) {
        var existing = rowToVaultObject(rows[r]);
        var existingDriveId = String(rows[r][13] || '').trim();
        existing.itemsSummary = itemsSummary;
        if (hasVaultNote) {
          existing.note = String(vaultNote || '').trim().slice(0, 1500);
        }
        existing.status = nextStatus;
        existing.updatedAtMs = Date.now();
        vaultSheet.getRange(r + 2, 1, 1, VAULT_HEADERS.length).setValues([vaultObjectToRow(existing, existingDriveId)]);
        return existing;
      }
    }
  }

  // Only create a new KhoAdmin row if there is no existing row and Admin added notes or has an orderCode
  if (targetCode || shopNote || (hasVaultNote && String(vaultNote || '').trim())) {
    var nameClean = String(customerLabel || '').replace(/\\[.*?\\]/g, '').trim();
    var phoneMatch = nameClean.match(/\\(([^)]+)\\)/);
    var customerContact = phoneMatch ? phoneMatch[1].trim() : '';
    var customerName = nameClean.replace(/\\([^)]*\\)/g, '').trim() || nameClean || 'Khách hàng';
    var newId = targetCode ? 'ord_' + targetCode.replace(/[^A-Za-z0-9_-]/g, '') : fallbackId;
    var now = Date.now();
    var created = {
      itemId: newId,
      category: 'order_bill',
      title: ((targetCode ? targetCode + ' · ' : '') + customerName).slice(0, 140),
      customerName: customerName.slice(0, 120),
      customerContact: customerContact.slice(0, 120),
      orderCode: targetCode,
      amountVnd: Math.max(0, Math.round(activeAmount)),
      txRef: '',
      itemsSummary: itemsSummary,
      note: hasVaultNote ? String(vaultNote || '').trim().slice(0, 1500) : '',
      status: nextStatus,
      imageUrl: '',
      billDriveUrl: '',
      hasServerImage: false,
      createdAtMs: now,
      updatedAtMs: now
    };
    vaultSheet.appendRow(vaultObjectToRow(created, ''));
    return created;
  }

  return null;
}

function handleAdminOrdersAction(action, data) {
  if (!isValidVaultKey(data.vault_key)) {
    return jsonResponse({
      ok: false,
      code: 'UNAUTHORIZED_VAULT_KEY',
      order_edit_supported: true,
      shop_note_supported: true,
      message: 'Khóa bảo mật Google Drive không khớp. Hãy copy lại Mã Apps Script v4 trong tab Admin và bấm Deploy phiên bản mới.'
    });
  }

  var runningEmail = getRunningOwnerEmail();
  if (runningEmail && !isExpectedOwnerEmail(runningEmail)) {
    return jsonResponse({
      ok: false,
      code: 'OWNER_MISMATCH',
      order_edit_supported: true,
      shop_note_supported: true,
      message: 'Apps Script đang chạy bằng ' + runningEmail + ', chưa phải ' + EXPECTED_OWNER_EMAIL + '.'
    });
  }

  var ss = getTargetSpreadsheet();

  if (action === 'admin_orders_list') {
    var listed = readAdminOrdersFromSheet(ss, data.sheet_tab);
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      order_edit_supported: true,
      shop_note_supported: true,
      sheet_tab: listed.tabName,
      available_tabs: listed.availableTabs,
      orders: listed.orders
    });
  }

  if (action === 'admin_order_update') {
    var lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      return jsonResponse({
        ok: false,
        order_edit_supported: true,
        shop_note_supported: true,
        message: 'Google Sheet đang bận xử lý thao tác khác. Vui lòng thử lại sau vài giây.'
      });
    }
    try {
      var tabName = String(data.sheet_tab || '').trim();
      if (!tabName || tabName.toLowerCase() === VAULT_TAB_NAME.toLowerCase()) {
        return jsonResponse({ ok: false, order_edit_supported: true, message: 'Tên tab không hợp lệ.' });
      }
      var sheet = ss.getSheetByName(tabName);
      if (!sheet) {
        return jsonResponse({ ok: false, order_edit_supported: true, message: 'Không tìm thấy tab "' + tabName + '" trên Google Sheet.' });
      }

      var headerRow = findOrderHeaderRow(sheet);
      var summaryRow = findSummaryRow(sheet, headerRow);
      var block = findTargetOrderRowBlock(
        sheet,
        headerRow,
        summaryRow,
        Math.round(Number(data.start_row) || 4),
        data.order_code,
        data.expected_customer_label
      );
      if (!block) {
        return jsonResponse({
          ok: false,
          code: 'ORDER_NOT_FOUND',
          order_edit_supported: true,
          message: 'Không tìm thấy đúng đơn hàng trên tab "' + tabName + '" (có thể dòng đã bị sửa/xoá thủ công). Hãy bấm Tải lại danh sách rồi thử lại.'
        });
      }

      var rawItems = Array.isArray(data.items) ? data.items.slice(0, 50) : [];
      if (!rawItems.length) {
        return jsonResponse({ ok: false, order_edit_supported: true, message: 'Đơn hàng cần ít nhất 1 dòng sản phẩm.' });
      }
      var items = rawItems.map(function (it) {
        return {
          productName: String(it.productName || '').trim().slice(0, 160),
          textureNote: String(it.textureNote || '').trim().slice(0, 160),
          qty: Math.max(1, Math.min(999, Math.round(Number(it.qty) || 1))),
          unitPrice: toTrackerAmountGas(it.unitPrice),
          paid: toTrackerBool(it.paid),
          ordered: toTrackerBool(it.ordered),
          shipped: toTrackerBool(it.shipped),
          arrived: toTrackerBool(it.arrived),
          cancelled: toTrackerBool(it.cancelled),
          refunded: toTrackerBool(it.refunded),
          shopNote: String(it.shopNote || '').replace(/\\r\\n?/g, '\\n').trim().slice(0, 400)
        };
      });

      // Ensure col P exists without shifting cols A..O
      ensureShopNoteHeader(sheet, headerRow);

      var targetStartRow = block.startRow;
      var oldRowCount = block.rowCount;
      var newRowCount = items.length;
      var delta = newRowCount - oldRowCount;

      if (delta > 0) {
        sheet.insertRowsAfter(targetStartRow + oldRowCount - 1, delta);
        if (summaryRow !== -1) summaryRow += delta;
      } else if (delta < 0) {
        sheet.deleteRows(targetStartRow + newRowCount, -delta);
        if (summaryRow !== -1) summaryRow += delta;
      }

      var activeQty = 0;
      var activeSubtotal = 0;
      var activeCount = 0;
      for (var m = 0; m < items.length; m++) {
        if (!items[m].cancelled && !items[m].refunded) {
          activeCount++;
          activeQty += items[m].qty;
          activeSubtotal += items[m].unitPrice * items[m].qty;
        }
      }
      var hasOverride = data.total_amount_override !== undefined && data.total_amount_override !== null && data.total_amount_override !== '';
      var colFTotal = hasOverride ? Math.max(0, Math.round(Number(data.total_amount_override) || 0)) : activeSubtotal;
      var colFTotalLabel = activeCount === 0 && !hasOverride ? '0' : (colFTotal > 0 ? formatVndBasic(colFTotal).replace('đ', '') : '');

      var rowsAM = [];
      var rowsP = [];
      var mainShopNote = String(data.shop_note || '').replace(/\\r\\n?/g, '\\n').trim().slice(0, 400);
      for (var idx = 0; idx < items.length; idx++) {
        var rowItem = items[idx];
        var priceLabel = rowItem.unitPrice > 0 ? formatVndBasic(rowItem.unitPrice).replace('đ', '') : '';
        rowsAM.push([
          idx === 0 ? block.customerLabel : '',
          rowItem.productName,
          rowItem.textureNote,
          rowItem.qty,
          priceLabel,
          idx === 0 ? colFTotalLabel : '',
          rowItem.paid,
          rowItem.ordered,
          rowItem.shipped,
          rowItem.arrived,
          idx === 0 ? activeQty : '',
          rowItem.cancelled,
          rowItem.refunded
        ]);
        rowsP.push([idx === 0 ? mainShopNote : rowItem.shopNote]);
      }

      // Rewrite cols A..M and col P ONLY — keep cols N (bill image) and O (bill link) untouched!
      sheet.getRange(targetStartRow, 1, newRowCount, 13).setValues(rowsAM);
      sheet.getRange(targetStartRow, 7, newRowCount, 4).insertCheckboxes();
      sheet.getRange(targetStartRow, 12, newRowCount, 2).insertCheckboxes();
      sheet.getRange(targetStartRow, 7, newRowCount, 4).setValues(
        items.map(function (it) { return [it.paid, it.ordered, it.shipped, it.arrived]; })
      );
      sheet.getRange(targetStartRow, 12, newRowCount, 2).setValues(
        items.map(function (it) { return [it.cancelled, it.refunded]; })
      );
      sheet.getRange(targetStartRow, 16, newRowCount, 1).setValues(rowsP);
      styleOrderDataRows(sheet, targetStartRow, newRowCount);

      if (summaryRow !== -1) {
        styleSummaryAndRefundSection(sheet, summaryRow);
      }

      var hasVaultNote = data.vault_note !== undefined;
      var updatedVault = syncUpdatedOrderToVault(
        ss,
        sheet,
        targetStartRow,
        block.customerLabel,
        data.order_code,
        items,
        mainShopNote,
        data.vault_note,
        hasVaultNote
      );

      var refreshed = readAdminOrdersFromSheet(ss, tabName);
      var updatedOrder = null;
      for (var u = 0; u < refreshed.orders.length; u++) {
        if (refreshed.orders[u].startRow === targetStartRow) {
          updatedOrder = refreshed.orders[u];
          break;
        }
      }

      return jsonResponse({
        ok: true,
        version: SCRIPT_VERSION,
        order_edit_supported: true,
        shop_note_supported: true,
        vault_synced: Boolean(updatedVault),
        vault_item: updatedVault,
        order: updatedOrder,
        sheet_tab: refreshed.tabName,
        available_tabs: refreshed.availableTabs,
        orders: refreshed.orders,
        message: 'Đã cập nhật đơn hàng trên tab "' + tabName + '" (dòng ' + targetStartRow + ')' + (updatedVault ? ' và đồng bộ KhoAdmin.' : '.')
      });
    } finally {
      lock.releaseLock();
    }
  }

  return jsonResponse({ ok: false, order_edit_supported: true, message: 'Hành động quản lý đơn không hợp lệ.' });
}

function readJsonPropSafe(props, key) {
  try {
    var raw = props.getProperty(key);
    if (!raw) return null;
    var parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (err) {
    return null;
  }
}

function readStoredStateFromProps() {
  var props = PropertiesService.getScriptProperties();
  var ruleDeckRaw = null;
  try {
    var rawDeck = props.getProperty(STORE_RULE_DECK_PROP_KEY);
    if (rawDeck) {
      var parsedDeck = JSON.parse(rawDeck);
      if (Array.isArray(parsedDeck) && parsedDeck.length > 0) {
        ruleDeckRaw = parsedDeck;
      }
    }
  } catch (deckErr) {
    ruleDeckRaw = null;
  }
  return {
    shopSettings: readJsonPropSafe(props, STORE_SETTINGS_PROP_KEY),
    schedule: readJsonPropSafe(props, STORE_SCHEDULE_PROP_KEY),
    ruleDeck: ruleDeckRaw
  };
}

function handleStoreStateAction(action, data) {
  if (action === 'store_state_get') {
    var currentState = readStoredStateFromProps();
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      store_state_supported: true,
      shopSettings: currentState.shopSettings,
      schedule: currentState.schedule,
      ruleDeck: currentState.ruleDeck
    });
  }

  if (!isValidVaultKey(data.vault_key)) {
    return jsonResponse({
      ok: false,
      code: 'UNAUTHORIZED_VAULT_KEY',
      store_state_supported: true,
      message: 'Khóa bảo mật Google Drive không khớp. Hãy copy lại Mã Apps Script v4 trong tab Admin và bấm Deploy phiên bản mới.'
    });
  }

  var runningEmail = getRunningOwnerEmail();
  if (runningEmail && !isExpectedOwnerEmail(runningEmail)) {
    return jsonResponse({
      ok: false,
      code: 'OWNER_MISMATCH',
      store_state_supported: true,
      message: 'Apps Script đang chạy bằng ' + runningEmail + ', chưa phải ' + EXPECTED_OWNER_EMAIL + '.'
    });
  }

  var props = PropertiesService.getScriptProperties();
  var skippedRuleDeck = false;
  if (data.shopSettings && typeof data.shopSettings === 'object' && !Array.isArray(data.shopSettings)) {
    props.setProperty(STORE_SETTINGS_PROP_KEY, JSON.stringify(data.shopSettings));
  }
  if (data.schedule && typeof data.schedule === 'object' && !Array.isArray(data.schedule)) {
    props.setProperty(STORE_SCHEDULE_PROP_KEY, JSON.stringify(data.schedule));
  }
  if (Array.isArray(data.ruleDeck) && data.ruleDeck.length > 0) {
    var serializedDeck = JSON.stringify(data.ruleDeck);
    if (Utilities.newBlob(serializedDeck).getBytes().length <= 8800) {
      props.setProperty(STORE_RULE_DECK_PROP_KEY, serializedDeck);
    } else {
      skippedRuleDeck = true;
    }
  }

  var nextState = readStoredStateFromProps();
  return jsonResponse({
    ok: true,
    version: SCRIPT_VERSION,
    store_state_supported: true,
    shopSettings: nextState.shopSettings,
    schedule: nextState.schedule,
    ruleDeck: nextState.ruleDeck,
    skipped_rule_deck: skippedRuleDeck
  });
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var action = String(data.action || '').trim();

    if (action === 'public_order_tracker') {
      return buildPublicOrderTrackerResponse(getTargetSpreadsheet(), data.sheet_tab);
    }

    if (action === 'store_state_get' || action === 'store_state_save') {
      return handleStoreStateAction(action, data);
    }

    if (action.indexOf('vault_') === 0) {
      return handleAdminVaultAction(action, data);
    }

    if (action.indexOf('brand_library_') === 0) {
      return handleBrandLibraryAction(action, data);
    }

    if (action === 'admin_orders_list' || action === 'admin_order_update') {
      return handleAdminOrdersAction(action, data);
    }

    // Chỉ chấp nhận đơn đã được xác thực bill chuyển khoản khớp chính xác 100%
    if (
      !data.daThanhToanDu ||
      Math.round(Number(data.order_subtotal || 0)) <= 0 ||
      Math.round(Number(data.paid_amount || 0)) !== Math.round(Number(data.order_subtotal || 0))
    ) {
      return jsonResponse({
        ok: false,
        message: 'Từ chối ghi đơn: số tiền trên bill không khớp chính xác 100% giá trị đơn hàng.'
      });
    }

    var rows = Array.isArray(data.sheet_rows)
      ? data.sheet_rows
      : Array.isArray(data.rows)
        ? data.rows
        : [];
    if (rows.length === 0) {
      return jsonResponse({ ok: false, rows_written: 0, message: 'Không có dòng sản phẩm nào để ghi.' });
    }

    var ss = getTargetSpreadsheet();
    var sheet = getOrCreateTab(ss, data.sheet_tab);

    if (isDuplicateOrderCode(sheet, data.order_code)) {
      return jsonResponse({
        ok: true,
        order_code: data.order_code || '',
        rows_written: rows.length,
        message: 'Đơn ' + (data.order_code || '') + ' đã tồn tại trên tab "' + sheet.getName() + '".'
      });
    }

    var savedBill = null;
    var driveNote = '';
    if (data.bill_image_base64) {
      try {
        savedBill = saveBillImageToDrive(
          data.bill_image_base64,
          data.bill_image_mime,
          data.order_code,
          data.customer_name
        );
      } catch (driveErr) {
        driveNote = ' (Ảnh bill đã hiện ở cột N; muốn lưu thêm bản gốc vào Drive hãy chạy hàm capQuyenDriveVaSheet 1 lần)';
      }
    }

    var summaryRow = ensureFormattedOrderTab(sheet);

    var normalized = rows.map(function (r, idx) {
      var arr = Array.isArray(r) ? r.slice() : [];
      if (arr.length === 12) {
        arr.splice(5, 0, idx === 0 ? formatVndBasic(data.order_subtotal).replace('đ', '') : '');
      }
      arr = arr.slice(0, 13);
      while (arr.length < 13) arr.push('');
      return arr;
    });

    var startRow = findNextOrderInsertRow(sheet, summaryRow);
    var endNeeded = startRow + normalized.length - 1;
    if (endNeeded >= summaryRow) {
      var extraRows = endNeeded - summaryRow + 12;
      sheet.insertRowsBefore(summaryRow, extraRows);
      sheet.getRange(summaryRow, 7, extraRows, 4).insertCheckboxes();
      sheet.getRange(summaryRow, 12, extraRows, 2).insertCheckboxes();
      styleOrderDataRows(sheet, summaryRow, extraRows);
      summaryRow += extraRows;
      styleSummaryAndRefundSection(sheet, summaryRow);
    }

    sheet.getRange(startRow, 1, normalized.length, 13).setValues(normalized);
    sheet.getRange(startRow, 7, normalized.length, 4).insertCheckboxes();
    sheet.getRange(startRow, 12, normalized.length, 2).insertCheckboxes();
    styleOrderDataRows(sheet, startRow, normalized.length);

    var safeCodeLabel = String(data.order_code || 'CK').replace(/[^A-Za-z0-9_-]/g, '');
    var auditLabel =
      (safeCodeLabel ? safeCodeLabel + ' | ' : '') +
      formatVndBasic(data.paid_amount) +
      (data.tx_ref ? ' | ' + String(data.tx_ref).replace(/"/g, '').trim() : '');

    var imageEmbedded = insertBillCellImage(
      sheet,
      startRow,
      data.bill_thumbnail_base64 || '',
      data.bill_image_base64 || '',
      data.bill_image_mime || 'image/jpeg',
      savedBill,
      safeCodeLabel,
      auditLabel
    );

    setLocaleSafeBillLink(
      sheet,
      startRow,
      savedBill && savedBill.viewUrl ? savedBill.viewUrl : '',
      auditLabel
    );
    styleSummaryAndRefundSection(sheet, summaryRow);

    // Tự động sao lưu vĩnh viễn vào tab riêng KhoAdmin (chỉ Admin xem được)
    appendVerifiedOrderToVault(ss, data, normalized, savedBill);

    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      vault_supported: true,
      tracker_supported: true,
      shop_note_supported: true,
      order_edit_supported: true,
      store_state_supported: true,
      sheet_layout: 'v2_formatted',
      order_code: data.order_code || '',
      rows_written: normalized.length,
      image_embedded: imageEmbedded,
      bill_url: savedBill ? savedBill.viewUrl : '',
      message:
        'Đã ghi ' +
        normalized.length +
        ' dòng đơn hàng' +
        (imageEmbedded || savedBill ? ' kèm hình ảnh bill ở cột N và sao lưu vào Kho Admin' : '') +
        ' vào tab "' +
        sheet.getName() +
        '".' +
        driveNote
    });
  } catch (err) {
    var errMsg = String((err && err.message) || err || '');
    var runningMail = getRunningOwnerEmail();
    if (/permission to access the requested document|do not have permission/i.test(errMsg)) {
      return jsonResponse({
        ok: false,
        code: 'SHEET_PERMISSION_DENIED',
        running_email: runningMail,
        raw_error: errMsg,
        message:
          'Apps Script chưa có quyền mở Google Sheet! Chủ shop hãy mở Apps Script bằng đúng mail ' +
          EXPECTED_OWNER_EMAIL +
          ' → bấm Run hàm capQuyenDriveVaSheet → rồi vào Deploy → Manage deployments → Edit → chọn Execute as: Me (' +
          EXPECTED_OWNER_EMAIL +
          ') và Who has access: Anyone → Version: New version → Deploy.'
      });
    }
    return jsonResponse({ ok: false, running_email: runningMail, raw_error: errMsg, message: 'Lỗi Apps Script: ' + errMsg });
  }
}

function doGet(e) {
  var action = e && e.parameter && e.parameter.action ? String(e.parameter.action).trim() : '';
  if (action === 'tracker') {
    var reqTab = e && e.parameter && e.parameter.sheetTab ? String(e.parameter.sheetTab).trim() : '';
    return buildPublicOrderTrackerResponse(getTargetSpreadsheet(), reqTab);
  }
  if (action === 'store_state') {
    var pubState = readStoredStateFromProps();
    return jsonResponse({
      ok: true,
      version: SCRIPT_VERSION,
      store_state_supported: true,
      shopSettings: pubState.shopSettings,
      schedule: pubState.schedule,
      ruleDeck: pubState.ruleDeck
    });
  }
  var ownerEmail = getRunningOwnerEmail();
  var ownerMatched = isExpectedOwnerEmail(ownerEmail);
  var ss = null;
  var sheetError = '';
  try {
    ss = getTargetSpreadsheet();
  } catch (ssErr) {
    ss = null;
    sheetError = String((ssErr && ssErr.message) || ssErr || '');
  }
  return jsonResponse({
    ok: true,
    version: SCRIPT_VERSION,
    owner_email: ownerEmail,
    expected_owner_email: EXPECTED_OWNER_EMAIL,
    owner_email_matched: ownerMatched,
    sheet_accessible: Boolean(ss),
    sheet_error: sheetError,
    spreadsheet_id: ss ? ss.getId() : '',
    spreadsheet_name: ss ? ss.getName() : '',
    bill_image_supported: true,
    vault_supported: true,
    tracker_supported: true,
    shop_note_supported: true,
    order_edit_supported: true,
    store_state_supported: true,
    brand_library_supported: true,
    brand_library_drive_folder: BRAND_LIBRARY_DRIVE_FOLDER_NAME,
    sheet_layout: 'v2_formatted',
    status: 'Buri Tabadi Order, Bill Image, Tracker, Store State Sync, Drive Brand Library & Admin Vault v4 ready (' + EXPECTED_OWNER_EMAIL + ')'
  });
}
`;

