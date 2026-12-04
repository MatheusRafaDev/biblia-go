import fp from 'fastify-plugin';
import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

export interface MetricsSnapshot {
  startedAt: string;
  uptimeSeconds: number;
  requests: {
    total: number;
    status2xx: number;
    status4xx: number;
    status5xx: number;
    avgLatencyMs: number;
  };
  ai: {
    ragCalls: number;
    thematicCalls: number;
    noMatchCalls: number;
  };
}

export class ServerMetricsCollector {
  private readonly startedAt = new Date();
  private totalRequests = 0;
  private status2xx = 0;
  private status4xx = 0;
  private status5xx = 0;
  private totalLatencyMs = 0;
  private ragCalls = 0;
  private thematicCalls = 0;
  private noMatchCalls = 0;

  recordRequest(statusCode: number, latencyMs: number) {
    this.totalRequests += 1;
    this.totalLatencyMs += Math.max(0, latencyMs);
    if (statusCode >= 500) this.status5xx += 1;
    else if (statusCode >= 400) this.status4xx += 1;
    else if (statusCode >= 200 && statusCode < 400) this.status2xx += 1;
  }

  recordAiCall(kind: 'rag' | 'thematic' | 'no_match') {
    if (kind === 'rag') this.ragCalls += 1;
    else if (kind === 'thematic') this.thematicCalls += 1;
    else this.noMatchCalls += 1;
  }

  getSnapshot(): MetricsSnapshot {
    return {
      startedAt: this.startedAt.toISOString(),
      uptimeSeconds: Math.floor((Date.now() - this.startedAt.getTime()) / 1000),
      requests: {
        total: this.totalRequests,
        status2xx: this.status2xx,
        status4xx: this.status4xx,
        status5xx: this.status5xx,
        avgLatencyMs:
          this.totalRequests > 0
            ? Number((this.totalLatencyMs / this.totalRequests).toFixed(2))
            : 0,
      },
      ai: {
        ragCalls: this.ragCalls,
        thematicCalls: this.thematicCalls,
        noMatchCalls: this.noMatchCalls,
      },
    };
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    metrics: ServerMetricsCollector;
  }
  interface FastifyRequest {
    metricsStartTime?: bigint;
  }
}

export const metricsPlugin = fp(async (app: FastifyInstance) => {
  const collector = new ServerMetricsCollector();
  app.decorate('metrics', collector);

  app.addHook('onRequest', async (request: FastifyRequest) => {
    request.metricsStartTime = process.hrtime.bigint();
  });

  app.addHook('onResponse', async (request: FastifyRequest, reply: FastifyReply) => {
    const start = request.metricsStartTime;
    const latencyMs = start ? Number(process.hrtime.bigint() - start) / 1_000_000 : 0;
    collector.recordRequest(reply.statusCode, latencyMs);
  });
});
