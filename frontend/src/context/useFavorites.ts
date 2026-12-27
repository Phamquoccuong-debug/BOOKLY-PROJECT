import { useContext } from 'react'
import { FavoritesContext } from './favoritesTypes'

export function useFavorites() {
  const value = useContext(FavoritesContext)
  if (!value) throw Error('FavoritesProvider missing')
  return value
}
