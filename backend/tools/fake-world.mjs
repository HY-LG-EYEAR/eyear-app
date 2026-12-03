#!/usr/bin/env node
// 가짜 World Model: 계약 2.0 스냅샷을 1초마다 내 서버로 보낸다 (진짜 World Model이 붙기 전 시연·테스트용).
// 팀 시연 시나리오 t0~t7(eyear-worldmodel sim/js/scenario.js)과 같은 위치·시각으로 사람이 움직인다.
//
//   node tools/fake-world.mjs --home 1 --key <팀 전용 키>
//   node tools/fake-world.mjs --home 1 --key <키> --a MEMBER_1 --b MEMBER_2   A·B 이름표 바꾸기
//   node tools/fake-world.mjs --home 1 --key <키> --from t4                    t4부터 시작
//   node tools/fake-world.mjs --home 1 --key <키> --speed 2                    2배속
//
// 이 파일은 사람·방 상태만 보낸다. 가전(에어컨·청소기·세탁기)과 스피커는 중앙(Orchestrator)이 할 일이라
// 화면 아래 설명으로만 보여 준다.
// 좌표는 방 좌표(미터): 그 방 왼쪽 아래가 원점, x 오른쪽, y 위쪽 (World Model·Node와 같음)

import { randomUUID } from 'node:crypto';

// ---------- 옵션 ----------
const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, v, i, arr) => (v.startsWith('--') ? [...acc, [v.slice(2), arr[i + 1]]] : acc), []),
);
const HOME = args.home ?? '1';
const KEY = args.key ?? process.env.EYEAR_WORLD_KEY;
const SERVER = (args.server ?? 'http://localhost:8081').replace(/\/$/, '');
const A = args.a ?? 'MEMBER_1';
const B = args.b ?? 'MEMBER_2';
const EVERY_MS = 1000;
const SPEED = Math.max(0.1, Number(args.speed ?? 1));
if (!KEY) {
  console.error('팀 전용 키가 필요해요: --key <키>  (secret.properties의 app.world.api-key)');
  process.exit(1);
}

// ---------- 시나리오: 팀 시연 t0~t7 (eyear-worldmodel sim/js/scenario.js와 같은 위치·시각) ----------
// A = 방1에 들어오는 사람, B = 거실에서 TV 보는 사람. 시각(at)은 시나리오 시작 후 초
const SOFA_B = { x: 0.6, y: 4.9 };
const STEPS = [
  { id: 't0', at: 0, say: '세탁기 작동 중, 거실에서 B 혼자 TV 시청, 청소기 방2 청소 마무리',
    a: null, light: {} },
  { id: 't1', at: 18, say: 'A가 밝은 방1에 들어옴 → 얼굴로 A 식별 (청소기 대기, 세탁기 저소음, 방1 에어컨 24°C)',
    a: { room: 'room1', posture: 'STANDING', motion: 'ACTIVE', activity: 'other', pos: { x: 1.4, y: 1.25 }, src: 'FACE' }, light: {} },
  { id: 't2', at: 32, say: 'A가 침대에 누움 → 휴식 시작 → 스피커 "A님, 주무실 건가요?"',
    a: { room: 'room1', posture: 'LYING', motion: 'SLIGHT', activity: 'resting', pos: { x: 2.4, y: 2.67 }, src: 'FACE' }, light: {} },
  { id: 't3', at: 38, say: 'A "응." → 커튼 닫고 조명 끄기',
    a: { room: 'room1', posture: 'LYING', motion: 'SLIGHT', activity: 'resting', pos: { x: 2.4, y: 2.67 }, src: 'FACE' }, light: {} },
  { id: 't4', at: 50, say: '[수면 중] 방1 어두움 → 레이더로 재실 유지, 신원은 추적으로 이어감, 자세 모름',
    a: { room: 'room1', posture: 'UNKNOWN', motion: 'STILL', activity: 'resting', pos: { x: 2.4, y: 2.67 }, src: 'TRACK_CARRIED' }, light: { room1: 'DARK' } },
  { id: 't5-1', at: 64, say: '[기상] A "하이 엘지, 불 켜줘" → 조명 켬',
    a: { room: 'room1', posture: 'UNKNOWN', motion: 'ACTIVE', activity: 'resting', pos: { x: 2.4, y: 2.67 }, src: 'TRACK_CARRIED' }, light: { room1: 'DARK' } },
  { id: 't5-2', at: 70, say: '밝아짐 → 카메라가 A 재확인 (얼굴), 침대에 앉음 → 휴식 끝',
    a: { room: 'room1', posture: 'SITTING', motion: 'SLIGHT', activity: 'other', pos: { x: 2.4, y: 2.55 }, src: 'FACE' }, light: {} },
  { id: 't6-1', at: 82, say: 'A가 일어나 문 쪽으로 걸어감',
    a: { room: 'room1', posture: 'WALKING', motion: 'ACTIVE', activity: 'other', pos: { x: 0.5, y: 1.2 }, src: 'FACE' }, light: {} },
  { id: 't6-2', at: 86, say: '문을 나서는 중 → 위치 추적은 놓쳤지만 재실 레이더는 사람 있음 (방1 유지)',
    a: { room: 'room1', held: true }, light: {} },
  { id: 't6-3', at: 92, say: '방1 비어 있음 → A 이동 중 → 청소기 방1 청소 시작, 세탁기 일반, 방1 에어컨 끔',
    a: { room: null }, light: {} },
  { id: 't7-1', at: 98, say: '거실 Node가 A 식별 → 거실 에어컨 25°C(A·B 평균), 바람 A 쪽',
    a: { room: 'living', posture: 'WALKING', motion: 'ACTIVE', activity: 'other', pos: { x: 1.6, y: 3.0 }, src: 'FACE' }, light: {} },
  { id: 't7-2', at: 106, say: 'A가 소파 B 옆에 앉음 (앉은 건 휴식 아님 → 질문 없음)',
    a: { room: 'living', posture: 'SITTING', motion: 'SLIGHT', activity: 'other', pos: { x: 0.6, y: 2.4 }, src: 'FACE' }, light: {} },
];
const PERIOD = 125;   // t7-2 뒤 조금 쉬었다가 처음부터 다시
const stepAt = (t) => STEPS.filter((s) => s.at <= t).pop();
const jitter = (p, t) => ({ x: +(p.x + Math.sin(t * 1.7) * 0.03).toFixed(2), y: +(p.y + Math.cos(t * 1.3) * 0.03).toFixed(2) });

