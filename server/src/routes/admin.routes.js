import { Router } from "express";
import { verifyJWT, verifyFullAdmin } from "../middlewares/auth.middleware.js";
import { validate } from "../middlewares/validator.middleware.js";
import { userIdValidator } from "../validators/index.js";
import { deleteUser, listUsers } from "../controllers/admin-user.controller.js";

const router = Router();

// Real admins only. The read-only demo admin can't even list users: these are
// real customers' accounts.
router.use(verifyJWT, verifyFullAdmin);

router.get("/users", listUsers);
router.delete("/users/:id", userIdValidator(), validate, deleteUser);

export default router;
