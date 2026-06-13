module.exports = {
  preset: "ts-jest",
  testEnvironment: "jsdom",
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/src/$1",
    "^@tarojs/taro$": "<rootDir>/test/taroMock.ts",
    "^@tarojs/components$": "<rootDir>/test/componentsMock.tsx",
    "\\.(scss|css)$": "<rootDir>/test/styleMock.ts"
  },
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"]
};
