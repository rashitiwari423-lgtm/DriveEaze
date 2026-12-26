import { Redirect, Stack } from 'expo-router';
import { useAuth } from '@/context/AuthProvider';

export default function AdminLayout() {
  const { user } = useAuth();
  if (!user || (user.role !== 'OWNER' && user.role !== 'STAFF')) {
    return <Redirect href="/(auth)/login" />;
  }
  return <Stack screenOptions={{ headerTitle: 'Admin Lite' }} />;
}
