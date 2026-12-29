import {
  deviceModelLabel,
  osVersionLabel,
  postFeedback,
  submitAutoErrorReport,
  type FeedbackType,
} from "./api/betterfinApi";
import {
  JellyfinClient,
  normalizeServerUrl,
  type BaseItem,
  type PublicUser,
} from "./api/jellyfin";
import { KEY, isBackKey, isEnterKey } from "./nav/keys";
import { bindPointerFocus, focusFirst, isTextField, moveFocus } from "./nav/spatial";
import {
  attachSource,
  playbackPayload,
  preparePlayback,
  resumeSeconds,
  streamLabel,
  type PlayerSession,
} from "./playback/player";
import {
  autoErrorReportsEnabled,
  clearSession,
  getSavedServerUrl,
  getSession,
  saveServerUrl,
  saveSession,
  setAutoErrorReportsEnabled,
  type Session,
} from "./storage";
import { APP_VERSION_LABEL, DISCLAIMER } from "./version";
import { escapeHtml, formatTime, ticksToSeconds } from "./util";

type ScreenName =
  | "splash"
  | "connect"
  | "login"
  | "home"
  | "details"
  | "player"
  | "settings"
  | "report";

interface HomeRows {
  resume: BaseItem[];
  nextUp: BaseItem[];
  movies: BaseItem[];
  shows: BaseItem[];
}

export function startApp(root: HTMLElement): void {
  const app = new BetterfinApp(root);
  app.start();
}

class BetterfinApp {
  private screen: ScreenName = "splash";
  private client: JellyfinClient | null = null;
  private session: Session | null = null;
  private publicUsers: PublicUser[] = [];
  private selectedUser: PublicUser | null = null;
  private home: HomeRows = { resume: [], nextUp: [], movies: [], shows: [] };
  private details: BaseItem | null = null;
  private playerSession: PlayerSession | null = null;
  private progressTimer: number | null = null;
  private status = "";
  private statusKind: "error" | "ok" | "" = "";
  private exitPrompt = false;
  private reportType: FeedbackType = "bug";
  private reportMessage = "";
  private reportDiagnostics = false;
  private connectValue = "";
  private usernameValue = "";
  private passwordValue = "";
  private trackMenu: "audio" | "subs" | null = null;
  private osdVisible = true;
  private playerTime = 0;
  private playerPaused = false;

  constructor(private readonly root: HTMLElement) {}

  start(): void {
    bindPointerFocus(this.root);
    window.addEventListener("keydown", (event) => this.onKey(event), true);
    this.connectValue = getSavedServerUrl();
    this.session = getSession();
    this.render();
    window.setTimeout(() => {
      if (this.session) {
        this.client = new JellyfinClient(this.session.serverUrl, this.session.accessToken, this.session.userId);
        void this.openHome();
      } else {
        this.screen = "connect";
        this.render();
      }
    }, 900);
  }

  private setStatus(message: string, kind: "error" | "ok" | "" = ""): void {
    this.status = message;
    this.statusKind = kind;
  }

  private render(): void {
    if (this.screen === "splash") {
      this.root.innerHTML = `<div class="splash" aria-label="Betterfin"></div>`;
      return;
    }

    if (this.screen === "player") {
      const current = this.root.querySelector("video");
      if (current) {
        this.playerTime = current.currentTime;
        this.playerPaused = current.paused;
      }
    }

    const body = this.renderScreen();
    const dialog = this.exitPrompt ? this.renderExitDialog() : "";
    this.root.innerHTML = `${body}${dialog}`;
    this.bindScreen();
    const preferred = this.exitPrompt
      ? "[data-exit-cancel]"
      : this.screen === "home"
        ? ".card"
        : this.screen === "details"
          ? "[data-action=play]"
          : undefined;
    focusFirst(this.root, preferred);
  }

  private renderScreen(): string {
    switch (this.screen) {
      case "connect":
        return this.renderConnect();
      case "login":
        return this.renderLogin();
      case "home":
        return this.renderHome();
      case "details":
        return this.renderDetails();
      case "player":
        return this.renderPlayer();
      case "settings":
        return this.renderSettings();
      case "report":
        return this.renderReport();
      default:
        return "";
    }
  }