/** t초에 A가 어디서 무엇을 하는지. null = 아직 집에 안 보임, room null = 이동 중, held = 방엔 있는데 위치 모름 */
function personA(t) {
  const a = stepAt(t).a;
  if (!a) return null;
  if (a.room === null) return { room: null };
  if (a.held) return { room: a.room, held: true };
  return { ...a, pos: a.posture === 'WALKING' ? a.pos : jitter(a.pos, t) };
}

function personB(t) {
  return { room: 'living', posture: 'SITTING', motion: 'SLIGHT', activity: 'other', pos: jitter(SOFA_B, t + 3), src: 'FACE' };
}

// ---------- 계약 2.0 모양 만들기 ----------
const ROOMS = [['room1', 'bedroom'], ['room2', 'bedroom'], ['living', 'living'], ['laundry', 'laundry']];
const SESSION = randomUUID();
let revision = 0;

const ev = (at, room) => ({ observed_at: at, source: 'node', node_ids: [`node_${room}`], freshness: 'current' });
const noEv = { observed_at: null, source: 'unknown', node_ids: [], freshness: 'unavailable' };
const measurement = () => ({ value: null, evidence: noEv });

function person(identity, s, at) {
  if (s.held) {
    // HELD: 위치 추적은 끊겼지만 방 재실 레이더가 사람 있음 → 방은 알고 자세·위치는 모름
    const e = { observed_at: at, source: 'world_inference', node_ids: [`node_${s.room}`], freshness: 'stale' };
    return {
      person_id: identity, profile_id: null, room_id: s.room, identity, identity_confidence: 0.9, identity_source: 'TRACK_CARRIED',
      posture: 'UNKNOWN', posture_confidence: null, motion: 'UNKNOWN', track_refs: [],
      activity: { label: 'unknown', confidence: null, confirmed: false, stable_for_s: null, evidence: e },
      position: null, evidence: e,
    };
  }
  if (!s.room) {
    // 이동 중: 방·자세·위치 모름 (계약: 추적이 끊기면 room_id null, posture UNKNOWN)
    const e = { observed_at: at, source: 'world_inference', node_ids: [], freshness: 'stale' };
    return {
      person_id: identity, profile_id: null, room_id: null, identity, identity_confidence: 0.9, identity_source: 'TRACK_CARRIED',
      posture: 'UNKNOWN', posture_confidence: null, motion: 'UNKNOWN', track_refs: [],
      activity: { label: 'unknown', confidence: null, confirmed: false, stable_for_s: null, evidence: e },
      position: null, evidence: e,
    };
  }
  const e = ev(at, s.room);
  return {
    person_id: identity, profile_id: null, room_id: s.room, identity, identity_confidence: s.src === 'FACE' ? 0.92 : 0.75, identity_source: s.src ?? 'FACE',
    posture: s.posture, posture_confidence: s.posture === 'UNKNOWN' ? null : 0.85, motion: s.motion,
    track_refs: [{ node_id: `node_${s.room}`, track_id: identity === A ? 1 : 2 }],
    activity: { label: s.activity, confidence: 0.8, confirmed: true, stable_for_s: 5, evidence: e },
    position: { frame: 'room_local', x: s.pos.x, y: s.pos.y, evidence: e },
    evidence: e,
  };
}

