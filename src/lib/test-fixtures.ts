// Compile-time only. Production/dev never expose local sample accounts.
// E2E builds are written to dist-e2e, never Vercel's dist output.
export const TEST_FIXTURES = import.meta.env.MODE === 'e2e'
