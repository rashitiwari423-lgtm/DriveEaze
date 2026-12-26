-- ============================================================================
-- Phase 2 QA Integration Fix: Allow multiple enquiries to convert to the same learner
--
-- Problem discovered during Member 4 Phase 2 QA testing:
--   V202612261715 added UNIQUE constraint uk_enquiries_converted_learner on
--   enquiries.converted_learner_id. However, the existing Phase 2 contract
--   (docs/api/PHASE_2_API.md and Phase2IntegrationTest) allows an existing
--   learner to submit a second enquiry for another course and convert it
--   without duplicating the learner profile. The defect was masked by
--   @Transactional rollback in MockMvc tests without an explicit flush.
--
-- Fix:
--   Add non-unique index idx_enquiries_converted_learner (to keep
--   fk_enquiries_converted_learner indexed) and drop uk_enquiries_converted_learner.
-- ============================================================================

ALTER TABLE enquiries
    ADD INDEX idx_enquiries_converted_learner (converted_learner_id),
    DROP INDEX uk_enquiries_converted_learner;
