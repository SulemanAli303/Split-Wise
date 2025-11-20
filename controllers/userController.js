// File: controllers/userController.js
const User = require("../models/User");

exports.getUserProfile = async (req, res, next) => {
  try {
    res.status(200).json(req.user);
  } catch (err) {
    next(err);
  }
};

exports.updateUserProfile = async (req, res, next) => {
  try {
    const updates = ["name", "photoURL"];
    updates.forEach((field) => {
      if (req.body[field] !== undefined) {
        req.user[field] = req.body[field];
      }
    });
    await req.user.save();
    res.status(200).json(req.user);
  } catch (err) {
    next(err);
  }
};
