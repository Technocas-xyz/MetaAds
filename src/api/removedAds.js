import client, { USE_MOCKS, mock } from './transport'

const MOCK_STATS = { total_removed: 42, removed_7d: 6, removed_30d: 19, avg_days_before_removal: 23.4 }

export const getRemovedAdsStats = () =>
  USE_MOCKS ? mock(MOCK_STATS) : client.get('/removed-ads/stats').then((r) => r.data)

export const listRemovedAds = (params) => client.get('/removed-ads', { params }).then((r) => r.data)
