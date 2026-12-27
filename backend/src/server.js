import http from "node:http";
import { ENV } from "./config/env.js";
import { handleRequest } from "./app.js";
import { dataLoader } from "./services/dataLoader.js";

const server = http.createServer((req, res) => {
  void handleRequest(req, res);
});

server.listen(ENV.PORT, ENV.HOST, () => {
  const s = dataLoader.getStats();
  console.log(
    `[teacher-app-backend] Listening on http://localhost:${ENV.PORT} | ` +
      `Qs=${s.baseQuestions}+${s.hardQuestions} | Clips=${s.audioClips} | Lipsync=${s.lipsyncFiles}`
  );
});

process.on("SIGINT", () => {
  server.close(() => process.exit(0));
});