  private header(title: string): string {
    return `
      <div class="brand-row">
        <img src="./logo.png" alt="" />
        <h1>${escapeHtml(title)}</h1>
      </div>
    `;
  }

  private renderConnect(): string {
    return `
      <section class="screen" data-screen="connect">
        ${this.header("Betterfin")}
        <p class="disclaimer">${escapeHtml(DISCLAIMER)}</p>
        <div class="panel">
          <label for="server-url">Server address</label>
          <input id="server-url" data-focusable type="text" value="${escapeHtml(this.connectValue)}" placeholder="http://jellyfin.local:8096" autocomplete="off" />
          <div class="row-actions">
            <button class="btn primary" data-focusable data-action="connect">Connect</button>
          </div>
          <p class="status ${this.statusKind}">${escapeHtml(this.status)}</p>
        </div>
      </section>
    `;
  }

  private renderLogin(): string {
    const users = this.publicUsers
      .map((user) => {
        const image = this.client?.userImageUrl(user);
        const avatar = image
          ? `<img src="${escapeHtml(image)}" alt="" />`
          : escapeHtml(user.Name.slice(0, 2).toUpperCase());
        return `
          <button class="user-tile" data-focusable data-action="pick-user" data-user-id="${escapeHtml(user.Id)}">
            <div class="avatar">${avatar}</div>
            <div>${escapeHtml(user.Name)}</div>
          </button>
        `;
      })
      .join("");

    return `
      <section class="screen" data-screen="login">
        ${this.header("Who's watching?")}
        <p class="muted">Choose a user, then enter the password for that account.</p>
        <div class="user-grid">${users || `<p class="muted">No public users were listed. Enter a username below.</p>`}</div>
        <div class="panel">
          <label for="username">Username</label>
          <input id="username" data-focusable type="text" value="${escapeHtml(this.usernameValue)}" autocomplete="username" />
          <label for="password" style="margin-top:18px">Password</label>
          <input id="password" data-focusable type="password" value="${escapeHtml(this.passwordValue)}" autocomplete="current-password" />
          <div class="row-actions">
            <button class="btn primary" data-focusable data-action="login">Sign in</button>
          </div>
          <div class="row-actions">
            <button class="btn" data-focusable data-action="back-connect">Change server</button>
          </div>
          <p class="status ${this.statusKind}">${escapeHtml(this.status)}</p>
        </div>
      </section>
    `;
  }

  private renderHome(): string {
    return `
      <section class="screen" data-screen="home">
        <div class="home-header">
          ${this.header("Betterfin")}
          <div class="row-actions" style="margin:0">
            <button class="btn" data-focusable data-action="settings">Settings</button>
          </div>
        </div>
        <div class="home-rows">
          ${this.renderRow("Continue Watching", this.home.resume)}
          ${this.renderRow("Next Up", this.home.nextUp)}
          ${this.renderRow("Latest Movies", this.home.movies)}
          ${this.renderRow("Latest TV", this.home.shows)}
        </div>
        <p class="status ${this.statusKind}">${escapeHtml(this.status)}</p>
      </section>
    `;
  }

  private renderRow(title: string, items: BaseItem[]): string {
    if (!items.length) {
      return `<div class="media-row"><h2>${escapeHtml(title)}</h2><p class="muted">Nothing here yet.</p></div>`;
    }
    const cards = items
      .map((item) => {
        const tag = item.ImageTags?.Primary;
        const src = this.client?.imageUrl(item.Id, tag) ?? "";
        const subtitle =
          item.Type === "Episode"
            ? `${item.SeriesName || ""} ${item.ParentIndexNumber ?? ""}x${item.IndexNumber ?? ""}`.trim()
            : item.ProductionYear
              ? String(item.ProductionYear)
              : item.Type || "";
        const pct = item.UserData?.PlayedPercentage ?? 0;
        return `
          <button class="card" data-focusable data-action="open-item" data-item-id="${escapeHtml(item.Id)}">
            ${src ? `<img src="${escapeHtml(src)}" alt="" />` : `<div class="poster-fallback"></div>`}
            <div class="title">${escapeHtml(item.Name)}</div>
            <div class="sub">${escapeHtml(subtitle)}</div>
            ${pct > 0 ? `<div class="progress"><span style="width:${Math.min(100, pct)}%"></span></div>` : ""}
          </button>
        `;
      })
      .join("");
    return `<div class="media-row"><h2>${escapeHtml(title)}</h2><div class="card-strip">${cards}</div></div>`;
  }

