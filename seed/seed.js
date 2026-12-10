import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import Exam from "../models/Exam.js";
import Result from "../models/Result.js";
import Attempt from "../models/Attempt.js";
import { calculateResult, calculateGrade } from "../utils/grading.js";

const DAY = 86400000;
// سؤال اختيار من متعدد: الإجابة الصحيحة تُوضع في مكان مختلف لكل سؤال
const mcq = (text, correct, wrong, pos) => {
  const options = [...wrong]; options.splice(pos % (wrong.length + 1), 0, correct);
  return { type: "mcq", text, options, correctAnswer: pos % (wrong.length + 1), points: 2 };
};
const written = (text, sampleAnswer, points = 4) => ({ type: "written", text, options: [], sampleAnswer, points });

const csQuestions = [
  mcq("Which part of a computer executes instructions?", "CPU", ["Monitor", "Keyboard", "Printer"], 0),
  mcq("Which unit is used to measure memory size?", "Byte", ["Hertz", "Watt", "Pixel"], 1),
  mcq("Which one is an operating system?", "Linux", ["Chrome", "Python", "Excel"], 2),
  mcq("What does RAM stand for?", "Random Access Memory", ["Read Access Module", "Rapid Applied Memory", "Run Active Machine"], 3),
  mcq("Which number system do computers use internally?", "Binary", ["Decimal", "Roman", "Octal only"], 0),
  mcq("Which device is an output device?", "Printer", ["Mouse", "Scanner", "Microphone"], 1),
  mcq("Which language is used to structure web pages?", "HTML", ["SQL", "Bash", "C++"], 2),
  mcq("What is the main purpose of an algorithm?", "Solve a problem step by step", ["Store files", "Draw images", "Connect cables"], 3),
  mcq("Which storage is non-volatile?", "SSD", ["RAM", "Cache", "Registers"], 0),
  mcq("What does URL stand for?", "Uniform Resource Locator", ["Unified Run Link", "Universal Reading Label", "User Request Line"], 1)
];
const webQuestions = [
  mcq("Which tag creates the largest heading in HTML?", "h1", ["h6", "head", "header"], 0),
  mcq("Which CSS property changes the text color?", "color", ["font-style", "text-size", "background"], 1),
  mcq("Which HTTP method is used to create a resource?", "POST", ["GET", "DELETE", "HEAD"], 2),
  mcq("Which hook manages state in a React function component?", "useState", ["useRef", "useMemo", "useContext"], 3),
  mcq("Which HTTP status code means Not Found?", "404", ["200", "500", "201"], 1),
  mcq("Which command installs packages in Node.js?", "npm install", ["node start", "npm delete", "node build"], 0),
  written("Explain the difference between the front-end and the back-end of a web application.", "Front-end runs in the browser and shows the interface; back-end runs on the server and handles data, logic and security."),
  written("What is the purpose of Redux Toolkit in a React project?", "It manages the shared application state in one store with simple reducers and async thunks.")
];
const dbQuestions = [
  mcq("Which database is a document database?", "MongoDB", ["Redis", "SQLite", "MariaDB"], 0),
  mcq("What does CRUD stand for?", "Create, Read, Update, Delete", ["Copy, Run, Undo, Deploy", "Create, Reset, Upload, Download", "Code, Review, Use, Design"], 1),
  mcq("In MongoDB, a group of documents is called a?", "Collection", ["Table row", "Schema file", "Index page"], 2),
  mcq("Which format does MongoDB use to store documents?", "BSON", ["CSV", "XML only", "YAML"], 3),
  mcq("Which Mongoose method saves a new document?", "create", ["fetch", "render", "mount"], 0),
  mcq("What is a primary key used for?", "Uniquely identify a record", ["Encrypt data", "Style a table", "Compress files"], 1),
  mcq("Which MongoDB field is added automatically to every document?", "_id", ["uid", "key", "docId"], 2),
  mcq("Which operation reads data from the database?", "find", ["insertOne", "deleteMany", "drop"], 3),
  mcq("What does an index improve?", "Search speed", ["Screen color", "File names", "Password length"], 0),
  mcq("Which data type stores true or false?", "Boolean", ["Date", "Number", "Array"], 1)
];
const mathQuestions = [
  written("Solve the equation 2x + 6 = 14 and show your steps.", "Subtract 6 from both sides to get 2x = 8, then divide by 2: x = 4."),
  written("What is the derivative of x squared?", "The derivative of x^2 is 2x."),
  written("Define a function in your own words.", "A function maps every input from a set to exactly one output."),
  written("Factorise x^2 - 9.", "x^2 - 9 = (x - 3)(x + 3) using the difference of two squares."),
  written("Find the slope of the line passing through (1, 2) and (3, 6).", "Slope = (6 - 2) / (3 - 1) = 2.")
];
const netQuestions = [
  mcq("Which protocol is used to load web pages securely?", "HTTPS", ["FTP", "SMTP", "Telnet"], 0),
  mcq("What does an IP address identify?", "A device on a network", ["A website color", "A file size", "A keyboard"], 1),
  mcq("Which device connects different networks together?", "Router", ["Speaker", "Webcam", "Monitor"], 2),
  mcq("What does DNS do?", "Translates names into IP addresses", ["Encrypts email", "Stores videos", "Prints pages"], 3),
  mcq("Which layer model has seven layers?", "OSI", ["TCP only", "ASCII", "MAC"], 0),
  mcq("Which cable commonly connects a computer to a LAN?", "Ethernet", ["HDMI", "USB-C only", "VGA"], 1)
];
const cyberQuestions = [
  mcq("Which password is the strongest?", "T7#kLm92!qZp", ["password", "12345678", "omanuniv"], 2),
  mcq("What is phishing?", "A fake message that steals information", ["A network cable", "A type of backup", "A fast computer"], 0),
  mcq("What does a firewall do?", "Filters network traffic", ["Cools the CPU", "Compresses files", "Edits photos"], 1),
  mcq("What is two-factor authentication?", "Using two proofs of identity", ["Two passwords typed twice", "Two screens", "Two users sharing"], 3),
  mcq("Why should software be updated?", "To fix security weaknesses", ["To change colors", "To slow the device", "To delete files"], 0),
  mcq("Which is a safe habit?", "Backing up important files", ["Sharing passwords", "Clicking unknown links", "Disabling antivirus"], 1),
  mcq("What is malware?", "Software designed to cause harm", ["A web font", "A spreadsheet", "A search engine"], 2),
  mcq("What does HTTPS add to HTTP?", "Encryption", ["Colors", "Speed only", "Advertising"], 3)
];

