import client, { USE_MOCKS, mock } from './transport'
import * as fx from './_fixtures/facebook'

export const getFbStatus = () =>
  USE_MOCKS ? mock(fx.status) : client.get('/facebook/status').then((r) => r.data)

export const getFbFields = () => client.get('/facebook/ads/fields').then((r) => r.data)
export const getFbAds = (params) => client.get('/facebook/ads', { params }).then((r) => r.data)

export const getFbPerformanceReport = (params) =>
  USE_MOCKS
    ? mock(fx.report)
    : client.get('/facebook/performance/report', { params }).then((r) => r.data)

/** Account-level daily totals + previous-period totals for trend pills. */
export const getFbPerformanceDaily = (params) =>
  USE_MOCKS
    ? mock(fx.daily(params?.date_preset))
    : client.get('/facebook/performance/daily', { params }).then((r) => r.data)

export const getFbSyncStatus = () =>
  USE_MOCKS ? mock(fx.syncStatus) : client.get('/facebook/performance/sync/status').then((r) => r.data)

export const triggerFbActiveSync = () =>
  USE_MOCKS ? mock({ ok: true }) : client.post('/facebook/performance/sync/active').then((r) => r.data)
