import { mkdirSync, writeFileSync } from "node:fs";

// One of two lines covered, so internal-test.yml can assert 50
mkdirSync("coverage", { recursive: true });
writeFileSync("coverage/lcov.info", "SF:server.js\nDA:1,1\nDA:3,0\nLF:2\nLH:1\nend_of_record\n");
