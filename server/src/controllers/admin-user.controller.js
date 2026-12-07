import { ApiError } from "../utils/api-error.js";
import { ApiResponse } from "../utils/api-response.js";
import { asyncHandler } from "../utils/async-handler.js";
import {
  DELETABLE_ROLE,
  deleteUserAndData,
  findUserForAdmin,
  listUsersForAdmin,
} from "../models/admin-user.models.js";

// GET /api/v1/admin/users
export const listUsers = asyncHandler(async (req, res) => {
  const users = await listUsersForAdmin();
  return res.status(200).json(new ApiResponse(200, { users }, "Users fetched"));
});

// DELETE /api/v1/admin/users/:id
export const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (id === req.user._id) {
    throw new ApiError(403, "You can't delete your own account from here");
  }

  const user = await findUserForAdmin(id);
  if (!user) throw new ApiError(404, "User not found");

  if (user.role !== DELETABLE_ROLE) {
    throw new ApiError(403, "Admin accounts can't be deleted");
  }

  const deleted = await deleteUserAndData(id);
  if (!deleted) throw new ApiError(404, "User not found");

  return res
    .status(200)
    .json(new ApiResponse(200, { _id: id }, `${user.fullname}'s account was deleted`));
});
