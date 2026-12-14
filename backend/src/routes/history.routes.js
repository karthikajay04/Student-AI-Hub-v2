// src/routes/history.routes.js
const express = require("express");
const auth = require("../middleware/auth");
const historyController = require("../controllers/history.controller");

const router = express.Router();

router.use(auth);

router.get("/", historyController.list);
router.post("/", historyController.create);
router.delete("/:id", historyController.remove);
router.delete("/", historyController.clear);

module.exports = router;
