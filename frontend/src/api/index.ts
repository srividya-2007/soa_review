import api from './client'

export const authApi = {
  register: (data: { email: string; password: string; fullName: string; phone?: string; role: string }) =>
    api.post('/auth/register', data).then(r => r.data),

  // Step 1: validate credentials → OTP dispatched
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data).then(r => r.data),

  // Step 2: verify login OTP → JWT tokens returned
  verifyLoginOtp: (email: string, otp: string) =>
    api.post('/auth/verify-otp', { email, otp }).then(r => r.data),

  // Resend login OTP (60s cooldown enforced server-side)
  resendOtp: (email: string) =>
    api.post('/auth/resend-otp', { email }).then(r => r.data),

  refresh: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }).then(r => r.data),

  logout: () =>
    api.post('/auth/logout').then(r => r.data),

  me: () =>
    api.get('/auth/me').then(r => r.data),

  // JWT validation — Admin / Demo only
  validateToken: (token: string) =>
    api.post('/auth/validate', { token }).then(r => r.data),

  adminGetUsers: () =>
    api.get('/auth/admin/users').then(r => r.data),

  adminGetStats: () =>
    api.get('/auth/admin/stats').then(r => r.data),
}

export const prosumerApi = {
  createProfile: (data: any) => api.post('/prosumer/profile', data).then(r => r.data),
  getMyProfile: () => api.get('/prosumer/profile/me').then(r => r.data),
  updateProfile: (data: any) => api.put('/prosumer/profile/me', data).then(r => r.data),
  ingestTelemetry: (data: any) => api.post('/prosumer/telemetry', data).then(r => r.data),
  getTelemetry: (params?: any) => api.get('/prosumer/telemetry', { params }).then(r => r.data),
  getLatestTelemetry: () => api.get('/prosumer/telemetry/latest').then(r => r.data),
  getTelemetrySummary: () => api.get('/prosumer/telemetry/summary').then(r => r.data),
}

export const marketApi = {
  createListing: (data: { energyAmountKwh: number; pricePerKwh: number }) =>
    api.post('/market/listings', data).then(r => r.data),
  getListings: (params?: any) => api.get('/market/listings', { params }).then(r => r.data),
  getListing: (id: string) => api.get(`/market/listings/${id}`).then(r => r.data),
  cancelListing: (id: string) => api.delete(`/market/listings/${id}`).then(r => r.data),

  createOrder: (data: { requestedEnergyKwh: number; maximumPricePerKwh: number }) =>
    api.post('/market/orders', data).then(r => r.data),
  getOrders: (params?: any) => api.get('/market/orders', { params }).then(r => r.data),
  getOrder: (id: string) => api.get(`/market/orders/${id}`).then(r => r.data),
  matchOrder: (id: string) => api.post(`/market/orders/${id}/match`).then(r => r.data),
  cancelOrder: (id: string) => api.delete(`/market/orders/${id}`).then(r => r.data),
}

export const settlementApi = {
  getSettlements: (params?: any) => api.get('/settlement/settlements', { params }).then(r => r.data),
  getSettlement: (id: string) => api.get(`/settlement/settlements/${id}`).then(r => r.data),
  getSummary: () => api.get('/settlement/settlements/summary').then(r => r.data),
  getLedger: (params?: any) => api.get('/settlement/ledger', { params }).then(r => r.data),
  verify: () => api.get('/settlement/verify').then(r => r.data),
}
