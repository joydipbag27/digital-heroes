import { Schema, model } from "mongoose";

const activitySchema = new Schema(
  {
    leadId: {
      type: Schema.Types.ObjectId,
      ref: "Lead",
      required: true,
    },
    type: {
      type: String,
      enum: ["CREATED", "ASSIGNED", "STATUS_UPDATED", "NOTE_ADDED", "UPDATED"],
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: false,
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    strict: "throw",
  },
);

activitySchema.index({ leadId: 1, createdAt: -1 });

const Activity = model("Activity", activitySchema);
export default Activity;
