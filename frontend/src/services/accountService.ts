import { storefrontRequest } from './storefrontService'
export interface Profile {
  fullName: string
  email: string
  phoneNumber: string | null
}
export interface Address {
  id: number
  receiverName: string
  phone: string
  province: string
  district: string
  ward: string
  addressLine: string
  isDefault: boolean
}
export const getProfile = () => storefrontRequest<Profile>('account/profile')
export const updateProfile = (
  input: Pick<Profile, 'fullName' | 'phoneNumber'>,
) => storefrontRequest<void>('account/profile', 'PUT', input)
export const changePassword = (input: {
  currentPassword: string
  newPassword: string
}) => storefrontRequest<void>('account/password', 'PUT', input)
export const getAddresses = () =>
  storefrontRequest<Address[]>('account/addresses')
export const saveAddress = (address: Address) =>
  storefrontRequest<void>(
    'account/addresses' + (address.id ? '/' + address.id : ''),
    address.id ? 'PUT' : 'POST',
    address,
  )
export const deleteAddress = (id: number) =>
  storefrontRequest<void>('account/addresses/' + id, 'DELETE')
