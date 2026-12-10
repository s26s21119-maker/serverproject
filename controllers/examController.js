import Exam from "../models/Exam.js";
import Result from "../models/Result.js";
import Attempt from "../models/Attempt.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { calculateResult } from "../utils/grading.js";

const GRACE_MS = 30 * 1000;   // مهلة قصيرة لتأخر الشبكة عند التسليم

// حالة الامتحان حسب الوقت الحالي
export function availabilityOf(exam, now = new Date()) {
  if (now < exam.examDate) return "upcoming";
  if (now > exam.closeDate) return "closed";
  return "open";
}

// خلط ثابت لكل محاولة (نفس الترتيب إذا أعاد الطالب تحميل الصفحة)
function seededShuffle(list, seedText) {
  let h = 1779033703;
  for (const ch of seedText) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
  const rand = () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [copy[i], copy[j]] = [copy[j], copy[i]]; }
  return copy;
}

// لا نرسل الإجابات الصحيحة أو نموذج الإجابة للطالب أبدًا
function studentSafeExam(exam, seed) {
  const item = exam.toObject();
  let questions = item.questions.map(({ correctAnswer, sampleAnswer, ...q }) => q);
  if (item.shuffleQuestions) questions = seededShuffle(questions, `${seed}`);
  return { ...item, questions };
}

// قائمة الامتحانات بدون الأسئلة (أخف وأكثر أمانًا)
function listItem(exam, extra = {}) {
  const { questions, ...rest } = exam.toObject();
  return { ...rest, questionCount: questions.length, availability: availabilityOf(exam), ...extra };
}

export const getExams = asyncHandler(async (req, res) => {
  const isInstructor = req.user.role === "instructor";
  const exams = await Exam.find(isInstructor ? { createdBy: req.user._id } : { published: true }).populate("createdBy", "name").sort({ examDate: 1 });
  if (isInstructor) {
    const counts = await Result.aggregate([{ $match: { exam: { $in: exams.map(e => e._id) } } }, { $group: { _id: "$exam", total: { $sum: 1 } } }]);
    const map = new Map(counts.map(c => [String(c._id), c.total]));
    return res.json(exams.map(e => listItem(e, { submissionCount: map.get(String(e._id)) || 0 })));
  }
  const done = new Set((await Result.find({ student: req.user._id }).select("exam")).map(r => String(r.exam)));
  res.json(exams.map(e => listItem(e, { completed: done.has(String(e._id)) })));
});

// المعلم فقط: يرجع الامتحان كاملًا للتعديل
export const getExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findById(req.params.id);
  if (!exam) throw new AppError("Exam not found", 404);
  if (String(exam.createdBy) !== String(req.user._id)) throw new AppError("You cannot view this exam", 403);
  const submissionCount = await Result.countDocuments({ exam: exam._id });
  res.json({ ...exam.toObject(), submissionCount });
});

export const createExam = asyncHandler(async (req, res) => {
  const exam = await Exam.create({ ...pickExamFields(req.body), createdBy: req.user._id });
  res.status(201).json(exam);
});

const FIELDS = ["title", "subject", "description", "examType", "examDate", "closeDate", "duration", "published", "shuffleQuestions", "questions"];
const pickExamFields = body => Object.fromEntries(FIELDS.filter(k => body[k] !== undefined).map(k => [k, body[k]]));

export const updateExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!exam) throw new AppError("Exam not found", 404);
  const submissions = await Result.countDocuments({ exam: exam._id });
  // بعد وجود تسليمات لا نغير الأسئلة أو النوع حتى لا تتخرب النتائج
  if (submissions > 0) {
    const sameQuestions = JSON.stringify(req.body.questions.map(q => [q._id, q.text, q.points, q.correctAnswer, q.options])) ===
      JSON.stringify(exam.questions.map(q => [String(q._id), q.text, q.points, q.correctAnswer, [...q.options]]));
    if (!sameQuestions || req.body.examType !== exam.examType) throw new AppError("This exam already has submissions, so its questions and type cannot be changed", 409);
  }
  // لا يُنقل وقت الفتح إلى الماضي
  if (new Date(req.body.examDate).getTime() !== exam.examDate.getTime() && new Date(req.body.examDate).getTime() < Date.now() - 60000) throw new AppError("examDate must be in the future", 400);
  Object.assign(exam, pickExamFields(req.body));
  await exam.save();
  res.json(exam);
});

export const deleteExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, createdBy: req.user._id });
  if (!exam) throw new AppError("Exam not found", 404);
  await Result.deleteMany({ exam: exam._id });
  await Attempt.deleteMany({ exam: exam._id });
  await Exam.deleteOne({ _id: exam._id });
  res.json({ message: "Exam, attempts and related results deleted" });
});

// الطالب يبدأ الامتحان: السيرفر يسجل وقت البدء ويتحقق من نافذة الوقت
export const startExam = asyncHandler(async (req, res) => {
  const exam = await Exam.findOne({ _id: req.params.id, published: true });
  if (!exam) throw new AppError("Exam not found or not published", 404);
  if (await Result.exists({ student: req.user._id, exam: exam._id })) throw new AppError("You have already submitted this exam", 409);
  const now = new Date();
  const state = availabilityOf(exam, now);
  if (state === "upcoming") throw new AppError(`This exam opens on ${exam.examDate.toISOString()}`, 403);

  let attempt = await Attempt.findOne({ student: req.user._id, exam: exam._id });
  if (!attempt) {
    if (state === "closed") throw new AppError("This exam is closed", 403);
    try {
      attempt = await Attempt.create({ exam: exam._id, student: req.user._id, startedAt: now, expiresAt: new Date(now.getTime() + exam.duration * 60000) });
    } catch (err) {
      // طلبان متزامنان: الثاني يستخدم المحاولة التي أنشأها الأول
      if (err.code !== 11000) throw err;
      attempt = await Attempt.findOne({ student: req.user._id, exam: exam._id });
    }
  } else if (now.getTime() > attempt.expiresAt.getTime() + GRACE_MS) {
    // انتهى الوقت دون تسليم: نسجل المحاولة تلقائيًا بدون إجابات
    await Result.create({ student: req.user._id, exam: exam._id, ...calculateResult(exam, []) });
    attempt.submitted = true; await attempt.save();
    throw new AppError("Your time for this exam has ended. The attempt was recorded without answers.", 409);
  }
  res.json({ exam: studentSafeExam(exam, attempt._id), startedAt: attempt.startedAt, expiresAt: attempt.expiresAt, serverNow: new Date() });
});
