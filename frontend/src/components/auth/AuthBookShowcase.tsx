const READING_NOTES = [
  'Kho sách cập nhật tồn kho thực tế theo từng đầu sách.',
  'Giỏ hàng, sổ địa chỉ và danh sách yêu thích lưu đồng bộ theo tài khoản.',
  'Đọc thử trang mẫu trực tuyến, hỗ trợ thanh toán COD và VNPAY.',
] as const

export function AuthBookShowcase() {
  return (
    <aside
      aria-label="Giới thiệu hiệu sách BooKory"
      className="relative w-full h-full min-h-[540px] bg-[#F6EDE0] text-[#1E1E1E] p-10 xl:p-16 flex flex-col justify-between select-none"
    >
      <div className="flex items-center justify-between pb-6 border-b border-[#E8E1D8] text-xs font-semibold tracking-[0.14em] uppercase text-[#B83A2E]">
        <span>Hiệu sách trực tuyến</span>
        <span>BooKory</span>
      </div>

      <div className="my-auto py-10 max-w-md space-y-8">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-[#FFF0ED] border border-[#F65D4E]/30 flex items-center justify-center text-[#F65D4E] shrink-0">
            <svg
              className="w-6 h-6"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v18H4.5A2.5 2.5 0 0 1 2 18.5v-13Z" />
              <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H12v18h7.5a2.5 2.5 0 0 0 2.5-2.5v-13Z" />
            </svg>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#B83A2E]">
              Mở trang sách · Mở ngàn thế giới
            </p>
            <p className="text-sm text-[#666666] mt-0.5">
              Tuyển chọn đầu sách chất lượng dành cho người đọc Việt
            </p>
          </div>
        </div>

        <blockquote className="space-y-3">
          <p className="font-serif text-2xl xl:text-[28px] leading-[1.45] text-[#1E1E1E] font-normal">
            “Một cuốn sách hay là nơi dừng chân bình yên giữa nhịp sống vội vã.”
          </p>
          <footer className="text-xs font-medium text-[#666666]">
            — Góc tuyển chọn của biên tập viên BooKory
          </footer>
        </blockquote>

        <div className="rounded-xl bg-white/85 border border-[#E8E1D8] p-5 space-y-3">
          {READING_NOTES.map((note) => (
            <div key={note} className="flex items-start gap-2.5 text-sm text-[#374151]">
              <span
                className="mt-1.5 w-1.5 h-1.5 rounded-full bg-[#F65D4E] shrink-0"
                aria-hidden="true"
              />
              <span className="leading-relaxed">{note}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-6 border-t border-[#E8E1D8] flex items-center justify-between text-xs text-[#666666]">
        <span>Sách hay · Giá tốt · Giao nhanh toàn quốc</span>
        <span>© 2026 BooKory</span>
      </div>
    </aside>
  )
}
