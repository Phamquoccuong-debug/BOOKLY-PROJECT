import { SAMPLE_BOOKS } from '../../pages/Books/data/booksData'

// Pick 6 distinct books for the collage display
const SHOWCASE_BOOKS = [
  SAMPLE_BOOKS[0], // The Midnight Library
  SAMPLE_BOOKS[1], // Atomic Habits
  SAMPLE_BOOKS[2], // The Psychology of Money
  SAMPLE_BOOKS[4], // Project Hail Mary
  SAMPLE_BOOKS[5], // The Creative Act
  SAMPLE_BOOKS[7], // Designing Data-Intensive Applications
]

export function AuthBookShowcase() {
  return (
    <div className="relative w-full h-full min-h-[480px] lg:min-h-[640px] bg-gradient-to-br from-[#1E232A] via-[#25272B] to-[#16181C] p-6 sm:p-8 lg:p-10 flex flex-col justify-between overflow-hidden select-none">
      {/* Decorative ambient color spots */}
      <div
        className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-[#3457E5]/20 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-[#F5D66B]/15 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 rounded-full bg-[#F4775B]/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Subtle background grid pattern */}
      <div
        className="absolute inset-0 opacity-[0.04] pointer-events-none bg-[radial-gradient(#FFF8EF_1px,transparent_1px)] [background-size:16px_16px]"
        aria-hidden="true"
      />

      {/* Top Editorial Pill */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs font-semibold text-white/90 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-[#F5D66B] animate-pulse" />
          <span>Curated Reading Collection</span>
        </div>
        <span className="text-[11px] font-mono tracking-widest text-[#B9DDCC] uppercase">
          BOOKLY PRESS
        </span>
      </div>

      {/* Central Visual: Staggered Book Cover Grid / Collage */}
      <div className="relative z-10 my-auto py-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 sm:gap-4 max-w-lg mx-auto">
          {SHOWCASE_BOOKS.map((book, idx) => {
            // Apply slight editorial rotation and transform offsets to create depth
            const rotationClasses = [
              '-rotate-2 hover:rotate-0',
              'rotate-1 hover:rotate-0 translate-y-2',
              '-rotate-1 hover:rotate-0',
              'rotate-2 hover:rotate-0 -translate-y-1',
              '-rotate-2 hover:rotate-0 translate-y-1',
              'rotate-1 hover:rotate-0',
            ]
            const rotation = rotationClasses[idx % rotationClasses.length]

            return (
              <div
                key={book.id}
                className={`group relative aspect-[2/3] rounded-xl sm:rounded-2xl p-3 sm:p-3.5 flex flex-col justify-between border border-white/15 shadow-xl transition-all duration-300 ${book.coverBg} ${rotation}`}
              >
                {/* Book Spine highlight */}
                <div
                  className="absolute left-0 top-0 bottom-0 w-1.5 bg-black/25 rounded-l-xl pointer-events-none"
                  aria-hidden="true"
                />

                {/* Top Badge */}
                <div className="flex items-center justify-between text-[9px] font-bold tracking-wider uppercase pl-1">
                  <span
                    className="truncate max-w-[80px]"
                    style={{ color: book.coverAccent }}
                  >
                    {book.category}
                  </span>
                </div>

                {/* Book Spine & Center Title */}
                <div className="space-y-1 my-auto pl-1">
                  <h3 className="text-xs sm:text-sm font-black leading-snug tracking-tight line-clamp-2">
                    {book.title}
                  </h3>
                  <p className="text-[10px] sm:text-[11px] opacity-75 font-medium truncate">
                    {book.author}
                  </p>
                </div>

                {/* Bottom detail */}
                <div className="flex items-center justify-between text-[9px] pt-1 border-t border-white/10 pl-1 font-mono opacity-80">
                  <span>{book.priceFormatted}</span>
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: book.coverAccent }} />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Bottom Quote & Readers note */}
      <div className="relative z-10 bg-white/10 backdrop-blur-md rounded-2xl p-4 border border-white/15 space-y-1.5 shadow-sm">
        <div className="flex items-center gap-1 text-[#F5D66B] text-xs">
          {'★'.repeat(5)}
          <span className="text-[11px] font-bold text-white/90 ml-1.5">
            5.0 rating from 1,200+ readers
          </span>
        </div>
        <p className="text-xs sm:text-sm text-white/85 font-medium leading-relaxed italic">
          "A sanctuary for curious minds. Books delivered with care, curated with intention."
        </p>
      </div>
    </div>
  )
}

