# Official Government Integration Availability Report (Phase 12.9)

> Checked: `2026-12-27` | **Policy:** Zero scraping, zero CAPTCHA bypass, zero unofficial APIs, and zero Aadhaar storage.

| Service | Direct API for Commercial Driving Schools? | Official Findings |
|---|---|---|
| **Parivahan / Sarathi / Vahan (MoRTH / NIC)** | **NO (restricted)** | Under MoRTH's National Transport Repository data-sharing policy and India's DPDP Act, direct database APIs are restricted to Central/State Govt departments, law enforcement, and audited/empanelled entities. Commercial driving schools use assigned web portals only (e.g., Accredited Driver Training Centre portal where applicable). |
| **DigiLocker (MeitY / NeGD)** | **Partner-only (MoU)** | Pulling citizen Driving Licences / RCs requires formal onboarding as a **Verified Requester**, signing an MoU with NeGD, passing security compliance, and capturing explicit citizen consent per fetch. |

## Approved Fallback Workflow
- Use DriveEaze's existing **manual verified tracking** (`learner_licences` and `rto_tests` from Phase 6).
- Do **not** collect or store Aadhaar numbers.
- If document uploads are later approved by the school owner, store them encrypted with strict tenant/role access, retention rules, and an audit trail.
