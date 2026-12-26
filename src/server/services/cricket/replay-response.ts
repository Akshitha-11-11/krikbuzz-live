/**
 * Wrap a streamed JSON delivery array in the
 * required public API response structure.
 *
 * Internal:
 *   [delivery, delivery]
 *
 * Public:
 *   {"balls":[delivery, delivery]}
 *
 * The complete history is never buffered here.
 */
export function wrapBallHistoryResponse(
  response: Response
): Response {
  // Preserve errors without changing their format.
  if (!response.ok || !response.body) {
    return response;
  }

  const reader = response.body.getReader();
  const encoder = new TextEncoder();

  let cancelled = false;
  let released = false;

  function releaseReader(): void {
    if (!released) {
      released = true;
      reader.releaseLock();
    }
  }

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        encoder.encode('{"balls":')
      );
    },

    async pull(controller) {
      try {
        const { done, value } =
          await reader.read();

        if (cancelled) {
          return;
        }

        if (done) {
          controller.enqueue(
            encoder.encode("}")
          );

          controller.close();
          releaseReader();

          return;
        }

        controller.enqueue(value);

      } catch (error) {
        if (!cancelled) {
          controller.error(error);
          releaseReader();
        }
      }
    },

    async cancel(reason) {
      cancelled = true;

      try {
        await reader.cancel(reason);
      } finally {
        releaseReader();
      }
    }
  });

  const headers = new Headers(
    response.headers
  );

  // The JSON wrapper changes the response size.
  headers.delete("Content-Length");

  headers.set(
    "Content-Type",
    "application/json; charset=UTF-8"
  );

  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}