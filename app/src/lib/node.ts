import * as Network from 'expo-network';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { storage } from '@/lib/storage';

/**
 * EYEAR 기기(노드) 등록 서버와 이야기하는 곳 (eyear-node docs/enroll_api.md 초안 0.1).
 * 얼굴 사진·목소리 녹음은 백엔드를 거치지 않고 같은 와이파이의 노드로 바로 보낸다.
 *
 * 사용자는 주소를 몰라도 된다:
 *   1) 기기에 붙은 QR을 한 번 찍으면 연결 코드를 저장한다.  QR 내용: eyear://node?code=123456
 *   2) 주소는 앱이 같은 와이파이 안에서 직접 찾는다 (주소가 바뀌어도 다시 찾음).
 *   시연용으로 QR에 url이 들어 있으면(eyear://node?code=…&url=http://…) 그 주소를 먼저 써 본다.
 *
 * 시연 모드 (eyear://node?code=…&demo=1):
 *   실제 기기 없이 화면 흐름만 보여 줄 때. 찾기·연결은 바로 성공하고, 사진·녹음은 어디에도 보내지 않은 채
 *   "등록했어요"로 답한다. 백엔드에는 등록 여부만 기록된다. 실제 노드 테스트 때는 demo 없는 QR을 찍는다.
 */

const KEY = 'eyear.node';
export const NODE_PORT = 8770;

/** 시연 모드일 때 저장되는 주소 표시. 실제 주소가 아니라 "가짜 기기"라는 표시 */
export const DEMO_URL = 'demo://eyear-node';
export const isDemoNode = (config: NodeConfig | null | undefined) => config?.url === DEMO_URL;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** url이 ''이면 코드는 있지만 아직 기기를 못 찾은 상태 */
export type NodeConfig = { url: string; code: string };

export type EnrollResult = {
  identity: string;
  accepted: number;
  saved: boolean;
  total: number;
  rejected: { index: number; reason: string }[];
};

/** 노드가 사진·녹음을 받지 않은 이유 → 한국어 */
export const REJECT_REASON: Record<string, string> = {
  NO_FACE: '얼굴이 보이지 않아요',
  MULTIPLE_FACES: '얼굴이 2개 이상 보여요',
  FACE_TOO_SMALL: '얼굴이 너무 작아요. 더 가까이서 찍어 주세요',
  UNREADABLE: '파일을 읽지 못했어요',
  NO_SPEECH: '소리가 너무 작아요',
  TOO_SHORT: '너무 짧아요',
  TOO_LONG: '너무 길어요 (15초 이하)',
};

const ERROR_MESSAGE: Record<string, string> = {
  UNREACHABLE: 'EYEAR 기기에 연결할 수 없어요. 기기와 같은 와이파이에 있는지 확인해 주세요.',
  BAD_PAIRING_CODE: '이 집의 EYEAR 기기가 아니에요. 기기의 QR 코드를 다시 찍어 주세요.',
  UNKNOWN_IDENTITY: '기기에 이 가족이 아직 없어요. 다시 시도해 주세요.',
  INVALID_IDENTITY: '가족 이름표 형식이 맞지 않아요.',
  TOO_LARGE: '파일이 너무 커요.',
  TOO_MANY_FILES: '한 번에 10개까지만 보낼 수 있어요.',
  NO_FILES: '보낼 파일이 없어요.',
};

export class NodeError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// ---------- 저장 ----------
export async function loadNode(): Promise<NodeConfig | null> {
  const raw = await storage.read(KEY);
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as NodeConfig;
    return v.code ? v : null;
  } catch {
    return null;
  }
}

export async function saveNode(config: NodeConfig | null) {
  await storage.write(KEY, config ? JSON.stringify(config) : null);
}

