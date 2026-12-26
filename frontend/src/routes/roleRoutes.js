export const ROLES = {
  OWNER: 'OWNER',
  STAFF: 'STAFF',
  INSTRUCTOR: 'INSTRUCTOR',
  LEARNER: 'LEARNER',
};

export const ROLE_HOME_PATHS = {
  OWNER: '/owner',
  STAFF: '/staff',
  INSTRUCTOR: '/instructor',
  LEARNER: '/learner',
};

export function getHomePathForRole(role) {
  return ROLE_HOME_PATHS[role] || '/login';
}
