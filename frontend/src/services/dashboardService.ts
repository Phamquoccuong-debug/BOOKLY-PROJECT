import { storefrontRequest } from './storefrontService'

export interface DashboardSummary {
  periodRevenue: number
  allTimeRevenue: number
  totalOrders: number
  completedOrders: number
  pendingOrders: number
  cancelledOrders: number
  averageOrderValue: number
  totalBooksSold: number
  activeBooksCount: number
  lowStockBooksCount: number
  totalUsersCount: number
}

export interface RevenuePoint {
  date: string
  label: string
  revenue: number
  orderCount: number
}

export interface OrderStatusBreakdown {
  status: string
  count: number
  totalAmount: number
}

export interface TopSellingBook {
  bookId: number
  title: string
  coverImageUrl: string | null
  categoryName: string
  price: number
  quantitySold: number
  revenue: number
  availableStock: number
}

export interface LowStockBookAlert {
  bookId: number
  title: string
  categoryName: string
  availableStock: number
  lowStockThreshold: number
}

export interface DashboardRecentOrder {
  id: number
  orderCode: string
  receiverName: string
  totalAmount: number
  orderStatus: string
  paymentStatus: string
  createdAt: string
}

export interface AdminDashboardData {
  periodDays: number
  generatedAt: string
  summary: DashboardSummary
  revenueSeries: RevenuePoint[]
  statusBreakdown: OrderStatusBreakdown[]
  topSellingBooks: TopSellingBook[]
  lowStockBooks: LowStockBookAlert[]
  recentOrders: DashboardRecentOrder[]
}

export const getAdminDashboard = (days: number) =>
  storefrontRequest<AdminDashboardData>(`admin/dashboard?days=${days}`)
