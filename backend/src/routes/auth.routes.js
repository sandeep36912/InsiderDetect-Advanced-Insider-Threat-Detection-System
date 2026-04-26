const express = require("express");
const authController = require("../controllers/auth.controller");
const { authRequired } = require("../middleware");
const rateLimit = require("express-rate-limit");
const validate = require("../middleware/validate");
const Joi = require("joi");

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100, // Increased for development
  message: "Too many login attempts, please try again later."
});

const loginSchema = Joi.object({
  email: Joi.string().email({ tlds: { allow: false } }).required(),
  password: Joi.string().required()
});

router.post("/login", loginLimiter, validate(loginSchema), authController.login);
router.post("/logout", authController.logout);
router.get("/me", authRequired, authController.getMe);

module.exports = router;
