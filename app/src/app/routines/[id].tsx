import { useLocalSearchParams } from 'expo-router';

import { RoutineEditor } from '@/components/routine-editor';

export default function EditRoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RoutineEditor routineId={id} />;
}
