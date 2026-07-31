import type {
  ActorResponseOptions,
  ActorSessionCallbacks,
  ActorConnectionState,
} from "./session";

type QueuedResponse = {
  id: number;
  text: string;
  interrupted: boolean;
  interruptible: boolean;
};

export type FakeActorConnectFailure =
  | "rt-secret"
  | "microphone-permission";

export type FakeActorSessionOptions = {
  connectFailure?: FakeActorConnectFailure;
};

/**
 * Deterministic, local-only Actor transport for browser acceptance tests.
 * It deliberately has no fetch, WebRTC, microphone, or audio dependencies.
 */
export class FakeActorSession {
  readonly networkCalls = 0;
  readonly connectFailure: FakeActorConnectFailure | null;
  private readonly callbacks: ActorSessionCallbacks;
  private state: ActorConnectionState = "idle";
  private nextId = 1;
  private active: QueuedResponse | null = null;
  private queued: QueuedResponse[] = [];
  private closed = false;

  constructor(
    callbacks: ActorSessionCallbacks,
    options: FakeActorSessionOptions = {},
  ) {
    this.callbacks = callbacks;
    this.connectFailure = options.connectFailure ?? null;
  }

  async connect(): Promise<boolean> {
    if (this.closed) return false;
    this.setState("connecting");
    await Promise.resolve();
    if (this.connectFailure) {
      const reason =
        this.connectFailure === "rt-secret"
          ? "Voice unavailable: simulated /api/rt-secret returned HTTP 503; keyboard remains available"
          : "Voice unavailable: microphone permission was denied; keyboard remains available";
      this.callbacks.onFallback?.(reason);
      this.setState("fallback");
      return false;
    }
    this.setState("connected");
    return true;
  }

  sendKeyboardText(text: string) {
    if (!text.trim() || this.closed) return;
    this.callbacks.onCaption?.({
      speaker: "student",
      text: text.trim(),
      final: true,
    });
  }

  async emitStudentTranscript(text: string) {
    if (this.closed) return;
    this.callbacks.onCaption?.({
      speaker: "student",
      text,
      final: true,
    });
    await this.callbacks.onStudentTranscript?.(text);
  }

  async emitTool(name: string, arguments_: unknown) {
    return this.callbacks.onActorTool?.(name, arguments_);
  }

  injectConclusion(text: string, options: ActorResponseOptions = {}) {
    if (this.closed) return;
    const response: QueuedResponse = {
      id: this.nextId++,
      text,
      interrupted: false,
      interruptible: options.interruptible ?? false,
    };
    if (this.active && !this.active.interruptible) {
      this.queued.push(response);
      return;
    }
    // A newer conclusion replaces ordinary filler, while a protected
    // verbatim conclusion finishes before the next response begins.
    if (this.active) this.active.interrupted = true;
    this.active = response;
    this.deliver(response);
  }

  private deliver(response: QueuedResponse) {
    queueMicrotask(() => {
      if (this.closed || response.interrupted || this.active?.id !== response.id) {
        return;
      }
      this.callbacks.onCaption?.({
        speaker: "actor",
        text: response.text,
        final: true,
      });
      this.active = null;
      const next = this.queued.shift();
      if (next) {
        this.active = next;
        this.deliver(next);
      }
    });
  }

  interrupt(reason = "deterministic interruption") {
    if (this.active) this.active.interrupted = true;
    this.active = null;
    this.queued = [];
    this.callbacks.onFallback?.(reason);
    this.setState("fallback");
  }

  close() {
    this.closed = true;
    this.active = null;
    this.queued = [];
    this.setState("closed");
  }

  getState() {
    return this.state;
  }

  private setState(state: ActorConnectionState) {
    this.state = state;
    this.callbacks.onStateChange?.(state);
  }
}
