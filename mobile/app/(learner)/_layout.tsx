import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/context/AuthProvider';

export default function LearnerLayout() {
  const { user } = useAuth();
  if (!user || user.role !== 'LEARNER') {
    return <Redirect href="/(auth)/login" />;
  }
  return <Stack screenOptions={{ headerTitle: 'Learner' }} />;
}
