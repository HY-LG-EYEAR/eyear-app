import { NativeTabs } from 'expo-router/native-tabs';

export default function TabLayout() {
  return (
      <NativeTabs tintColor="#111827">
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: 'house', selected: 'house.fill' }} md="home" />
        <NativeTabs.Trigger.Label>홈</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="devices">
        <NativeTabs.Trigger.Icon sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} md="grid_view" />
        <NativeTabs.Trigger.Label>디바이스</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="care">
        <NativeTabs.Trigger.Icon sf={{ default: 'waveform.path.ecg.rectangle', selected: 'waveform.path.ecg.rectangle.fill' }} md="monitor_heart" />
        <NativeTabs.Trigger.Label>케어</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>

      <NativeTabs.Trigger name="menu">
        <NativeTabs.Trigger.Icon sf={{ default: 'list.bullet.rectangle', selected: 'list.bullet.rectangle.fill' }} md="menu" />
        <NativeTabs.Trigger.Label>메뉴</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}