import AppError from "../utils/AppError.js";

// validateBody(rules) يرجع middleware يفحص كل حقل في req.body
// ويجمع كل الأخطاء ليظهر للمستخدم كل الملاحظات مرة واحدة.
// خصائص القاعدة: field, required, requiredWhen(body), type, min, max, minLength,
// maxLength, pattern, patternMessage, oneOf, custom(value, body) => رسالة أو null
export default function validateBody(rules) {
  return (req, _res, next) => {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const failures = [];

    for (const rule of rules) {
      const value = body[rule.field];
      const missing = value === undefined || value === null || (typeof value === "string" && value.trim() === "");

      if (missing) {
        if (rule.required || (rule.requiredWhen && rule.requiredWhen(body))) failures.push(`${rule.field} is required`);
        continue;
      }
      if (rule.type === "string" && typeof value !== "string") { failures.push(`${rule.field} must be a string`); continue; }
      if (rule.type === "number" && (typeof value !== "number" || Number.isNaN(value))) { failures.push(`${rule.field} must be a number`); continue; }
      if (rule.type === "boolean" && typeof value !== "boolean") { failures.push(`${rule.field} must be true or false`); continue; }

      if (typeof value === "string") {
        if (rule.minLength !== undefined && value.trim().length < rule.minLength) failures.push(`${rule.field} must be at least ${rule.minLength} characters`);
        if (rule.maxLength !== undefined && value.length > rule.maxLength) failures.push(`${rule.field} must be at most ${rule.maxLength} characters`);
        if (rule.pattern && !rule.pattern.test(value.trim())) failures.push(rule.patternMessage || `${rule.field} is not valid`);
        if (rule.oneOf && !rule.oneOf.includes(value)) failures.push(`${rule.field} must be one of: ${rule.oneOf.join(", ")}`);
      }
      if (typeof value === "number") {
        if (rule.min !== undefined && value < rule.min) failures.push(`${rule.field} must be at least ${rule.min}`);
        if (rule.max !== undefined && value > rule.max) failures.push(`${rule.field} must be at most ${rule.max}`);
      }
      if (rule.custom) {
        const message = rule.custom(value, body);
        if (message) failures.push(message);
      }
    }

    if (failures.length > 0) return next(new AppError(failures.join("; "), 400));
    return next();
  };
}
