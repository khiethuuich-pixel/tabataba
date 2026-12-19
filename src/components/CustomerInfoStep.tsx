import { useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { BURI_LOGO_IMAGE } from '../data/catalog';
import type { CustomerInfo } from '../types/order';
import { validateCustomerInfo, type CustomerValidationErrors } from '../utils/orderLogic';

interface CustomerInfoStepProps {
  batchLabel: string;
  customer: CustomerInfo;
  onChangeCustomer: (customer: CustomerInfo) => void;
  onBackToRules: () => void;
  onProceedToCatalog: () => void;
}

export function CustomerInfoStep({
  batchLabel,
  customer,
  onChangeCustomer,
  onBackToRules,
  onProceedToCatalog,
}: CustomerInfoStepProps) {
  const [errors, setErrors] = useState<CustomerValidationErrors>({});
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);

  const handleField = (field: 'name' | 'contact', value: string) => {
    const next: CustomerInfo = { ...customer, [field]: value, note: '' };
    onChangeCustomer(next);
    if (attemptedSubmit) {
      setErrors(validateCustomerInfo(next));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setAttemptedSubmit(true);

    const validation = validateCustomerInfo(customer);
    setErrors(validation);
    if (Object.keys(validation).length > 0) {
      return;
    }

    onProceedToCatalog();
  };

  return (
    <main className="w-full max-w-xl mx-auto px-3 sm:px-6 py-5 sm:py-12">
      <form
        onSubmit={handleSubmit}
        noValidate
        className="bg-white border-2 border-[#F5CBD8] shadow-[0_4px_0_#FCE3EB] rounded-3xl p-4 sm:p-8 space-y-5 sm:space-y-6"
      >
        {/* Header with Mascot */}
        <div className="flex items-center gap-3.5 sm:gap-4 pb-4 sm:pb-5 border-b border-dashed border-[#F5CBD8]">
          <div className="shrink-0 rounded-full p-0.5 bg-white ring-2 ring-[#F89BB4]">
            <img
              src={BURI_LOGO_IMAGE}
              alt="Logo Buri Tabadi"
              referrerPolicy="no-referrer"
              className="w-12 h-12 sm:w-16 sm:h-16 rounded-full object-cover bg-[#FFE9F0]"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#18804E] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Đã xác nhận đọc đủ 3/3 trang lưu ý</span>
            </p>
            <h1 className="mt-1 font-display text-xl sm:text-3xl font-bold text-[#3B2118] leading-snug">
              Điền thông tin của cục dàng ở đây nhaa
            </h1>
            <p className="text-xs sm:text-sm text-[#7A554A] mt-0.5">
              Đợt mở order {batchLabel}
            </p>
          </div>
        </div>

        <div className="space-y-2.5 text-sm text-[#5C3B31] leading-relaxed">
          <p>
            Điền đúng thông tin: họ tên (kèm tên tài khoản Zalo) - số điện thoại. Buri sẽ thông báo qua Zalo của bạn khi hàng về nha.
          </p>
          <p className="font-bold text-[#B02458] bg-[#FFF0F5] border border-[#F4A6BE] px-4 py-3 rounded-2xl">
            Đơn sẽ được ghi nhận sau khi bạn hoàn tất thanh toán ở bước cuối - Nếu chưa thanh toán, đơn sẽ không được ghi nhận
          </p>
        </div>

        {/* Only 2 Required Customer Fields */}
        <div className="space-y-4">
          <div>
            <label htmlFor="customer-name" className="block text-xs font-bold text-[#4A2E25] mb-1.5">
              Tên khách hàng (điền kèm tên Zalo) <span className="text-[#D43F6B]">*</span>
            </label>
            <input
              id="customer-name"
              type="text"
              required
              autoComplete="name"
              value={customer.name}
              onChange={(e) => handleField('name', e.target.value)}
              placeholder="Ví dụ: Nguyễn Tường Vy (Zalo: Tường Vy)"
              className={`w-full px-3.5 sm:px-4 py-3 text-base sm:text-sm bg-[#FFF8FA] border-2 rounded-2xl text-[#3B2118] placeholder:text-[#B5948B] focus:outline-none focus:bg-white focus:border-[#F47A9A] transition-colors ${
                errors.name ? 'border-[#C82838]' : 'border-[#F3D2DC]'
              }`}
            />
            {errors.name && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-[#C82838]">
                {errors.name}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="customer-contact" className="block text-xs font-bold text-[#4A2E25] mb-1.5">
              Số điện thoại (link Zalo) <span className="text-[#D43F6B]">*</span>
            </label>
            <input
              id="customer-contact"
              type="text"
              required
              autoComplete="tel"
              value={customer.contact}
              onChange={(e) => handleField('contact', e.target.value)}
              placeholder="Ví dụ: 0912345678 hoặc zalo.me/0912345678"
              className={`w-full px-3.5 sm:px-4 py-3 text-base sm:text-sm bg-[#FFF8FA] border-2 rounded-2xl text-[#3B2118] placeholder:text-[#B5948B] focus:outline-none focus:bg-white focus:border-[#F47A9A] transition-colors ${
                errors.contact ? 'border-[#C82838]' : 'border-[#F3D2DC]'
              }`}
            />
            {errors.contact && (
              <p role="alert" className="mt-1.5 text-xs font-semibold text-[#C82838]">
                {errors.contact}
              </p>
            )}
          </div>
        </div>

        {/* Navigation Actions */}
        <div className="pt-2 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBackToRules}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-[#5C3B31] bg-[#FFEFF4] hover:bg-[#FFE0EA] active:scale-[0.98] border border-[#F5C5D4] rounded-2xl transition-all whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Xem lại lưu ý</span>
          </button>

          <button
            type="submit"
            className="min-h-[48px] flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-[#D43F6B] hover:bg-[#BE315B] shadow-[0_3px_0_#9E2448] active:translate-y-[1px] active:scale-[0.99] rounded-2xl transition-all whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D43F6B]"
          >
            <span>Tiếp tục chọn đồ</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </form>
    </main>
  );
}
