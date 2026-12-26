import {
  describe,
  it,
  expect,
} from "vitest";

import {
  wrapBallHistoryResponse,
} from "../src/server/services/cricket/replay-response";

describe("Public ball history contract", () => {
  it("wraps deliveries in a balls property", async () => {
    const response = Response.json([
      { type: "ball", seq: 1 },
      { type: "ball", seq: 2 },
    ]);

    const wrapped =
      wrapBallHistoryResponse(response);

    expect(await wrapped.json()).toEqual({
      balls: [
        { type: "ball", seq: 1 },
        { type: "ball", seq: 2 },
      ],
    });
  });

  it("preserves empty delivery history", async () => {
    const wrapped =
      wrapBallHistoryResponse(
        Response.json([])
      );

    expect(await wrapped.json()).toEqual({
      balls: [],
    });
  });

  it("preserves error responses", async () => {
    const original = Response.json(
      { error: "Invalid sequence number" },
      { status: 400 }
    );

    const wrapped =
      wrapBallHistoryResponse(original);

    expect(wrapped.status).toBe(400);

    expect(await wrapped.json()).toEqual({
      error: "Invalid sequence number",
    });
  });

  it("preserves rate limiting responses", async () => {
    const response = Response.json(
      { error: "Replay budget exceeded" },
      {
        status: 429,
        headers: {
          "Retry-After": "60",
        },
      }
    );

    const wrapped =
      wrapBallHistoryResponse(response);

    expect(wrapped.status).toBe(429);

    expect(
      wrapped.headers.get("Retry-After")
    ).toBe("60");
  });

  it("preserves cache control", () => {
    const response = Response.json([], {
      headers: {
        "Cache-Control": "no-store",
      },
    });

    const wrapped =
      wrapBallHistoryResponse(response);

    expect(
      wrapped.headers.get("Cache-Control")
    ).toBe("no-store");
  });

  it("removes the original content length", () => {
    const response = new Response("[]", {
      headers: {
        "Content-Length": "2",
      },
    });

    const wrapped =
      wrapBallHistoryResponse(response);

    expect(
      wrapped.headers.has("Content-Length")
    ).toBe(false);
  });

  it("supports streamed deliveries", async () => {
    const encoder = new TextEncoder();

    const stream =
      new ReadableStream<Uint8Array>({
        start(controller) {
          controller.enqueue(
            encoder.encode("[")
          );

          controller.enqueue(
            encoder.encode('{"seq":1}')
          );

          controller.enqueue(
            encoder.encode(',{"seq":2}')
          );

          controller.enqueue(
            encoder.encode("]")
          );

          controller.close();
        },
      });

    const wrapped =
      wrapBallHistoryResponse(
        new Response(stream)
      );

    expect(await wrapped.json()).toEqual({
      balls: [
        { seq: 1 },
        { seq: 2 },
      ],
    });
  });

  it("propagates stream cancellation", async () => {
    let cancelled = false;

    const source =
      new ReadableStream<Uint8Array>({
        cancel() {
          cancelled = true;
        },
      });

    const wrapped =
      wrapBallHistoryResponse(
        new Response(source)
      );

    const reader = wrapped.body!.getReader();

    await reader.read();
    await reader.cancel();

    expect(cancelled).toBe(true);
  });
});