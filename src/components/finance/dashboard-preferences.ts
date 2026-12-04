"use client";

import { useMemo, useSyncExternalStore } from "react";

export const DASHBOARD_METRICS = {
  total: "Património total",
  chartTotal: "Total do gráfico",
  change: "Variação desde o último registo",
  chartChange: "Variação desde o último registo (gráfico)",
  growth: "Variação desde o início",
  chartGrowth: "Variação desde o início (gráfico)",
};

export type DashboardMetric = keyof typeof DASHBOARD_METRICS;

const DEFAULT_METRICS = {
  main: "total",
  firstLine: "change",
  secondLine: "growth",
} satisfies Record<string, DashboardMetric>;

type DashboardPreferences = {
  metrics: Record<keyof typeof DEFAULT_METRICS, DashboardMetric>;
  chartCategoryIds: string[] | null;
};

const STORAGE_KEY = "prumo:dashboard-v1";
const CHANGE_EVENT = "prumo:dashboard-change";
let memoryPreference: string | null = null;

function isMetric(value: unknown): value is DashboardMetric {
  return typeof value === "string" && Object.hasOwn(DASHBOARD_METRICS, value);
}

function parsePreferences(raw: string | null): DashboardPreferences {
  const defaults = { metrics: DEFAULT_METRICS, chartCategoryIds: null };
  if (!raw) return defaults;

  try {
    const saved = JSON.parse(raw) as {
      metrics?: Partial<Record<keyof typeof DEFAULT_METRICS, unknown>>;
      chartCategoryIds?: unknown;
    } | null;
    const { main, firstLine, secondLine } = saved?.metrics ?? {};
    const ids: unknown = saved?.chartCategoryIds;
    return {
      metrics: {
        main: isMetric(main) ? main : DEFAULT_METRICS.main,
        firstLine: isMetric(firstLine) ? firstLine : DEFAULT_METRICS.firstLine,
        secondLine: isMetric(secondLine) ? secondLine : DEFAULT_METRICS.secondLine,
      },
      chartCategoryIds: Array.isArray(ids) && ids.every((id) => typeof id === "string") ? ids : null,
    };
  } catch {
    return defaults;
  }
}

function readStorage() {
  if (memoryPreference !== null) return memoryPreference;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function updatePreferences(update: (current: DashboardPreferences) => DashboardPreferences) {
  const raw = JSON.stringify(update(parsePreferences(readStorage())));
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
    memoryPreference = null;
  } catch {
    memoryPreference = raw;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useDashboardPreferences() {
  const raw = useSyncExternalStore(subscribe, readStorage, () => null);
  return useMemo(() => parsePreferences(raw), [raw]);
}

export function setDashboardMetric(position: keyof typeof DEFAULT_METRICS, metric: string) {
  if (!isMetric(metric)) return;
  updatePreferences((current) => ({ ...current, metrics: { ...current.metrics, [position]: metric } }));
}

export function setChartCategoryIds(ids: string[] | null) {
  updatePreferences((current) => ({ ...current, chartCategoryIds: ids }));
}
