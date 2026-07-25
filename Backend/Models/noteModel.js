import { Schema, model } from "mongoose";

const noteSchema = new Schema(
  {
    leadId: {
      type: Schema.Types.ObjectId,
      ref: "Lead",
      required: true,
    },
    text: {
      type: String,
      required: true,
      trim: true,
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
    strict: "throw",
  },
);

noteSchema.index({ leadId: 1, createdAt: -1 });

const Note = model("Note", noteSchema);
export default Note;
