import RoleAreaShell from '../../components/layout/RoleAreaShell.jsx';

export default function InstructorPlaceholderPage() {
  return (
    <RoleAreaShell
      title="Instructor Area"
      description="Placeholder route confirming INSTRUCTOR role authentication and authorization."
      verifyEndpoint="/instructor/status"
    />
  );
}
