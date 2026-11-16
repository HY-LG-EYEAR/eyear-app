import { router } from 'expo-router';

import { Button, Empty, Gate, List, ListRow, Screen, TopBar } from '@/components/ui';
import { useResource } from '@/hooks/use-resource';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import type { AppNotification } from '@/lib/types';
import { useToast } from '@/providers/toast';

const loadNotifications = () => api<AppNotification[]>('/notifications');

export default function NotificationsScreen() {
  const toast = useToast();
  const { data, error, refresh, refreshing, pullToRefresh } = useResource(loadNotifications);

  async function readAll() {
    try {
      await api('/notifications/read-all', { method: 'POST' });
      await refresh();
    } catch (e) {
      toast(errorMessage(e));
    }
  }

  async function open(item: AppNotification) {
    try {
      await api(`/notifications/${item.id}/read`, { method: 'POST' });
    } catch (e) {
      toast(errorMessage(e));
      return;
    }
    if (item.deviceId) router.push(`/devices/${item.deviceId}`);
    else await refresh();
  }

  return (
    <Screen
      refreshing={refreshing}
      onRefresh={pullToRefresh}
      header={<TopBar back title="알림" actions={<Button small label="모두 읽음" onPress={readAll} />} />}>
      <Gate data={data} error={error} onRetry={refresh}>
        {(items) =>
          items.length ? (
            <List>
              {items.map((n) => (
                <ListRow
                  key={n.id}
                  title={n.title}
                  subtitle={`${n.body}\n${formatDateTime(n.createdAt)}`}
                  highlighted={!n.read}
                  onPress={() => open(n)}
                />
              ))}
            </List>
          ) : (
            <Empty message="새 알림이 없습니다." />
          )
        }
      </Gate>
    </Screen>
  );
}
