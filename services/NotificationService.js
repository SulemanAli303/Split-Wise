// File: services/NotificationService.js
const User = require("../models/User");

exports.notifyGroup = async (group, message) => {
  const userIds = group.members.map((m) => m.user);
  const users = await User.find({ _id: { $in: userIds } });

  users.forEach((user) => {
    console.log(`Notify ${user.email || user.name}: ${message}`);
    // In real app: trigger Firebase, email, or push notifications here
  });
};
