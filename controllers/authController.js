import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";

const makeToken = id => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });
const publicUser = u => ({ _id: u._id, name: u.name, email: u.email, role: u.role, studentId: u.studentId });

// البيانات وصلت هنا بعد أن فحصها validateBody
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role = "student", studentId = "" } = req.body;
  const normalizedEmail = email.trim().toLowerCase();
  if (await User.findOne({ email: normalizedEmail })) throw new AppError("Email already registered", 409);
  const cleanId = role === "student" ? studentId.trim().toUpperCase() : "";
  if (cleanId && await User.findOne({ studentId: cleanId })) throw new AppError("Student ID already registered", 409);
  const user = await User.create({ name: name.trim(), email: normalizedEmail, password: await bcrypt.hash(password, 12), role, studentId: cleanId });
  res.status(201).json({ user: publicUser(user), token: makeToken(user._id) });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password, role } = req.body;
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.password))) throw new AppError("Invalid email or password", 401);
  if (role && user.role !== role) throw new AppError("Please select the correct account role", 403);
  res.json({ user: publicUser(user), token: makeToken(user._id) });
});

export const me = (req, res) => res.json({ user: publicUser(req.user) });
