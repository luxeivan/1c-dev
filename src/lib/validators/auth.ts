import { z } from 'zod';

const email = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Укажите email')
  .max(254, 'Email слишком длинный')
  .email('Некорректный email');

const password = z
  .string()
  .min(8, 'Пароль должен быть не короче 8 символов')
  .max(128, 'Пароль слишком длинный');

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Имя должно быть не короче 2 символов')
    .max(100, 'Имя слишком длинное'),
  email,
  password,
});

export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Укажите пароль').max(128, 'Пароль слишком длинный'),
});

export type LoginInput = z.infer<typeof loginSchema>;

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, 'Укажите текущий пароль').max(128, 'Пароль слишком длинный'),
    newPassword: password,
    confirmPassword: z.string().min(1, 'Повторите пароль').max(128, 'Пароль слишком длинный'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Пароли не совпадают',
  })
  .refine((data) => data.newPassword !== data.currentPassword, {
    path: ['newPassword'],
    message: 'Новый пароль должен отличаться от текущего',
  });

export type PasswordChangeInput = z.infer<typeof passwordChangeSchema>;
