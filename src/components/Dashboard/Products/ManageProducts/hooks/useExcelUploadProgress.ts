"use client";

import { useState, useCallback, useRef } from "react";

export interface ExcelUploadProgressState {
  isOpen: boolean;
  progress: number;
  currentStage: string;
  fileName?: string;
}

export function useExcelUploadProgress() {
  const [state, setState] = useState<ExcelUploadProgressState>({
    isOpen: false,
    progress: 0,
    currentStage: "",
    fileName: undefined,
  });

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const runWithProgress = useCallback(
    async <T,>(fileName: string, task: () => Promise<T>): Promise<T> => {
      clearTimer();
      let currentPct = 10;

      setState({
        isOpen: true,
        progress: 10,
        currentStage: "Reading & uploading Excel file...",
        fileName,
      });

      timerRef.current = setInterval(() => {
        currentPct = Math.min(92, currentPct + (currentPct < 45 ? 7 : currentPct < 75 ? 4 : 2));
        let stage = "Reading & uploading Excel file...";
        if (currentPct >= 75) {
          stage = "Saving & syncing records in database...";
        } else if (currentPct >= 35) {
          stage = "Processing & validating spreadsheet rows...";
        }
        setState((prev) => ({
          ...prev,
          progress: currentPct,
          currentStage: stage,
        }));
      }, 280);

      try {
        const result = await task();
        clearTimer();
        setState((prev) => ({
          ...prev,
          progress: 100,
          currentStage: "Upload complete! Finalizing...",
        }));
        await new Promise((r) => setTimeout(r, 450));
        setState({ isOpen: false, progress: 0, currentStage: "", fileName: undefined });
        return result;
      } catch (err) {
        clearTimer();
        setState({ isOpen: false, progress: 0, currentStage: "", fileName: undefined });
        throw err;
      }
    },
    []
  );

  return { progressState: state, runWithProgress };
}
