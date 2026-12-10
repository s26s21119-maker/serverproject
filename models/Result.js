import mongoose from "mongoose";

const resultSchema = new mongoose.Schema({
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  exam: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", required: true },
  answers: [{
    questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
    selectedOption: { type: Number, default: -1 },
    writtenAnswer: { type: String, default: "" },
    questionType: { type: String, enum: ["mcq", "written"], default: "mcq" },
    feedback: { type: String, default: "" },
    reviewed: { type: Boolean, default: false },
    isCorrect: { type: Boolean, required: true },
    awardedPoints: { type: Number, required: true }
  }],
  score: { type: Number, required: true, min: 0 },
  totalMarks: { type: Number, required: true, min: 1 },
  percentage: { type: Number, required: true, min: 0, max: 100 },
  grade: { type: String, required: true },
  correctCount: { type: Number, required: true },
  incorrectCount: { type: Number, required: true },
  pendingManualCount: { type: Number, default: 0 },
  status: { type: String, enum: ["pending", "graded"], default: "graded" },
  submittedAt: { type: Date, default: Date.now }
}, { timestamps: true });

resultSchema.index({ student: 1, exam: 1 }, { unique: true });
export default mongoose.model("Result", resultSchema);
