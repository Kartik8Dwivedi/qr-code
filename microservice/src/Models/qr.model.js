import mongoose from 'mongoose';

/**
 * Local mapping for a trackable QR code.
 *
 * The actual short link, QR image, and analytics live in Short.io — this
 * collection only stores the mapping + a searchable metadata snapshot so we can
 * list / search / paginate quickly and resolve our own `id` to a Short.io link.
 * It is deliberately NOT an analytics store; click data is always read live
 * from Short.io.
 */
const qrSchema = new mongoose.Schema(
  {
    // Short.io identifiers. `idString` is the id used by the link/QR/stats
    // endpoints; `linkId` is whatever id the batch click-stats endpoint keys on
    // (stored as a string since Short.io's `id` is now a string).
    shortioIdString: { type: String, required: true, unique: true, index: true },
    shortioLinkId: { type: String, index: true },
    domainId: { type: Number },

    title: { type: String, trim: true, maxlength: 200, default: '' },
    // The editable destination ("dynamic backlink"). Updating this never changes
    // the short URL or the QR image.
    destinationUrl: { type: String, required: true, trim: true },
    // The branded short URL Short.io generated (stable for the life of the QR).
    shortUrl: { type: String, required: true, trim: true },
    // The slug / path on the branded domain. Set once at creation, not editable.
    slug: { type: String, required: true, trim: true },

    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
      index: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform(_doc, ret) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

const QrCode = mongoose.model('QrCode', qrSchema);

export default QrCode;