/** 화면에 들어올 때마다 저장된 연결 정보를 다시 읽는다 (연결 여부 표시용) */
export function useNodeConfig() {
  const [node, setNode] = useState<NodeConfig | null>(null);
  const [loaded, setLoaded] = useState(false);
  const reload = useCallback(async () => {
    setNode(await loadNode());
    setLoaded(true);
  }, []);
  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );
  return { node, loaded, reload };
}

// ---------- QR ----------
/** "192.168.0.10" → "http://192.168.0.10:8770" */
export function normalizeNodeUrl(input: string) {
  let s = input.trim().replace(/\/+$/, '');
  if (!s) return '';
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  if (/^https?:\/\/[^/:]+$/i.test(s)) s = `${s}:${NODE_PORT}`;
  return s;
}

/** 기기 QR 해석. eyear://node?code=123456(&url=…) 또는 숫자 6자리. 아니면 null */
export function parseNodeQr(data: string): { code: string; url?: string; demo?: boolean } | null {
  const s = data.trim();
  if (/^\d{6}$/.test(s)) return { code: s };
  if (!/^eyear:\/\/node\b/i.test(s)) return null;
  const params: Record<string, string> = {};
  (s.split('?')[1] ?? '').split('&').forEach((pair) => {
    const [k, v = ''] = pair.split('=');
    if (k) params[decodeURIComponent(k)] = decodeURIComponent(v);
  });
  if (!/^\d{6}$/.test(params.code ?? '')) return null;
  return {
    code: params.code,
    url: params.url ? normalizeNodeUrl(params.url) : undefined,
    demo: params.demo === '1' || params.demo === 'true',
  };
}