  private renderDetails(): string {
    const item = this.details;
    if (!item) return `<section class="screen">${this.header("Details")}</section>`;
    const tag = item.ImageTags?.Primary;
    const src = this.client?.imageUrl(item.Id, tag, 600) ?? "";
    const resume = ticksToSeconds(item.UserData?.PlaybackPositionTicks);
    const playLabel = resume > 5 ? "Resume" : "Play";
    const meta = [item.ProductionYear, item.OfficialRating, item.Type].filter(Boolean).join(" · ");
    return `
      <section class="screen" data-screen="details">
        ${this.header(item.Name)}
        <div class="details">
          ${src ? `<img src="${escapeHtml(src)}" alt="" />` : `<div class="poster-fallback"></div>`}
          <div>
            <h2>${escapeHtml(item.Name)}</h2>
            <div class="meta">${escapeHtml(meta)}</div>
            <p class="overview">${escapeHtml(item.Overview || "No overview is available.")}</p>
            <div class="row-actions">
              <button class="btn primary" data-focusable data-action="play">${playLabel}</button>
              ${resume > 5 ? `<button class="btn" data-focusable data-action="play-start">Play from beginning</button>` : ""}
              <button class="btn" data-focusable data-action="back-home">Back</button>
            </div>
            <p class="status ${this.statusKind}">${escapeHtml(this.status)}</p>
          </div>
        </div>
      </section>
    `;
  }

  private renderPlayer(): string {
    const item = this.details;
    const video = this.root.querySelector("video");
    const current = video?.currentTime ?? 0;
    const duration = video?.duration && Number.isFinite(video.duration) ? video.duration : ticksToSeconds(item?.RunTimeTicks);
    const pct = duration > 0 ? Math.min(100, (current / duration) * 100) : 0;
    const streams = this.playerSession?.mediaSource.MediaStreams ?? [];
    const audio = streams.filter((s) => s.Type === "Audio");
    const subs = streams.filter((s) => s.Type === "Subtitle");
    const trackButtons =
      this.trackMenu === "audio"
        ? audio
            .map(
              (stream) =>
                `<button class="btn" data-focusable data-action="set-audio" data-index="${stream.Index}">${escapeHtml(streamLabel(stream))}</button>`,
            )
            .join("")
        : this.trackMenu === "subs"
          ? [`<button class="btn" data-focusable data-action="set-sub" data-index="-1">Off</button>`]
              .concat(
                subs.map(
                  (stream) =>
                    `<button class="btn" data-focusable data-action="set-sub" data-index="${stream.Index}">${escapeHtml(streamLabel(stream))}</button>`,
                ),
              )
              .join("")
          : "";

    return `
      <section class="screen player-screen" data-screen="player">
        <video id="player" playsinline></video>
        <div class="osd" ${this.osdVisible ? "" : "hidden"}>
          <h2>${escapeHtml(item?.Name || "Playing")}</h2>
          <div class="seek"><span style="width:${pct}%"></span></div>
          <div class="muted">${formatTime(current)} / ${formatTime(duration)}</div>
          <div class="osd-controls" style="margin-top:16px">
            <button class="btn" data-focusable data-action="toggle-play">Play/Pause</button>
            <button class="btn" data-focusable data-action="seek-back">Seek -30s</button>
            <button class="btn" data-focusable data-action="seek-fwd">Seek +30s</button>
            <button class="btn" data-focusable data-action="audio">Audio</button>
            <button class="btn" data-focusable data-action="subs">Subtitles</button>
            <button class="btn" data-focusable data-action="stop">Back</button>
          </div>
          ${trackButtons ? `<div class="track-list" style="margin-top:16px">${trackButtons}</div>` : ""}
          <p class="status ${this.statusKind}">${escapeHtml(this.status)}</p>
        </div>
      </section>
    `;
  }

