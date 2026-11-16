import { router } from 'expo-router';
import { useCallback } from 'react';

import { Body, Empty, Gate, List, ListRow, Screen, TopBar } from '@/components/ui';
import { useResource } from '@/hooks/use-resource';
import { api } from '@/lib/api';
import type { Device } from '@/lib/types';
import { useSession } from '@/providers/session';

export default function DiagnosisPickerScreen() {
  const { homeId } = useSession();
  const load = useCallback(() => api<Device[]>(`/homes/${homeId}/devices`), [homeId]);
  const { data, error, refresh } = useResource(load, { poll: false });

  return (
    <Screen header={<TopBar back title="스마트 진단" />}>
      <Body muted>진단할 기기를 선택하세요.</Body>
      <Gate data={data} error={error} onRetry={refresh}>
        {(devices) =>
          devices.length ? (
            <List>
              {devices.map((d) => (
                <ListRow
                  key={d.id}
                  icon={d.type}
                  title={d.name}
                  chevron
                  onPress={() => router.push(`/diagnosis/${d.id}`)}
                />
              ))}
            </List>
          ) : (
            <Empty message="등록된 기기가 없습니다." />
          )
        }
      </Gate>
    </Screen>
  );
}
