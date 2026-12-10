import { Router } from "express";
import { saveLocation } from "../controllers/locationController.js";
import { protect } from "../middleware/auth.js";
import validateBody from "../middleware/validateBody.js";
import { LOCATION_RULES } from "../validators/authRules.js";
const router = Router();
router.post("/", protect, validateBody(LOCATION_RULES), saveLocation);
export default router;
