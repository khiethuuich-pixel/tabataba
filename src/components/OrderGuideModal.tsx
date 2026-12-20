import { useEffect } from 'react';
import { ArrowRight, PackageSearch, QrCode, ShoppingBag, X } from 'lucide-react';
import { BURI_LOGO_IMAGE } from '../data/catalog';
import guideStepShopImg from '../assets/images/guide_step_shop_1797784638971.jpg';
import guideStepPayImg from '../assets/images/guide_step_pay_1797784640777.jpg';
import guideStepTrackImg from '../assets/images/guide_step_track_1797784640874.jpg';

interface OrderGuideModalProps {
  open: boolean;
  customerName?: string;
  onConfirm: () => void;
}

const GUIDE_STEPS = [
  {
    number: 1,
    title: 'Chọn sản phẩm',
    icon: ShoppingBag,
    imageSrc: guideStepShopImg,
    imageAlt: 'Minh họa bước 1 chọn sản phẩm squishy vào giỏ hàng',
    points: [
      'Chọn nhóm chất hoặc tìm mẫu bạn thích, rồi bấm nút “Chọn” (dùng nút + / - để chỉnh số lượng).',
      'Kiểm tra lại tổng số món và tổng tiền ở thanh giỏ hàng phía dưới, sau đó bấm “Thanh toán QR”.',
    ],
  },
  {
    number: 2,
    title: 'Thanh toán & tải ảnh bill',
    icon: QrCode,
    imageSrc: guideStepPayImg,
    imageAlt: 'Minh họa bước 2 quét mã QR thanh toán và tải ảnh bill chuyển khoản',
    points: [
      <>
        Quét mã VietQR trên màn hình (hoặc chuyển khoản đúng số tiền và nội dung mã đơn).{' '}
        <strong className="font-bold text-[#C8235A]">
          Sau khi chuyển khoản, chụp/lưu lại ảnh bill.
        </strong>
      </>,
      'Tải ảnh bill lên cổng xác thực và bấm “Gửi đơn hàng”. Đơn chỉ được ghi nhận sau khi xác thực đủ 100%.',
    ],
  },
  {
    number: 3,
    title: 'Theo dõi đơn hàng',
    icon: PackageSearch,
    imageSrc: guideStepTrackImg,
    imageAlt: 'Minh họa bước 3 theo dõi hành trình và tiến độ đơn hàng',
    points: [
      'Mở mục “Theo dõi đơn hàng” trên thanh menu, nhập tên hoặc số điện thoại để tra cứu đơn bất cứ lúc nào.',
      'Xem trực tiếp tiến độ cập nhật từng giai đoạn: Đã CK → Đã đặt hàng → Hãng đã chuyển phát → Đã về kho.',
    ],
  },
] as const;

export function OrderGuideModal({ open, customerName, onConfirm }: OrderGuideModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onConfirm();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onConfirm]);

  if (!open) return null;

  const trimmedName = customerName?.trim();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-guide-title"
      data-testid="order-guide-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#3B2118]/50 backdrop-blur-xs"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-white border-2 border-[#F5CBD8] shadow-[0_12px_36px_rgba(59,33,24,0.2)] rounded-3xl overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#FFEFF4] border-b-2 border-dashed border-[#F5CBD8] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={BURI_LOGO_IMAGE}
              alt="Logo Buri Tabadi"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover ring-2 ring-[#F89BB4] bg-white shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#D43F6B]">
                {trimmedName ? `Chào ${trimmedName} nha!` : 'Hướng dẫn nhanh trước khi đặt'}
              </p>
              <h2
                id="order-guide-title"
                className="font-display text-lg sm:text-xl font-extrabold text-[#9E1F4E] leading-tight"
              >
                HƯỚNG DẪN CÁC BƯỚC ĐẶT HÀNG
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onConfirm}
            aria-label="Đóng hướng dẫn"
            className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-[#7A554A] hover:bg-white/80 hover:text-[#3B2118] transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* 3-Step Visual Walkthrough with Illustrations */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-3.5">
          <p className="text-xs sm:text-sm text-[#5C3B31] leading-relaxed">
            Bạn đã hoàn tất đọc lưu ý và điền thông tin rồi! Chỉ còn <strong className="text-[#C82E61]">3 bước đơn giản</strong> dưới đây để hoàn thành đơn hàng cùng Buri nha:
          </p>

          <ol className="space-y-3.5">
            {GUIDE_STEPS.map((stepItem) => {
              const Icon = stepItem.icon;
              return (
                <li
                  key={stepItem.number}
                  className="rounded-2xl border-2 border-[#F5CBD8] bg-[#FFFBFD] p-3.5 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5"
                >
                  <div className="w-full sm:w-36 aspect-[4/3] rounded-xl overflow-hidden bg-[#FFF5F8] border border-[#F5CBD8] shrink-0">
                    <img
                      src={stepItem.imageSrc}
                      alt={stepItem.imageAlt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-[#C82E61]">
                        <Icon className="w-3.5 h-3.5 text-[#D43F6B]" aria-hidden="true" />
                        <span>Bước {stepItem.number}</span>
                      </span>
                      <span aria-hidden="true" className="text-[#E0B7C5]">·</span>
                      <h3 className="font-display text-sm sm:text-base font-bold text-[#9E1F4E]">
                        {stepItem.title}
                      </h3>
                    </div>

                    <div className="space-y-1">
                      {stepItem.points.map((point, idx) => (
                        <p key={idx} className="text-xs sm:text-[13.5px] leading-relaxed text-[#5C3B31] pl-3.5 relative">
                          <span
                            aria-hidden="true"
                            className="absolute left-0 top-[0.55em] w-1.5 h-1.5 rounded-full bg-[#E85B88]"
                          />
                          {point}
                        </p>
                      ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Footer CTA */}
        <div className="px-4 sm:px-6 py-4 bg-[#FFF8FA] border-t border-dashed border-[#F5CBD8] shrink-0">
          <button
            type="button"
            data-testid="guide-start-shopping-btn"
            onClick={onConfirm}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 text-sm sm:text-base font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] active:scale-[0.99] rounded-2xl transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
          >
            <span>Đã hiểu, bắt đầu chọn sản phẩm</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
