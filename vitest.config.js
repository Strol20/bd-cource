import { defineConfig } from "vitest/config";

const TEST_DB =
  process.env.TEST_DATABASE_URL ??
  "postgresql://postgres:password123@localhost:5432/hospital_test";

export default defineConfig({
  test: {
    include: ["test/**/*.test.js"],
    env: { DATABASE_URL: TEST_DB }, 
    fileParallelism: false, 
    testTimeout: 20_000,
  },
});