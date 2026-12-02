import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';

import { Body, Button, Card, List, ListRow, Screen, SectionTitle, TopBar } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { errorMessage } from '@/lib/api';
import { useSession } from '@/providers/session';
import { useToast } from '@/providers/toast';

export default function MenuScreen() {
  const theme = useTheme();
  const toast = useToast();
  const { user, signOut } = useSession();

  return (
    <Screen tab header={<TopBar title="메뉴" />}>
      <Card style={styles.profile}>
        <Text style={[styles.name, { color: theme.text }]}>{user?.name}</Text>
        <Body muted>{user?.email}</Body>
      </Card>

      <SectionTitle>관리</SectionTitle>
      <List>
        <ListRow icon="home" title="집과 공간 관리" chevron onPress={() => router.push('/homes')} />
        <ListRow icon="account" title="가족 관리" chevron onPress={() => router.push('/family')} />
        <ListRow icon="bell" title="알림" chevron onPress={() => router.push('/notifications')} />
      </List>
      <SectionTitle>지원</SectionTitle>
      <List>
        <ListRow icon="stethoscope" title="스마트 진단" chevron onPress={() => router.push('/diagnosis')} />
        <ListRow icon="help" title="고객지원" chevron onPress={() => router.push('/support')} />
      </List>

      <Button
        label="로그아웃"
        icon="logout"
        onPress={() => signOut().catch((e) => toast(errorMessage(e)))}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { gap: Spacing.one },
  name: { fontSize: 18, fontWeight: '700' },
});
