import type {
  ActorSessionCallbacks,
  ActorConnectionState,
} from "./session";

type QueuedResponse = {
  id: number;
  text: string;
  interrupted: boolean;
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

  injectConclusion(text: string) {
    if (this.closed) return;
    // A newer conclusion deterministically replaces an active response. This
    // models the production active-response race without a network transport.
    if (this.active) this.active.interrupted = true;
    const response: QueuedResponse = {
      id: this.nextId++,
      text,
      interrupted: false,
    };
    this.active = response;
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
    });
  }

  interrupt(reason = "deterministic interruption") {
    if (this.active) this.active.interrupted = true;
    this.active = null;
    this.callbacks.onFallback?.(reason);
    this.setState("fallback");
  }

  close() {
    this.closed = true;
    this.active = null;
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
