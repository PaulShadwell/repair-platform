import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { RepairResearchFeedback, RepairResearchResponse } from "../types";

const POLL_INTERVAL_MS = 4000;

export type RepairResearchState = {
  data: RepairResearchResponse | null;
  isLoading: boolean;
  isStarting: boolean;
  isRunning: boolean;
  /** A follow-up question is being answered. */
  isAnswering: boolean;
  isAsking: boolean;
  startError: boolean;
  start: () => Promise<void>;
  ask: (question: string) => Promise<boolean>;
  saveFeedback: (researchId: string, feedback: RepairResearchFeedback) => Promise<boolean>;
};

/**
 * Loads the AI research briefing of a repair and keeps polling while a run is in progress.
 * Lives in RepairDetail so the tab bar knows whether research is enabled for this café.
 */
export function useRepairResearch(repairId: string | undefined): RepairResearchState {
  const [data, setData] = useState<RepairResearchResponse | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | undefined>(undefined);
  const dataRepairIdRef = useRef<string | undefined>(undefined);
  const [isStarting, setIsStarting] = useState(false);
  const [startError, setStartError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const status = loadedFor === repairId ? data?.research?.status : undefined;
  const isRunning = status === "PENDING" || status === "RUNNING";
  const isAnswering =
    loadedFor === repairId &&
    (data?.research?.questions ?? []).some((entry) => entry.status === "PENDING" || entry.status === "RUNNING");
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    if (!repairId) return;
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const response = await api.get<RepairResearchResponse>(`/repairs/${repairId}/research`);
        if (cancelled) return;
        dataRepairIdRef.current = repairId;
        setData(response.data);
      } catch {
        if (cancelled) return;
        // A failed poll keeps what is already shown for this repair. Otherwise (older API
        // without research, or offline) treat research as not available.
        if (dataRepairIdRef.current !== repairId) {
          dataRepairIdRef.current = repairId;
          setData({ enabled: false, canRun: false, research: null, runCount: 0, outdated: false });
        }
      }
      if (!cancelled) setLoadedFor(repairId);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [repairId, reloadKey]);

  // Reset when another repair is opened so the previous repair's briefing never flashes up.
  useEffect(() => {
    setStartError(false);
    setIsStarting(false);
  }, [repairId]);

  useEffect(() => {
    if (!isRunning && !isAnswering) return;
    const timer = window.setInterval(() => setReloadKey((key) => key + 1), POLL_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isRunning, isAnswering, repairId]);

  const start = useCallback(async () => {
    if (!repairId) return;
    setIsStarting(true);
    setStartError(false);
    try {
      await api.post(`/repairs/${repairId}/research`);
    } catch {
      setStartError(true);
    } finally {
      setIsStarting(false);
      setReloadKey((key) => key + 1);
    }
  }, [repairId]);

  const researchId = loadedFor === repairId ? data?.research?.id : undefined;
  const ask = useCallback(
    async (question: string): Promise<boolean> => {
      if (!repairId || !researchId) return false;
      setIsAsking(true);
      try {
        await api.post(`/repairs/${repairId}/research/${researchId}/questions`, { question });
        return true;
      } catch {
        return false;
      } finally {
        setIsAsking(false);
        setReloadKey((key) => key + 1);
      }
    },
    [repairId, researchId],
  );

  const saveFeedback = useCallback(
    async (targetResearchId: string, feedback: RepairResearchFeedback): Promise<boolean> => {
      if (!repairId) return false;
      try {
        await api.put(`/repairs/${repairId}/research/${targetResearchId}/feedback`, feedback);
        return true;
      } catch {
        return false;
      }
    },
    [repairId],
  );

  const current = loadedFor === repairId ? data : null;
  return {
    data: current,
    isLoading: Boolean(repairId) && current === null,
    isStarting,
    isRunning,
    isAnswering,
    isAsking,
    startError,
    start,
    ask,
    saveFeedback,
  };
}
