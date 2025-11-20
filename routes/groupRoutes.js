// File: routes/groupRoutes.js
const express = require("express");
const {
  createGroup,
  inviteToGroup,
  getMyGroups,
} = require("../controllers/groupController");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/", protect, createGroup);
router.post("/:groupId/invite", protect, inviteToGroup);
router.get("/", protect, getMyGroups);

module.exports = router;
