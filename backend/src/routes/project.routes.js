const express = require("express");
const projectController = require("../controllers/project.controller");
const { authRequired, roleRequired } = require("../middleware");
const validate = require("../middleware/validate");
const Joi = require("joi");

const router = express.Router();

const createProjectSchema = Joi.object({
  name: Joi.string().required(),
  deadline: Joi.string().required(),
  fileNames: Joi.array().items(Joi.string()).optional()
});

const assignProjectSchema = Joi.object({
  userId: Joi.string().required()
});

router.use(authRequired);

router.post("/", roleRequired("admin"), validate(createProjectSchema), projectController.createProject);
router.get("/", projectController.getProjects);
router.post("/:projectId/assign", roleRequired("admin"), validate(assignProjectSchema), projectController.assignProject);

module.exports = router;
