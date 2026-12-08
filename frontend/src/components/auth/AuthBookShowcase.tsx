const READING_NOTES = [
  'Kho sách cập nhật tồn kho thực tế theo từng đầu sách.',
  'Giỏ hàng được lưu đồng bộ theo tài khoản của bạn.',
  'Hỗ trợ thanh toán COD và VNPAY, theo dõi đơn hàng rõ ràng.',
] as const

export function AuthBookShowcase() {
  return (
    <aside
      aria-label="Giới thiệu hiệu sách BOOKLY"
      className="relative w-full h-full min-h-[520px] bg-[#F3F0E8] text-[#1A1A1A] p-10 xl:p-16 flex flex-col justify-between select-none"
    >
      {/* Top quiet header */}
      <div className="flex items-center justify-between pb-6 border-b border-[#DCD7CD] text-xs tracking-[0.18em] uppercase text-[#6B6860]">
        <span>Hiệu sách trực tuyến</span>
        <span className="font-mono tracking-widest">BOOKLY</span>
      </div>

      {/* Center calm editorial block */}
      <div className="my-auto py-12 max-w-md space-y-10">
        {/* Minimal line-art open book mark */}
        <svg
          className="w-8 h-8 text-[#1F4E3D]"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H12v18H4.5A2.5 2.5 0 0 1 2 18.5v-13Z" />
          <path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H12v18h7.5a2.5 2.5 0 0 0 2.5-2.5v-13Z" />
        </svg>

        <blockquote className="space-y-4">
          <p className="font-serif text-2xl xl:text-[28px] leading-[1.45] text-[#1A1A1A] font-normal">
            “Một cuốn sách hay là nơi dừng chân bình yên giữa nhịp sống vội vã.”
          </p>
          <footer className="text-xs tracking-wide text-[#6B6860]">
            Tuyển chọn dành cho người đọc tại BOOKLY
          </footer>
        </blockquote>

        <ul className="border-t border-[#DCD7CD] pt-6 space-y-3.5 text-sm text-[#4B4944]">
          {READING_NOTES.map((note) => (
            <li key={note} className="flex items-baseline gap-3 leading-relaxed">
              <span className="font-mono text-xs text-[#1F4E3D] shrink-0" aria-hidden="true">
                —
              </span>
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Bottom quiet colophon */}
      <div className="pt-6 border-t border-[#DCD7CD] flex items-center justify-between text-xs text-[#7A776F]">
        <span>Tĩnh lặng • Tối giản • Minh bạch</span>
        <span className="font-mono">© 2026 BOOKLY</span>
      </div>
    </aside>
  )
}
