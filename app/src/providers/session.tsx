import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';

import { api, ApiError, restoreToken, saveToken, setUnauthorizedHandler } from '@/lib/api';
import { storage } from '@/lib/storage';
import type { AuthResponse, DeviceType, Home, User } from '@/lib/types';

const HOME_KEY = 'eyear.homeId';

type Status = 'loading' | 'signedOut' | 'signedIn' | 'error';

type SessionValue = {
  status: Status;
  bootError: string | null;
  user: User | null;
  homes: Home[];
  homeId: number | null;
  currentHome: Home | null;
  catalog: DeviceType[];
  typeOf: (type: string) => DeviceType | undefined;
  signIn: (email: string, password: string) => Promise<void>;
  signInWithCode: (code: string) => Promise<void>;
  signUp: (email: string, name: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  retry: () => void;
  selectHome: (id: number) => void;
  reloadHomes: (selectId?: number) => Promise<void>;
};

const SessionContext = createContext<SessionValue | null>(null);

export function useSession() {
  const value = use(SessionContext);
  if (!value) throw new Error('useSession은 SessionProvider 안에서만 쓸 수 있습니다.');
  return value;
}

export function SessionProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<Status>('loading');
  const [bootError, setBootError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [homes, setHomes] = useState<Home[]>([]);
  const [homeId, setHomeId] = useState<number | null>(null);
  const [catalog, setCatalog] = useState<DeviceType[]>([]);

  const clear = useCallback(() => {
    setUser(null);
    setHomes([]);
    setHomeId(null);
    setStatus('signedOut');
  }, []);

  const load = useCallback(async () => {
    const [me, homeList, types, saved] = await Promise.all([
      api<User>('/me'),
      api<Home[]>('/homes'),
      api<DeviceType[]>('/device-types'),
      storage.read(HOME_KEY),
    ]);
    setUser(me);
    setCatalog(types);
    setHomes(homeList);
    setHomeId(homeList.some((h) => h.id === Number(saved)) ? Number(saved) : (homeList[0]?.id ?? null));
    setStatus('signedIn');
  }, []);

  const boot = useCallback(async (savedToken: string | null) => {
    try {
      if (!savedToken) {
        setStatus('signedOut');
        return;
      }
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return; // 만료 처리기가 이미 로그아웃시켰다.
      // 서버에 잠시 연결되지 않는다고 저장된 로그인을 버리지 않는다.
      setBootError(e instanceof Error ? e.message : '앱을 시작하지 못했습니다.');
      setStatus('error');
    }
  }, [load]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      saveToken(null);
      clear();
    });
    restoreToken().then(boot);
    return () => setUnauthorizedHandler(null);
  }, [boot, clear]);

  const authenticate = useCallback(
    async (path: string, body: object) => {
      const { token } = await api<AuthResponse>(path, { method: 'POST', body });
      await saveToken(token);
      await load();
    },
    [load],
  );

  const value = useMemo<SessionValue>(
    () => ({
      status,
      bootError,
      user,
      homes,
      homeId,
      currentHome: homes.find((h) => h.id === homeId) ?? null,
      catalog,
      typeOf: (type) => catalog.find((t) => t.type === type),
      signIn: (email, password) => authenticate('/auth/login', { email, password }),
      signInWithCode: (code) => authenticate('/auth/token', { code }),
      signUp: (email, name, password) => authenticate('/auth/signup', { email, name, password }),
      signOut: async () => {
        try {
          await api('/auth/logout', { method: 'POST' });
        } catch (e) {
          if (!(e instanceof ApiError) || e.status !== 401) throw e;
        }
        await saveToken(null);
        clear();
      },
      retry: () => {
        setStatus('loading');
        setBootError(null);
        restoreToken().then(boot);
      },
      selectHome: (id) => {
        setHomeId(id);
        storage.write(HOME_KEY, String(id));
      },
      reloadHomes: async (selectId) => {
        const list = await api<Home[]>('/homes');
        setHomes(list);
        if (selectId != null) {
          setHomeId(selectId);
          await storage.write(HOME_KEY, String(selectId));
        }
      },
    }),
    [status, bootError, user, homes, homeId, catalog, authenticate, boot, clear],
  );

  return <SessionContext value={value}>{children}</SessionContext>;
}
