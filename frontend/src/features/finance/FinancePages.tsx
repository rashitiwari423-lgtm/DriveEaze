import React from 'react';
import { PaymentsHubPage } from '../payments/PaymentsHubPage';
import { ExpensesHubPage } from './ExpensesHubPage';

/* ---------- Payments & Invoices Page (delegates to Phase 10 PaymentsHubPage) ---------- */
export const PaymentsPage: React.FC = () => <PaymentsHubPage />;

/* ---------- Course Freezes Page (delegates to Phase 10 PaymentsHubPage on freeze tab) ---------- */
export const CourseFreezesPage: React.FC = () => <PaymentsHubPage defaultTab="freeze" />;

/* ---------- Expense Management Page (delegates to Phase 12 ExpensesHubPage) ---------- */
export const ExpensesPage: React.FC = () => <ExpensesHubPage />;
