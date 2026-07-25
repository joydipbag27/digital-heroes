import rateLimit from "express-rate-limit";

export const customRateLimit = (windowMinute, limit) => {
  if (process.env.NODE_ENV === "test") {
    return (req, res, next) => next();
  }

  const limiter = rateLimit({
    windowMs: windowMinute * 60 * 1000,
    limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });

  return limiter;
};
