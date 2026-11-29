import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Must be a valid email"),
  password: z
    .string()
    .min(8, "The password must be at least 8 characters long"),
});

export const registerSchema = z.object({
  email: z.email("Must be a valid email"),
  username: z
    .string()
    .min(4, "The username must be at least 4 characters long."),
  password: z
    .string()
    .min(8, "The password must be at least 8 characters long"),
});

export type Login = z.infer<typeof loginSchema>;
export type Register = z.infer<typeof registerSchema>;
