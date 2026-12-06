
import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, ActionRequest, Atlas, GameState, Mission, Reveal } from '../../shared/game.ts';

export class RequestError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export async function requestGame<T>(path: string, body?: object, signal?: AbortSignal): Promise<T> {
  const timeout = AbortSignal.timeout(12_000);
  const response = await fetch(`/api/game/${path}`, {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    ...(body ? {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    } : {}),
  });
  if (!response.ok) {
    const error: { message?: string } | null = await response.json().catch(() => null);
    throw new RequestError(response.status, error?.message ?? 'The expedition request failed.');
  }
  return response.json();
}

const message = (error: unknown) => error instanceof Error ? error.message : 'Connection interrupted. Try again.';

export function useExpedition() {
  const [state, setState] = useState<GameState | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [queued, setQueued] = useState<ActionRequest | null>(null);
  const [reveal, setReveal] = useState<Reveal | null>(null);
  const stateLoad = useRef<AbortController | null>(null);
  const actionInFlight = useRef(false);
  const rollAt = useRef<number>(Infinity);

  const refresh = useCallback(async () => {
    stateLoad.current?.abort();
    const controller = new AbortController();
    stateLoad.current = controller;
    setLoading(true);
    setError('');
    try {
      const next = await requestGame<GameState>('state', undefined, controller.signal);
      if (!controller.signal.aborted) {
        rollAt.current = performance.now() + Math.max(
          1000, Date.parse(next.closesAt) - Date.parse(next.serverTime),
        );
        setState(next);
        setQueued((request) => request?.date === next.date ? request : null);
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(message(failure));
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(() => void refresh(), 0);
    return () => {
      window.clearTimeout(initial);
      stateLoad.current?.abort();
    };
  }, [refresh]);

  useEffect(() => {
    if (!state || busy) return;
    const delay = Math.max(1000, rollAt.current - performance.now());
    const timer = window.setTimeout(() => {
      if (!actionInFlight.current) void refresh();
    }, delay);
    const onVisible = () => {
      if (document.visibilityState === 'visible' && performance.now() >= rollAt.current &&
          !actionInFlight.current) void refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [state, busy, refresh]);

  const saveNote = (date: string, note: string) => {
    setState((previous) => previous?.date === date ? { ...previous, fieldNote: note } : previous);
  };

  const send = async (action: Action) => {
    if (!state?.date || actionInFlight.current) return;
    actionInFlight.current = true;
    const body = queued ?? { date: state.date, requestId: crypto.randomUUID(), action };
    setBusy(true);
    setError('');
    setQueued(body);
    try {
      const next = await requestGame<{ mission: Mission; atlas: Atlas }>(body.action.kind, body);
      setQueued(null);
      setState((previous) => previous?.date === body.date ? { ...previous, ...next } : previous);
    } catch (failure) {
      if (failure instanceof RequestError && failure.status < 500) {
        setQueued(null);
        if (failure.status === 409) await refresh();
      }
      setError(message(failure));
    } finally {
      setBusy(false);
      actionInFlight.current = false;
    }
  };

  const showReveal = async (date: string) => {
    if (!date || actionInFlight.current) return;
    actionInFlight.current = true;
    setBusy(true);
    setError('');
    try {
      setReveal(await requestGame<Reveal>(`reveal?date=${encodeURIComponent(date)}`));
    } catch (failure) {
      setError(message(failure));
    } finally {
      setBusy(false);
      actionInFlight.current = false;
    }
  };

  return { state, loading, error, busy, queued, reveal, refresh, send, saveNote, showReveal, closeReveal: () => setReveal(null) };
}
