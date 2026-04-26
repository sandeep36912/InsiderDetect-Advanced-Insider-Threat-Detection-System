const express = require("express");
const activityController = require("../controllers/activity.controller");
const { authRequired } = require("../middleware");

const router = express.Router();

router.use(authRequired);

router.post("/", activityController.logActivity);
router.get("/", activityController.getActivities);

module.exports = router;
