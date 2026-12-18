import type { GroupMeta, ProductItem, RulePage, ShopSettings } from '../types/order';

const ASSET_BASE = ((typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './').replace(/\/?$/, '/');
const resolveAssetUrl = (relativePath: string): string => `${ASSET_BASE}${relativePath.replace(/^\/+/, '')}`;

export const BURI_LOGO_IMAGE = resolveAssetUrl('assets/aistudio/image_52522cca.png');
export const APPENDIX_LIQUID_IMAGE = resolveAssetUrl('src/assets/images/appendix_liquid_texture_1797600961880.jpg');

export const GROUP_META_MAP: Record<string, GroupMeta> = {
  'Phô mai dừa tươi': {
    name: 'Phô mai dừa tươi',
    order: 1,
    textureDescription: 'Kem nếp sữa — mềm dẻo, đầm tay, hồi rất chậm',
    imageSrc: resolveAssetUrl('src/assets/images/group_pho_mai_dua_1797600957572.jpg'),
    surfaceTint: '#FFF0F3',
  },
  'Sữa lạnh rượu gạo': {
    name: 'Sữa lạnh rượu gạo',
    order: 2,
    textureDescription: 'Kem nếp sữa — mềm dẻo, đầm tay, hồi rất chậm',
    imageSrc: resolveAssetUrl('src/assets/images/group_sua_lanh_ruou_gao_1797600958318.jpg'),
    surfaceTint: '#FFF4EE',
  },
  'Sữa Hokkaido': {
    name: 'Sữa Hokkaido',
    order: 3,
    textureDescription: 'Bùn kem dưỡng — mềm nhất, hợp tay lực nhẹ',
    imageSrc: resolveAssetUrl('src/assets/images/group_sua_hokkaido_1797600957687.jpg'),
    surfaceTint: '#FFF9E8',
  },
  'Sữa bò': {
    name: 'Sữa bò',
    order: 4,
    textureDescription: 'Kem khô — hơi cản lực, lực tay 3000+ theo hãng',
    imageSrc: resolveAssetUrl('src/assets/images/group_sua_bo_1797600960104.jpg'),
    surfaceTint: '#FDF2F7',
  },
  'Sữa đậm': {
    name: 'Sữa đậm',
    order: 5,
    textureDescription: 'Kem khô — hơi cản lực, lực tay 3000+ theo hãng',
    imageSrc: resolveAssetUrl('src/assets/images/group_sua_dam_1797600959260.jpg'),
    surfaceTint: '#FFF2EE',
  },
};

export const AI_CHI_YU_YUAN_NIE_CATALOG: ProductItem[] = [
  // 1. Phô mai dừa tươi (MẪU 01 - MẪU 15)
  { id: 'M01', code: 'MẪU 01', name: 'Ngôi sao', group: 'Phô mai dừa tươi', weight: 120, price: 101000, inStock: true },
  { id: 'M02', code: 'MẪU 02', name: 'Toast phô mai dừa', group: 'Phô mai dừa tươi', weight: 170, price: 126000, inStock: true },
  { id: 'M03', code: 'MẪU 03', name: 'Phô mai dừa lớn (Túi nhám)', group: 'Phô mai dừa tươi', weight: 340, price: 182000, inStock: true },
  { id: 'M04', code: 'MẪU 04', name: 'Bánh gạo nhỏ', group: 'Phô mai dừa tươi', weight: 110, price: 91000, inStock: true },
  { id: 'M05', code: 'MẪU 05', name: 'Cuộn cá', group: 'Phô mai dừa tươi', weight: 170, price: 126000, inStock: true },
  { id: 'M06', code: 'MẪU 06', name: 'Đầu mèo', group: 'Phô mai dừa tươi', weight: 170, price: 126000, inStock: true },
  { id: 'M07', code: 'MẪU 07', name: 'Swiss roll đôi', group: 'Phô mai dừa tươi', weight: 195, price: 142000, inStock: true },
  { id: 'M08', code: 'MẪU 08', name: 'Cuộn su kem (Túi thực phẩm)', group: 'Phô mai dừa tươi', weight: 175, price: 137000, inStock: true },
  { id: 'M09', code: 'MẪU 09', name: 'Trái tim xếp tầng', group: 'Phô mai dừa tươi', weight: 180, price: 132000, inStock: true },
  { id: 'M10', code: 'MẪU 10', name: 'Oreo dừa', group: 'Phô mai dừa tươi', weight: 120, price: 116000, inStock: true },
  { id: 'M11', code: 'MẪU 11', name: 'Bánh chữ cái nhỏ', group: 'Phô mai dừa tươi', weight: 185, price: 137000, inStock: true },
  { id: 'M12', code: 'MẪU 12', name: 'Bàn chân mèo', group: 'Phô mai dừa tươi', weight: 185, price: 137000, inStock: true },
  { id: 'M13', code: 'MẪU 13', name: 'Cuộn kem đôi', group: 'Phô mai dừa tươi', weight: 175, price: 132000, inStock: true },
  { id: 'M14', code: 'MẪU 14', name: 'Bánh kem dừa (Túi nhám)', group: 'Phô mai dừa tươi', weight: 180, price: 132000, inStock: true },
  { id: 'M15', code: 'MẪU 15', name: 'Cái muỗng dừa', group: 'Phô mai dừa tươi', weight: 195, price: 142000, inStock: true },

  // 2. Sữa lạnh rượu gạo (MẪU 16 - MẪU 23)
  { id: 'M16', code: 'MẪU 16', name: 'Miếng sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 140, price: 121000, inStock: true },
  { id: 'M17', code: 'MẪU 17', name: 'Cuộn ốc quế, bánh bao, Swiss roll', group: 'Sữa lạnh rượu gạo', weight: 215, price: 152000, inStock: true },
  { id: 'M18', code: 'MẪU 18', name: 'Swiss roll đôi', group: 'Sữa lạnh rượu gạo', weight: 190, price: 137000, inStock: true },
  { id: 'M19', code: 'MẪU 19', name: 'Pudding nhỏ', group: 'Sữa lạnh rượu gạo', weight: 100, price: 91000, inStock: true },
  { id: 'M20', code: 'MẪU 20', name: 'Cuộn sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 170, price: 126000, inStock: true },
  { id: 'M21', code: 'MẪU 21', name: 'Gối xếp tầng', group: 'Sữa lạnh rượu gạo', weight: 180, price: 132000, inStock: true },
  { id: 'M22', code: 'MẪU 22', name: 'Bàn chân mèo', group: 'Sữa lạnh rượu gạo', weight: 100, price: 91000, inStock: true },
  { id: 'M23', code: 'MẪU 23', name: 'Phô mai sữa lạnh', group: 'Sữa lạnh rượu gạo', weight: 130, price: 106000, inStock: true },

  // 3. Sữa Hokkaido (MẪU 24 - MẪU 37)
  { id: 'M24', code: 'MẪU 24', name: 'Hộp sữa', group: 'Sữa Hokkaido', weight: 150, price: 121000, inStock: true },
  { id: 'M25', code: 'MẪU 25', name: 'Phô mai Cheese', group: 'Sữa Hokkaido', weight: 170, price: 132000, inStock: true },
  { id: 'M26', code: 'MẪU 26', name: 'Toast lớn sữa siêu đậm', group: 'Sữa Hokkaido', weight: 260, price: 167000, inStock: true },
  { id: 'M27', code: 'MẪU 27', name: 'Pudding Meiji lớn', group: 'Sữa Hokkaido', weight: 200, price: 147000, inStock: true },
  { id: 'M28', code: 'MẪU 28', name: 'Toast ngôi nhà sữa đặc', group: 'Sữa Hokkaido', weight: 175, price: 132000, inStock: true },
  { id: 'M29', code: 'MẪU 29', name: 'Cốc cà phê bánh pancake', group: 'Sữa Hokkaido', weight: 170, price: 126000, inStock: true },
  { id: 'M30', code: 'MẪU 30', name: 'Bánh cake sữa', group: 'Sữa Hokkaido', weight: 240, price: 157000, inStock: true },
  { id: 'M31', code: 'MẪU 31', name: 'Toast vuông nhỏ', group: 'Sữa Hokkaido', weight: 125, price: 106000, inStock: true },
  { id: 'M32', code: 'MẪU 32', name: 'Sữa chua khô', group: 'Sữa Hokkaido', weight: 160, price: 121000, inStock: true },
  { id: 'M33', code: 'MẪU 33', name: 'Sữa tươi thanh trùng', group: 'Sữa Hokkaido', weight: 175, price: 132000, inStock: true },
  { id: 'M34', code: 'MẪU 34', name: 'Kem sữa', group: 'Sữa Hokkaido', weight: 110, price: 91000, inStock: true },
  { id: 'M35', code: 'MẪU 35', name: 'Chocolate trắng', group: 'Sữa Hokkaido', weight: 170, price: 126000, inStock: true },
  { id: 'M36', code: 'MẪU 36', name: 'Bánh gạo xếp tầng', group: 'Sữa Hokkaido', weight: 190, price: 137000, inStock: true },
  { id: 'M37', code: 'MẪU 37', name: 'Chocolate nhân chảy', group: 'Sữa Hokkaido', weight: 170, price: 126000, inStock: true },

  // 4. Sữa bò (MẪU 38 - MẪU 41)
  { id: 'M38', code: 'MẪU 38', name: 'Miếng sữa Meiji', group: 'Sữa bò', weight: 100, price: 91000, inStock: true },
  { id: 'M39', code: 'MẪU 39', name: 'Bánh gạo sữa', group: 'Sữa bò', weight: 185, price: 137000, inStock: true },
  { id: 'M40', code: 'MẪU 40', name: 'Marshmallow sữa', group: 'Sữa bò', weight: 170, price: 126000, inStock: true },
  { id: 'M41', code: 'MẪU 41', name: 'Bình sữa', group: 'Sữa bò', weight: 170, price: 126000, inStock: true },

  // 5. Sữa đậm (MẪU 42 - MẪU 58)
  { id: 'M42', code: 'MẪU 42', name: 'Bánh bao sữa', group: 'Sữa đậm', weight: 175, price: 126000, inStock: true },
  { id: 'M43', code: 'MẪU 43', name: 'Bánh cuộn hoa sữa', group: 'Sữa đậm', weight: 175, price: 132000, inStock: true },
  { id: 'M44', code: 'MẪU 44', name: 'Kem ốc quế sữa', group: 'Sữa đậm', weight: 175, price: 126000, inStock: true },
  { id: 'M45', code: 'MẪU 45', name: 'Đầu gấu lông xù', group: 'Sữa đậm', weight: 180, price: 132000, inStock: true },
  { id: 'M46', code: 'MẪU 46', name: 'Toast', group: 'Sữa đậm', weight: 100, price: 91000, inStock: true },
  { id: 'M47', code: 'MẪU 47', name: 'Taiyaki', group: 'Sữa đậm', weight: 170, price: 126000, inStock: true },
  { id: 'M48', code: 'MẪU 48', name: 'Nơ', group: 'Sữa đậm', weight: 80, price: 86000, inStock: true },
  { id: 'M49', code: 'MẪU 49', name: 'Toast dài sữa mềm mịn', group: 'Sữa đậm', weight: 190, price: 137000, inStock: true },
  { id: 'M50', code: 'MẪU 50', name: 'Đậu hũ phô mai', group: 'Sữa đậm', weight: 180, price: 132000, inStock: true },
  { id: 'M51', code: 'MẪU 51', name: 'Chocolate Meiji', group: 'Sữa đậm', weight: 180, price: 132000, inStock: true },
  { id: 'M52', code: 'MẪU 52', name: 'Bánh xoắn sữa Hokkaido', group: 'Sữa đậm', weight: 180, price: 132000, inStock: true },
  { id: 'M53', code: 'MẪU 53', name: 'Toast sữa siêu đậm', group: 'Sữa đậm', weight: 185, price: 137000, inStock: true },
  { id: 'M54', code: 'MẪU 54', name: 'Bánh cracker sữa Hokkaido', group: 'Sữa đậm', weight: 120, price: 106000, inStock: true },
  { id: 'M55', code: 'MẪU 55', name: 'Bánh quy tròn sữa siêu đậm', group: 'Sữa đậm', weight: 85, price: 86000, inStock: true },
  { id: 'M56', code: 'MẪU 56', name: 'Ngôi sao Meiji', group: 'Sữa đậm', weight: 195, price: 142000, inStock: true },
  { id: 'M57', code: 'MẪU 57', name: 'Thanh chocolate trắng sữa (Túi nhám)', group: 'Sữa đậm', weight: 185, price: 137000, inStock: true },
  { id: 'M58', code: 'MẪU 58', name: 'Bánh quy chocolate Butter', group: 'Sữa đậm', weight: 200, price: 142000, inStock: true },
];

export const BURI_RULE_DECK: RulePage[] = [
  {
    id: 'r1',
    index: 0,
    tabLabel: 'Trang 1/3',
    pagerLabel: 'Trang 1 / 3',
    title: 'Chốt đơn & nhận hàng',
    subtitle: 'Một vài điều nhỏ về thanh toán, phí cân/ship, tỷ giá và thời gian hàng về nha (@BuriTabadi)',
    items: [
      {
        heading: 'Chuyển khoản đủ 100%',
        text: 'Hàng order bên Buri chỉ nhận chuyển khoản đủ 100% nha. Sau khi đóng order thì tui đã chốt đơn với hãng rồi nên không hỗ trợ hủy đơn hay hoàn tiền được, các cục dàng cân nhắc kỹ trước khi đặt nhé.',
      },
      {
        heading: 'Các bạn dưới 18 tuổi',
        text: 'Nếu bạn dưới 18 tuổi, nhớ trao đổi trước và có trách nhiệm với đơn hàng mình đặt nha. Sau khi đã hoàn tất mua hàng theo thỏa thuận, Buri xin phép không giải quyết các khiếu nại từ phụ huynh ạ.',
      },
      {
        heading: 'Phí cân và phí ship',
        text: 'Giá order chưa bao gồm phí cân (hiện tại 25k/kg) và các khoản phí ship khác nha.',
      },
      {
        heading: 'Nếu tỷ giá thay đổi',
        text: 'Tỷ giá thấp thì tui báo được giá tốt hơn. Nếu tỷ giá tăng hơn dự kiến, tui có thể phải báo lại giá. Nếu giá mới không hợp, các cục dàng vẫn có thể đổi ý trước khi tui đóng order nha.',
      },
      {
        heading: 'Thời gian nhận hàng (Chỉ là dự kiến)',
        text: 'Các hãng taba làm theo số lượng đơn đặt chứ không làm sẵn, nên hàng order có thể phải chờ hơi lâu, các bạn cân nhắc kỹ trước khi đặt nha. Hãng làm & gửi sớm, vận chuyển thuận lợi thì hàng về nhanh; còn nếu hãng gửi lâu, tắc biên hay kiểm hóa thì có thể hơn 2 tháng. Tui không can thiệp được việc sản xuất hay vận chuyển nên mọi mốc chỉ là dự kiến chứ không phải cam kết nhé.',
      },
    ],
  },
  {
    id: 'r2',
    index: 1,
    tabLabel: 'Trang 2/3',
    pagerLabel: 'Trang 2 / 3',
    title: 'Cách hãng mở bán',
    subtitle: 'Chia sẻ nhanh cách các hãng mở bán và lịch nhận order của Buri nha (@BuriTabadi)',
    items: [
      {
        heading: '1. Mở bán có giới hạn',
        text: 'Giới hạn số lượng (ví dụ hãng mở 200 cái, hết là hết) hoặc giới hạn thời gian (ví dụ mở link 5–10 phút rồi đóng). Đây là 2 cách phổ biến nhất; đợt 2 thường cách đợt đầu vài tháng nha.',
      },
      {
        heading: '2. Mở bán lâu dài',
        text: 'Còn link là còn đặt được, nhưng đặt được không có nghĩa là hãng gửi hàng ngay nha. Cũng không nhiều hãng bán theo hình thức này đâu ạ.',
      },
      {
        heading: '3. Khi Buri đóng order',
        text: 'Khi Buri thông báo đóng order thì tui không nhận thêm đơn nữa. Các cục dàng đợi Buri thông báo nhận đợt sau nhé.',
      },
      {
        heading: '4. Clip chia sẻ của Buri',
        text: 'Buri thích chia sẻ thêm clip của các hãng cho mọi người xem chung, nhưng đăng clip không đồng nghĩa với đang nhận order nha. Khi nhận order Buri sẽ có thông báo; nếu ghi “đã qua đợt order” là đợt đó không còn đặt được nữa nhé.',
      },
      {
        heading: '5. Order theo yêu cầu',
        text: 'Hiện tại Buri chưa nhận order theo yêu cầu riêng ạ.',
      },
    ],
  },
  {
    id: 'r3',
    index: 2,
    tabLabel: 'Trang 3/3',
    pagerLabel: 'Trang 3 / 3',
    title: 'Tình trạng sản phẩm & khi nhận',
    subtitle: 'Đặc trưng hàng thủ công, bao bì mùa lạnh, chất mềm lỏng và mốc 24 giờ khi nhận hàng (@BuriTabadi)',
    items: [
      {
        heading: 'Tình trạng taba thủ công',
        text: 'Taba là hàng thủ công nên khi đặt, mặc định bé có thể có lỗi nhỏ như bụi, vết cấn nhẹ hay lem màu nhẹ từ khâu sản xuất. Các hãng cũng có lưu ý tương tự trên trang cá nhân, các bạn cân nhắc kỹ trước khi đặt nha.',
      },
      {
        heading: 'Bao bì taba (Tháng 10 – tháng 2)',
        text: 'Khoảng tháng 10 đến tháng 2, thời tiết bên Trung lạnh hơn nên túi taba dễ bục hoặc rách khi vận chuyển. Tui không kiểm soát được việc này; nếu hãng có gửi kèm túi thay thì tui sẽ gửi đủ cho bạn nhé.',
      },
      {
        heading: 'Cấn, nứt khi vận chuyển',
        text: 'Chất sữa chua, kem mềm lỏng rất dễ bị cấn hoặc nứt nhẹ khi đi đường (nếu cấn/nứt nặng, Buri sẽ trao đổi với hãng tùy theo hướng xử lý của hãng nha). Các chất khác về tới Buri vẫn ổn nhưng vẫn có rủi ro vận chuyển; nếu có sự cố gì Buri đều sẽ trao đổi với hãng hỗ trợ bạn nhé.',
      },
      {
        heading: 'Nếu nhận hàng thấy có vấn đề',
        text: 'Các cục dàng nhắn tui trong vòng 24 giờ kể từ lúc nhận hàng để tui xem tình trạng của bé và hỗ trợ kịp thời nha.',
      },
    ],
  },
  {
    id: 'r4',
    index: 3,
    tabLabel: 'Phụ lục',
    pagerLabel: 'Phụ lục · Minh họa thực tế',
    title: 'Phụ lục: Minh họa cho taba chất lỏng',
    subtitle: 'Cùng một em Homie chất sữa chua mua new chụp từ hai góc cho các cục dàng dễ hình dung nè',
    isAppendix: true,
    items: [
      {
        heading: 'Trường hợp thực tế chất sữa chua / kem mềm siêu lỏng',
        text: 'Cục Homie này chất sữa chua, tui mua new đó mà về tay tui nó vậy nè. Tuy nhiên, không có nghĩa là cứ order chất này thì 100% về tay sẽ bị như thế này nhé, tui sẽ luôn nhờ hãng đóng gói kỹ hết mức có thể nha.',
      },
      {
        heading: 'Lưu ý tham khảo trước khi chọn',
        text: 'Đây là một trường hợp thực tế để các bạn tham khảo trước khi chọn chất mềm lỏng, không phải đơn nào cũng sẽ như vậy đâu ạ.',
      },
    ],
  },
];

export const VIETNAM_BANKS = [
  { id: 'MBB', bin: '970422', name: 'MB Bank (Quân Đội)' },
  { id: 'VCB', bin: '970436', name: 'Vietcombank' },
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
  batchLabel: 'Ai Chi Yu Yuan Nie',
  sheetId: '1FIZ5VAM2yFn0ZMCld_hguACY0_KDlWwUrKQxkGjrIZ0',
  sheetTab: 'Ai Chi Yu Yuan Nie',
  gasUrl: '',
  bankId: 'MBB',
  bankAccount: '090123456789',
  bankHolder: 'BURI TABADI',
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

// 2. Nhận đơn hàng đã XÁC NHẬN ĐỦ TIỀN & ghi theo đúng cấu trúc 13 cột Buri Tabadi - Order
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

    const tabName = String(data.sheet_tab || 'Ai Chi Yu Yuan Nie');
    let sheet = SS.getSheetByName(tabName);
    if (!sheet) {
      sheet = SS.insertSheet(tabName);
      sheet.appendRow([
        'Tên khách', 'Tên sản phẩm', 'Ghi chú chất', 'Số lượng', 'Giá ord',
        'Tổng tiền/khách', 'Đã CK', 'Đã đặt hàng', 'Hãng đã chuyển phát',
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
