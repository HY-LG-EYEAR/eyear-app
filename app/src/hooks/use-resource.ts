import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState } from 'react-native';

const POLL_MS = 4000;

type Snapshot<T> = { source: () => Promise<T>; data?: T; error?: unknown };

/**
 * 화면이 보이는 동안 데이터를 불러오고 주기적으로 새로고침한다.
 * load 함수가 바뀌면(예: 집 변경) 이전 데이터를 버린다. useCallback으로 감싸서 넘긴다.
 */
export function useResource<T>(load: () => Promise<T>, { poll = true } = {}) {
  const [snapshot, setSnapshot] = useState<Snapshot<T>>({ source: load });
  const [refreshing, setRefreshing] = useState(false);
  const latestRequest = useRef(0);
  const pendingMutations = useRef(0);

  const refresh = useCallback(async () => {
    if (pendingMutations.current > 0) return;
    const request = ++latestRequest.current;
    try {
      const data = await load();
      if (request === latestRequest.current) setSnapshot({ source: load, data });
    } catch (error) {
      if (request === latestRequest.current) {
        // 주기적 새로고침이 실패해도 화면에 있던 데이터는 유지한다.
        setSnapshot((prev) => ({ ...(prev.source === load ? prev : { source: load }), error }));
      }
    }
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      if (!poll) {
        return () => {
          latestRequest.current++;
        };
      }
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') refresh();
      }, POLL_MS);
      return () => {
        clearInterval(timer);
        latestRequest.current++;
      };
    }, [refresh, poll]),
  );

  const current = snapshot.source === load ? snapshot : undefined;

  /** 낙관적 값을 먼저 보여 주고, 진행 중인 새로고침이 그 값을 덮어쓰지 않게 막는다. */
  const mutate = useCallback(
    async (request: Promise<T>, optimistic?: (prev: T) => T) => {
      pendingMutations.current++;
      latestRequest.current++;
      if (optimistic) {
        setSnapshot((prev) =>
          prev.source === load && prev.data !== undefined
            ? { ...prev, data: optimistic(prev.data) }
            : prev,
        );
      }
      try {
        const data = await request;
        setSnapshot({ source: load, data });
      } finally {
        pendingMutations.current--;
      }
    },
    [load],
  );

  const pullToRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  return {
    data: current?.data,
    error: current?.error,
    refresh,
    mutate,
    refreshing,
    pullToRefresh,
  };
}
