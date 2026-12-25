import { useFavorites } from '../../context/FavoritesContext'
export function FavoriteButton({
  bookId,
  className = 'bk-heart',
}: {
  bookId: number
  className?: string
}) {
  const { ids, loading, pending, error, toggle } = useFavorites(),
    liked = ids.includes(bookId)
  return (
    <>
      <button
        className={className + (liked ? ' liked' : '')}
        type="button"
        disabled={loading || pending.includes(bookId)}
        aria-label={liked ? 'Bỏ yêu thích' : 'Thêm yêu thích'}
        aria-pressed={liked}
        title={liked ? 'Bỏ yêu thích' : 'Thêm yêu thích'}
        onClick={() => void toggle(bookId)}
      >
        {liked ? '♥' : '♡'}
      </button>
      {error && (
        <span role="status" className="sr-only">
          {error}
        </span>
      )}
    </>
  )
}
