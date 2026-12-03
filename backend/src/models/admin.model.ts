import { Schema, model, type HydratedDocument, type InferSchemaType } from 'mongoose';

/**
 * The constant value every admin's `singletonKey` must hold. Because a unique
 * index covers this field, at most ONE admin document can ever exist at the
 * database level — regardless of email — which closes the concurrent-seed race
 * that a `countDocuments()` check alone cannot.
 */
export const PRIMARY_ADMIN_KEY = 'primary-admin';

/**
 * Admin collection (§5.1).
 *
 * Invariants:
 *  - AT MOST ONE admin exists — enforced structurally by the unique
 *    `singletonKey` index (not merely by the seed's count check).
 *  - `email` is unique, trimmed, lowercased.
 *  - `passwordHash` and `singletonKey` are internal and NEVER returned in any
 *    API response:
 *      • `select: false` keeps them out of query results unless explicitly asked for
 *      • the toJSON/toObject transform strips them (and `__v`) as a second guard
 */
const adminSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: { type: String, required: true, select: false },
    // Database-level singleton constraint. Constant value, required, immutable,
    // unique, and hidden from responses.
    singletonKey: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      enum: [PRIMARY_ADMIN_KEY],
      default: PRIMARY_ADMIN_KEY,
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: false,
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        delete ret.singletonKey;
        delete ret.__v;
        return ret;
      },
    },
    toObject: {
      transform(_doc, ret: Record<string, unknown>) {
        delete ret.passwordHash;
        delete ret.singletonKey;
        delete ret.__v;
        return ret;
      },
    },
  },
);

export type Admin = InferSchemaType<typeof adminSchema>;
export type AdminDocument = HydratedDocument<Admin>;

export const AdminModel = model('Admin', adminSchema);
