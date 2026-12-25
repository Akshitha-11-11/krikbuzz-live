
import type {
  ChatMessage,
  ChatRecord,
  ChatRateLimitResult,
} from "../types/chat";

import type {
  TransactionRunner,
} from "./transaction";

import {
  evaluateChatRateLimit,
} from "../services/chat/chat-rate-limit";

function toChatMessage(
  record: ChatRecord
): ChatMessage {
  return {
    id: record.id,
    matchId: record.match_id,
    cycle: record.cycle,
    userId: record.user_id,
    name: record.user_name,
    role: record.role,
    text: record.text,
    timestamp: record.timestamp,
  };
}

export class ChatRepository {
  constructor(
    private readonly sql: SqlStorage,
    private readonly transaction: TransactionRunner
  ) {}

  consumeRateLimit(
    userId: string,
    now = Date.now()
  ): ChatRateLimitResult {
    return this.transaction(() => {
      const record = this.sql.exec<{
        timestamps_json: string;
      }>(
        `
        SELECT timestamps_json
        FROM chat_rate_limits
        WHERE user_id = ?
        `,
        userId
      ).toArray()[0];

      const timestamps: number[] = record
        ? JSON.parse(record.timestamps_json)
        : [];

      const result = evaluateChatRateLimit(
        timestamps,
        now
      );

      if (result.allowed) {
        this.sql.exec(
          `
          INSERT INTO chat_rate_limits (
            user_id,
            timestamps_json,
            updated_at
          )
          VALUES (?, ?, ?)
          ON CONFLICT(user_id)
          DO UPDATE SET
            timestamps_json =
              excluded.timestamps_json,
            updated_at = excluded.updated_at
          `,
          userId,
          JSON.stringify(result.timestamps),
          now
        );
      }

      return {
        allowed: result.allowed,
        remaining: result.remaining,
        retryAfter: result.retryAfter,
      };
    });
  }

  saveMessage(
    input: Omit<ChatMessage, "id" | "timestamp">
  ): ChatMessage {
    const message: ChatMessage = {
      ...input,
      id: crypto.randomUUID(),
      timestamp: Date.now(),
    };

    this.sql.exec(
      `
      INSERT INTO chat_messages (
        id,
        match_id,
        cycle,
        user_id,
        user_name,
        role,
        text,
        timestamp
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      message.id,
      message.matchId,
      message.cycle,
      message.userId,
      message.name,
      message.role,
      message.text,
      message.timestamp
    );

    return message;
  }

  getRecentMessages(
    matchId: string,
    limit = 50
  ): ChatMessage[] {
    return this.sql.exec<ChatRecord>(
      `
      SELECT *
      FROM chat_messages
      WHERE match_id = ?
      ORDER BY timestamp DESC, id DESC
      LIMIT ?
      `,
      matchId,
      limit
    ).toArray()
      .reverse()
      .map(toChatMessage);
  }
}
