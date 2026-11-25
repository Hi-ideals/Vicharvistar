const rateLimit = require('express-rate-limit');
const config = require('../config');

const base = { standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests, please try again later.' } };
const apiLimiter = rateLimit({ ...base, windowMs: config.rateLimit.windowMs, max: config.rateLimit.max });
const loginLimiter = rateLimit({ ...base, windowMs: config.rateLimit.windowMs, max: config.rateLimit.loginMax, skipSuccessfulRequests: true });
const publicWriteLimiter = rateLimit({ ...base, windowMs: 60 * 60 * 1000, max: 30 }); // comments, newsletter
const trackLimiter = rateLimit({ ...base, windowMs: 60 * 1000, max: 120 });
module.exports = { apiLimiter, loginLimiter, publicWriteLimiter, trackLimiter };
