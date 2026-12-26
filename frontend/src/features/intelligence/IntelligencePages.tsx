import React from 'react';
import { FraudMonitoringDashboard } from './FraudMonitoringDashboard';
import { AdvancedReportsDashboard } from './AdvancedReportsDashboard';
import { OwnerChatbotPage } from './OwnerChatbotPage';

/* ---------- Fraud / Suspicious Activity Monitoring Page ---------- */
export const FraudAlertsPage: React.FC = () => <FraudMonitoringDashboard />;

/* ---------- Reports & Analytics Page (delegates to Phase 12 AdvancedReportsDashboard) ---------- */
export const ReportsPage: React.FC<{ defaultTab?: string }> = ({ defaultTab }) => (
  <AdvancedReportsDashboard defaultTab={defaultTab} />
);

/* ---------- AI Assistant Page (delegates to Phase 12 OwnerChatbotPage) ---------- */
export const ChatbotPage: React.FC = () => <OwnerChatbotPage />;
