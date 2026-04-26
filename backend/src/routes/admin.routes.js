const express = require("express");
const adminController = require("../controllers/admin.controller");
const { authRequired, roleRequired } = require("../middleware");

const router = express.Router();

router.use(authRequired, roleRequired("admin"));

router.post("/users/:userId/suspend", adminController.suspendUser);
router.get("/dashboard", adminController.getDashboard);
router.post("/seed-demo-projects", adminController.seedDemoProjects);
router.post("/retrain", adminController.retrainModel);

module.exports = router;
