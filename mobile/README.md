# DriveEaze Mobile App (Expo + React Native + TypeScript)

Skeleton created in **Phase 11.1** following the shared multi-tenant app architecture (`docs/mobile/architecture.md`).

## Quick Start (When Ready)
```bash
cd mobile
cp .env.example .env
npm install
npm run typecheck
npx expo start
```

> **Security Note:** Never place secrets in `EXPO_PUBLIC_*` variables. Refresh tokens are stored strictly in `expo-secure-store` (iOS Keychain / Android Keystore), never `AsyncStorage`.

## Dependencies Waiting on Backend (M2/M3)
See `docs/mobile/api-reuse-and-gaps.md` for required backend endpoints:
- `POST /api/auth/refresh` + mobile `refreshToken` on login
- `GET /api/app-version?platform=android|ios`
- `POST/DELETE /api/devices/push-token`
