import type { FastifySchema } from 'fastify';
import { Type } from 'typebox';

import { PHONE_PATTERN, Relationship } from './identity';

export namespace Data {
  export const userBody = Type.Object(
    {
      id: Type.Number(),
      phone: Type.String(),
      name: Type.String(),
      avatar_url: Type.Union([Type.Null(), Type.String()]),
      relationship: Type.Union([
        Type.Literal(Relationship.HUSBAND),
        Type.Literal(Relationship.WIFE),
      ]),
      email: Type.Union([Type.Null(), Type.String({ format: 'email' })]),
      role: Type.String(),
      is_banned: Type.Boolean(),
      created_at: Type.String(),
      updated_at: Type.String(),
    },
    { $id: 'AuthUser' },
  );

  export const userLoginBody = Type.Object(
    {
      phone: Type.String({ pattern: PHONE_PATTERN }),
      password: Type.String({ minLength: 8, maxLength: 128 }),
    },
    { $id: 'AuthUserLogin', additionalProperties: false },
  );

  export const userRegisterBody = Type.Object(
    {
      phone: Type.String({ pattern: PHONE_PATTERN }),
      password: Type.String({ minLength: 8, maxLength: 128 }),
      name: Type.String({ minLength: 1, maxLength: 100, pattern: '\\S' }),
      relationship: Type.Union([
        Type.Literal(Relationship.HUSBAND),
        Type.Literal(Relationship.WIFE),
      ]),
      email: Type.Optional(Type.String({ minLength: 6, maxLength: 100, format: 'email' })),
      role: Type.Optional(
        Type.Union([Type.Literal('admin'), Type.Literal('manager'), Type.Literal('customer')]),
      ),
    },
    { $id: 'AuthUserRegister', additionalProperties: false },
  );

  export const resetPasswordBody = Type.Object(
    {
      email: Type.String({ minLength: 6, maxLength: 100, format: 'email' }),
      password: Type.String({ minLength: 8, maxLength: 128 }),
      code: Type.String({ minLength: 5, maxLength: 6 }),
    },
    { $id: 'AuthResetPassword' },
  );

  export const reqOTPBody = Type.Object(
    {
      email: Type.String({ minLength: 6, maxLength: 100, format: 'email' }),
    },
    { $id: 'AuthOtpRequest' },
  );

  export const tokenBody = Type.Object(
    {
      token: Type.String(),
    },
    { $id: 'AuthToken' },
  );
}

export const models = [
  Data.userBody,
  Data.userLoginBody,
  Data.resetPasswordBody,
  Data.userRegisterBody,
  Data.reqOTPBody,
  Data.tokenBody,
];

const replySchema = (data?: object) => ({
  type: 'object',
  properties: {
    error: { type: 'boolean' },
    message: { type: 'string' },
    ...(data ? { data } : {}),
  },
  required: ['error', 'message'],
});

export namespace RouteSchema {
  export const login: FastifySchema = {
    summary: 'Login',
    description:
      'Authenticate a user. Returns an access token; the refresh token is set as an httpOnly cookie.',
    tags: ['auth'],
    body: Data.userLoginBody,
    response: { 200: replySchema({ $ref: 'AuthToken#' }) },
  };

  export const register: FastifySchema = {
    summary: 'Register',
    description: 'Create a user as an administrator without changing the current session',
    tags: ['auth'],
    body: Data.userRegisterBody,
    response: { 201: replySchema() },
  };

  export const refresh: FastifySchema = {
    summary: 'Refresh session',
    description:
      'Exchange the refresh-token cookie for a new token pair (the refresh token is rotated)',
    tags: ['auth'],
    response: { 200: replySchema({ $ref: 'AuthToken#' }) },
  };

  export const logout: FastifySchema = {
    summary: 'Logout',
    description: 'Revoke the current refresh token and clear its cookie',
    tags: ['auth'],
    response: { 200: replySchema() },
  };

  export const logoutAll: FastifySchema = {
    summary: 'Logout everywhere',
    description: 'Revoke every refresh token issued to the current user',
    tags: ['auth'],
    response: { 200: replySchema() },
  };

  export const me: FastifySchema = {
    summary: 'Current user',
    description: "Fetch the authenticated user's profile",
    tags: ['auth'],
    response: { 200: replySchema({ $ref: 'AuthUser#' }) },
  };

  export const requestOTP: FastifySchema = {
    summary: 'Request OTP',
    description:
      'Send a one-time code to the given email (always responds 200 to prevent account enumeration)',
    tags: ['auth'],
    body: Data.reqOTPBody,
    response: { 200: replySchema() },
  };

  export const resetPassword: FastifySchema = {
    summary: 'Reset password',
    description: 'Set a new password using an emailed OTP; revokes all existing sessions',
    tags: ['auth'],
    body: Data.resetPasswordBody,
    response: { 201: replySchema() },
  };
}
