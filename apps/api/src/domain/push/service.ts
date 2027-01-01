import { createECDH, ECDH } from 'node:crypto';
import { lookup } from 'node:dns';
import https from 'node:https';

import type { FastifyInstance } from 'fastify';
import ipaddr from 'ipaddr.js';
import webPush from 'web-push';

import config from '../../config';
import { assertRateLimit } from '../../utils/rate-limit';
import type { PushRepository } from './repository';
import type { Subscription } from './schema';

export function validEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    const host = url.hostname;
    return (
      url.href === endpoint &&
      url.protocol === 'https:' &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.hash &&
      (host === 'fcm.googleapis.com' ||
        host === 'updates.push.services.mozilla.com' ||
        host === 'web.push.apple.com' ||
        /^[a-z0-9-]+\.push\.apple\.com$/.test(host))
    );
  } catch {
    return false;
  }
}

// Resolve at connection time, not at registration, to reject private or reserved
// addresses even if DNS changes between validation and delivery.
const agent = new https.Agent({
  // The custom lookup returns one vetted address, not the array required when
  // automatic IPv4/IPv6 selection requests all addresses.
  autoSelectFamily: false,
  lookup(host, _options, callback) {
    lookup(host, { all: true }, (error, addresses) => {
      if (error) return callback(error, '', 0);

      const address = addresses.find((item) => {
        const parsed = ipaddr.process(item.address);
        return parsed.range() === 'unicast';
      });
      if (!address) return callback(new Error('Push service has no public address'), '', 0);

      callback(null, address.address, address.family);
    });
  },
});

function validateVapid(subject: string, publicKey: string, privateKey: string) {
  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from(privateKey, 'base64url'));
  if (ecdh.getPublicKey().toString('base64url') !== publicKey)
    throw new Error('Mismatched VAPID keys');

  webPush.getVapidHeaders('https://example.com', subject, publicKey, privateKey, 'aes128gcm');
}

export class PushService {
  constructor(
    private readonly app: FastifyInstance,
    private readonly repo: PushRepository,
    private readonly settings = config.push,
    private readonly send: typeof webPush.sendNotification = webPush.sendNotification,
    private readonly validate = validateVapid,
  ) {}

  private configured() {
    const { subject, publicKey, privateKey } = this.settings;
    if (!subject || !publicKey || !privateKey)
      throw this.app.httpErrors.serviceUnavailable('Web Push is not configured');

    try {
      this.validate(subject, publicKey, privateKey);
    } catch {
      throw this.app.httpErrors.serviceUnavailable('Web Push configuration is invalid');
    }
    return { subject, publicKey, privateKey };
  }

  private async storage<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch {
      throw this.app.httpErrors.internalServerError('Push storage failed');
    }
  }

  async key(userId: number) {
    await assertRateLimit(this.app, `push:key:${userId}`, 30, 300);
    return { publicKey: this.configured().publicKey };
  }

  async register(userId: number, subscription: Subscription) {
    await assertRateLimit(this.app, `push:register:${userId}`, 20, 3600);
    this.configured();
    if (!validEndpoint(subscription.endpoint))
      throw this.app.httpErrors.badRequest('Unsupported push service');

    try {
      const publicKey = Buffer.from(subscription.keys.p256dh, 'base64url');
      const auth = Buffer.from(subscription.keys.auth, 'base64url');
      if (
        publicKey.length !== 65 ||
        auth.length !== 16 ||
        publicKey.toString('base64url') !== subscription.keys.p256dh ||
        auth.toString('base64url') !== subscription.keys.auth
      )
        throw new Error();

      ECDH.convertKey(publicKey, 'prime256v1');
    } catch {
      throw this.app.httpErrors.badRequest('Invalid subscription keys');
    }
    if (!(await this.storage(() => this.repo.save(userId, subscription))))
      throw this.app.httpErrors.conflict('Subscription belongs to another account');

    return { ok: true as const };
  }

  async remove(userId: number, endpoint: string) {
    await assertRateLimit(this.app, `push:remove:${userId}`, 30, 3600);
    await this.storage(() => this.repo.remove(userId, endpoint));
    return { ok: true as const };
  }

  async test(userId: number, endpoint: string) {
    await assertRateLimit(this.app, `push:test:${userId}`, 5, 300);
    const vapidDetails = this.configured();
    const record = await this.storage(() => this.repo.find(userId, endpoint));
    if (!record) throw this.app.httpErrors.notFound('Device subscription not found');

    if (!validEndpoint(record.endpoint))
      throw this.app.httpErrors.badRequest('Unsupported push service');

    try {
      await this.send(
        { endpoint: record.endpoint, keys: { p256dh: record.p256dh, auth: record.auth } },
        JSON.stringify({ title: 'Chupachi', body: 'Thông báo thử nghiệm đã đến.' }),
        { vapidDetails, agent, TTL: 60, timeout: 10000 },
      );
    } catch (error) {
      if (
        error instanceof webPush.WebPushError &&
        (error.statusCode === 404 || error.statusCode === 410)
      ) {
        await this.storage(() => this.repo.removeExpired(userId, record));
        throw this.app.httpErrors.notFound(
          'Device subscription expired; enable notifications again',
        );
      }

      // Do not log the upstream error: it may include the endpoint or keys.
      throw this.app.httpErrors.badGateway('Push delivery failed');
    }
    return { ok: true as const };
  }
}
