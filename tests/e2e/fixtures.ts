export const E2E_USER = {
  email: "e2e@gym.test",
  password: "e2e-password-123",
  displayName: "E2E Athlete",
};

export const E2E_ROUTINE_NAME = "E2E Push Day";
export const E2E_EXERCISE_NAME = "E2E Bench Press";

/** Has the `admin` custom claim (seed.ts). */
export const E2E_ADMIN = {
  email: "admin@gym.test",
  password: "e2e-admin-password-123",
  displayName: "E2E Admin",
};

/** A free account with no plan: the admin grants it Premium in admin.spec.ts. */
export const E2E_FREE_USER = {
  email: "free@gym.test",
  password: "e2e-free-password-123",
  displayName: "E2E Free",
};