// ---------- 요청 ----------
async function nodeRequest<T>(
  config: NodeConfig,
  path: string,
  init: { method: 'GET' | 'PUT' | 'POST' | 'DELETE'; body?: FormData },
  timeoutMs = 10000,
): Promise<T> {
  if (!config.url) throw new NodeError('UNREACHABLE', ERROR_MESSAGE.UNREACHABLE);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${config.url}${path}`, {
      method: init.method,
      // multipart의 Content-Type(경계선 포함)은 fetch가 알아서 붙이므로 직접 쓰지 않는다
      headers: { 'X-EYEAR-Pairing': config.code },
      body: init.body,
      signal: controller.signal,
    });
  } catch {
    throw new NodeError('UNREACHABLE', ERROR_MESSAGE.UNREACHABLE);
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // JSON이 아닌 응답
  }
  if (!response.ok) {
    const err = data as { error?: string; message?: string } | null;
    const code = err?.error ?? `HTTP_${response.status}`;
    throw new NodeError(code, ERROR_MESSAGE[code] ?? err?.message ?? '기기가 요청을 처리하지 못했어요.');
  }
  return data as T;
}

function filesForm(uris: string[], prefix: string, ext: string, type: string) {
  const form = new FormData();
  uris.forEach((uri, i) => {
    // React Native에서는 {uri, name, type}로 파일을 붙인다. 노드는 filename이 있는 부분만 파일로 본다
    form.append('files', { uri, name: `${prefix}_${i + 1}.${ext}`, type } as unknown as Blob);
  });
  return form;
}

const realNodeApi = {
  /** 등록 현황 (연결 확인에도 씀) */
  family: (config: NodeConfig, timeoutMs = 5000) =>
    nodeRequest<{ members: { identity: string; face_samples: number; voice_samples: number }[] }>(
      config,
      '/v1/family',
      { method: 'GET' },
      timeoutMs,
    ),

  /** 노드 가족 목록에 추가 (이미 있으면 그대로). 사진·녹음 보내기 전에 꼭 먼저 */
  addMember: (config: NodeConfig, identity: string) =>
    nodeRequest<{ identity: string; added: boolean }>(config, `/v1/family/${identity}`, { method: 'PUT' }),

  uploadFaces: (config: NodeConfig, identity: string, uris: string[]) =>
    nodeRequest<EnrollResult>(
      config,
      `/v1/family/${identity}/face?mode=replace`,
      { method: 'POST', body: filesForm(uris, 'face', 'jpg', 'image/jpeg') },
      120000,
    ),

  uploadVoices: (config: NodeConfig, identity: string, uris: string[]) =>
    nodeRequest<EnrollResult>(
      config,
      `/v1/family/${identity}/voice?mode=replace`,
      { method: 'POST', body: filesForm(uris, 'voice', 'm4a', 'audio/m4a') },
      120000,
    ),

  /** 얼굴·목소리 등록만 지움 (노드 가족 목록에는 남음) */
  deleteMember: (config: NodeConfig, identity: string) =>
    nodeRequest<{ identity: string; deleted: { face: boolean; voice: boolean } }>(
      config,
      `/v1/family/${identity}`,
      { method: 'DELETE' },
    ),
};

/** 시연 모드 가짜 기기: 아무 데도 보내지 않고, 잠깐 기다린 뒤 성공처럼 답한다 */
const demoEnroll = async (identity: string, count: number): Promise<EnrollResult> => {
  await wait(1200);
  return { identity, accepted: count, saved: true, total: count, rejected: [] };
};

export const nodeApi: typeof realNodeApi = {
  family: (config, timeoutMs) =>
    isDemoNode(config) ? Promise.resolve({ members: [] }) : realNodeApi.family(config, timeoutMs),
  addMember: (config, identity) =>
    isDemoNode(config) ? Promise.resolve({ identity, added: true }) : realNodeApi.addMember(config, identity),
  uploadFaces: (config, identity, uris) =>
    isDemoNode(config) ? demoEnroll(identity, uris.length) : realNodeApi.uploadFaces(config, identity, uris),
  uploadVoices: (config, identity, uris) =>
    isDemoNode(config) ? demoEnroll(identity, uris.length) : realNodeApi.uploadVoices(config, identity, uris),
  deleteMember: (config, identity) =>
    isDemoNode(config)
      ? Promise.resolve({ identity, deleted: { face: true, voice: true } })
      : realNodeApi.deleteMember(config, identity),
};

// ---------- 같은 와이파이에서 기기 찾기 ----------
type Probe = 'ok' | 'badCode' | 'none';

async function probe(config: NodeConfig, timeoutMs: number): Promise<Probe> {
  try {
    await nodeApi.family(config, timeoutMs);
    return 'ok';
  } catch (e) {
    // 401이면 EYEAR 기기는 맞는데 다른 집 기기(코드가 다름)
    return e instanceof NodeError && e.code === 'BAD_PAIRING_CODE' ? 'badCode' : 'none';
  }
}

/** 폰이 지금 모바일 데이터(LTE)를 쓰는지. 핫스팟을 켠 폰도 여기에 해당 */
async function onCellular() {
  const state = await Network.getNetworkStateAsync().catch(() => null);
  return state?.type === Network.NetworkStateType.CELLULAR;
}

/**
 * 찾아볼 주소 목록: 아이폰 핫스팟 + 폰과 같은 와이파이(앞 세 자리가 같은 주소).
 * LTE일 때는 핫스팟 주소만 본다 (폰이 핫스팟을 켜고 기기가 거기 붙어 있는 경우).
 */
async function candidateHosts(cellular: boolean) {
  const hosts: string[] = [];
  const add = (h: string) => {
    if (!hosts.includes(h)) hosts.push(h);
  };
  // 아이폰 개인용 핫스팟은 172.20.10.1~14만 씀 → 먼저 빠르게 확인
  for (let i = 1; i <= 14; i++) add(`172.20.10.${i}`);
  if (cellular) return hosts;
  const ip = await Network.getIpAddressAsync().catch(() => null);
  if (ip && /^\d+\.\d+\.\d+\.\d+$/.test(ip) && ip !== '0.0.0.0') {
    const prefix = ip.split('.').slice(0, 3).join('.');
    for (let i = 1; i <= 254; i++) {
      const h = `${prefix}.${i}`;
      if (h !== ip) add(h);
    }
  }
  return hosts;
}

export type DiscoverResult =
  | { status: 'found'; node: NodeConfig }
  | { status: 'badCode' }
  | { status: 'notFound' }
  | { status: 'cellular' };   // LTE라서 찾을 수 없음 → 집 와이파이로 안내

/** 코드에 맞는 기기를 와이파이 안에서 찾는다 (최대 십몇 초) */
export async function discoverNode(code: string, onProgress?: (ratio: number) => void): Promise<DiscoverResult> {
  const cellular = await onCellular();
  const hosts = await candidateHosts(cellular);
  let next = 0;
  let checked = 0;
  let found: NodeConfig | null = null;
  let sawOtherNode = false;

  async function worker() {
    while (!found && next < hosts.length) {
      const config = { url: `http://${hosts[next++]}:${NODE_PORT}`, code };
      const r = await probe(config, 1500);
      if (r === 'ok') found = config;
      if (r === 'badCode') sawOtherNode = true;
      checked += 1;
      onProgress?.(checked / hosts.length);
    }
  }
  await Promise.all(Array.from({ length: 24 }, worker));

  if (found) return { status: 'found', node: found };
  if (sawOtherNode) return { status: 'badCode' };
  return cellular ? { status: 'cellular' } : { status: 'notFound' };
}

