import asyncHandler from "../utils/asyncHandler.js";

// الإحداثيات وصلت بعد فحص validateBody (نطاق خط العرض والطول)
export const saveLocation = asyncHandler(async (req, res) => {
  const { latitude, longitude, accuracy = 0 } = req.body;
  req.user.lastLocation = { latitude, longitude, accuracy, capturedAt: new Date() };
  await req.user.save();
  res.json({ message: "Location saved", location: req.user.lastLocation });
});
