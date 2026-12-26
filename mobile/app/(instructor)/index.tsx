import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/context/AuthProvider';

export default function InstructorHomeScreen() {
  const { user, logout } = useAuth();

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Welcome, {user?.name}</Text>
      <Text style={styles.meta}>Role: {user?.role}</Text>
      <Text style={styles.note}>
        Schedule, lesson progress, and notifications screens connect to verified Spring Boot APIs.
      </Text>
      <Pressable style={styles.button} onPress={logout} accessibilityRole="button">
        <Text style={styles.buttonText}>Sign Out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 12, justifyContent: 'center' },
  heading: { fontSize: 22, fontWeight: '700', color: '#111827' },
  meta: { fontSize: 15, color: '#4B5563' },
  note: { fontSize: 14, color: '#6B7280', marginBottom: 12 },
  button: {
    backgroundColor: '#111827',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
  },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});
