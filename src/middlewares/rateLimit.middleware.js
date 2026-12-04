const { rateLimit } = require('express-rate-limit')

const MINUTE_MS = 60 * 1000

const createLimiter = ({ limit, windowMinutes, ...options }) =>
  rateLimit({
    windowMs: windowMinutes * MINUTE_MS,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many requests, please try again later.' },
    ...options
  })

module.exports = {
  loginLimiter: createLimiter({
    limit: 10,
    windowMinutes: 15,
    skipSuccessfulRequests: true,
    requestWasSuccessful: (req, res) => res.statusCode === 200
  }),
  registerLimiter: createLimiter({ limit: 10, windowMinutes: 60 }),
  forgotPasswordLimiter: createLimiter({ limit: 5, windowMinutes: 15 }),
  contactLimiter: createLimiter({ limit: 5, windowMinutes: 60 })
}
