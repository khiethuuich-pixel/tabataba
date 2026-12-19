import type { GroupMeta, ProductItem, RulePage, SavedBrandCatalog, ShopSettings } from '../types/order';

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

export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  brandName: 'Buri Tabadi',
  batchLabel: 'Ăn Khoai Môn',
  sheetId: '',
  sheetTab: 'Ăn Khoai Môn',
  gasUrl:
    'https://script.google.com/macros/s/AKfycbzKFzznHXqXKrfaEI8k9HeaYr8vuBYpkgTo-QsuGry5WNj6DHLgpo0zHgI_n1oY3UGI/exec',
  bankId: 'VCB',
  bankAccount: '9898902025',
  bankHolder: 'NGUYEN MY DUYEN',
  pageSize: 12,
  weightFeePerKg: 25000,
  paymentMode: 'strict_manual',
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
};

export const AI_CHI_YU_YUAN_NIE_CATALOG: ProductItem[] = [
  // Nhóm 1: Phô mai sữa dừa (M01 - M15)
  { id: 'M01', code: 'MẪU 01', name: 'Ngôi sao', group: 'Phô mai sữa dừa', weight: 120, price: 101000, imageUrl: './assets/products/m01.jpg', inStock: true },
  { id: 'M02', code: 'MẪU 02', name: 'Toast phô mai dừa', group: 'Phô mai sữa dừa', weight: 170, price: 126000, imageUrl: './assets/products/m02.jpg', inStock: true },
  { id: 'M03', code: 'MẪU 03', name: 'Phô mai dừa lớn', group: 'Phô mai sữa dừa', weight: 340, price: 182000, packagingNote: 'Túi nhám', imageUrl: './assets/products/m03.jpg', inStock: true },
  { id: 'M04', code: 'MẪU 04', name: 'Bánh gạo nhỏ', group: 'Phô mai sữa dừa', weight: 110, price: 91000, imageUrl: './assets/products/m04.jpg', inStock: true },
  { id: 'M05', code: 'MẪU 05', name: 'Cuộn cá', group: 'Phô mai sữa dừa', weight: 170, price: 126000, imageUrl: './assets/products/m05.jpg', inStock: true },
  { id: 'M06', code: 'MẪU 06', name: 'Đầu mèo', group: 'Phô mai sữa dừa', weight: 170, price: 126000, imageUrl: './assets/products/m06.jpg', inStock: true },
  { id: 'M07', code: 'MẪU 07', name: 'Swiss roll đôi', group: 'Phô mai sữa dừa', weight: 195, price: 142000, imageUrl: './assets/products/m07.jpg', inStock: true },
  { id: 'M08', code: 'MẪU 08', name: 'Cuộn su kem', group: 'Phô mai sữa dừa', weight: 175, price: 137000, packagingNote: 'Túi thực phẩm', imageUrl: './assets/products/m08.jpg', inStock: true },
  { id: 'M09', code: 'MẪU 09', name: 'Trái tim xếp tầng', group: 'Phô mai sữa dừa', weight: 180, price: 132000, imageUrl: './assets/products/m09.jpg', inStock: true },
  { id: 'M10', code: 'MẪU 10', name: 'Oreo dừa', group: 'Phô mai sữa dừa', weight: 185, price: 137000, imageUrl: './assets/products/m10.jpg', inStock: true },
  { id: 'M11', code: 'MẪU 11', name: 'Bánh chữ cái nhỏ', group: 'Phô mai sữa dừa', weight: 120, price: 116000, imageUrl: './assets/products/m11.jpg', inStock: true },
  { id: 'M12', code: 'MẪU 12', name: 'Bàn chân mèo', group: 'Phô mai sữa dừa', weight: 185, price: 137000, imageUrl: './assets/products/m12.jpg', inStock: true },
  { id: 'M13', code: 'MẪU 13', name: 'Bánh kem dừa', group: 'Phô mai sữa dừa', weight: 175, price: 132000, imageUrl: './assets/products/m13.jpg', inStock: true },
  { id: 'M14', code: 'MẪU 14', name: 'Cuộn kem đôi', group: 'Phô mai sữa dừa', weight: 180, price: 132000, packagingNote: 'Túi nhám', imageUrl: './assets/products/m14.jpg', inStock: true },
  { id: 'M15', code: 'MẪU 15', name: 'Cái muỗng dừa', group: 'Phô mai sữa dừa', weight: 195, price: 142000, imageUrl: './assets/products/m15.jpg', inStock: true },

  // Nhóm 2: Sữa Hokkaido (M16 - M29)
  { id: 'M16', code: 'MẪU 16', name: 'Hộp sữa', group: 'Sữa Hokkaido', weight: 170, price: 132000, imageUrl: './assets/products/m16.jpg', inStock: true },
  { id: 'M17', code: 'MẪU 17', name: 'Phô mai Cheese', group: 'Sữa Hokkaido', weight: 150, price: 121000, imageUrl: './assets/products/m17.jpg', inStock: true },
  { id: 'M18', code: 'MẪU 18', name: 'Toast lớn sữa siêu đậm', group: 'Sữa Hokkaido', weight: 260, price: 167000, imageUrl: './assets/products/m18.jpg', inStock: true },
  { id: 'M19', code: 'MẪU 19', name: 'Pudding Meiji lớn', group: 'Sữa Hokkaido', weight: 200, price: 147000, imageUrl: './assets/products/m19.jpg', inStock: true },
  { id: 'M20', code: 'MẪU 20', name: 'Toast ngôi nhà sữa đặc', group: 'Sữa Hokkaido', weight: 170, price: 126000, imageUrl: './assets/products/m20.jpg', inStock: true },
  { id: 'M21', code: 'MẪU 21', name: 'Cốc cà phê bánh pancake', group: 'Sữa Hokkaido', weight: 175, price: 132000, imageUrl: './assets/products/m21.jpg', inStock: true },
  { id: 'M22', code: 'MẪU 22', name: 'Bánh cake sữa', group: 'Sữa Hokkaido', weight: 240, price: 157000, imageUrl: './assets/products/m22.jpg', inStock: true },
  { id: 'M23', code: 'MẪU 23', name: 'Toast vuông nhỏ', group: 'Sữa Hokkaido', weight: 125, price: 106000, imageUrl: './assets/products/m23.jpg', inStock: true },
  { id: 'M24', code: 'MẪU 24', name: 'Sữa chua khô', group: 'Sữa Hokkaido', weight: 160, price: 121000, imageUrl: './assets/products/m24.jpg', inStock: true },
  { id: 'M25', code: 'MẪU 25', name: 'Sữa tươi thanh trùng', group: 'Sữa Hokkaido', weight: 110, price: 91000, imageUrl: './assets/products/m25.jpg', inStock: true },
  { id: 'M26', code: 'MẪU 26', name: 'Kem sữa', group: 'Sữa Hokkaido', weight: 175, price: 132000, imageUrl: './assets/products/m26.jpg', inStock: true },
  { id: 'M27', code: 'MẪU 27', name: 'Chocolate trắng', group: 'Sữa Hokkaido', weight: 170, price: 126000, imageUrl: './assets/products/m27.jpg', inStock: true },
  { id: 'M28', code: 'MẪU 28', name: 'Bánh gạo xếp tầng', group: 'Sữa Hokkaido', weight: 190, price: 137000, imageUrl: './assets/products/m28.jpg', inStock: true },
  { id: 'M29', code: 'MẪU 29', name: 'Chocolate nhân chảy', group: 'Sữa Hokkaido', weight: 170, price: 126000, imageUrl: './assets/products/m29.jpg', inStock: true },

  // Nhóm 3: Sữa lạnh rượu gạo (M30 - M37)
  { id: 'M30', code: 'MẪU 30', name: 'Miếng sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 215, price: 152000, imageUrl: './assets/products/m30.jpg', inStock: true },
  { id: 'M31', code: 'MẪU 31', name: 'Cuộn ốc quế, bánh bao, Swiss roll', group: 'Sữa lạnh rượu gạo', weight: 190, price: 137000, imageUrl: './assets/products/m31.jpg', inStock: true },
  { id: 'M32', code: 'MẪU 32', name: 'Swiss roll đôi', group: 'Sữa lạnh rượu gạo', weight: 140, price: 116000, imageUrl: './assets/products/m32.jpg', inStock: true },
  { id: 'M33', code: 'MẪU 33', name: 'Pudding nhỏ', group: 'Sữa lạnh rượu gạo', weight: 100, price: 91000, imageUrl: './assets/products/m33.jpg', inStock: true },
  { id: 'M34', code: 'MẪU 34', name: 'Cuộn sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 170, price: 126000, imageUrl: './assets/products/m34.jpg', inStock: true },
  { id: 'M35', code: 'MẪU 35', name: 'Gối xếp tầng', group: 'Sữa lạnh rượu gạo', weight: 100, price: 91000, imageUrl: './assets/products/m35.jpg', inStock: true },
  { id: 'M36', code: 'MẪU 36', name: 'Bàn chân mèo', group: 'Sữa lạnh rượu gạo', weight: 180, price: 132000, imageUrl: './assets/products/m36.jpg', inStock: true },
  { id: 'M37', code: 'MẪU 37', name: 'Phô mai sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 130, price: 106000, imageUrl: './assets/products/m37.jpg', inStock: true },

  // Nhóm 4: Sữa bò (M38 - M48)
  { id: 'M38', code: 'MẪU 38', name: 'Miếng sữa Meiji', group: 'Sữa bò', weight: 100, price: 91000, imageUrl: './assets/products/m38.jpg', inStock: true },
  { id: 'M39', code: 'MẪU 39', name: 'Bánh gạo sữa', group: 'Sữa bò', weight: 185, price: 137000, imageUrl: './assets/products/m39.jpg', inStock: true },
  { id: 'M40', code: 'MẪU 40', name: 'Marshmallow sữa', group: 'Sữa bò', weight: 170, price: 126000, imageUrl: './assets/products/m40.jpg', inStock: true },
  { id: 'M41', code: 'MẪU 41', name: 'Bình sữa', group: 'Sữa bò', weight: 170, price: 126000, imageUrl: './assets/products/m41.jpg', inStock: true },
  { id: 'M42', code: 'MẪU 42', name: 'Bánh bao sữa', group: 'Sữa bò', weight: 175, price: 132000, imageUrl: './assets/products/m42.jpg', inStock: true },
  { id: 'M43', code: 'MẪU 43', name: 'Bánh cuộn hoa sữa', group: 'Sữa bò', weight: 175, price: 126000, imageUrl: './assets/products/m43.jpg', inStock: true },
  { id: 'M44', code: 'MẪU 44', name: 'Kem ốc quế sữa', group: 'Sữa bò', weight: 175, price: 126000, imageUrl: './assets/products/m44.jpg', inStock: true },
  { id: 'M45', code: 'MẪU 45', name: 'Đầu gấu lông xù', group: 'Sữa bò', weight: 180, price: 132000, imageUrl: './assets/products/m45.jpg', inStock: true },
  { id: 'M46', code: 'MẪU 46', name: 'Toast', group: 'Sữa bò', weight: 100, price: 91000, imageUrl: './assets/products/m46.jpg', inStock: true },
  { id: 'M47', code: 'MẪU 47', name: 'Taiyaki', group: 'Sữa bò', weight: 170, price: 126000, imageUrl: './assets/products/m47.jpg', inStock: true },
  { id: 'M48', code: 'MẪU 48', name: 'Nơ', group: 'Sữa bò', weight: 80, price: 86000, imageUrl: './assets/products/m48.jpg', inStock: true },

  // Nhóm 5: Sữa đậm (M49 - M58)
  { id: 'M49', code: 'MẪU 49', name: 'Toast dài sữa mềm mịn', group: 'Sữa đậm', weight: 190, price: 137000, imageUrl: './assets/products/m49.jpg', inStock: true },
  { id: 'M50', code: 'MẪU 50', name: 'Đậu hũ phô mai', group: 'Sữa đậm', weight: 180, price: 132000, imageUrl: './assets/products/m50.jpg', inStock: true },
  { id: 'M51', code: 'MẪU 51', name: 'Chocolate Meiji', group: 'Sữa đậm', weight: 180, price: 132000, imageUrl: './assets/products/m51.jpg', inStock: true },
  { id: 'M52', code: 'MẪU 52', name: 'Bánh xoắn sữa Hokkaido', group: 'Sữa đậm', weight: 180, price: 132000, imageUrl: './assets/products/m52.jpg', inStock: true },
  { id: 'M53', code: 'MẪU 53', name: 'Toast sữa siêu đậm', group: 'Sữa đậm', weight: 185, price: 137000, imageUrl: './assets/products/m53.jpg', inStock: true },
  { id: 'M54', code: 'MẪU 54', name: 'Bánh cracker sữa Hokkaido', group: 'Sữa đậm', weight: 120, price: 106000, imageUrl: './assets/products/m54.jpg', inStock: true },
  { id: 'M55', code: 'MẪU 55', name: 'Bánh quy tròn sữa siêu đậm', group: 'Sữa đậm', weight: 85, price: 86000, imageUrl: './assets/products/m55.jpg', inStock: true },
  { id: 'M56', code: 'MẪU 56', name: 'Ngôi sao Meiji', group: 'Sữa đậm', weight: 195, price: 142000, imageUrl: './assets/products/m56.jpg', inStock: true },
  { id: 'M57', code: 'MẪU 57', name: 'Thanh chocolate trắng sữa', group: 'Sữa đậm', weight: 185, price: 137000, packagingNote: 'Túi nhám', imageUrl: './assets/products/m57.jpg', inStock: true },
  { id: 'M58', code: 'MẪU 58', name: 'Bánh quy chocolate Butter', group: 'Sữa đậm', weight: 200, price: 142000, imageUrl: './assets/products/m58.jpg', inStock: true },
];

export const BUILT_IN_BRAND_LIBRARY: SavedBrandCatalog[] = [
  {
    brandId: 'brand_an_khoai_mon',
    brandName: 'Ăn Khoai Môn',
    sheetTab: 'Ăn Khoai Môn',
    itemCount: AI_CHI_YU_YUAN_NIE_CATALOG.length,
    products: AI_CHI_YU_YUAN_NIE_CATALOG,
    updatedAtMs: 1766102400000,
    isBuiltIn: true,
  },
];

export const BURI_RULE_DECK: RulePage[] = [
  {
    id: 'rule-page-1',
    index: 0,
    tabLabel: 'Trang 1/3',
    pagerLabel: 'Trang 1 / 3 · Thanh toán & Giá order',
    title: 'Thanh toán, độ tuổi & cách tính giá order',
    subtitle: 'Đọc kỹ các điều khoản thanh toán để tránh nhầm lẫn khi chốt đơn cùng Buri nha.',
    items: [
      {
        heading: '1. Chuyển khoản đủ 100% giá trị đơn hàng',
        text: 'Tất cả đơn đặt hàng order tại Buri Tabadi đều yêu cầu **chuyển khoản đủ 100% tiền hàng** ngay tại bước thanh toán QR. Hệ thống chỉ ghi nhận đơn khi đã thanh toán đủ 100% và gửi kèm bill chuyển khoản.',
        highlightNote:
          'Không nhận cọc, không nhận COD, không hỗ trợ hủy hoặc đổi mẫu sau khi Buri đã chốt đơn với hãng.',
      },
      {
        heading: '2. Đối với các cục dàng dưới 18 tuổi',
        text: 'Các bạn dưới 18 tuổi vui lòng **hỏi ý kiến và được sự đồng ý của phụ huynh** trước khi chuyển khoản đặt mua. Buri xin phép không giải quyết hoàn tiền với lý do gia đình không cho phép sau khi đơn đã đặt.',
      },
      {
        heading: '3. Giá order trên web đã gồm những gì?',
        text: '- Giá hiển thị trên từng mẫu **chỉ là giá tiền hàng order** (đã tính công mua và tỷ giá).\n- **Chưa bao gồm phí cân nặng** Trung – Việt (**25.000₫/kg**, cân thực tế khi hàng về kho Việt Nam, tính theo số gram thực tế nên rất nhẹ nhàng nha) và **phí ship nội địa** tới tay bạn.',
      },
    ],
  },
  {
    id: 'rule-page-2',
    index: 1,
    tabLabel: 'Trang 2/3',
    pagerLabel: 'Trang 2 / 3 · Thời gian đợi & Unbox',
    title: 'Thời gian chờ hàng order & quy định unbox',
    subtitle: 'Taba thủ công cần thời gian làm theo lô và vận chuyển xuyên biên giới.',
    items: [
      {
        heading: '1. Thời gian làm hàng và vận chuyển',
        text: '- Taba là sản phẩm **đổ khuôn thủ công 100%** theo từng đợt mở bán của hãng. Thời gian chờ hãng sản xuất và vận chuyển về Việt Nam thường từ **3 – 6 tuần** (có thể nhanh hơn hoặc chậm hơn tùy tiến độ hãng và thông quan).\n- Nếu cục dàng cần gấp để tặng quà đúng ngày thì hãy cân nhắc kỹ trước khi đặt nha.',
      },
      {
        heading: '2. Thông báo khi hàng về & thanh toán phí cân',
        text: 'Khi hàng về kho Việt Nam, Buri sẽ nhắn trực tiếp qua **Zalo / số điện thoại** bạn đã điền ở bước 2 để báo tổng cân nặng thực tế và gửi hàng cho bạn.',
      },
      {
        heading: '3. Quy định bắt buộc quay video unbox',
        text: 'Để bảo vệ quyền lợi nếu có sai sót thiếu hàng hoặc nhầm mẫu, bạn vui lòng **quay video unbox liền mạch từ lúc gói hàng còn nguyên niêm phong** (thấy rõ mã vận đơn, không cắt ghép).',
        isCalloutBox: true,
      },
    ],
  },
  {
    id: 'rule-page-3',
    index: 2,
    tabLabel: 'Trang 3/3',
    pagerLabel: 'Trang 3 / 3 · Đặc tính taba thủ công',
    title: 'Đặc tính silicone thủ công & lưu ý chất mềm lỏng',
    subtitle: 'Hiểu rõ đặc tính tự nhiên của squishy thủ công trước khi chọn chất bùn/kem.',
    isAppendix: true,
    items: [
      {
        heading: '1. Đặc tính tự nhiên của hàng thủ công (handmade)',
        text: '- Vì được đổ khuôn và trang trí hoàn toàn bằng tay, taba có thể có **bọt khí nhỏ, bụi mịn li ti, đường viền khuôn nhẹ hoặc chênh lệch màu sắc đôi chút** so với ảnh chụp ánh sáng studio.\n- Những chi tiết nhỏ này là đặc trưng bình thường của squishy thủ công, không phải hàng lỗi và hãng không hỗ trợ đổi trả.',
      },
      {
        heading: '2. Lưu ý riêng với các chất mềm, lỏng (sữa chua, kem mềm, bùn kem dưỡng)',
        text: '- Các chất càng mềm, càng hồi chậm thì trong quá trình vận chuyển đường dài càng dễ bị **hằn túi, lệch form nhẹ hoặc nứt bề mặt nhẹ** (xem 2 ảnh minh họa thực tế ngay bên dưới).\n- Nếu bạn là người thích bề mặt hoàn hảo 100% không vết hằn, hãy cân nhắc chọn nhóm chất **kem khô (Sữa bò / Sữa đậm)** để giữ form tốt hơn nha.',
        highlightNote:
          'Buri luôn dặn hãng đóng gói chống sốc kỹ nhất có thể, nhưng không thể cam kết 100% không cấn hằn với các chất siêu mềm lỏng.',
      },
    ],
  },
];

export const BURI_APPS_SCRIPT_CODE = `/**
 * BURI TABADI — Google Apps Script (Chuẩn 13 cột A..M + cột N hiện thẳng Hình Bill CK + cột O Link & Đối chiếu)
 * Cột A..M: [Tên khách, Tên sản phẩm, Ghi chú chất, Số lượng, Giá ord, Tổng tiền/khách,
 *            Đã CK, Đã đặt hàng, Hãng đã chuyển phát, Đã về kho, Tổng số món/khách, Đã huỷ, Đã hoàn tiền]
 * Cột N:    Hình Bill CK (hiển thị trực tiếp ảnh bill ngay trong ô Google Sheet bằng =IMAGE)
 * Cột O:    Link Bill & Đối chiếu (bấm mở ảnh bill gốc nét trên Drive + Mã đơn + Số tiền đã duyệt)
 */

var BILL_DRIVE_FOLDER_NAME = 'Buri Tabadi - Bill Chuyen Khoan';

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
  'Link Bill & Đối chiếu'
];

// Chạy hàm này 1 lần trên thanh công cụ Apps Script (nút Run) để cấp quyền Google Drive + Sheet
function capQuyenDriveVaSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var folders = DriveApp.getFoldersByName(BILL_DRIVE_FOLDER_NAME);
  if (!folders.hasNext()) {
    DriveApp.createFolder(BILL_DRIVE_FOLDER_NAME);
  }
  Logger.log('Đã cấp quyền thành công cho Sheet: ' + ss.getName());
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateTab(ss, tabName) {
  var name = String(tabName || 'Ăn Khoai Môn').trim();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(HEADERS);
    sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  } else {
    // Tự động bổ sung cột N (Hình Bill CK) và cột O (Link Bill & Đối chiếu) cho tab đang dùng
    var imgHeaderCell = sheet.getRange(1, 14);
    if (!String(imgHeaderCell.getValue() || '').trim()) {
      imgHeaderCell.setValue('Hình Bill CK').setFontWeight('bold');
    }
    var linkHeaderCell = sheet.getRange(1, 15);
    if (!String(linkHeaderCell.getValue() || '').trim()) {
      linkHeaderCell.setValue('Link Bill & Đối chiếu').setFontWeight('bold');
    }
  }
  return sheet;
}

function isDuplicateOrderCode(sheet, orderCode) {
  var code = String(orderCode || '').trim().toUpperCase();
  if (!code) return false;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return false;
  var colValues = sheet.getRange(2, 15, lastRow - 1, 1).getValues();
  for (var i = 0; i < colValues.length; i++) {
    var cell = String(colValues[i][0] || '').toUpperCase();
    if (cell.indexOf(code) !== -1) {
      return true;
    }
  }
  return false;
}

function formatVndBasic(amount) {
  var num = Math.round(Number(amount) || 0);
  return num.toString().replace(/\\B(?=(\\d{3})+(?!\\d))/g, '.') + 'đ';
}

function saveBillImageToDrive(base64Data, mimeType, orderCode, customerName) {
  if (!base64Data) return null;
  var folders = DriveApp.getFoldersByName(BILL_DRIVE_FOLDER_NAME);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(BILL_DRIVE_FOLDER_NAME);

  var safeMime = String(mimeType || 'image/jpeg').toLowerCase();
  var ext = safeMime === 'image/png' ? 'png' : safeMime === 'image/webp' ? 'webp' : 'jpg';
  var safeCode = String(orderCode || 'ORDER').replace(/[^A-Za-z0-9_-]/g, '') || 'ORDER';
  var safeName = String(customerName || '')
    .normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  var fileName = safeCode + (safeName ? '_' + safeName : '') + '.' + ext;

  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, safeMime, fileName);
  var file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (shareErr) {
    // Nếu Google Workspace khóa chia sẻ công khai, vẫn dùng được link xem cho chủ shop
  }
  var fileId = file.getId();
  return {
    fileId: fileId,
    viewUrl: 'https://drive.google.com/file/d/' + fileId + '/view',
    imageUrl: 'https://lh3.googleusercontent.com/d/' + fileId + '=w600'
  };
}

function doPost(e) {
  try {
    var data = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // Chỉ chấp nhận đơn đã được xác thực bill chuyển khoản đủ 100%
    if (!data.daThanhToanDu || Number(data.paid_amount || 0) < Number(data.order_subtotal || 0)) {
      return jsonResponse({
        ok: false,
        message: 'Từ chối ghi đơn: chưa xác nhận ảnh bill chuyển khoản đủ 100% giá trị đơn hàng.'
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

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getOrCreateTab(ss, data.sheet_tab);

    // Chống ghi trùng đơn hàng nếu khách bấm gửi lại cùng 1 mã đơn
    if (isDuplicateOrderCode(sheet, data.order_code)) {
      return jsonResponse({
        ok: true,
        order_code: data.order_code || '',
        rows_written: rows.length,
        message: 'Đơn ' + (data.order_code || '') + ' đã tồn tại trên tab "' + sheet.getName() + '".'
      });
    }

    var savedBill = null;
    var billNote = '';
    if (data.bill_image_base64) {
      try {
        savedBill = saveBillImageToDrive(
          data.bill_image_base64,
          data.bill_image_mime,
          data.order_code,
          data.customer_name
        );
      } catch (driveErr) {
        billNote = ' (Chưa cấp quyền Google Drive: hãy mở Apps Script chạy hàm capQuyenDriveVaSheet 1 lần rồi Deploy lại)';
      }
    }

    var startRow = sheet.getLastRow() + 1;

    var normalized = rows.map(function (r, idx) {
      var arr = Array.isArray(r) ? r.slice() : [];
      // Tương thích ngược nếu client gửi 12 cột cũ -> chèn Tổng tiền/khách vào cột F (index 5)
      if (arr.length === 12) {
        arr.splice(5, 0, idx === 0 ? formatVndBasic(data.order_subtotal).replace('đ', '') : '');
      }
      arr = arr.slice(0, 13);
      while (arr.length < 13) arr.push('');
      return arr;
    });

    sheet.getRange(startRow, 1, normalized.length, 13).setValues(normalized);
    // Insert checkboxes for boolean columns G..J (7..10) and L..M (12..13)
    sheet.getRange(startRow, 7, normalized.length, 4).insertCheckboxes();
    sheet.getRange(startRow, 12, normalized.length, 2).insertCheckboxes();

    var safeCodeLabel = String(data.order_code || 'CK').replace(/[^A-Za-z0-9_-]/g, '');
    var auditLabel =
      (safeCodeLabel ? safeCodeLabel + ' | ' : '') +
      formatVndBasic(data.paid_amount) +
      (data.tx_ref ? ' | ' + String(data.tx_ref).replace(/"/g, '').trim() : '');

    if (savedBill && savedBill.imageUrl) {
      // Cột N (14): Hiển thị trực tiếp HÌNH ẢNH BILL trong ô Google Sheet
      var safeImgUrl = savedBill.imageUrl.replace(/"/g, '');
      sheet.getRange(startRow, 14).setFormula('=IMAGE("' + safeImgUrl + '")');
      sheet.setRowHeight(startRow, 110);
      if (sheet.getColumnWidth(14) < 150) {
        sheet.setColumnWidth(14, 150);
      }

      // Cột O (15): Link mở ảnh bill gốc nét trên Drive + thông tin đối chiếu
      var safeViewUrl = savedBill.viewUrl.replace(/"/g, '');
      sheet
        .getRange(startRow, 15)
        .setFormula('=HYPERLINK("' + safeViewUrl + '", "Xem Bill ' + auditLabel + '")');
    } else {
      sheet.getRange(startRow, 15).setValue('Đã duyệt: ' + auditLabel);
    }

    return jsonResponse({
      ok: true,
      order_code: data.order_code || '',
      rows_written: normalized.length,
      bill_url: savedBill ? savedBill.viewUrl : '',
      message:
        'Đã ghi ' +
        normalized.length +
        ' dòng đơn hàng' +
        (savedBill ? ' kèm hình ảnh bill' : '') +
        ' vào tab "' +
        sheet.getName() +
        '".' +
        billNote
    });
  } catch (err) {
    return jsonResponse({ ok: false, message: 'Lỗi Apps Script: ' + err.message });
  }
}

function doGet() {
  return jsonResponse({ ok: true, status: 'Buri Tabadi Order & Bill Image Sync WebApp ready' });
}
`;
