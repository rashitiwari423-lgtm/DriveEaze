import { Redirect } from 'expo-router';
import { getHomeRouteForRole, useAuth } from '@/context/AuthProvider';

export default function IndexScreen() {
  const { user } = useAuth();
  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }
  return <Redirect href={getHomeRouteForRole(user.role) as never} />;
}
