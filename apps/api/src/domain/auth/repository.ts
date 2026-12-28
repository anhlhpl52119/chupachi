import type { Kysely } from 'kysely';
import type { DB } from 'kysely-codegen';

import { isPermission, type Permission } from '../../acl';
import type { Relationship } from './identity';

export interface AuthUserRecord {
  id: number;
  email: string | null;
  phone: string;
  name: string;
  avatar_url: string | null;
  relationship: string;
  password: string;
  role_id: number;
  role: string;
  is_banned: boolean;
  created_at: Date | string;
  updated_at: Date | string;
}

const USER_COLUMNS = [
  'auth_users.id',
  'auth_users.email',
  'auth_users.password',
  'auth_users.phone',
  'auth_users.name',
  'auth_users.avatar_url',
  'auth_users.relationship',
  'auth_users.role_id',
  'auth_users.is_banned',
  'auth_users.created_at',
  'auth_users.updated_at',
  'roles.slug as role',
] as const;

class AuthRepository {
  constructor(private readonly db: Kysely<DB>) {}

  public async getUserById(id: number): Promise<AuthUserRecord | undefined> {
    return this.db
      .selectFrom('auth_users')
      .innerJoin('roles', 'roles.id', 'auth_users.role_id')
      .select(USER_COLUMNS)
      .where('auth_users.id', '=', id)
      .executeTakeFirst();
  }

  public async getUserByEmail(email: string): Promise<AuthUserRecord | undefined> {
    return this.db
      .selectFrom('auth_users')
      .innerJoin('roles', 'roles.id', 'auth_users.role_id')
      .select(USER_COLUMNS)
      .where('auth_users.email', '=', email)
      .executeTakeFirst();
  }

  public async getUserByPhone(phone: string): Promise<AuthUserRecord | undefined> {
    return this.db
      .selectFrom('auth_users')
      .innerJoin('roles', 'roles.id', 'auth_users.role_id')
      .select(USER_COLUMNS)
      .where('auth_users.phone', '=', phone)
      .executeTakeFirst();
  }

  /** Granted (unexpanded) permission slugs for a role. */
  public async getPermissionSlugsForRole(roleId: number): Promise<Permission[]> {
    const rows = await this.db
      .selectFrom('role_permissions')
      .innerJoin('permissions', 'permissions.id', 'role_permissions.permission_id')
      .select('permissions.slug')
      .where('role_permissions.role_id', '=', roleId)
      .execute();

    return rows.map((row) => row.slug).filter(isPermission);
  }

  public async getRoleIdBySlug(slug: string): Promise<number | undefined> {
    const role = await this.db
      .selectFrom('roles')
      .select('id')
      .where('slug', '=', slug)
      .executeTakeFirst();
    return role?.id;
  }

  public async createUser(params: {
    email?: string;
    phone: string;
    name: string;
    relationship: Relationship;
    password: string;
    role_id: number;
  }): Promise<number> {
    const created = await this.db
      .insertInto('auth_users')
      .values({
        email: params.email ?? null,
        phone: params.phone,
        name: params.name,
        relationship: params.relationship,
        password: params.password,
        role_id: params.role_id,
        is_banned: false,
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    return created.id;
  }

  /** Returns the affected user id, or undefined when the email is unknown. */
  public async updateUserPassword(params: {
    email: string;
    password: string;
  }): Promise<number | undefined> {
    const updated = await this.db
      .updateTable('auth_users')
      .set({ password: params.password })
      .where('email', '=', params.email)
      .returning('id')
      .executeTakeFirst();

    return updated?.id;
  }
}

export default AuthRepository;
