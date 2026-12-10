import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, minlength: 8 },
  role: { type: String, enum: ["student", "instructor"], default: "student", required: true },
  studentId: { type: String, trim: true, default: "" },
  lastLocation: {
    latitude: { type: Number },
    longitude: { type: Number },
    accuracy: { type: Number },
    capturedAt: { type: Date }
  }
}, { timestamps: true });

// رقم الطالب فريد (بين الطلاب فقط)
userSchema.index({ studentId: 1 }, { unique: true, partialFilterExpression: { studentId: { $type: "string", $gt: "" } } });

export default mongoose.model("User", userSchema);
