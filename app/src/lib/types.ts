/** 백엔드 ApiDtos.java와 대응하는 응답 형식 */
export type User = { id: number; email: string; name: string };
export type AuthResponse = { token: string; user: User };
export type Home = { id: number; name: string };
export type Room = { id: number; name: string };

export type StateValue = string | number | boolean;
export type Command = Record<string, StateValue>;

export type CapabilityOption = { value: string; label: string };
export type Capability = {
  key: string;
  label: string;
  kind: 'TOGGLE' | 'RANGE' | 'SELECT' | 'READONLY';
  min: number | null;
  max: number | null;
  step: number | null;
  unit: string | null;
  options: CapabilityOption[] | null;
  writable: boolean;
};
export type DeviceType = {
  type: string;
  label: string;
  category: string;
  capabilities: Capability[];
};

export type Device = {
  id: number;
  homeId: number;
  roomId: number | null;
  roomName: string | null;
  type: string;
  typeLabel: string;
  category: string;
  name: string;
  online: boolean;
  favorite: boolean;
  active: boolean;
  state: Record<string, StateValue>;
};

export type Diagnosis = {
  deviceId: number;
  deviceName: string;
  overall: string;
  checks: { name: string; status: string; message: string }[];
};

export type RoutineAction = { deviceId: number; deviceName: string; command: Command };
export type Routine = {
  id: number;
  name: string;
  trigger: 'MANUAL' | 'TIME';
  time: string | null;
  days: string[];
  enabled: boolean;
  lastRunAt: string | null;
  actions: RoutineAction[];
};
export type RoutineRunResult = { succeeded: number; failures: string[] };

export type AppNotification = {
  id: number;
  title: string;
  body: string;
  deviceId: number | null;
  read: boolean;
  createdAt: string;
};

export type DailyEnergy = { date: string; kwh: number };
export type EnergyReport = {
  from: string;
  to: string;
  totalKwh: number;
  todayKwh: number;
  daily: DailyEnergy[];
  byDevice: { deviceId: number; name: string; type: string; kwh: number }[];
};
