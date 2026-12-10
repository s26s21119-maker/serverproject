export function calculateGrade(percentage) {
  if (percentage >= 90) return "A";
  if (percentage >= 80) return "B";
  if (percentage >= 70) return "C";
  if (percentage >= 60) return "D";
  return "F";
}

// الأسئلة الاختيارية تُصحح فورًا. الأسئلة الكتابية تبقى Pending حتى يصححها المعلم.
export function calculateResult(exam, submittedAnswers = []) {
  const answerMap = new Map(submittedAnswers.map(a => [String(a.questionId), a]));
  let score = 0, correctCount = 0, incorrectCount = 0, pendingManualCount = 0;
  const answers = exam.questions.map(question => {
    const submitted = answerMap.get(String(question._id));
    if (question.type === "written") {
      pendingManualCount += 1;
      return { questionId: question._id, questionType: "written", selectedOption: -1, writtenAnswer: String(submitted?.writtenAnswer || "").trim(), isCorrect: false, awardedPoints: 0, reviewed: false };
    }
    const selectedOption = submitted && Number.isInteger(Number(submitted.selectedOption)) ? Number(submitted.selectedOption) : -1;
    const isCorrect = selectedOption === question.correctAnswer;
    const awardedPoints = isCorrect ? question.points : 0;
    if (isCorrect) { score += awardedPoints; correctCount += 1; } else incorrectCount += 1;
    return { questionId: question._id, questionType: "mcq", selectedOption, writtenAnswer: "", isCorrect, awardedPoints, reviewed: true };
  });
  const totalMarks = exam.questions.reduce((sum, q) => sum + q.points, 0);
  const percentage = pendingManualCount ? 0 : (totalMarks ? Number(((score / totalMarks) * 100).toFixed(2)) : 0);
  return { answers, score, totalMarks, percentage, grade: pendingManualCount ? "Pending" : calculateGrade(percentage), correctCount, incorrectCount, pendingManualCount, status: pendingManualCount ? "pending" : "graded" };
}
