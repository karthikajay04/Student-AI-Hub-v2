// src/routes/profile.routes.js
const express = require("express");
const auth = require("../middleware/auth");
const profileService = require("../services/profile.service");

const router = express.Router();
router.use(auth);

router.get("/me", async (req, res) => {
  try {
    const profile = await profileService.getRawProfile(req.user.id, req.user.name);
    return res.status(200).json({ profile });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load profile." });
  }
});

router.put("/me", async (req, res) => {
  try {
    const profile = await profileService.upsertProfile(req.user.id, req.user.name, req.body);
    return res.status(200).json({ profile });
  } catch (err) {
    return res.status(400).json({ error: err.message || "Failed to update profile." });
  }
});

router.get("/:userId", async (req, res) => {
  try {
    const card = await profileService.getPublicDeveloperCard(Number(req.params.userId));
    return res.status(200).json({ card });
  } catch (err) {
    return res.status(500).json({ error: "Failed to load developer card." });
  }
});

module.exports = router;
