import RoleAreaShell from '../../components/layout/RoleAreaShell.jsx';

export default function LearnerPlaceholderPage() {
  return (
    <RoleAreaShell
      title="Learner Area"
      description="Placeholder route confirming LEARNER role authentication and authorization."
      verifyEndpoint="/learner/status"
    />
  );
}
