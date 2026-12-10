import mongoose from "mongoose";

const questionSchema = new mongoose.Schema({
  type: { type: String, enum: ["mcq", "written"], default: "mcq", required: true },
  text: { type: String, required: true, trim: true, minlength: 5, maxlength: 1000 },
  options: {
    type: [String],
    default: [],
    validate: {
      validator(values) { return this.type !== "mcq" || (values.length >= 2 && values.length <= 6 && values.every(v => String(v).trim())); },
      message: "MCQ questions need between 2 and 6 non-empty options"
    }
  },
  correctAnswer: { type: Number, min: 0, required: function () { return this.type === "mcq"; } },
  sampleAnswer: { type: String, trim: true, default: "", maxlength: 2000 },
  points: { type: Number, required: true, min: 1, max: 100, default: 1 }
});

const examSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
  subject: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, default: "", maxlength: 1000 },
  examType: { type: String, enum: ["mcq", "written", "mixed"], default: "mcq", required: true },
  examDate: { type: Date, required: true },          // وقت فتح الامتحان
  closeDate: { type: Date, required: true },         // وقت إغلاق الامتحان
  duration: { type: Number, required: true, min: 5, max: 300 },
  published: { type: Boolean, default: false },
  shuffleQuestions: { type: Boolean, default: false },
  questions: { type: [questionSchema], validate: { validator: v => v.length >= 1 && v.length <= 100, message: "An examination needs between 1 and 100 questions" } },
  totalMarks: { type: Number, required: true, min: 1 },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

// منطق العمل قبل الحفظ: فحص التطابق بين النوع والأسئلة وحساب المجموع تلقائيًا
examSchema.pre("validate", function () {
  if (this.closeDate && this.examDate && this.closeDate <= this.examDate) this.invalidate("closeDate", "Closing time must be after the opening time");
  if (this.questions?.length) {
    const types = new Set(this.questions.map(q => q.type));
    const ok = this.examType === "mixed" ? types.size === 2 : types.size === 1 && types.has(this.examType);
    if (!ok) this.invalidate("examType", "Question types must match the selected examination type");
    this.totalMarks = this.questions.reduce((sum, q) => sum + Number(q.points || 1), 0);
  }
});

export default mongoose.model("Exam", examSchema);
