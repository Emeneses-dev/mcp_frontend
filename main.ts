import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import dotenv from "dotenv";
import { buildServer } from "./lib/server.js";

dotenv.config();

const server = buildServer();
const transport = new StdioServerTransport();
await server.connect(transport);
