import * as z from "zod/v4";

export const createLeadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name can't exceed 100 characters"),
  email: z
    .string()
    .trim()
    .pipe(z.email("Please enter a valid email")),
  phone: z
    .string()
    .trim()
    .min(7, "Phone number must be at least 7 characters long")
    .max(15, "Phone number can't exceed 15 characters")
    .regex(/^\+?[0-9\s\-()]+$/, "Please enter a valid phone number"),
  company: z
    .string()
    .trim()
    .max(100, "Company name can't exceed 100 characters")
    .optional(),
  message: z
    .string()
    .trim()
    .max(1000, "Message can't exceed 1000 characters")
    .optional(),
});

export const assignLeadSchema = z.object({
  assignedTo: z
    .string()
    .trim()
    .regex(/^[a-f\d]{24}$/i, "Invalid User ID format"),
});

export const updateStatusSchema = z.object({
  status: z.enum(["NEW", "CONTACTED", "QUALIFIED", "PROPOSAL_SENT", "WON", "LOST"], {
    errorMap: () => ({ message: "Invalid status value" }),
  }),
});

export const updateLeadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name can't exceed 100 characters")
    .optional(),
  email: z
    .string()
    .trim()
    .pipe(z.email("Please enter a valid email"))
    .optional(),
  phone: z
    .string()
    .trim()
    .min(7, "Phone number must be at least 7 characters long")
    .max(15, "Phone number can't exceed 15 characters")
    .regex(/^\+?[0-9\s\-()]+$/, "Please enter a valid phone number")
    .optional(),
  company: z
    .string()
    .trim()
    .max(100, "Company name can't exceed 100 characters")
    .optional(),
  message: z
    .string()
    .trim()
    .max(1000, "Message can't exceed 1000 characters")
    .optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one field must be provided for update",
});

export const createNoteSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, "Note content cannot be empty")
    .max(1000, "Note content cannot exceed 1000 characters"),
});
