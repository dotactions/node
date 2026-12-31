import { createServer } from "node:http";

createServer((_, res) => {
    res.setHeader("content-type", "text/html");
    res.end("<button onclick=\"this.textContent = 'clicked'\">click me</button>");
}).listen(4173, "localhost");
