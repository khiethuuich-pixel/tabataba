import type { GroupMeta, ProductItem, RulePage, SavedBrandCatalog, ShopSettings } from '../types/order';

const ASSET_BASE = ((typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './').replace(/\/?$/, '/');
const resolveAssetUrl = (relativePath: string): string => `${ASSET_BASE}${relativePath.replace(/^\/+/, '')}`;

export const BURI_LOGO_IMAGE = resolveAssetUrl('assets/aistudio/image_52522cca.png');
export const BURI_PAYMENT_QR_IMAGE = resolveAssetUrl('assets/aistudio/image_558462bd.png');
export const HOMIE_EXAMPLE_IMAGE_1 = resolveAssetUrl('assets/aistudio/image_da4bf88c.png');
export const HOMIE_EXAMPLE_IMAGE_2 = resolveAssetUrl('assets/aistudio/image_8dec8bf0.png');
export const APPENDIX_LIQUID_IMAGE = HOMIE_EXAMPLE_IMAGE_1;

export const GROUP_META_MAP: Record<string, GroupMeta> = {
  'Phô mai sữa dừa': {
    name: 'Phô mai sữa dừa',
    order: 1,
    textureDescription: 'Kem nếp sữa • Hồi chậm',
    imageSrc: resolveAssetUrl('assets/products/m01.jpg?v=akm20261219'),
    surfaceTint: '#FFF0F3',
  },
  'Sữa Hokkaido': {
    name: 'Sữa Hokkaido',
    order: 2,
    textureDescription: 'Bùn kem dưỡng siêu mềm • Hồi chậm',
    imageSrc: resolveAssetUrl('assets/products/m16.jpg?v=akm20261219'),
    surfaceTint: '#FFF9E8',
  },
  'Sữa lạnh rượu gạo': {
    name: 'Sữa lạnh rượu gạo',
    order: 3,
    textureDescription: 'Kem nếp sữa • Túi mềm • Hồi chậm',
    imageSrc: resolveAssetUrl('assets/products/m30.jpg?v=akm20261219'),
    surfaceTint: '#FFF4EE',
  },
  'Sữa bò': {
    name: 'Sữa bò',
    order: 4,
    textureDescription: 'Kem khô • Hồi chậm',
    imageSrc: resolveAssetUrl('assets/products/m38.jpg?v=akm20261219'),
    surfaceTint: '#FDF2F7',
  },
  'Sữa đậm': {
    name: 'Sữa đậm',
    order: 5,
    textureDescription: 'Kem khô • Hồi chậm',
    imageSrc: resolveAssetUrl('assets/products/m49.jpg?v=akm20261219'),
    surfaceTint: '#FFF2EE',
  },
};

export const AI_CHI_YU_YUAN_NIE_CATALOG: ProductItem[] = [
  // 01. Phô mai sữa dừa (MẪU 01 - MẪU 15 · 15 mẫu)
  { id: 'M01', code: 'MẪU 01', name: 'Ngôi sao', group: 'Phô mai sữa dừa', weight: 120, price: 101000, imageUrl: resolveAssetUrl('assets/products/m01.jpg?v=akm20261219'), inStock: true },
  { id: 'M02', code: 'MẪU 02', name: 'Toast phô mai dừa', group: 'Phô mai sữa dừa', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m02.jpg?v=akm20261219'), inStock: true },
  { id: 'M03', code: 'MẪU 03', name: 'Phô mai dừa lớn', packagingNote: 'Túi nhám', group: 'Phô mai sữa dừa', weight: 340, price: 182000, imageUrl: resolveAssetUrl('assets/products/m03.jpg?v=akm20261219'), inStock: true },
  { id: 'M04', code: 'MẪU 04', name: 'Bánh gạo nhỏ', group: 'Phô mai sữa dừa', weight: 110, price: 91000, imageUrl: resolveAssetUrl('assets/products/m04.jpg?v=akm20261219'), inStock: true },
  { id: 'M05', code: 'MẪU 05', name: 'Cuộn cá', group: 'Phô mai sữa dừa', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m05.jpg?v=akm20261219'), inStock: true },
  { id: 'M06', code: 'MẪU 06', name: 'Đầu mèo', group: 'Phô mai sữa dừa', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m06.jpg?v=akm20261219'), inStock: true },
  { id: 'M07', code: 'MẪU 07', name: 'Swiss roll đôi', group: 'Phô mai sữa dừa', weight: 195, price: 142000, imageUrl: resolveAssetUrl('assets/products/m07.jpg?v=akm20261219'), inStock: true },
  { id: 'M08', code: 'MẪU 08', name: 'Cuộn su kem', packagingNote: 'Túi thực phẩm', group: 'Phô mai sữa dừa', weight: 175, price: 137000, imageUrl: resolveAssetUrl('assets/products/m08.jpg?v=akm20261219'), inStock: true },
  { id: 'M09', code: 'MẪU 09', name: 'Trái tim xếp tầng', group: 'Phô mai sữa dừa', weight: 180, price: 132000, imageUrl: resolveAssetUrl('assets/products/m09.jpg?v=akm20261219'), inStock: true },
  { id: 'M10', code: 'MẪU 10', name: 'Oreo dừa', group: 'Phô mai sữa dừa', weight: 185, price: 137000, imageUrl: resolveAssetUrl('assets/products/m10.jpg?v=akm20261219'), inStock: true },
  { id: 'M11', code: 'MẪU 11', name: 'Bánh chữ cái nhỏ', group: 'Phô mai sữa dừa', weight: 120, price: 116000, imageUrl: resolveAssetUrl('assets/products/m11.jpg?v=akm20261219'), inStock: true },
  { id: 'M12', code: 'MẪU 12', name: 'Bàn chân mèo', group: 'Phô mai sữa dừa', weight: 185, price: 137000, imageUrl: resolveAssetUrl('assets/products/m12.jpg?v=akm20261219'), inStock: true },
  { id: 'M13', code: 'MẪU 13', name: 'Bánh kem dừa', group: 'Phô mai sữa dừa', weight: 175, price: 132000, imageUrl: resolveAssetUrl('assets/products/m13.jpg?v=akm20261219'), inStock: true },
  { id: 'M14', code: 'MẪU 14', name: 'Cuộn kem đôi', packagingNote: 'Túi nhám', group: 'Phô mai sữa dừa', weight: 180, price: 132000, imageUrl: resolveAssetUrl('assets/products/m14.jpg?v=akm20261219'), inStock: true },
  { id: 'M15', code: 'MẪU 15', name: 'Cái muỗng dừa', group: 'Phô mai sữa dừa', weight: 195, price: 142000, imageUrl: resolveAssetUrl('assets/products/m15.jpg?v=akm20261219'), inStock: true },

  // 02. Sữa Hokkaido (MẪU 16 - MẪU 29 · 14 mẫu)
  { id: 'M16', code: 'MẪU 16', name: 'Hộp sữa', group: 'Sữa Hokkaido', weight: 170, price: 132000, imageUrl: resolveAssetUrl('assets/products/m16.jpg?v=akm20261219'), inStock: true },
  { id: 'M17', code: 'MẪU 17', name: 'Phô mai Cheese', group: 'Sữa Hokkaido', weight: 150, price: 121000, imageUrl: resolveAssetUrl('assets/products/m17.jpg?v=akm20261219'), inStock: true },
  { id: 'M18', code: 'MẪU 18', name: 'Toast lớn sữa siêu đậm', group: 'Sữa Hokkaido', weight: 260, price: 167000, imageUrl: resolveAssetUrl('assets/products/m18.jpg?v=akm20261219'), inStock: true },
  { id: 'M19', code: 'MẪU 19', name: 'Pudding Meiji lớn', group: 'Sữa Hokkaido', weight: 200, price: 147000, imageUrl: resolveAssetUrl('assets/products/m19.jpg?v=akm20261219'), inStock: true },
  { id: 'M20', code: 'MẪU 20', name: 'Toast ngôi nhà sữa đặc', group: 'Sữa Hokkaido', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m20.jpg?v=akm20261219'), inStock: true },
  { id: 'M21', code: 'MẪU 21', name: 'Cốc cà phê bánh pancake', group: 'Sữa Hokkaido', weight: 175, price: 132000, imageUrl: resolveAssetUrl('assets/products/m21.jpg?v=akm20261219'), inStock: true },
  { id: 'M22', code: 'MẪU 22', name: 'Bánh cake sữa', group: 'Sữa Hokkaido', weight: 240, price: 157000, imageUrl: resolveAssetUrl('assets/products/m22.jpg?v=akm20261219'), inStock: true },
  { id: 'M23', code: 'MẪU 23', name: 'Toast vuông nhỏ', group: 'Sữa Hokkaido', weight: 125, price: 106000, imageUrl: resolveAssetUrl('assets/products/m23.jpg?v=akm20261219'), inStock: true },
  { id: 'M24', code: 'MẪU 24', name: 'Sữa chua khô', group: 'Sữa Hokkaido', weight: 160, price: 121000, imageUrl: resolveAssetUrl('assets/products/m24.jpg?v=akm20261219'), inStock: true },
  { id: 'M25', code: 'MẪU 25', name: 'Sữa tươi thanh trùng', group: 'Sữa Hokkaido', weight: 110, price: 91000, imageUrl: resolveAssetUrl('assets/products/m25.jpg?v=akm20261219'), inStock: true },
  { id: 'M26', code: 'MẪU 26', name: 'Kem sữa', group: 'Sữa Hokkaido', weight: 175, price: 132000, imageUrl: resolveAssetUrl('assets/products/m26.jpg?v=akm20261219'), inStock: true },
  { id: 'M27', code: 'MẪU 27', name: 'Chocolate trắng', group: 'Sữa Hokkaido', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m27.jpg?v=akm20261219'), inStock: true },
  { id: 'M28', code: 'MẪU 28', name: 'Bánh gạo xếp tầng', group: 'Sữa Hokkaido', weight: 190, price: 137000, imageUrl: resolveAssetUrl('assets/products/m28.jpg?v=akm20261219'), inStock: true },
  { id: 'M29', code: 'MẪU 29', name: 'Chocolate nhân chảy', group: 'Sữa Hokkaido', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m29.jpg?v=akm20261219'), inStock: true },

  // 03. Sữa lạnh rượu gạo (MẪU 30 - MẪU 37 · 8 mẫu)
  { id: 'M30', code: 'MẪU 30', name: 'Miếng sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 215, price: 152000, imageUrl: resolveAssetUrl('assets/products/m30.jpg?v=akm20261219'), inStock: true },
  { id: 'M31', code: 'MẪU 31', name: 'Cuộn ốc quế, bánh bao, Swiss roll', group: 'Sữa lạnh rượu gạo', weight: 190, price: 137000, imageUrl: resolveAssetUrl('assets/products/m31.jpg?v=akm20261219'), inStock: true },
  { id: 'M32', code: 'MẪU 32', name: 'Swiss roll đôi', group: 'Sữa lạnh rượu gạo', weight: 140, price: 116000, imageUrl: resolveAssetUrl('assets/products/m32.jpg?v=akm20261219'), inStock: true },
  { id: 'M33', code: 'MẪU 33', name: 'Pudding nhỏ', group: 'Sữa lạnh rượu gạo', weight: 100, price: 91000, imageUrl: resolveAssetUrl('assets/products/m33.jpg?v=akm20261219'), inStock: true },
  { id: 'M34', code: 'MẪU 34', name: 'Cuộn sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m34.jpg?v=akm20261219'), inStock: true },
  { id: 'M35', code: 'MẪU 35', name: 'Gối xếp tầng', group: 'Sữa lạnh rượu gạo', weight: 100, price: 91000, imageUrl: resolveAssetUrl('assets/products/m35.jpg?v=akm20261219'), inStock: true },
  { id: 'M36', code: 'MẪU 36', name: 'Bàn chân mèo', group: 'Sữa lạnh rượu gạo', weight: 180, price: 132000, imageUrl: resolveAssetUrl('assets/products/m36.jpg?v=akm20261219'), inStock: true },
  { id: 'M37', code: 'MẪU 37', name: 'Phô mai sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 130, price: 106000, imageUrl: resolveAssetUrl('assets/products/m37.jpg?v=akm20261219'), inStock: true },

  // 04. Sữa bò (MẪU 38 - MẪU 48 · 11 mẫu)
  { id: 'M38', code: 'MẪU 38', name: 'Miếng sữa Meiji', group: 'Sữa bò', weight: 100, price: 91000, imageUrl: resolveAssetUrl('assets/products/m38.jpg?v=akm20261219'), inStock: true },
  { id: 'M39', code: 'MẪU 39', name: 'Bánh gạo sữa', group: 'Sữa bò', weight: 185, price: 137000, imageUrl: resolveAssetUrl('assets/products/m39.jpg?v=akm20261219'), inStock: true },
  { id: 'M40', code: 'MẪU 40', name: 'Marshmallow sữa', group: 'Sữa bò', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m40.jpg?v=akm20261219'), inStock: true },
  { id: 'M41', code: 'MẪU 41', name: 'Bình sữa', group: 'Sữa bò', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m41.jpg?v=akm20261219'), inStock: true },
  { id: 'M42', code: 'MẪU 42', name: 'Bánh bao sữa', group: 'Sữa bò', weight: 175, price: 132000, imageUrl: resolveAssetUrl('assets/products/m42.jpg?v=akm20261219'), inStock: true },
  { id: 'M43', code: 'MẪU 43', name: 'Bánh cuộn hoa sữa', group: 'Sữa bò', weight: 175, price: 126000, imageUrl: resolveAssetUrl('assets/products/m43.jpg?v=akm20261219'), inStock: true },
  { id: 'M44', code: 'MẪU 44', name: 'Kem ốc quế sữa', group: 'Sữa bò', weight: 175, price: 126000, imageUrl: resolveAssetUrl('assets/products/m44.jpg?v=akm20261219'), inStock: true },
  { id: 'M45', code: 'MẪU 45', name: 'Đầu gấu lông xù', group: 'Sữa bò', weight: 180, price: 132000, imageUrl: resolveAssetUrl('assets/products/m45.jpg?v=akm20261219'), inStock: true },
  { id: 'M46', code: 'MẪU 46', name: 'Toast', group: 'Sữa bò', weight: 100, price: 91000, imageUrl: resolveAssetUrl('assets/products/m46.jpg?v=akm20261219'), inStock: true },
  { id: 'M47', code: 'MẪU 47', name: 'Taiyaki', group: 'Sữa bò', weight: 170, price: 126000, imageUrl: resolveAssetUrl('assets/products/m47.jpg?v=akm20261219'), inStock: true },
  { id: 'M48', code: 'MẪU 48', name: 'Nơ', group: 'Sữa bò', weight: 80, price: 86000, imageUrl: resolveAssetUrl('assets/products/m48.jpg?v=akm20261219'), inStock: true },

  // 05. Sữa đậm (MẪU 49 - MẪU 58 · 10 mẫu)
  { id: 'M49', code: 'MẪU 49', name: 'Toast dài sữa mềm mịn', group: 'Sữa đậm', weight: 190, price: 137000, imageUrl: resolveAssetUrl('assets/products/m49.jpg?v=akm20261219'), inStock: true },
  { id: 'M50', code: 'MẪU 50', name: 'Đậu hũ phô mai', group: 'Sữa đậm', weight: 180, price: 132000, imageUrl: resolveAssetUrl('assets/products/m50.jpg?v=akm20261219'), inStock: true },
  { id: 'M51', code: 'MẪU 51', name: 'Chocolate Meiji', group: 'Sữa đậm', weight: 180, price: 132000, imageUrl: resolveAssetUrl('assets/products/m51.jpg?v=akm20261219'), inStock: true },
  { id: 'M52', code: 'MẪU 52', name: 'Bánh xoắn sữa Hokkaido', group: 'Sữa đậm', weight: 180, price: 132000, imageUrl: resolveAssetUrl('assets/products/m52.jpg?v=akm20261219'), inStock: true },
  { id: 'M53', code: 'MẪU 53', name: 'Toast sữa siêu đậm', group: 'Sữa đậm', weight: 185, price: 137000, imageUrl: resolveAssetUrl('assets/products/m53.jpg?v=akm20261219'), inStock: true },
  { id: 'M54', code: 'MẪU 54', name: 'Bánh cracker sữa Hokkaido', group: 'Sữa đậm', weight: 120, price: 106000, imageUrl: resolveAssetUrl('assets/products/m54.jpg?v=akm20261219'), inStock: true },
  { id: 'M55', code: 'MẪU 55', name: 'Bánh quy tròn sữa siêu đậm', group: 'Sữa đậm', weight: 85, price: 86000, imageUrl: resolveAssetUrl('assets/products/m55.jpg?v=akm20261219'), inStock: true },
  { id: 'M56', code: 'MẪU 56', name: 'Ngôi sao Meiji', group: 'Sữa đậm', weight: 195, price: 142000, imageUrl: resolveAssetUrl('assets/products/m56.jpg?v=akm20261219'), inStock: true },
  { id: 'M57', code: 'MẪU 57', name: 'Thanh chocolate trắng sữa', packagingNote: 'Túi nhám', group: 'Sữa đậm', weight: 185, price: 137000, imageUrl: resolveAssetUrl('assets/products/m57.jpg?v=akm20261219'), inStock: true },
  { id: 'M58', code: 'MẪU 58', name: 'Bánh quy chocolate Butter', group: 'Sữa đậm', weight: 200, price: 142000, imageUrl: resolveAssetUrl('assets/products/m58.jpg?v=akm20261219'), inStock: true },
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
    id: 'r1',
    index: 0,
    tabLabel: 'Trang 1/3',
    pagerLabel: 'Trang 1 / 3',
    title: 'Về việc thanh toán và giá order',
    subtitle: '',
    items: [
      {
        heading: 'Chuyển khoản đủ 100%',
        text: 'Hàng order Buri chỉ nhận chuyển khoản đủ, không nhận cọc. Sau khi đóng order thì Buri đã chốt đơn với hãng nên không hỗ trợ huỷ đơn, hoàn tiền. Các cục dàng cân nhắc kĩ trước khi đặt nhé!',
      },
      {
        heading: 'Đối với cục dàng dưới 18 tuổi',
        text: 'Nếu bạn dưới 18 tuổi, nhớ trao đổi trước và có trách nhiệm với đơn hàng mình đặt nha. Sau khi đã hoàn tất mua hàng theo thỏa thuận, Buri xin phép không giải quyết các khiếu nại từ phụ huynh ạ.',
      },
      {
        heading: 'Giá order',
        text: 'Giá order sẽ thay đổi tuỳ theo tỉ giá đổi tiền, hiện tại Buri đang nhận mốc giá ổn định nhất có thể cho mọi người, nhưng nếu tỉ giá tăng lên cao thì Buri cũng phải điều chỉnh lại giá nhận order. Vậy nên, giá giữa các đợt order có thể sẽ khác nhau, không thể cam kết chắc chắn. Nên các cục dàng cần cân nhắc trước khi mua hàng nhé!',
        highlightNote: 'Giá order chưa bao gồm phí cân và các khoản ship khác (phí cân hiện tại là 25.000/kg)',
      },
    ],
  },
  {
    id: 'r2',
    index: 1,
    tabLabel: 'Trang 2/3',
    pagerLabel: 'Trang 2 / 3',
    title: 'Thời gian nhận hàng & cách hãng mở bán',
    subtitle: '',
    items: [
      {
        sectionTitle: '1. Cách hãng mở bán',
        sectionNote: '(phần này có liên quan đến thời gian nhận hàng)',
        heading: '1. Mở bán có giới hạn:',
        text: '- Giới hạn số lượng: ví dụ hãng thông báo chỉ mở bán 200 cái, hết là hết (không cam kết săn được hình thức này)\n- Giới hạn thời gian: Không giới hạn số lượng sản phẩm nhưng chỉ mở bán trong 5 - 10 phút. Đóng link là không còn order được, cần chờ đợt sau. (Sẽ có hãng không mở thêm đợt sau, còn các hãng có mở thêm thì thường đợt sau sẽ cách vài tháng so với đợt đầu)',
      },
      {
        heading: '2. Mở bán lâu dài',
        text: 'Còn link sản phẩm là còn đặt được, nếu hãng đã gỡ link có nghĩa là không còn mua được nha.',
      },
      {
        heading: 'Khi Buri đóng order',
        text: 'Web đăng kí mua hàng sẽ tự đóng, Buri không nhận thêm đơn. Các cục dàng đợi Buri thông báo nhận đợt sau nhé.',
        isCalloutBox: true,
      },
      {
        sectionTitle: '2. Thời gian nhận hàng',
        heading: '',
        text: 'Các hãng taba sản xuất hàng theo đơn đặt, không sản xuất sẵn (kể cả hãng bán theo hình thức lâu dài). Vậy nên hàng order **mặc định thời gian về hàng lâu** (có thể kéo dài hơn 2 tháng)\nThời gian nhận hàng còn bị ảnh hưởng bởi các yếu tố khác như: kẹt biên, kiểm hoá, thời tiết,... và **Buri không can thiệp vào các yếu tố này** được. Các cục dàng cần cân nhắc kỹ khả năng chờ hàng trước khi đặt nhé.\nTuy nhiên không có nghĩa lúc nào hàng cũng sẽ về lâu, nếu hãng gửi hàng nhanh và vận chuyển thuận lợi thì hàng hoàn toàn có thể về sớm.',
      },
      {
        heading: '',
        text: 'Buri không giải đáp các khiếu nại về thời gian nhận hàng vì đã thông báo đầy đủ các vấn đề về thời gian nhận hàng tại đây',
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

export const VIETNAM_BANKS = [
  { id: 'VCB', bin: '970436', name: 'VIETCOMBANK (VCB)' },
  { id: 'MBB', bin: '970422', name: 'MB Bank (Quân Đội)' },
  { id: 'TCB', bin: '970407', name: 'Techcombank' },
  { id: 'ACB', bin: '970416', name: 'ACB' },
  { id: 'BIDV', bin: '970418', name: 'BIDV' },
  { id: 'TPB', bin: '970423', name: 'TPBank' },
  { id: 'VPB', bin: '970432', name: 'VPBank' },
  { id: 'ICB', bin: '970415', name: 'VietinBank' },
  { id: 'STB', bin: '970403', name: 'Sacombank' },
  { id: 'VIB', bin: '970441', name: 'VIB' },
  { id: 'OCB', bin: '970448', name: 'OCB' },
  { id: 'MSB', bin: '970426', name: 'MSB' },
  { id: 'CAKE', bin: '546034', name: 'CAKE by VPBank' },
];

export const DEFAULT_SHOP_SETTINGS: ShopSettings = {
  brandName: 'Buri Tabadi',
  batchLabel: 'Ăn Khoai Môn',
  sheetId: '1FIZ5VAM2yFn0ZMCld_hguACY0_KDlWwUrKQxkGjrIZ0',
  sheetTab: 'Ăn Khoai Môn',
  gasUrl: 'https://script.google.com/macros/s/AKfycbzKFzznHXqXKrfaEI8k9HeaYr8vuBYpkgTo-QsuGry5WNj6DHLgpo0zHgI_n1oY3UGI/exec',
  bankId: 'VCB',
  bankAccount: '9898902025',
  bankHolder: 'NGUYEN MY DUYEN',
  pageSize: 12,
  weightFeePerKg: 25000,
  paymentMode: 'strict_manual',
};

export const BURI_APPS_SCRIPT_CODE = `// ============================================================================
// BURI TABADI — GOOGLE APPS SCRIPT BRIDGE (Gắn vào file Buri Tabadi - Order)
// 1. Vào Google Sheet -> Tiện ích mở rộng (Extensions) -> Apps Script
// 2. Dán toàn bộ đoạn mã này -> Lưu -> Triển khai (Deploy) -> Ứng dụng web
// 3. Quyền truy cập: Bất kỳ ai (Anyone) -> Copy URL /exec dán vào Cài đặt Shop
// ============================================================================

const SS = SpreadsheetApp.getActiveSpreadsheet();

// 1. Đọc danh sách sản phẩm từ tab "SanPham" HOẶC kiểm tra giao dịch SePay/Casso
function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) ? String(e.parameter.action) : 'products';

  // Kiểm tra trạng thái chuyển khoản tự động từ tab "BienDongSoDu" (Webhook SePay/Casso ghi vào)
  if (action === 'verify_payment') {
    const orderCode = String(e.parameter.order_code || '').trim().toUpperCase();
    const expected = Number(e.parameter.expected_amount || 0);
    const txSheet = SS.getSheetByName('BienDongSoDu');
    let receivedAmount = 0;
    let txRef = '';

    if (txSheet && orderCode) {
      const rows = txSheet.getDataRange().getValues();
      for (let i = 1; i < rows.length; i++) {
        const content = String(rows[i][1] || '').toUpperCase();
        const amount = Number(rows[i][2]) || 0;
        if (content.indexOf(orderCode) !== -1) {
          receivedAmount += amount;
          txRef = String(rows[i][3] || rows[i][0] || '');
        }
      }
    }

    const verified = expected > 0 && receivedAmount >= expected;
    return jsonResponse({
      ok: true,
      order_code: orderCode,
      expected_amount: expected,
      received_amount: receivedAmount,
      shortfall: Math.max(0, expected - receivedAmount),
      tx_ref: txRef,
      verified: verified,
      message: verified
        ? 'Đã xác nhận nhận đủ ' + receivedAmount.toLocaleString('vi-VN') + '₫'
        : (receivedAmount > 0
            ? 'Mới nhận ' + receivedAmount.toLocaleString('vi-VN') + '₫, còn thiếu ' + (expected - receivedAmount).toLocaleString('vi-VN') + '₫'
            : 'Chưa ghi nhận giao dịch khớp mã ' + orderCode)
    });
  }

  // Mặc định: trả danh sách sản phẩm từ tab SanPham
  const sheet = SS.getSheetByName('SanPham');
  if (!sheet) {
    return jsonResponse({ ok: false, message: 'Chưa có tab SanPham trong file Sheet' });
  }
  const rows = sheet.getDataRange().getValues();
  const products = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const isOpen = r[7] === true || String(r[7]).toUpperCase() === 'TRUE' || r[7] === 1;
    if (!isOpen || !r[2]) continue;
    products.push({
      id: String(r[1] || 'SP-' + i),
      code: String(r[1] || 'MẪU ' + String(i).padStart(2, '0')),
      name: String(r[2]),
      group: String(r[0] || 'Mặc định'),
      imageUrl: String(r[3] || ''),
      weight: Number(String(r[4] || '0').replace(/[^0-9.]/g, '')) || 0,
      textureNote: String(r[5] || ''),
      price: Number(String(r[6] || '0').replace(/[^0-9]/g, '')) || 0,
      inStock: true
    });
  }

  return jsonResponse({ ok: true, products: products });
}

// 2. Nhận đơn hàng đã XÁC NHẬN ĐỦ TIỀN & ghi theo đúng cấu trúc 12 cột Buri Tabadi - Order
//    Hoặc nhận webhook từ SePay/Casso lưu vào tab BienDongSoDu
function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');

    // Nhánh A: Webhook từ SePay / Casso (có transferAmount hoặc amount)
    if (data.transferAmount || data.gateway) {
      const txSheet = SS.getSheetByName('BienDongSoDu') || SS.insertSheet('BienDongSoDu');
      if (txSheet.getLastRow() === 0) {
        txSheet.appendRow(['Thời gian', 'Nội dung CK', 'Số tiền', 'Mã GD', 'Ngân hàng']);
      }
      txSheet.appendRow([
        new Date(),
        String(data.content || data.description || ''),
        Number(data.transferAmount || data.amount || 0),
        String(data.referenceCode || data.id || ''),
        String(data.gateway || '')
      ]);
      return jsonResponse({ ok: true, saved_webhook: true });
    }

    // Nhánh B: Đơn hàng từ web Buri Tabadi — CỔNG CHẶN NGHIÊM NGẶT
    const orderSubtotal = Number(data.order_subtotal || 0);
    const paidAmount = Number(data.paid_amount || 0);
    if (!data.daThanhToanDu || paidAmount < orderSubtotal || orderSubtotal <= 0) {
      return jsonResponse({
        ok: false,
        message: 'Từ chối ghi Sheet: Khách chưa chuyển khoản đủ ' + orderSubtotal + '₫'
      });
    }

    const tabName = String(data.sheet_tab || 'Ăn Khoai Môn');
    let sheet = SS.getSheetByName(tabName);
    if (!sheet) {
      sheet = SS.insertSheet(tabName);
      sheet.appendRow(['BURI TABADI - ORDER']);
      sheet.appendRow(['Order: ' + tabName]);
      sheet.appendRow([
        'Tên khách', 'Tên sản phẩm', 'Ghi chú chất', 'Số lượng', 'Giá ord',
        'Đã CK', 'Đã đặt hàng', 'Hãng đã chuyển phát',
        'Đã về kho', 'Tổng số món/khách', 'Đã huỷ', 'Đã hoàn tiền'
      ]);
    }

    const rows = data.sheet_rows || [];
    rows.forEach(function(row) {
      sheet.appendRow(row);
    });

    return jsonResponse({
      ok: true,
      order_code: data.order_code || '',
      rows_written: rows.length,
      message: 'Đã ghi đơn vào tab ' + tabName
    });
  } catch (err) {
    return jsonResponse({ ok: false, message: err.message });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;
