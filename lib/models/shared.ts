import { Schema } from "mongoose";

export const imageAssetSubSchema = new Schema(
  {
    publicId: { type: String, required: true, trim: true },
    alt: { type: String, required: true, trim: true },
    width: { type: Number },
    height: { type: Number },
    caption: { type: String, trim: true },
  },
  { _id: false },
);

export const faqItemSubSchema = new Schema(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, required: true, trim: true },
  },
  { _id: false },
);
