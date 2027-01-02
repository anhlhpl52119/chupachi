import { fileURLToPath } from 'node:url';

import {
  LogController,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type RawServerBase,
} from 'fastify';

const sourceDirectory = fileURLToPath(new URL('../', import.meta.url));

const serializeLogError = (error: unknown) => {
  if (!(error instanceof Error)) return { type: 'UnknownError' };

  const type = error.constructor.name;
  const code = 'code' in error ? error.code : undefined;
  const source = error.stack
    ?.split('\n')
    .slice(1)
    .flatMap((frame) => {
      if (!/^\s+at\s/.test(frame)) return [];

      const offset = frame.indexOf(sourceDirectory);
      if (offset < 0) return [];

      const location = frame.slice(offset + sourceDirectory.length).replace(/\)$/, '');
      return /^[\w./-]+\.ts:\d+:\d+$/.test(location) ? [location] : [];
    })[0];

  // Error messages, causes, and driver fields like PostgreSQL `detail` can contain user data.
  return {
    type: /^[A-Za-z][A-Za-z\d_]{0,63}$/.test(type) ? type : 'Error',
    code: typeof code === 'string' && /^[A-Z\d_]{1,64}$/.test(code) ? code : undefined,
    source,
  };
};

export const serializePinoError = (error: unknown) => {
  const { type, code, source } = serializeLogError(error);
  return { type, code, source, message: 'Error details omitted', stack: source ?? '' };
};

interface RequestLogOptions {
  enabled: boolean;
  healthCheckRoute: string;
  logHealthChecks: boolean;
}

type RequestContext = Pick<FastifyRequest, 'method' | 'routeOptions' | 'log'>;
type ReplyContext = Pick<FastifyReply, 'elapsedTime' | 'statusCode'> & {
  raw: { headersSent: boolean };
};
type Outcome = 'completed' | 'aborted' | 'timeout' | 'failed';

const getRequestFields = (request: RequestContext) => ({
  method: request.method,
  route: request.routeOptions.url ?? 'unmatched',
});

export class RequestLogController extends LogController {
  private readonly errors = new WeakMap<RequestContext, Error>();
  private readonly finalized = new WeakSet<RequestContext>();

  constructor(private readonly options: RequestLogOptions) {
    // Suppress the framework's raw-URL lifecycle logs; emit our own allowlisted fields.
    super({ disableRequestLogging: true });
  }

  attach<Server extends RawServerBase>(app: FastifyInstance<Server>) {
    if (!this.options.enabled) return;

    app.addHook('onError', (request, _reply, error, done) => {
      this.errors.set(request, error);
      done();
    });
    app.addHook('onTimeout', (request, reply, done) => {
      this.logOutcome('timeout', request, reply);
      done();
    });
  }

  override incomingRequest(request: FastifyRequest, reply: FastifyReply) {
    if (!this.options.enabled) return;

    const fields = getRequestFields(request);
    if (this.options.logHealthChecks || !this.isHealthCheck(fields)) {
      request.log.debug({ event: 'http.request.started', ...fields }, 'HTTP request started');
    }

    // The response can close without finishing, including when a client disconnects mid-stream.
    reply.raw.once('close', () => {
      if (!reply.raw.writableFinished) this.logOutcome('aborted', request, reply);
    });
  }

  override requestCompleted(
    error: Error | null | undefined,
    request: FastifyRequest,
    reply: FastifyReply,
  ) {
    const disconnected = error && 'code' in error && error.code === 'ERR_STREAM_PREMATURE_CLOSE';
    const interrupted = disconnected ? 'aborted' : 'failed';
    this.logOutcome(
      error ? interrupted : 'completed',
      request,
      reply,
      disconnected ? undefined : (error ?? undefined),
    );
  }

  override streamError(error: Error, request: FastifyRequest, reply: FastifyReply) {
    if (!('code' in error && error.code === 'ERR_STREAM_PREMATURE_CLOSE')) {
      this.logOutcome('failed', request, reply, error);
    }
  }

  private isHealthCheck(fields: ReturnType<typeof getRequestFields>) {
    return (
      fields.route === this.options.healthCheckRoute &&
      (fields.method === 'GET' || fields.method === 'HEAD')
    );
  }

  private logOutcome(
    outcome: Outcome,
    request: RequestContext,
    reply: ReplyContext,
    error?: Error,
  ) {
    if (!this.options.enabled || this.finalized.has(request)) return;

    this.finalized.add(request);

    const fields = getRequestFields(request);
    const statusCode =
      outcome === 'completed' || reply.raw.headersSent ? reply.statusCode : undefined;
    if (
      !this.options.logHealthChecks &&
      this.isHealthCheck(fields) &&
      outcome === 'completed' &&
      statusCode !== undefined &&
      statusCode >= 200 &&
      statusCode < 300
    )
      return;

    const serverError = statusCode !== undefined && statusCode >= 500;
    const failure = error ?? (serverError ? this.errors.get(request) : undefined);
    const level = { completed: 'info', aborted: 'info', timeout: 'warn', failed: 'error' } as const;
    const severity = serverError ? 'error' : level[outcome];
    request.log[severity](
      {
        event: `http.request.${outcome}`,
        ...fields,
        statusCode,
        durationMs: Math.round(reply.elapsedTime * 100) / 100,
        error: failure ? serializeLogError(failure) : undefined,
      },
      `HTTP request ${outcome}`,
    );
  }
}
