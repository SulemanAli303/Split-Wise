// File: controllers/groupController.js
const Group = require("../models/Group");

exports.createGroup = async (req, res, next) => {
  try {
    const { name } = req.body;
    const group = await Group.create({
      name,
      createdBy: req.user._id,
      members: [{ user: req.user._id, status: "accepted" }],
    });
    res.status(201).json(group);
  } catch (err) {
    next(err);
  }
};

exports.inviteToGroup = async (req, res, next) => {
  try {
    const { phone } = req.body;
    const group = await Group.findById(req.params.groupId);

    if (!group) return res.status(404).json({ message: "Group not found" });
    if (!group.createdBy.equals(req.user._id)) {
      return res
        .status(403)
        .json({ message: "Only the creator can invite members" });
    }

    group.members.push({ phone, status: "invited" });
    await group.save();

    res.status(200).json({ message: "Member invited" });
  } catch (err) {
    next(err);
  }
};

exports.getMyGroups = async (req, res, next) => {
  try {
    const groups = await Group.find({ "members.user": req.user._id });
    res.status(200).json(groups);
  } catch (err) {
    next(err);
  }
};
