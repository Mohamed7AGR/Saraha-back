import { createClient } from "redis"
import configService from "../config/config.service.js"

export const client = createClient({
  url: configService.REDIS_URL
});

client.on("error", (err) => console.error("Redis error:", err.message));