/**
 * QR을 찍은 뒤: 코드를 저장하고 기기를 찾는다.
 * QR에 주소가 있으면(시연용) 먼저 그 주소를 써 보고, 안 되면 와이파이 안에서 찾는다.
 */
export async function pairNode(
  qr: { code: string; url?: string; demo?: boolean },
  onProgress?: (ratio: number) => void,
) {
  if (qr.demo) {
    // 시연 모드: 찾는 척만 하고 바로 연결
    for (let i = 1; i <= 10; i++) {
      await wait(120);
      onProgress?.(i / 10);
    }
    const node = { url: DEMO_URL, code: qr.code };
    await saveNode(node);
    return { status: 'found', node } as DiscoverResult;
  }
  if (qr.url) {
    const direct = { url: qr.url, code: qr.code };
    const r = await probe(direct, 3000);
    if (r === 'ok') {
      await saveNode(direct);
      return { status: 'found', node: direct } as DiscoverResult;
    }
  }
  const result = await discoverNode(qr.code, onProgress);
  // 못 찾아도 코드는 저장해 둔다 → 나중에 같은 와이파이에서 알아서 찾음
  await saveNode(result.status === 'found' ? result.node : { url: '', code: qr.code });
  return result;
}

export type NodeStatus = 'checking' | 'ready' | 'unpaired' | 'notFound' | 'cellular';

/** 얼굴·목소리 등록 전에 기기 준비: 저장된 주소 확인 → 안 되면 다시 찾기 */
export async function ensureNode(): Promise<{ status: NodeStatus; node: NodeConfig | null }> {
  const saved = await loadNode();
  if (!saved) return { status: 'unpaired', node: null };
  if (isDemoNode(saved)) return { status: 'ready', node: saved };
  if (saved.url && (await probe(saved, 2500)) === 'ok') return { status: 'ready', node: saved };
  const r = await discoverNode(saved.code);
  if (r.status === 'found') {
    await saveNode(r.node);
    return { status: 'ready', node: r.node };
  }
  return { status: r.status === 'cellular' ? 'cellular' : 'notFound', node: null };
}

/** 화면에 들어올 때마다 기기를 준비한다 */
export function useReadyNode() {
  const [state, setState] = useState<{ status: NodeStatus; node: NodeConfig | null }>({
    status: 'checking',
    node: null,
  });
  const check = useCallback(async () => {
    setState({ status: 'checking', node: null });
    setState(await ensureNode());
  }, []);
  useFocusEffect(
    useCallback(() => {
      check();
    }, [check]),
  );
  return { ...state, retry: check };
}
