import { useEffect, useState } from 'react'
import { resolveMediaUrl } from '../../../config/api'
import {
  getAdminBookPreview,
  saveBookPreviewPages,
  type SaveBookPreviewPageItem,
} from '../../../services/previewService'
import { uploadImage } from '../../../services/uploadService'

interface BookPreviewEditorModalProps {
  bookId: number
  bookTitle: string
  onClose: () => void
  onSaved: (pageCount: number) => void
}

interface EditablePage {
  localKey: string
  title: string
  content: string
  imageUrl: string
}

const MAX_PAGES = 5

function createEmptyPage(): EditablePage {
  return {
    localKey: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title: '',
    content: '',
    imageUrl: '',
  }
}

export function BookPreviewEditorModal({
  bookId,
  bookTitle,
  onClose,
  onSaved,
}: BookPreviewEditorModalProps) {
  const [pages, setPages] = useState<EditablePage[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploadingKey, setUploadingKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    void (async () => {
      await Promise.resolve()
      if (!active) return
      setLoading(true)
      setError(null)
      try {
        const res = await getAdminBookPreview(bookId)
        if (!active) return
        setPages(
          res.pages.map((p) => ({
            localKey: `page-${p.id}-${p.pageNumber}`,
            title: p.title ?? '',
            content: p.content ?? '',
            imageUrl: p.imageUrl ?? '',
          })),
        )
      } catch (e) {
        if (!active) return
        setError(
          e instanceof Error
            ? e.message
            : 'Không thể tải danh sách trang đọc thử.',
        )
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [bookId])

  const updatePage = (localKey: string, patch: Partial<EditablePage>) => {
    setPages((prev) =>
      prev.map((page) =>
        page.localKey === localKey ? { ...page, ...patch } : page,
      ),
    )
  }

  const movePage = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= pages.length) return
    setPages((prev) => {
      const next = [...prev]
      const [item] = next.splice(index, 1)
      next.splice(target, 0, item)
      return next
    })
  }

  const removePage = (localKey: string) => {
    setPages((prev) => prev.filter((p) => p.localKey !== localKey))
  }

  const handleUploadPageImage = async (localKey: string, file: File | null) => {
    if (!file) return
    setUploadingKey(localKey)
    setError(null)
    try {
      const result = await uploadImage(file, 'previews')
      updatePage(localKey, { imageUrl: result.url })
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Không thể tải ảnh trang đọc thử.',
      )
    } finally {
      setUploadingKey(null)
    }
  }

  const handleSave = async () => {
    setError(null)

    for (let i = 0; i < pages.length; i++) {
      const p = pages[i]
      if (!p.content.trim() && !p.imageUrl.trim()) {
        setError(
          `Trang đọc thử số ${i + 1} cần có ít nhất ảnh trang sách hoặc nội dung trích đoạn.`,
        )
        return
      }
    }

    const payload: SaveBookPreviewPageItem[] = pages.map((p) => ({
      title: p.title.trim() || null,
      content: p.content.trim() || null,
      imageUrl: p.imageUrl.trim() || null,
    }))

    setSaving(true)
    try {
      const saved = await saveBookPreviewPages(bookId, payload)
      onSaved(saved.pages.length)
    } catch (e) {
      setError(
        e instanceof Error ? e.message : 'Không thể lưu các trang đọc thử.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-editor-modal-title"
    >
      <div className="w-full max-w-3xl bg-[#FFFDF9] rounded-3xl border border-[#E8DFC9] p-6 sm:p-7 space-y-5 shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <span className="text-xs font-bold uppercase tracking-wider text-[#3457E5]">
              Quản lý trang đọc thử (tối đa {MAX_PAGES} trang)
            </span>
            <h2
              id="preview-editor-modal-title"
              className="text-xl font-black text-[#25272B] truncate mt-0.5"
            >
              {bookTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Đóng quản lý trang đọc thử"
            className="p-1.5 rounded-lg text-[#25272B]/60 hover:text-[#25272B] cursor-pointer"
          >
            ✕
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-[#F4775B]/15 border border-[#F4775B]/35 px-3.5 py-2.5 text-xs font-semibold text-[#C0421F]"
          >
            {error}
          </div>
        )}

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {loading ? (
            <div className="py-10 text-center text-sm text-[#25272B]/60">
              Đang tải trang đọc thử...
            </div>
          ) : pages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#D8CBB2] bg-[#FFF8EF] p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-[#25272B]">
                Sách này chưa có trang đọc thử nào.
              </p>
              <p className="text-xs text-[#25272B]/65">
                Bạn có thể thêm 1–5 trang gồm ảnh chụp trang sách và/hoặc đoạn
                văn bản trích dẫn để khách hàng xem trước.
              </p>
              <button
                type="button"
                onClick={() => setPages([createEmptyPage()])}
                className="px-4 py-2 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold cursor-pointer"
              >
                + Thêm trang đọc thử đầu tiên
              </button>
            </div>
          ) : (
            pages.map((page, index) => (
              <div
                key={page.localKey}
                className="rounded-2xl border border-[#E8DFC9] bg-white p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-[#3457E5]">
                    Trang {index + 1}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => movePage(index, -1)}
                      disabled={index === 0 || saving}
                      className="px-2 py-1 rounded-lg border border-[#E8DFC9] text-xs font-bold text-[#25272B] disabled:opacity-40 cursor-pointer"
                      title="Đưa lên"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      onClick={() => movePage(index, 1)}
                      disabled={index === pages.length - 1 || saving}
                      className="px-2 py-1 rounded-lg border border-[#E8DFC9] text-xs font-bold text-[#25272B] disabled:opacity-40 cursor-pointer"
                      title="Đưa xuống"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      onClick={() => removePage(page.localKey)}
                      disabled={saving}
                      className="px-2.5 py-1 rounded-lg border border-[#F4775B]/35 bg-[#F4775B]/10 text-xs font-bold text-[#C0421F] cursor-pointer"
                    >
                      Xóa trang
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase text-[#25272B]/70">
                    Tiêu đề trang / tên chương (tùy chọn)
                  </label>
                  <input
                    type="text"
                    maxLength={150}
                    value={page.title}
                    onChange={(e) =>
                      updatePage(page.localKey, { title: e.target.value })
                    }
                    placeholder="VD: Chương 1 — Lời mở đầu"
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold uppercase text-[#25272B]/70">
                    Ảnh trang sách (JPG / PNG / WebP tối đa 5 MB)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      maxLength={1000}
                      value={page.imageUrl}
                      onChange={(e) =>
                        updatePage(page.localKey, { imageUrl: e.target.value })
                      }
                      placeholder="Tải ảnh lên hoặc dán URL ảnh..."
                      className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[#FFFDF9] border border-[#E8DFC9] text-xs text-[#25272B]"
                    />
                    <label className="px-3.5 py-2 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold cursor-pointer shrink-0">
                      {uploadingKey === page.localKey
                        ? 'Đang tải...'
                        : 'Tải ảnh lên'}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        disabled={uploadingKey === page.localKey || saving}
                        onChange={(e) => {
                          const selected = e.target.files?.[0] ?? null
                          e.target.value = ''
                          void handleUploadPageImage(page.localKey, selected)
                        }}
                      />
                    </label>
                    {page.imageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          updatePage(page.localKey, { imageUrl: '' })
                        }
                        className="px-2.5 py-2 rounded-xl border border-[#E8DFC9] text-xs font-bold text-[#C0421F] cursor-pointer"
                      >
                        Gỡ ảnh
                      </button>
                    )}
                  </div>
                  {page.imageUrl && (
                    <div className="pt-1">
                      <img
                        src={resolveMediaUrl(page.imageUrl)}
                        alt={`Xem trước trang ${index + 1}`}
                        className="h-28 w-auto rounded-lg border border-[#E8DFC9] object-contain bg-[#FAF6EE]"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold uppercase text-[#25272B]/70">
                    Nội dung trích đoạn văn bản (tùy chọn nếu đã có ảnh)
                  </label>
                  <textarea
                    rows={4}
                    maxLength={8000}
                    value={page.content}
                    onChange={(e) =>
                      updatePage(page.localKey, { content: e.target.value })
                    }
                    placeholder="Nhập đoạn trích đọc thử cho trang này..."
                    className="w-full px-3 py-2 rounded-xl bg-[#FFFDF9] border border-[#E8DFC9] text-sm text-[#25272B]"
                  />
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E8DFC9]">
          <button
            type="button"
            onClick={() => setPages((prev) => [...prev, createEmptyPage()])}
            disabled={pages.length >= MAX_PAGES || loading || saving}
            className="px-4 py-2 rounded-xl border border-[#3457E5]/40 bg-[#3457E5]/5 text-xs font-bold text-[#3457E5] hover:bg-[#3457E5]/10 disabled:opacity-45 cursor-pointer"
          >
            + Thêm trang ({pages.length}/{MAX_PAGES})
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl border border-[#E8DFC9] bg-white text-xs font-bold text-[#25272B] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || loading || Boolean(uploadingKey)}
              className="px-5 py-2.5 rounded-xl bg-[#3457E5] hover:bg-[#2844BC] text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Đang lưu...' : 'Lưu trang đọc thử'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
