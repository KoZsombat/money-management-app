import { z } from 'zod';

export const loginSchema = z.object({
  email: z.email('Must be a valid email'),
  password: z
    .string()
    .min(8, 'The password must be at least 8 characters long'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Tell us your name'),
  email: z.email('Must be a valid email'),
  password: z
    .string()
    .min(8, 'The password must be at least 8 characters long'),
});

export const emailRequestSchema = z.object({
  email: z.email('Must be a valid email'),
});

export const resetPasswordSchema = z.object({
  password: z
    .string()
    .min(8, 'The password must be at least 8 characters long'),
});

export const deleteAccountInputSchema = z.object({
  password: z.string().min(1, 'Password is required'),
});

export type Login = z.infer<typeof loginSchema>;
export type Register = z.infer<typeof registerSchema>;
export type EmailRequest = z.infer<typeof emailRequestSchema>;
export type ResetPassword = z.infer<typeof resetPasswordSchema>;
export type DeleteAccountInput = z.infer<typeof deleteAccountInputSchema>;