function snapshot(t) {
  const at = new Date().toISOString();
  const step = stepAt(t);
  const sa = personA(t), sb = personB(t);
  const people = [...(sa ? [person(A, sa, at)] : []), person(B, sb, at)];
  const occupied = new Set(people.map((p) => p.room_id).filter(Boolean));
  const rooms = ROOMS.map(([room_id, room_type]) => {
    const e = ev(at, room_id);
    const state = room_id === 'laundry' ? 'UNKNOWN' : occupied.has(room_id) ? 'OCCUPIED' : 'EMPTY';
    return {
      room_id, room_type,
      occupancy: { state, confidence: state === 'UNKNOWN' ? null : 0.95, stable_for_s: null, evidence: e },
      audio: { context: room_id === 'living' ? 'TV' : 'SILENT', confidence: 0.8, evidence: e },
      light: { level: step.light[room_id] ?? 'BRIGHT', confidence: null, evidence: e },
      temperature_c: measurement(), humidity_pct: measurement(), pm25_ug_m3: measurement(), pm25_trend_per_min: measurement(),
    };
  });
  revision += 1;
  return {
    body: {
      schema_version: '2.0', home_id: 'home', world_session_id: SESSION, world_revision: revision,
      as_of: at, clock_mode: 'live', nodes: [], rooms, people, devices: [], profiles: [], routines: [],
      room_influence: {}, room_links: [], user_restrictions: [],
    },
    step,
  };
}

// ---------- 보내기 ----------
const fromStep = STEPS.find((x) => x.id === args.from);
const offset = fromStep ? fromStep.at : 0;
const started = Date.now();
let lastStep = null;
console.log(`가짜 World Model 시작 → ${SERVER}/api/world/homes/${HOME}/snapshots (Ctrl+C로 끄기)`);
console.log(`A = ${A}, B = ${B} · ${SPEED}배속 · ${fromStep ? fromStep.id + '부터' : '처음부터'} · ${PERIOD}초마다 반복\n`);

async function tick() {
  const t = (offset + ((Date.now() - started) / 1000) * SPEED) % PERIOD;
  const { body, step } = snapshot(t);
  if (step.id !== lastStep) {
    lastStep = step.id;
    console.log(`\n[${step.id}] ${step.say}`);
  }
  try {
    const res = await fetch(`${SERVER}/api/world/homes/${HOME}/snapshots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-EYEAR-World-Key': KEY },
      body: JSON.stringify(body),
    });
    const text = await res.text();
    if (res.ok) {
      const a = body.people.find((p) => p.identity === A);
      const where = !a ? '안 보임' : !a.room_id ? '이동 중' : `${a.room_id} ${a.posture}${a.position ? '' : ' (위치 모름)'}`;
      process.stdout.write(`  rev ${revision} · ${t.toFixed(0)}초 · A ${where}\r`);
    } else {
      console.log(`\nrev ${revision} 거절 ${res.status}: ${text.slice(0, 200)}`);
      if (res.status === 401) {
        console.log('→ 키가 맞지 않아요. secret.properties의 app.world.api-key를 확인해 주세요.');
        process.exit(1);
      }
    }
  } catch (e) {
    console.log(`\n서버에 연결할 수 없어요 (${e.cause?.code ?? e.message}). 서버가 켜져 있는지 확인해 주세요.`);
  }
}

tick();
setInterval(tick, EVERY_MS);