// تجهيز إجابات طالب: أول n سؤال اختيار صحيحة والباقي خاطئ
const makeAnswers = (exam, correctMcq, writtenText = "Student answer written for this question.") => {
  let i = 0;
  return exam.questions.map(q => {
    if (q.type === "written") return { questionId: q._id, writtenAnswer: writtenText };
    const right = i++ < correctMcq;
    return { questionId: q._id, selectedOption: right ? q.correctAnswer : (q.correctAnswer + 1) % q.options.length };
  });
};

// تصحيح يدوي من المعلم للأسئلة الكتابية
const markWritten = (calc, marks, feedback) => {
  let k = 0;
  calc.answers.forEach(a => {
    if (a.questionType !== "written") return;
    a.awardedPoints = marks[k++]; a.feedback = feedback; a.reviewed = true;
  });
  calc.score = calc.answers.reduce((s, a) => s + a.awardedPoints, 0);
  calc.correctCount = calc.answers.filter(a => a.isCorrect || (a.questionType === "written" && a.awardedPoints > 0)).length;
  calc.incorrectCount = calc.answers.length - calc.correctCount;
  calc.pendingManualCount = 0; calc.status = "graded";
  calc.percentage = Number(((calc.score / calc.totalMarks) * 100).toFixed(2));
  calc.grade = calculateGrade(calc.percentage);
  return calc;
};

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  if (await User.findOne({ email: "instructor@omanuniv.edu.om" })) {
    console.log("Demo data already exists. No records were changed.");
    await mongoose.disconnect();
    return;
  }
  const studentHash = await bcrypt.hash("Student123!", 10);
  const instructorHash = await bcrypt.hash("Instructor123!", 10);
  const users = await User.insertMany([
    { name: "Dr. Salim Al-Maskari", email: "instructor@omanuniv.edu.om", password: instructorHash, role: "instructor" },
    { name: "Ahmed Ali", email: "student1@omanuniv.edu.om", password: studentHash, role: "student", studentId: "26S21101" },
    { name: "Sara Mohammed", email: "student2@omanuniv.edu.om", password: studentHash, role: "student", studentId: "26S21102" },
    { name: "Mariam Said", email: "student3@omanuniv.edu.om", password: studentHash, role: "student", studentId: "26S21103" },
    { name: "Khalid Hamad", email: "student4@omanuniv.edu.om", password: studentHash, role: "student", studentId: "26S21104" },
    { name: "Aisha Rashid", email: "student5@omanuniv.edu.om", password: studentHash, role: "student", studentId: "26S21105" }
  ]);
  const [teacher, ahmed, sara, mariam, khalid, aisha] = users;
  const now = Date.now();
  const make = (title, subject, description, examType, duration, published, openOffsetDays, questions) => ({
    title, subject, description, examType, duration, published, shuffleQuestions: examType !== "written",
    examDate: new Date(now + openOffsetDays * DAY), closeDate: new Date(now + (openOffsetDays + 120) * DAY),
    questions, totalMarks: questions.reduce((s, q) => s + q.points, 0), createdBy: teacher._id
  });
  const [cs, web, db, math, net, cyber] = await Exam.insertMany([
    make("Introduction to Computer Science", "Computer Science", "Core computer concepts. Answer every question carefully.", "mcq", 30, true, -3, csQuestions),
    make("Web Development Fundamentals", "Full Stack", "HTML, CSS, React and server basics (MCQ and written).", "mixed", 45, true, -2, webQuestions),
    make("Database Management", "Database", "MongoDB and database concepts.", "mcq", 30, true, -1, dbQuestions),
    make("Mathematics Midterm", "Mathematics", "Algebra and functions. Show your steps.", "written", 60, true, -1, mathQuestions),
    make("Computer Networks Basics", "Networking", "Opens in a few days.", "mcq", 25, true, 5, netQuestions),
    make("Cyber Security Basics", "Cyber Security", "Draft exam, not yet visible to students.", "mcq", 20, false, 7, cyberQuestions)
  ]);

  // نتائج متنوعة: A و B و C و D و Pending
  const plan = [
    [ahmed, cs, calculateResult(cs, makeAnswers(cs, 10))],
    [khalid, cs, calculateResult(cs, makeAnswers(cs, 7))],
    [mariam, db, calculateResult(db, makeAnswers(db, 9))],
    [sara, db, calculateResult(db, makeAnswers(db, 6))],
    [sara, web, calculateResult(web, makeAnswers(web, 5, "The front-end is what the user sees and the back-end handles data on the server."))],
    [aisha, math, markWritten(calculateResult(math, makeAnswers(math, 0, "Worked solution written step by step.")), [4, 3, 4, 2, 3], "Good work. Review the factorisation question.")]
  ];
  for (const [student, exam, calc] of plan) {
    const submittedAt = new Date(now - Math.floor(Math.random() * 20 + 1) * 3600000);
    await Attempt.create({ exam: exam._id, student: student._id, startedAt: new Date(submittedAt - 20 * 60000), expiresAt: new Date(submittedAt.getTime() + (exam.duration - 20) * 60000), submitted: true });
    await Result.create({ student: student._id, exam: exam._id, submittedAt, ...calc });
  }
  console.log(`Seed complete: ${users.length} users, 6 exams, ${plan.length} results and ${plan.length} attempts created.`);
  await mongoose.disconnect();
}
seed().catch(err => { console.error(err); process.exit(1); });
