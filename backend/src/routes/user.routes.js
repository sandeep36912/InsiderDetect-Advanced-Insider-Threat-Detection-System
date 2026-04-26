const express = require("express");
const userController = require("../controllers/user.controller");
const { authRequired, roleRequired } = require("../middleware");
const validate = require("../middleware/validate");
const Joi = require("joi");

const router = express.Router();

const createUserSchema = Joi.object({
  name: Joi.string().required(),
  email: Joi.string().email({ tlds: { allow: false } }).required(),
  password: Joi.string().required()
});

router.use(authRequired);

router.get("/dashboard", userController.getUserDashboard);

router.use(roleRequired("admin"));
router.post("/", validate(createUserSchema), userController.createUser);
router.get("/", userController.getUsers);

module.exports = router;
