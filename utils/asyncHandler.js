// يلتقط أي خطأ داخل الـ controller ويمرره لمعالج الأخطاء المركزي
export default fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