  private renderSettings(): string {
    const reportsOn = autoErrorReportsEnabled();
    return `
      <section class="screen" data-screen="settings">
        ${this.header("Settings")}
        <div class="settings-list">
          <div class="settings-item"><span>Version</span><span>${escapeHtml(APP_VERSION_LABEL)}</span></div>
          <button class="toggle" data-focusable data-action="toggle-reports">
            <span>Automatically Send Error Reports</span>
            <span>${reportsOn ? "On" : "Off"}</span>
          </button>
          <button class="toggle" data-focusable data-action="report">Report a Problem / Suggest a Feature</button>
          <button class="toggle" data-focusable data-action="sign-out">Sign out</button>
          <button class="toggle" data-focusable data-action="back-home">Back</button>
        </div>
        <p class="disclaimer" style="margin-top:28px">${escapeHtml(DISCLAIMER)}</p>
        <p class="muted">During beta, automatic error reports are on by default and can be turned off here. Reports are sanitized and do not include server addresses, usernames, passwords or tokens, IP addresses, or watch history.</p>
      </section>
    `;
  }

  private renderReport(): string {
    return `
      <section class="screen" data-screen="report">
        <h1>Report a Problem / Suggest a Feature</h1>
        <p class="privacy-notice">No personal information, server details, or watch history will ever be transmitted.</p>
        <div class="report-types">
          <button class="type-btn ${this.reportType === "bug" ? "selected" : ""}" data-focusable data-action="type-bug">Bug / Crash Report</button>
          <button class="type-btn ${this.reportType === "feature" ? "selected" : ""}" data-focusable data-action="type-feature">Feature Suggestion</button>
        </div>
        <label for="report-message">Message</label>
        <textarea id="report-message" data-focusable maxlength="500" placeholder="Describe the problem or idea">${escapeHtml(this.reportMessage)}</textarea>
        <div class="row-actions">
          <button class="btn" data-focusable data-action="toggle-diagnostics">${this.reportDiagnostics ? "[x]" : "[ ]"} Attach safe non-personal diagnostics</button>
        </div>
        <div class="row-actions">
          <button class="btn primary" data-focusable data-action="send-report">Send</button>
          <button class="btn" data-focusable data-action="cancel-report">Cancel</button>
        </div>
        <p class="status ${this.statusKind}">${escapeHtml(this.status)}</p>
      </section>
    `;
  }

  private renderExitDialog(): string {
    return `
      <div class="dialog-backdrop">
        <div class="dialog">
          <h2>Exit Betterfin?</h2>
          <p class="muted">Press OK to leave, or Cancel to stay.</p>
          <div class="row-actions">
            <button class="btn primary" data-focusable data-action="exit-app">Exit</button>
            <button class="btn" data-focusable data-exit-cancel data-action="cancel-exit">Cancel</button>
          </div>
        </div>
      </div>
    `;
  }

  private bindScreen(): void {
    this.root.querySelectorAll<HTMLElement>("[data-action]").forEach((el) => {
      el.addEventListener("click", () => {
        void this.handleAction(el.dataset.action || "", el);
      });
    });

    const server = this.root.querySelector<HTMLInputElement>("#server-url");
    server?.addEventListener("input", () => {
      this.connectValue = server.value;
    });
    const username = this.root.querySelector<HTMLInputElement>("#username");
    username?.addEventListener("input", () => {
      this.usernameValue = username.value;
    });
    const password = this.root.querySelector<HTMLInputElement>("#password");
    password?.addEventListener("input", () => {
      this.passwordValue = password.value;
    });
    const message = this.root.querySelector<HTMLTextAreaElement>("#report-message");
    message?.addEventListener("input", () => {
      this.reportMessage = message.value;
    });

    if (this.screen === "player") {
      void this.mountPlayer();
    }
  }

