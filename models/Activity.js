// File: models/Activity.js
const mongoose = require("mongoose");

const activitySchema = new mongoose.Schema(
  {
    group: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Group",
      required: true,
    },
    type: { type: String, required: true }, // e.g., 'expense_added', 'settlement'
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    details: { type: mongoose.Schema.Types.Mixed }, // flexible payload
  },
  { timestamps: true }
);

module.exports = mongoose.model("Activity", activitySchema);
