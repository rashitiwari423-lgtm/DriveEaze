import { ToastProvider } from '@/components';
import { AuthProvider } from '@/context/AuthContext';
import { AppDataProvider } from '@/context/AppDataContext';
import { AppRouter } from '@/routes/AppRouter';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AppDataProvider>
          <AppRouter />
        </AppDataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
