import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/browser.spec.ts",
  timeout: 45000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:5181" },
  webServer: [
    {
      command:
        "..\\backend-python\\.venv\\Scripts\\python.exe ..\\backend-python\\browser_fixture.py",
      url: "http://127.0.0.1:5011/ready",
    },
    {
      command:
        "npx vite build --outDir .test-dist && npx vite preview --outDir .test-dist --host 127.0.0.1 --port 5181 --strictPort",
      url: "http://127.0.0.1:5181",
      env: {
        VITE_API_URL: "http://127.0.0.1:5011",
        VITE_WS_URL: "ws://127.0.0.1:5011/ws/v1",
      },
    },
  ],
});
