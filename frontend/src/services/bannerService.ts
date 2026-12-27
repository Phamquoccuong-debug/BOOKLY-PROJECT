import { storefrontRequest } from './storefrontService'

export interface HeroBanner {
  id: number
  eyebrow: string | null
  title: string
  subtitle: string | null
  imageUrl: string
  ctaLabel: string | null
  ctaLink: string | null
  displayOrder: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface SaveHeroBannerInput {
  eyebrow: string | null
  title: string
  subtitle: string | null
  imageUrl: string
  ctaLabel: string | null
  ctaLink: string | null
  displayOrder: number
  isActive: boolean
}

export const getPublicBanners = () => storefrontRequest<HeroBanner[]>('banners')

export const getAdminBanners = () =>
  storefrontRequest<HeroBanner[]>('admin/banners')

export const createHeroBanner = (input: SaveHeroBannerInput) =>
  storefrontRequest<HeroBanner>('admin/banners', 'POST', input)

export const updateHeroBanner = (id: number, input: SaveHeroBannerInput) =>
  storefrontRequest<HeroBanner>(`admin/banners/${id}`, 'PUT', input)

export const toggleHeroBannerStatus = (id: number, isActive: boolean) =>
  storefrontRequest<HeroBanner>(`admin/banners/${id}/status`, 'PATCH', {
    isActive,
  })

export const deleteHeroBanner = (id: number) =>
  storefrontRequest<void>(`admin/banners/${id}`, 'DELETE')
