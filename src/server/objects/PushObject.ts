import { DurableObject } from "cloudflare:workers";

import {
  buildPushPayload,
  type PushSubscription
} from "@block65/webcrypto-web-push";

import {
  PUSH_CONFIG,
  getVapidKeys,
  type PushWindow
} from "../services/push/push.config";

import {
  pushSubscriptionSchema
} from "../validation/push.schema";

interface SubscriptionRecord
  extends Record<string, SqlStorageValue> {
  user_id: string;
  endpoint: string;
  subscription_json: string;
  last_seq: number;
}

export class PushObject extends DurableObject<Env> {
  private readonly sql: SqlStorage;

  private running = false;

  constructor(
    ctx: DurableObjectState,
    env: Env
  ) {
    super(ctx, env);

    this.sql = ctx.storage.sql;

    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS push_subscriptions (
        user_id TEXT PRIMARY KEY NOT NULL,
        endpoint TEXT UNIQUE NOT NULL,
        subscription_json TEXT NOT NULL,
        last_seq INTEGER NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS push_daily_usage (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        day_start INTEGER NOT NULL,
        attempts INTEGER NOT NULL
      );
    `);
  }

  private getSubscription(userId: string) {
    return this.sql.exec<SubscriptionRecord>(
      `SELECT * FROM push_subscriptions
       WHERE user_id = ?`,
      userId
    ).toArray()[0] ?? null;
  }

  private async getWindow(
    latestOnly = false
  ): Promise<PushWindow> {
    const stub = this.env.MATCH.get(
      this.env.MATCH.idFromName("demo")
    );

    const response = await stub.fetch(
      latestOnly
        ? "https://match.internal/push/window?latest=1"
        : "https://match.internal/push/window"
    );

    if (!response.ok) {
      throw new Error("Push window unavailable");
    }

    return response.json<PushWindow>();
  }

  private async subscribe(
    userId: string,
    input: unknown
  ): Promise<Response> {
    if (!getVapidKeys(this.env)) {
      return Response.json(
        { error: "Push notifications unavailable" },
        { status: 503 }
      );
    }

    const parsed =
      pushSubscriptionSchema.safeParse(input);

    if (!parsed.success) {
      return Response.json(
        { error: "Invalid push subscription" },
        { status: 400 }
      );
    }

    const subscription = parsed.data;

    if (
      subscription.expirationTime !== null &&
      subscription.expirationTime <= Date.now()
    ) {
      return Response.json(
        { error: "Subscription expired" },
        { status: 400 }
      );
    }

    const window = await this.getWindow(true);

    return this.ctx.storage.transactionSync(() => {
      const existing = this.getSubscription(userId);

      const owner = this.sql.exec<SubscriptionRecord>(
        `SELECT * FROM push_subscriptions
         WHERE endpoint = ?`,
        subscription.endpoint
      ).toArray()[0];

      if (owner && owner.user_id !== userId) {
        return Response.json(
          { error: "Subscription already registered" },
          { status: 409 }
        );
      }

      const count = this.sql.exec<{ count: number }>(
        "SELECT COUNT(*) AS count FROM push_subscriptions"
      ).one().count;

      if (
        !existing &&
        count >= PUSH_CONFIG.maxSubscriptions
      ) {
        return Response.json(
          { error: "Notification capacity reached" },
          { status: 429 }
        );
      }

      this.sql.exec(
        `INSERT INTO push_subscriptions (
          user_id,
          endpoint,
          subscription_json,
          last_seq,
          created_at
        )
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          endpoint = excluded.endpoint,
          subscription_json = excluded.subscription_json,
          last_seq = MAX(
            push_subscriptions.last_seq,
            excluded.last_seq
          )`,
        userId,
        subscription.endpoint,
        JSON.stringify(subscription),
        window.latest,
        Date.now()
      );

      return Response.json(
        { subscribed: true },
        { status: 201 }
      );
    });
  }

  private claimNotification(
    row: SubscriptionRecord,
    sequence: number
  ): boolean {
    return this.ctx.storage.transactionSync(() => {
      const current =
        this.getSubscription(row.user_id);

      if (
        !current ||
        current.endpoint !== row.endpoint ||
        current.last_seq >= sequence
      ) {
        return false;
      }

      const dayStart =
        Math.floor(
          Date.now() / PUSH_CONFIG.utcDayMs
        ) * PUSH_CONFIG.utcDayMs;

      const usage = this.sql.exec<{
        day_start: number;
        attempts: number;
      }>(
        "SELECT * FROM push_daily_usage WHERE id = 1"
      ).toArray()[0];

      const attempts =
        usage?.day_start === dayStart
          ? usage.attempts
          : 0;

      if (
        attempts >=
        PUSH_CONFIG.dailyNotificationLimit
      ) {
        return false;
      }

      this.sql.exec(
        `INSERT INTO push_daily_usage
          (id, day_start, attempts)
         VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
          day_start = excluded.day_start,
          attempts = excluded.attempts`,
        dayStart,
        attempts + 1
      );

      this.sql.exec(
        `UPDATE push_subscriptions
         SET last_seq = ?
         WHERE user_id = ?`,
        sequence,
        row.user_id
      );

      return true;
    });
  }

  private async tick(): Promise<Response> {
    const vapid = getVapidKeys(this.env);

    if (!vapid || this.running) {
      return Response.json({ skipped: true });
    }

    this.running = true;

    let accepted = 0;

    try {
      const subscriptions =
        this.sql.exec<SubscriptionRecord>(
          "SELECT * FROM push_subscriptions"
        ).toArray();

      if (!subscriptions.length) {
  return Response.json({
    accepted: 0,
    subscriptions: 0
  });
}
      

      const window = await this.getWindow();

      for (const row of subscriptions) {
        const parsed =
          pushSubscriptionSchema.safeParse(
            JSON.parse(row.subscription_json)
          );

        if (!parsed.success) continue;

        const subscription: PushSubscription =
          parsed.data;

        if (
          subscription.expirationTime !== null &&
          subscription.expirationTime <= Date.now()
        ) {
          this.sql.exec(
            `DELETE FROM push_subscriptions
             WHERE user_id = ? AND endpoint = ?`,
            row.user_id,
            row.endpoint
          );

          continue;
        }

        const wickets = window.wickets.filter(
          wicket => wicket.seq > row.last_seq
        );

        const latest = wickets.at(-1);

        if (!latest) continue;

        if (!this.claimNotification(row, latest.seq)) {
          continue;
        }

        try {
          const payload = await buildPushPayload(
            {
              data: {
                title: "Wicket! 🏏",
                body:
                  wickets.length === 1
                    ? `${latest.player} is out! Score: ${latest.score}`
                    : `${wickets.length} wickets! Latest: ${latest.player}. Score: ${latest.score}`,
                tag: `wicket-${latest.seq}`,
                url: "/"
              },
              options: {
                ttl: PUSH_CONFIG.notificationTtl,
                urgency: "normal"
              }
            },
            subscription,
            vapid
          );

          const response = await fetch(
            subscription.endpoint,
            {
              method: "POST",
              headers: payload.headers,
              body: new Uint8Array(
                payload.body
              ).buffer,
              redirect: "error",
              signal: AbortSignal.timeout(
                PUSH_CONFIG.requestTimeoutMs
              )
            }
          );

          if (response.ok) {
            accepted++;
          }

          if (
            response.status === 404 ||
            response.status === 410
          ) {
            this.sql.exec(
              `DELETE FROM push_subscriptions
               WHERE user_id = ? AND endpoint = ?`,
              row.user_id,
              row.endpoint
            );
          }

          console.log(JSON.stringify({
            event: "push_notification_attempt",
            sequence: latest.seq,
            status: response.status
          }));

          await response.body?.cancel();

        } catch {
          console.warn(JSON.stringify({
            event: "push_notification_failed",
            sequence: latest.seq
          }));
        }
      }

return Response.json({
  accepted,
  subscriptions: subscriptions.length,
  recentWickets: window.wickets.length
});
    } finally {
      this.running = false;
    }
  }

  async fetch(
    request: Request
  ): Promise<Response> {
    const url = new URL(request.url);

    if (
      request.method === "POST" &&
      url.pathname === "/tick"
    ) {
      return this.tick();
    }

    if (request.method !== "POST") {
      return Response.json(
        { error: "Method not allowed" },
        { status: 405 }
      );
    }

    const body = await request.json<{
      userId: string;
      subscription?: unknown;
    }>();

    if (
      typeof body.userId !== "string" ||
      !body.userId
    ) {
      return Response.json(
        { error: "Invalid user" },
        { status: 400 }
      );
    }

    if (url.pathname === "/subscribe") {
      return this.subscribe(
        body.userId,
        body.subscription
      );
    }

    if (url.pathname === "/unsubscribe") {
      this.sql.exec(
        `DELETE FROM push_subscriptions
         WHERE user_id = ?`,
        body.userId
      );

      return Response.json({
        subscribed: false
      });
    }

    if (url.pathname === "/status") {
  const subscription =
    this.getSubscription(body.userId);

  return Response.json(
    {
      subscribed: Boolean(subscription),
      endpoint: subscription?.endpoint ?? null
    },
    {
      headers: {
        "Cache-Control": "no-store"
      }
    }
  );
}

    return Response.json(
      { error: "Not found" },
      { status: 404 }
    );
  }
}