  private onKey(event: KeyboardEvent): void {
    if (this.screen === "splash") return;
    const active = document.activeElement;

    if (isBackKey(event)) {
      event.preventDefault();
      void this.handleBack();
      return;
    }

    if (this.screen === "player") {
      if (event.keyCode === KEY.PLAY || event.keyCode === KEY.PLAYPAUSE || event.keyCode === KEY.PAUSE) {
        event.preventDefault();
        this.togglePlay();
        return;
      }
      if (event.keyCode === KEY.LEFT && !this.trackMenu) {
        event.preventDefault();
        this.seekBy(-10);
        return;
      }
      if (event.keyCode === KEY.RIGHT && !this.trackMenu) {
        event.preventDefault();
        this.seekBy(10);
        return;
      }
    }

    if (event.keyCode === KEY.LEFT || event.keyCode === KEY.RIGHT || event.keyCode === KEY.UP || event.keyCode === KEY.DOWN) {
      if (isTextField(active) && (event.keyCode === KEY.LEFT || event.keyCode === KEY.RIGHT)) {
        return;
      }
      event.preventDefault();
      const direction =
        event.keyCode === KEY.LEFT ? "left" : event.keyCode === KEY.RIGHT ? "right" : event.keyCode === KEY.UP ? "up" : "down";
      moveFocus(this.root, direction);
      return;
    }

    if (isEnterKey(event) && active instanceof HTMLElement && active.dataset.action) {
      event.preventDefault();
      void this.handleAction(active.dataset.action, active);
      return;
    }

    if (isEnterKey(event) && active instanceof HTMLInputElement) {
      if (active.id === "server-url") {
        event.preventDefault();
        void this.handleAction("connect", active);
      } else if (active.id === "password" || active.id === "username") {
        event.preventDefault();
        void this.handleAction("login", active);
      }
    }
  }

  private async handleBack(): Promise<void> {
    if (this.exitPrompt) {
      this.exitPrompt = false;
      this.render();
      return;
    }
    if (this.screen === "home") {
      this.exitPrompt = true;
      this.render();
      return;
    }
    if (this.screen === "player") {
      await this.stopPlayback();
      this.screen = "details";
      this.render();
      return;
    }
    if (this.screen === "details" || this.screen === "settings") {
      this.screen = "home";
      this.render();
      return;
    }
    if (this.screen === "report") {
      this.screen = "settings";
      this.render();
      return;
    }
    if (this.screen === "login") {
      this.screen = "connect";
      this.render();
      return;
    }
    if (this.screen === "connect") {
      this.exitPrompt = true;
      this.render();
    }
  }

