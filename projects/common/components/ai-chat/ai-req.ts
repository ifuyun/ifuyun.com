import { EventStreamContentType, fetchEventSource } from '@microsoft/fetch-event-source';
import { AiConversationModel } from 'common/interfaces';
import { Observable } from 'rxjs';
import {
  AiRequestOptions,
  AiRequestParam,
  AiResponseChunk,
  AiResponseFinish,
  type AiStreamEvent
} from './ai-chat.interface';

/** Convert one POST/SSE request to a cold Observable; never retry a generation silently. */
export function aiRequest(payload: AiRequestParam, options: AiRequestOptions): Observable<AiStreamEvent> {
  return new Observable<AiStreamEvent>((subscriber) => {
    const { url, timeout, fetch } = options;
    const token = typeof options.token === 'function' ? options.token() : options.token;
    const ctrl = new AbortController();
    const defaultErrMsg = 'Error occurred while generating.';
    let terminal = false;

    /** Publish exactly one terminal event and release the network request. */
    function finish(event: AiStreamEvent): void {
      if (terminal || subscriber.closed) {
        return;
      }

      terminal = true;

      clearTimeout(timeout);
      subscriber.next(event);
      ctrl.abort();
      subscriber.complete();
    }

    const timeoutTimer = setTimeout(
      () =>
        finish({
          type: 'error',
          message: 'The AI request timed out. Please try again.'
        }),
      timeout ?? 180_000
    );

    fetchEventSource(url, {
      fetch,
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ' + token
      },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
      openWhenHidden: true,
      onopen: async (response) => {
        const contentType = response.headers.get('content-type') ?? '';

        if (response.ok && contentType.startsWith(EventStreamContentType)) {
          return;
        }

        throw new Error(response.status + ': ' + defaultErrMsg);
      },
      onmessage: (msg) => {
        if (terminal || subscriber.closed) {
          return;
        }

        switch (msg.event) {
          case 'init':
            try {
              if (!msg.data) {
                return;
              }

              const data: { conversation: AiConversationModel } = JSON.parse(msg.data);

              subscriber.next({
                type: 'init',
                conversation: data.conversation
              });
            } catch (e: unknown) {
              finish({
                type: 'error',
                message: e instanceof Error ? e.message : defaultErrMsg
              });
            }

            return;
          case 'reasoning':
          case 'content':
            try {
              if (!msg.data) {
                return;
              }

              const botMsg: AiResponseChunk = JSON.parse(msg.data);
              const choice = botMsg?.choices?.[0];

              if (!choice?.delta) {
                return;
              }
              if (typeof choice.delta.reasoning_content === 'string' && choice.delta.reasoning_content) {
                subscriber.next({
                  type: 'reasoning',
                  reasoningMessage: choice.delta.reasoning_content
                });
              }
              if (typeof choice.delta.content === 'string' && choice.delta.content) {
                subscriber.next({
                  type: 'content',
                  message: choice.delta.content
                });
              }
            } catch (e: unknown) {
              finish({
                type: 'error',
                message: e instanceof Error ? e.message : defaultErrMsg
              });
            }

            return;
          case 'finish':
            let messageId = '';

            try {
              if (msg.data) {
                const finishMsg: AiResponseFinish = JSON.parse(msg.data);

                if (typeof finishMsg?.messageId !== 'string') {
                  finish({ type: 'error', message: 'Invalid finish event.' });

                  return;
                }

                messageId = finishMsg.messageId;
              }
            } catch {
              finish({ type: 'error', message: 'Invalid finish event.' });
              return;
            }

            finish({
              type: 'done',
              messageId
            });

            return;
          case 'error':
            let errMsg = defaultErrMsg;

            try {
              const errData = JSON.parse(msg.data);

              errMsg = typeof errData?.message === 'string' ? errData.message : defaultErrMsg;
            } catch {}

            finish({
              type: 'error',
              message: errMsg
            });
        }
      },
      onclose: () => {
        if (!terminal && !subscriber.closed) {
          finish({ type: 'error', message: 'The stream closed before the finish event.' });
        }
      },
      onerror: (e) => {
        if (ctrl.signal.aborted || subscriber.closed) {
          return;
        }

        const errMsg = typeof e === 'string' ? e : e?.message || defaultErrMsg;

        finish({
          type: 'error',
          message: errMsg
        });

        throw e;
      }
    }).catch((e) => {
      if (ctrl.signal.aborted || subscriber.closed) {
        return;
      }

      finish({
        type: 'error',
        message: e?.message || defaultErrMsg
      });
    });

    // unsubscribe 时终止 SSE
    return () => {
      terminal = true;

      clearTimeout(timeoutTimer);
      ctrl.abort();
    };
  });
}
