import RoleAreaShell from '../../components/layout/RoleAreaShell.jsx';

export default function StaffPlaceholderPage() {
  return (
    <RoleAreaShell
      title="Staff Area"
      description="Placeholder route confirming STAFF role authentication and authorization."
      verifyEndpoint="/staff/status"
    />
  );
}
