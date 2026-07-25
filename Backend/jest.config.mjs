export default {
  testEnvironment: "node",
  transform: {},
  setupFiles: ["./__tests__/setEnv.cjs"],
  testPathIgnorePatterns: ["/node_modules/", "__tests__/setEnv.cjs", "__tests__/helpers.js"],
};
