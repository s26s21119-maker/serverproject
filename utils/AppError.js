// خطأ مخصص يحمل رمز الحالة (status code) ليرسله معالج الأخطاء كـ JSON
export default class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
  }
}
