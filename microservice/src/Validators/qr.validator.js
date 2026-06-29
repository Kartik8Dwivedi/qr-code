import { z } from 'zod';

/** Reusable Mongo ObjectId validator. */
const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

/** Only http(s) destinations are accepted. */
const httpUrl = z
  .string()
  .trim()
  .url('Enter a valid URL')
  .refine((u) => /^https?:\/\//i.test(u), 'URL must start with http:// or https://');

/** Slugs are URL path segments: letters, numbers, dashes, underscores. */
const slug = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9-_]+$/, 'Slug may only contain letters, numbers, dashes and underscores');

export const createQrSchema = {
  body: z.object({
    destinationUrl: httpUrl,
    title: z.string().trim().max(200).optional(),
    slug: slug.optional(),
  }),
};

export const updateQrSchema = {
  params: z.object({ id: objectId }),
  body: z
    .object({
      destinationUrl: httpUrl.optional(),
      title: z.string().trim().max(200).optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide a destination URL or title to update',
    }),
};

export const qrIdSchema = {
  params: z.object({ id: objectId }),
};

export const listQrSchema = {
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.string().trim().min(1).max(200).optional(),
    status: z.enum(['active', 'archived']).optional(),
  }),
};

export const analyticsQrSchema = {
  params: z.object({ id: objectId }),
  query: z.object({
    period: z
      .enum(['today', 'yesterday', 'week', 'month', 'lastmonth', 'last7', 'last30', 'total'])
      .default('total'),
  }),
};

export const qrImageSchema = {
  params: z.object({ id: objectId }),
  query: z.object({
    format: z.enum(['png', 'svg']).default('png'),
    download: z.coerce.boolean().default(false),
  }),
};
