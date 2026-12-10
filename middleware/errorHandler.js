// معالج الأخطاء المركزي: يرجع دائمًا JSON بدل صفحة HTML
export function notFound(_req, res) {
  res.status(404).json({ message: "Route not found" });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON body" });
  if (err?.message === "Origin is not allowed by CORS") return res.status(403).json({ message: err.message });
  if (err?.name === "CastError") return res.status(400).json({ message: "Invalid identifier" });
  if (err?.name === "ValidationError") return res.status(400).json({ message: Object.values(err.errors).map(e => e.message).join("; ") });
  if (err?.code === 11000) return res.status(409).json({ message: "A record with the same unique value already exists" });
  const status = err?.statusCode || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ message: status === 500 ? "Server error" : err.message });
}
