import * as z from "zod/v4";

export const loginSchema = z.object({
  email: z.string().trim().pipe(z.email("Please enter a valid email")),
  password: z.string().trim().min(8, "Password should be atleast 8 characters"),
});

export const registerSchema = z.object({
  email: z.string().trim().pipe(z.email("Please enter a valid email")),
  password: z.string().trim().min(8, "Password should be atleast 8 characters"),
  username: z
    .string()
    .trim()
    .min(3, "Username should be atleast 3 characters long")
    .max(100, "Username can't exceed 100 characters")
    .regex(/^[a-zA-Z0-9_.-]+$/, "Invalid username"),
});
