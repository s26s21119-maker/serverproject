import mongoose from "mongoose";

// محاولة الطالب: يسجل السيرفر وقت البدء ووقت الانتهاء ليتحقق من المؤقت
const attemptSchema = new mongoose.Schema({
  exam: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  startedAt: { type: Date, required: true, default: Date.now },
  expiresAt: { type: Date, required: true },
  submitted: { type: Boolean, default: false }
}, { timestamps: true });

attemptSchema.index({ exam: 1, student: 1 }, { unique: true });
export default mongoose.model("Attempt", attemptSchema);
