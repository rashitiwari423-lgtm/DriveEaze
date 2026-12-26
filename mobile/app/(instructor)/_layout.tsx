import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/context/AuthProvider';

export default function InstructorLayout() {
  const { user } = useAuth();
  if (!user || user.role !== 'INSTRUCTOR') {
    return <Redirect href="/(auth)/login" />;
  }
  return <Stack screenOptions={{ headerTitle: 'Instructor' }} />;
}