  private async handleAction(action: string, el: HTMLElement): Promise<void> {
    try {
      switch (action) {
        case "connect":
          await this.connect();
          break;
        case "pick-user":
          this.selectedUser = this.publicUsers.find((user) => user.Id === el.dataset.userId) ?? null;
          this.usernameValue = this.selectedUser?.Name ?? this.usernameValue;
          this.render();
          this.root.querySelector<HTMLInputElement>("#password")?.focus();
          break;
        case "login":
          await this.login();
          break;
        case "back-connect":
          this.screen = "connect";
          this.setStatus("");
          this.render();
          break;
        case "settings":
          this.screen = "settings";
          this.render();
          break;
        case "open-item":
          await this.openDetails(el.dataset.itemId || "");
          break;
        case "play":
          await this.startPlayback(false);
          break;
        case "play-start":
          await this.startPlayback(true);
          break;
        case "back-home":
          this.screen = "home";
          this.render();
          break;
        case "toggle-play":
          this.togglePlay();
          break;
        case "seek-back":
          this.seekBy(-30);
          break;
        case "seek-fwd":
          this.seekBy(30);
          break;
        case "audio":
          this.trackMenu = this.trackMenu === "audio" ? null : "audio";
          this.render();
          break;
        case "subs":
          this.trackMenu = this.trackMenu === "subs" ? null : "subs";
          this.render();
          break;
        case "set-audio":
          this.setStatus(`Audio track ${el.dataset.index} selected. Restart playback if the TV does not switch immediately.`, "ok");
          this.trackMenu = null;
          this.render();
          break;
        case "set-sub":
          this.applySubtitle(Number(el.dataset.index));
          break;
        case "stop":
          await this.stopPlayback();
          this.screen = "details";
          this.render();
          break;
        case "toggle-reports":
          setAutoErrorReportsEnabled(!autoErrorReportsEnabled());
          this.render();
          break;
        case "report":
          this.screen = "report";
          this.setStatus("");
          this.render();
          break;
        case "sign-out":
          clearSession();
          this.session = null;
          this.client = this.client ? new JellyfinClient(this.client.serverUrl) : null;
          this.screen = "login";
          this.passwordValue = "";
          this.setStatus("Signed out.");
          this.render();
          break;
        case "type-bug":
          this.reportType = "bug";
          this.render();
          break;
        case "type-feature":
          this.reportType = "feature";
          this.render();
          break;
        case "toggle-diagnostics":
          this.reportDiagnostics = !this.reportDiagnostics;
          this.render();
          break;
        case "send-report":
          await this.sendReport();
          break;
        case "cancel-report":
          this.screen = "settings";
          this.render();
          break;
        case "exit-app":
          this.exitApp();
          break;
        case "cancel-exit":
          this.exitPrompt = false;
          this.render();
          break;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong.";
      this.setStatus(message, "error");
      void submitAutoErrorReport(message);
      this.render();
    }
  }

  private async connect(): Promise<void> {
    const url = normalizeServerUrl(this.connectValue);
    this.setStatus("Connecting...");
    this.render();
    const probe = new JellyfinClient(url);
    await probe.getPublicInfo();
    saveServerUrl(url);
    this.client = probe;
    this.publicUsers = await probe.getPublicUsers().catch(() => []);
    this.screen = "login";
    this.setStatus("");
    this.render();
  }

  private async login(): Promise<void> {
    if (!this.client) throw new Error("Connect to a server first.");
    const username = this.usernameValue.trim();
    if (!username) throw new Error("Enter a username.");
    this.setStatus("Signing in...");
    this.render();
    const auth = await this.client.authenticate(username, this.passwordValue);
    this.passwordValue = "";
    this.session = {
      serverUrl: this.client.serverUrl,
      accessToken: auth.token,
      userId: auth.userId,
      userName: auth.userName,
    };
    saveSession(this.session);
    this.client = new JellyfinClient(this.session.serverUrl, this.session.accessToken, this.session.userId);
    await this.openHome();
  }

  private async openHome(): Promise<void> {
    if (!this.client) return;
    this.screen = "home";
    this.setStatus("Loading...");
    this.render();
    const [resume, nextUp, movies, shows] = await Promise.all([
      this.client.getResumeItems().catch(() => ({ Items: [] })),
      this.client.getNextUp().catch(() => ({ Items: [] })),
      this.client.getLatest("Movie").catch(() => []),
      this.client.getLatest("Episode").catch(() => []),
    ]);
    this.home = {
      resume: resume.Items ?? [],
      nextUp: nextUp.Items ?? [],
      movies: movies ?? [],
      shows: shows ?? [],
    };
    this.setStatus("");
    this.render();
  }

  private async openDetails(itemId: string): Promise<void> {
    if (!this.client || !itemId) return;
    this.details = await this.client.getItem(itemId);
    this.screen = "details";
    this.setStatus("");
    this.render();
  }

  private async startPlayback(fromStart: boolean): Promise<void> {
    if (!this.client || !this.details) return;
    this.setStatus("Starting playback...");
    this.playerSession = await preparePlayback(this.client, this.details.Id);
    this.screen = "player";
    this.trackMenu = null;
    this.osdVisible = true;
    this.setStatus("");
    this.render();
    const video = this.root.querySelector("video");
    if (!video || !this.playerSession) return;
    attachSource(video, this.playerSession);
    const startAt = fromStart ? 0 : resumeSeconds(this.details.UserData?.PlaybackPositionTicks);
    video.addEventListener("loadedmetadata", () => {
      if (startAt > 0 && startAt < (video.duration || startAt + 1)) {
        video.currentTime = startAt;
      }
      void video.play().catch(() => undefined);
    });
    await this.client.reportPlayback("Playing", playbackPayload(this.playerSession, video));
    this.startProgressLoop();
  }

  private async mountPlayer(): Promise<void> {
    const video = this.root.querySelector("video");
    if (!video || !this.playerSession) return;
    if (!video.src || !video.src.includes(this.playerSession.mediaSource.Id)) {
      attachSource(video, this.playerSession);
    }
    const restore = () => {
      if (this.playerTime > 0) video.currentTime = this.playerTime;
      if (!this.playerPaused) void video.play().catch(() => undefined);
    };
    if (video.readyState >= 1) restore();
    else video.addEventListener("loadedmetadata", restore, { once: true });
    video.addEventListener("timeupdate", () => this.refreshOsdTimes());
    video.addEventListener("ended", () => {
      void this.stopPlayback().then(() => {
        this.screen = "details";
        this.render();
      });
    });
  }

  private refreshOsdTimes(): void {
    if (this.screen !== "player") return;
    const video = this.root.querySelector("video");
    const seek = this.root.querySelector<HTMLElement>(".seek > span");
    const time = this.root.querySelector<HTMLElement>(".osd .muted");
    if (!video || !seek || !time) return;
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const pct = duration > 0 ? Math.min(100, (video.currentTime / duration) * 100) : 0;
    seek.style.width = `${pct}%`;
    time.textContent = `${formatTime(video.currentTime)} / ${formatTime(duration)}`;
  }

  private togglePlay(): void {
    const video = this.root.querySelector("video");
    if (!video) return;
    if (video.paused) void video.play();
    else video.pause();
    void this.reportProgress();
  }

  private seekBy(delta: number): void {
    const video = this.root.querySelector("video");
    if (!video) return;
    video.currentTime = Math.max(0, video.currentTime + delta);
    this.refreshOsdTimes();
    void this.reportProgress();
  }

  private applySubtitle(index: number): void {
    const video = this.root.querySelector("video");
    if (video) {
      for (const track of Array.from(video.textTracks)) {
        track.mode = "disabled";
      }
    }
    this.trackMenu = null;
    this.setStatus(index < 0 ? "Subtitles off." : `Subtitle track ${index} selected.`, "ok");
    this.render();
  }

  private startProgressLoop(): void {
    this.stopProgressLoop();
    this.progressTimer = window.setInterval(() => {
      void this.reportProgress();
    }, 10000);
  }

  private stopProgressLoop(): void {
    if (this.progressTimer != null) {
      window.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  private async reportProgress(): Promise<void> {
    const video = this.root.querySelector("video");
    if (!this.client || !this.playerSession || !video) return;
    await this.client.reportPlayback("Progress", playbackPayload(this.playerSession, video)).catch(() => undefined);
  }

  private async stopPlayback(): Promise<void> {
    const video = this.root.querySelector("video");
    this.stopProgressLoop();
    if (this.client && this.playerSession && video) {
      await this.client.reportPlayback("Stopped", playbackPayload(this.playerSession, video)).catch(() => undefined);
    }
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
    this.playerSession = null;
  }

  private async sendReport(): Promise<void> {
    const message = this.reportMessage.trim();
    if (!message) {
      this.setStatus("Enter a message before submitting.", "error");
      this.render();
      return;
    }
    this.setStatus("Sending...");
    this.render();
    const payload = {
      type: this.reportType,
      platform: "webos",
      message,
      ...(this.reportDiagnostics
        ? {
            appVersion: APP_VERSION_LABEL.replace(/^v/, ""),
            osVersion: osVersionLabel(),
            deviceModel: deviceModelLabel(),
            errorCode: "",
          }
        : {}),
    };
    const ok = await postFeedback(payload);
    this.setStatus(ok ? "Thank you. Your message was sent." : "Betterfin could not send that message. Please try again.", ok ? "ok" : "error");
    if (ok) this.reportMessage = "";
    this.render();
  }

  private exitApp(): void {
    const webos = (window as Window & { webOS?: { platformBack?: () => void } }).webOS;
    if (webos?.platformBack) {
      webos.platformBack();
      return;
    }
    window.close();
    this.exitPrompt = false;
    this.setStatus("You can close this window to exit Betterfin.");
    this.render();
  }
}
