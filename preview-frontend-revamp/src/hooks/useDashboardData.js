// Live data for the dashboard pages. Query keys match the ones other pages already use,
// so the same request is shared through the React Query cache.
import { useQuery } from '@tanstack/react-query'
import { analyticsAPI } from '../services/api'

/** Shared with the cache keys the previous Performance Explorer used. */
export const PERFORMANCE_EXPLORER_QUERY_KEY = ['performance-explorer', 'configured-intent-three-stage-v2']
import { useBudgetRecommendation } from './useBudgetRecommendation'
import { useCreativeAnalysisRecommendation } from './useCreativeAnalysisRecommendation'
import { usePlacementOptimizationRecommendation } from './usePlacementOptimizationRecommendation'
import { useAudienceOptimizationRecommendation } from './useAudienceOptimizationRecommendation'
import { useBiddingStrategyOptimizationRecommendation } from './useBiddingStrategyOptimizationRecommendation'
import { useDaypartingOptimizationRecommendation } from './useDaypartingOptimizationRecommendation'
import { useAllRecommendationsPriorities } from './useAllRecommendationsPriorities'
import { normalizeRecommendation, RECOMMENDATION_SOURCES } from '../components/recommendationsData'

const FIVE_MINUTES = 5 * 60 * 1000
const listOf = (payload, ...keys) => {
  if (Array.isArray(payload)) return payload
  for (const key of keys) if (Array.isArray(payload?.[key])) return payload[key]
  return []
}

export const useHeaderMetrics = (days) =>
  useQuery({
    queryKey: ['header-metrics', days],
    queryFn: ({ signal }) => analyticsAPI.getHeaderMetrics(days, signal),
    staleTime: FIVE_MINUTES,
  })

export const useDailyTrend = (days) =>
  useQuery({
    queryKey: ['daily-trend', days],
    queryFn: ({ signal }) => analyticsAPI.getDailyTrend(days, signal),
    staleTime: FIVE_MINUTES,
    select: (payload) => listOf(payload, 'data').filter((row) => row?.date),
  })

export const usePlatformBreakdown = (days) =>
  useQuery({
    queryKey: ['platform-breakdown', days],
    queryFn: ({ signal }) => analyticsAPI.getPlatformBreakdown(days, signal),
    staleTime: FIVE_MINUTES,
    select: (payload) => listOf(payload, 'data'),
  })

export const useCampaignPerformance = (days) =>
  useQuery({
    queryKey: [...PERFORMANCE_EXPLORER_QUERY_KEY, 'campaigns', days],
    queryFn: ({ signal }) => analyticsAPI.getPerformanceExplorer(days, signal),
    staleTime: FIVE_MINUTES,
    select: (payload) => listOf(payload, 'campaigns', 'data'),
  })

export const useWeeklySummaryData = (days) =>
  useQuery({
    queryKey: ['weekly-summary', days],
    queryFn: ({ signal }) => analyticsAPI.getWeeklySummary(days, signal),
    staleTime: FIVE_MINUTES,
  })

export const useBoardReadySummary = (days, enabled) =>
  useQuery({
    queryKey: ['board-ready-summary', days],
    queryFn: ({ signal }) => analyticsAPI.getBoardReadySummary(days, false, signal),
    staleTime: FIVE_MINUTES,
    enabled,
  })

/** Pending AI recommendations from all six sources, normalized and ranked. */
export function usePendingRecommendations(days = 30) {
  const sources = [
    useBudgetRecommendation(),
    useCreativeAnalysisRecommendation(),
    usePlacementOptimizationRecommendation(),
    useAudienceOptimizationRecommendation(),
    useBiddingStrategyOptimizationRecommendation(),
    useDaypartingOptimizationRecommendation(),
  ]
  const priorities = useAllRecommendationsPriorities(days)
  const rank = { high: 3, medium: 2, low: 1 }
  const items = RECOMMENDATION_SOURCES.flatMap((source, index) => {
    const item = normalizeRecommendation(sources[index].data, source, priorities.data)
    return item && item.status === 'pending' ? [item] : []
  }).sort((a, b) => (rank[b.priority] || 0) - (rank[a.priority] || 0) || (b.impact ?? -1) - (a.impact ?? -1))
  return {
    items,
    isLoading: sources.some((query) => query.isLoading),
    isError: sources.every((query) => query.isError),
  }
}

export const useAgeBreakdown = (days) =>
  useQuery({
    queryKey: ['age-breakdown', days],
    queryFn: ({ signal }) => analyticsAPI.getAgeBreakdown(days, signal),
    staleTime: FIVE_MINUTES,
    select: (payload) => listOf(payload, 'data'),
  })

export const useAdSetPerformance = (days) =>
  useQuery({
    queryKey: [...PERFORMANCE_EXPLORER_QUERY_KEY, 'adsets', days],
    queryFn: ({ signal }) => analyticsAPI.getPerformanceAdSets(days, signal),
    staleTime: FIVE_MINUTES,
    select: (payload) => listOf(payload, 'adsets', 'data'),
  })

export const useAdPerformance = (days) =>
  useQuery({
    queryKey: [...PERFORMANCE_EXPLORER_QUERY_KEY, 'ads', days],
    queryFn: ({ signal }) => analyticsAPI.getPerformanceAds(days, signal),
    staleTime: FIVE_MINUTES,
    select: (payload) => listOf(payload, 'ads', 'data'),
  })
