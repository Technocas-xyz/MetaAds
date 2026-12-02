import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  checkAlertRulesNow, deleteAlertRule, deleteAutomatedReport, getAutomationStatus, getDelivery,
  listAlertRules, listAutomatedReports, listDeliveries, listReportCampaigns, saveAlertRule,
  saveAutomatedReport, sendTestReport,
} from '../../api/automatedReports'

const KEY = 'automated-reports'

export const useAutomationStatus = () =>
  useQuery({ queryKey: [KEY, 'status'], queryFn: getAutomationStatus, staleTime: 5 * 60_000 })

export const useReportCampaigns = () =>
  useQuery({ queryKey: [KEY, 'campaigns'], queryFn: listReportCampaigns, staleTime: 5 * 60_000 })

export const useAutomatedReports = () =>
  useQuery({ queryKey: [KEY, 'list'], queryFn: listAutomatedReports })

export const useDeliveries = (params = {}) =>
  useQuery({
    queryKey: [KEY, 'history', params],
    queryFn: () => listDeliveries(params),
    refetchInterval: 60_000, // new scheduled sends show up without a reload
  })

export const useDelivery = (id) =>
  useQuery({ queryKey: [KEY, 'delivery', id], queryFn: () => getDelivery(id), enabled: !!id })

export const useAlertRules = () =>
  useQuery({ queryKey: [KEY, 'rules'], queryFn: listAlertRules })

function useInvalidating(fn, keys) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => keys.forEach((k) => qc.invalidateQueries({ queryKey: [KEY, k] })),
  })
}

export const useSaveAutomatedReport = () => useInvalidating(saveAutomatedReport, ['list'])
export const useDeleteAutomatedReport = () => useInvalidating(deleteAutomatedReport, ['list'])
export const useSendTestReport = () => useInvalidating(sendTestReport, ['history'])
export const useSaveAlertRule = () => useInvalidating(saveAlertRule, ['rules'])
export const useDeleteAlertRule = () => useInvalidating(deleteAlertRule, ['rules'])
export const useCheckAlertRules = () => useInvalidating(checkAlertRulesNow, ['rules', 'history'])
