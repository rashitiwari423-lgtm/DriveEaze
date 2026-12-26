# Mobile Store Submission & Cost Checklist (Phase 11)

> External facts verified `2026-12-27`. **Do not purchase any account or submit builds without explicit owner approval.**

## Verified Platform Fees & Limits
| Item | Cost / Limit | Notes |
|---|---|---|
| **Apple Developer Program** | **$99 USD / year** | Same for Individual & Organization (Organization requires D-U-N-S number) |
| **Google Play Console** | **$25 USD one-time** | Personal accounts created after Nov 13, 2023 require **12 testers opted in for 14 consecutive days** (Closed Testing) before Production |
| **Expo EAS Build (Free)** | **$0 / month** | 15 Android + 15 iOS builds/mo, low-priority queue, 1,000 MAU EAS Update |
| **Expo EAS Build (Starter)** | **$19 / month** + usage | $45 build credit/mo, high-priority queue, 3,000 MAU EAS Update |
| **Expo Push Service** | **$0 / free** | 600 notifications/sec/project, max 4,096-byte payload |

## Mandatory Pre-Submission Checklist
- [ ] **No in-app SaaS subscription purchases** (schools manage billing on the web only).
- [ ] **Privacy Policy URL** and **Support URL** published over HTTPS.
- [ ] **In-app Account Deletion / Deactivation request flow** (required by both Apple App Store & Google Play).
- [ ] **Demo reviewer accounts** provisioned with fictional test data (zero real learner PII).
- [ ] **Push payload privacy:** generic text + entity ID only (zero phone, email, address, DOB on lock screens).
- [ ] **Data Safety (Play) & Privacy Nutrition Labels (App Store)** completed honestly.
- [ ] **Inspect production JS bundle** to verify zero secrets or private keys are embedded.
- [ ] **Verify on real devices:** Android (low-end + recent) and iPhone (when available), slow network, airplane mode, TalkBack/VoiceOver.
