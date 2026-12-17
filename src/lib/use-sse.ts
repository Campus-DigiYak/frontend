"use client";

import { useEffect, useRef, useState } from "react";
import { API_BASE_URL, getAccessToken } from "@/lib/api-client";

export type SseConnectionState = "connected" | "reconnecting" | "disconnected";

interface UseSseOptions<T> {
  path: string;
  enabled?: boolean;
  onEvent: (data: T) => void;
  onFallbackPoll?: () => void;
  pollIntervalMs?: number;
}

export function useSse<T>({
  path,
  enabled = true,
  onEvent,
  onFallbackPoll,
  pollIntervalMs = 5000,
}: UseSseOptions<T>) {
  const [connected, setConnected] = useState(false);
  const [usingPolling, setUsingPolling] = useState(false);
  const [streamStatus, setStreamStatus] = useState<SseConnectionState>("disconnected");
  const [streamError, setStreamError] = useState<string | null>(null);
  const onEventRef = useRef(onEvent);
  const onPollRef = useRef(onFallbackPoll);

  useEffect(() => {
    onEventRef.current = onEvent;
    onPollRef.current = onFallbackPoll;
  }, [onEvent, onFallbackPoll]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let cancelled = false;
    let pollTimer: number | null = null;
    let reconnectTimer: number | null = null;
    let retryAttempt = 0;
    let currentController: AbortController | null = null;

    const startPolling = () => {
      if (cancelled || pollTimer !== null || !onPollRef.current) return;
      setUsingPolling(true);
      pollTimer = window.setInterval(() => {
        onPollRef.current?.();
      }, pollIntervalMs);
    };

    const stopPolling = () => {
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
      setUsingPolling(false);
    };

    async function connectStream() {
      if (cancelled) return;
      currentController = new AbortController();
      const token = getAccessToken();
      const headers: Record<string, string> = { Accept: "text/event-stream" };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      try {
        const response = await fetch(`${API_BASE_URL}${path}`, {
          headers,
          signal: currentController.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`SSE HTTP ${response.status} (${path})`);
        }

        retryAttempt = 0;
        setConnected(true);
        setStreamStatus("connected");
        setStreamError(null);
        stopPolling();

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const frames = buffer.split("\n\n");
          buffer = frames.pop() || "";

          for (const frame of frames) {
            const dataLines = frame
              .split("\n")
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trim());
            if (dataLines.length === 0) continue;
            const raw = dataLines.join("\n");
            try {
              const parsed = JSON.parse(raw) as T;
              onEventRef.current(parsed);
            } catch {
              // ignore heartbeat / non-JSON frames
            }
          }
        }

        if (!cancelled) {
          setConnected(false);
          setStreamStatus("reconnecting");
          startPolling();
          reconnectTimer = window.setTimeout(() => {
            void connectStream();
          }, 2000);
        }
      } catch (err) {
        if (!cancelled) {
          setConnected(false);
          setStreamStatus(retryAttempt === 0 ? "reconnecting" : "disconnected");
          setStreamError(err instanceof Error ? err.message : "SSE stream disconnected");
          startPolling();
          const backoffMs = Math.min(30000, 1000 * 2 ** retryAttempt);
          retryAttempt += 1;
          reconnectTimer = window.setTimeout(() => {
            void connectStream();
          }, backoffMs);
        }
      }
    }

    void connectStream();

    return () => {
      cancelled = true;
      currentController?.abort();
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      stopPolling();
    };
  }, [path, enabled, pollIntervalMs]);

  return {
    connected: enabled ? connected : false,
    usingPolling: enabled ? usingPolling : false,
    streamStatus: enabled ? streamStatus : ("disconnected" as SseConnectionState),
    streamError: enabled ? streamError : null,
  };
}
