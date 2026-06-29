import express from 'express';

import { QrController } from '../../Controllers/index.js';
import { asyncHandler, validate } from '../../Middlewares/index.js';
import {
  createQrSchema,
  updateQrSchema,
  qrIdSchema,
  listQrSchema,
  analyticsQrSchema,
  qrImageSchema,
} from '../../Validators/qr.validator.js';

const router = express.Router();

router
  .route('/')
  .get(validate(listQrSchema), asyncHandler(QrController.listQrs))
  .post(validate(createQrSchema), asyncHandler(QrController.createQr));

router
  .route('/:id')
  .get(validate(qrIdSchema), asyncHandler(QrController.getQr))
  .patch(validate(updateQrSchema), asyncHandler(QrController.updateQr))
  .delete(validate(qrIdSchema), asyncHandler(QrController.deleteQr));

router.get('/:id/analytics', validate(analyticsQrSchema), asyncHandler(QrController.getQrAnalytics));
router.get('/:id/image', validate(qrImageSchema), asyncHandler(QrController.getQrImage));

export default router;
