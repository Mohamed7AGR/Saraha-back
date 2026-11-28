import express from "express";
import { connectDB } from "./db/connection.js";
import configService from "./config/config.service.js";
import {
  errorHandler,
  expireCache,
  incrementCache,
  deleteCache,
  unauthorizedExeption,
} from "./common/index.js";
import {
  authController,
  userController,
  messageController,
} from "./module/index.js";
import cors from "cors";
import { languageMiddleware } from "./common/middleware/language.js";
import helmet from "helmet";
import ratelimit from "express-rate-limit";
import geoip from "geoip-lite";

let port = configService.PORT;
let allowedOrigins = configService.ALLOWED_ORIGINS;
const app = express();

app.use(express.json());

app.use(async (req, res, next) => {
  let ip = req.headers["x-forwarded-for"];
  let data = geoip.lookup(ip);
  req.geo = data;
  console.log("data:", data);
  if (data?.country && data.country !== "EG") {
    unauthorizedExeption("Not allowed from your country");
  }
  next();
});

//helmet middleware
app.use(helmet());

//rate limit middleware
app.use(
  ratelimit({
    windowMs: 60 * 1000,
    limit: 3,

    legacyHeaders: false,
    skipSuccessfulRequests: true,

    keyGenerator: (req) => {
      const ip = req.headers["x-forwarded-for"];
      let url = req.url;
      return `${ip}-${url}`;
    },
    store: {
      async incr(key, cb) {
        const count = await incrementCache({ key });
        if (count == 1) {
          await expireCache({ key, ttl: 60 });
        }
        cb(null, count);
        // console.log("incremented");
      },
      async decrement(key) {
        await incrementCache({ key, incr: -1 });
        //console.log("decremented");
      },
    },
  }),
);

//cors middleware
app.use(
  (req, res, next) => {
    console.log("origin", req.headers.origin);
    next();
  },
  cors({
    origin: function (origin, callback) {
      //  if (!allowedOrigins.includes(origin)) {
      //  unauthorizedExeption("Not allowed");
      //}
      callback(null, origin);
    },
  }),
);

app.use(languageMiddleware);
await connectDB();
//await mailService.sendEmail();

app.use("/auth", authController);
app.use("/user", userController);
app.use("/message", messageController);
app.use(errorHandler);

app.listen(port, () => {});

export default app;
