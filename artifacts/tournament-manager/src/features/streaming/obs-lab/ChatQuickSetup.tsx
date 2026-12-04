import { t } from "@/i18n";
import { useState, type CSSProperties, type ReactNode } from "react";
import { Check, Copy, Gamepad2, MessagesSquare, Mic, Moon, Shuffle, Smartphone, Trophy, type LucideIcon } from "lucide-react";
import { ToolButton, ToolPanel, ToolRange } from "@/components/tool-ui";
import {
  type CameraChatBackdrop,
  type CameraChatConfig,
  type CameraChatEffects,
  type CameraChatLayout,
  type CameraChatOverlayPosition,
  CHAT_BACKDROPS,
  CHAT_EFFECTS_LEVELS,
  rgbaCss,
} from "./camera-chat-settings";
import { chatDisplayConfig, chatFrameAnimated } from "./chat-display";
import {
  type ChatPresetCategory,
  type ChatPresetId,
  CHAT_COLOR_THEMES,
  CHAT_COLOR_THEME_IDS,
  CHAT_PRESET_CATEGORY_IDS,
  applyChatColorTheme,
  chatPresetCategoryLabel,
  chatPresetsIn,
  chatColorThemeLabel,
  chatPresetConfig,
  chatPresetLabel,
} from "./chat-presets";
import {
  CHAT_SCENARIO_IDS,
  QUICK_EXTRAS,
  type ChatScenarioId,
  type QuickExtraId,
  applyChatPresetKeepingPlacement,
  chatScenarioConfig,
  quickExtraOn,
  randomChatLook,
  toggleQuickExtra,
} from "./chat-quick-setup";

type ConfigUpdate = (update: (current: CameraChatConfig) => CameraChatConfig) => void;

/** Extras that move; the effects setting stills them (a frame only when it is an animated one). */
const QUICK_MOVING_EXTRAS: readonly QuickExtraId[] = ["snow", "hearts", "sparkles", "frame", "burst", "confetti"];
const quickExtraMoves = (extra: QuickExtraId, config: CameraChatConfig) =>
  extra === "frame" ? chatFrameAnimated(config.frameStyle) : quickExtraOn(extra, config);
/** Extras that "Bez tła" hides: the frame and the particles drawn on the panel. */
const QUICK_BACKDROP_EXTRAS: readonly QuickExtraId[] = ["snow", "hearts", "sparkles", "frame"];

const CHECKER = "repeating-conic-gradient(#334155 0% 25%, #1e293b 0% 50%) 50% / 24px 24px";

/** A small picture of a preset: panel, two message bars, its frame colour. */
export function PresetSwatch({ config }: { config: CameraChatConfig }) {
  const panel = rgbaCss(config.panelColor, Math.max(config.panelOpacity, 35));
  const bubble = config.messageBackground ? rgbaCss(config.bubbleColor, Math.max(config.bubbleOpacity, 14)) : "transparent";
  const name = config.nameColorMode === "single" ? config.nameColor : "#a78bfa";
  const text = rgbaCss(config.textColor, config.textOpacity);
  const bar = (width: string, style?: CSSProperties) => (
    <span className="flex items-center gap-1 rounded px-1 py-0.5" style={{ background: bubble, ...style }}>
      <span className="h-1 w-2.5 rounded-full" style={{ background: name }} />
      <span className="h-1 rounded-full" style={{ width, background: text }} />
    </span>
  );
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-12 shrink-0 flex-col justify-end gap-0.5 overflow-hidden rounded-md border border-white/10 p-1"
      style={{
        background: config.panelOpacity > 0 ? panel : CHECKER,
        alignItems: config.textAlign === "right" ? "flex-end" : "flex-start",
        boxShadow: config.frameStyle === "none"
          ? undefined
          : `inset 0 0 0 2px ${config.frameStyle === "rainbow" ? "#f472b6" : config.frameColor}`,
      }}
    >
      {bar("60%")}
      {bar("80%")}
    </span>
  );
}

// --- Step 1: placement --------------------------------------------------------------------------------------------

const LAYOUT_TILES: ReadonlyArray<{ layout: CameraChatLayout; camera?: CSSProperties; chat: CSSProperties; label: () => string }> = [
  { layout: "chat", chat: { inset: "0 26%" }, label: () => t("obsLab.sam_czat_bez_kamerki") },
  { layout: "right", camera: { inset: "0 32% 0 0" }, chat: { inset: "0 0 0 72%" }, label: () => t("obsLab.czat_po_prawej") },
  { layout: "left", camera: { inset: "0 0 0 32%" }, chat: { inset: "0 72% 0 0" }, label: () => t("obsLab.czat_po_lewej") },
  { layout: "below", camera: { inset: "0 0 34% 0" }, chat: { inset: "70% 0 0 0" }, label: () => t("obsLab.czat_pod_kamerka") },
  { layout: "above", camera: { inset: "34% 0 0 0" }, chat: { inset: "0 0 70% 0" }, label: () => t("obsLab.czat_nad_kamerka") },
  { layout: "overlay", camera: { inset: "0" }, chat: { inset: "44% 8% 10% 58%" }, label: () => t("obsLab.czat_na_kamerce") },
];

/** Bands along a whole edge of the camera, with a small picture of each. */
const DOCK_TILES: ReadonlyArray<{ position: CameraChatOverlayPosition; chat: CSSProperties; label: () => string }> = [
  { position: "dock-left", chat: { inset: "8% 66% 8% 6%" }, label: () => t("obsLab.pas_po_lewej") },
  { position: "dock-right", chat: { inset: "8% 6% 8% 66%" }, label: () => t("obsLab.pas_po_prawej") },
  { position: "dock-top", chat: { inset: "8% 6% 62% 6%" }, label: () => t("obsLab.pas_u_gory") },
  { position: "dock-bottom", chat: { inset: "62% 6% 8% 6%" }, label: () => t("obsLab.pas_na_dole") },
];

/** Reading order of the 3 × 3 picker; the middle cell is the camera itself. */
const OVERLAY_GRID: ReadonlyArray<CameraChatOverlayPosition | null> = [
  "top-left", "top-center", "top-right",
  "middle-left", null, "middle-right",
  "bottom-left", "bottom-center", "bottom-right",
];

function overlayPositionLabel(position: CameraChatOverlayPosition): string {
  switch (position) {
    case "top-left": return t("obsLab.lewy_gorny");
    case "top-center": return t("obsLab.gora_srodek");
    case "top-right": return t("obsLab.prawy_gorny");
    case "middle-left": return t("obsLab.srodek_lewa_strona");
    case "middle-right": return t("obsLab.srodek_prawa_strona");
    case "bottom-left": return t("obsLab.lewy_dolny");
    case "bottom-center": return t("obsLab.dol_srodek");
    case "bottom-right": return t("obsLab.prawy_dolny");
    case "dock-left": return t("obsLab.pas_po_lewej");
    case "dock-right": return t("obsLab.pas_po_prawej");
    case "dock-top": return t("obsLab.pas_u_gory");
    case "dock-bottom": return t("obsLab.pas_na_dole");
  }
}

function quickExtraLabel(id: QuickExtraId): string {
  switch (id) {
    case "snow": return t("obsLab.snieg");
    case "hearts": return t("obsLab.serduszka");
    case "sparkles": return t("obsLab.iskierki");
    case "header": return t("obsLab.naglowek_na_zywo");
    case "firstTime": return t("obsLab.etykieta_nowy");
    case "burst": return t("obsLab.wylatujace_emotki");
    case "frame": return t("obsLab.animowana_ramka");
    case "fade": return t("obsLab.znikanie_po_30_s");
    case "events": return t("obsLab.zdarzenia_na_czacie");
    case "calm": return t("obsLab.spokojny_czat");
    case "confetti": return t("obsLab.konfetti_przy_zdarzeniach");
    case "hype": return t("obsLab.pasek_hype");
    case "goal": return t("obsLab.cel_subow");
    case "sound": return t("obsLab.dzwieki_zdarzen");
    case "combo": return t("obsLab.kombo_wiadomosci");
  }
}

/** Theme groups above a preset grid; each chip shows how many looks it holds. */
export function PresetCategoryChips({ value, onChange }: { value: ChatPresetCategory | "all"; onChange: (value: ChatPresetCategory | "all") => void }) {
  return (
    <div className="flex flex-wrap gap-1" role="group" aria-label={t("obsLab.kategorie_motywow")}>
      {(["all", ...CHAT_PRESET_CATEGORY_IDS] as const).map((category) => (
        <button
          key={category}
          type="button"
          aria-pressed={value === category}
          onClick={() => onChange(category)}
          className={`${choiceClass(value === category)} px-2 py-1`}
          data-testid={`preset-category-${category}`}
        >
          {chatPresetCategoryLabel(category)} <span className="opacity-60">{chatPresetsIn(category).length}</span>
        </button>
      ))}
    </div>
  );
}

/** "Efekty" and "Tło czatu": tone any theme down; both stay when the theme changes (chat-display.ts). */
export function ChatDisplayControls({ config, update, idPrefix }: { config: CameraChatConfig; update: ConfigUpdate; idPrefix: "quick" | "chat" }) {
  return (
    <div className="space-y-2 rounded-lg border border-border/60 bg-background/25 p-2" data-testid={`${idPrefix}-display`}>
      <div role="group" aria-label={t("obsLab.efekty")}>
        <div className="mb-1 text-[11px] font-semibold text-muted-foreground">{t("obsLab.efekty")}</div>
        <div className="grid grid-cols-3 gap-1">
          {CHAT_EFFECTS_LEVELS.map((level) => (
            <button
              key={level}
              type="button"
              aria-pressed={config.effects === level}
              onClick={() => update((current) => ({ ...current, effects: level }))}
              className={`${choiceClass(config.effects === level)} px-1.5 py-1 text-left`}
              data-testid={`${idPrefix}-effects-${level}`}
            >
              <span className="block leading-tight text-foreground">{effectsLabel(level)}</span>
              <span className="mt-0.5 block text-[10px] font-normal leading-tight">{effectsHint(level)}</span>
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label={t("obsLab.tlo_czatu")}>
        <div className="mb-1 text-[11px] font-semibold text-muted-foreground">{t("obsLab.tlo_czatu")}</div>
        <div className="grid grid-cols-3 gap-1">
          {CHAT_BACKDROPS.map((backdrop) => (
            <button
              key={backdrop}
              type="button"
              aria-pressed={config.backdrop === backdrop}
              onClick={() => update((current) => ({ ...current, backdrop }))}
              className={`${choiceClass(config.backdrop === backdrop)} px-1.5 py-1 text-left`}
              data-testid={`${idPrefix}-backdrop-${backdrop}`}
            >
              <span className="block leading-tight text-foreground">{backdropLabel(backdrop)}</span>
              <span className="mt-0.5 block text-[10px] font-normal leading-tight">{backdropHint(backdrop)}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="text-[10px] leading-4 text-muted-foreground">{t("obsLab.efekty_i_tlo_opis")}</p>
    </div>
  );
}

/** Every word of the "Efekty" and "Tło czatu" controls, so the option search finds them. */
export function chatDisplaySearchText(): string {
  return [
    t("obsLab.efekty"),
    t("obsLab.tlo_czatu"),
    t("obsLab.efekty_i_tlo_opis"),
    ...CHAT_EFFECTS_LEVELS.flatMap((level) => [effectsLabel(level), effectsHint(level)]),
    ...CHAT_BACKDROPS.flatMap((backdrop) => [backdropLabel(backdrop), backdropHint(backdrop)]),
  ].join(" ");
}

function effectsLabel(level: CameraChatEffects): string {
  switch (level) {
    case "full": return t("obsLab.efekty_pelne");
    case "gentle": return t("obsLab.efekty_delikatne");
    case "still": return t("obsLab.efekty_bez_ruchu");
  }
}

function effectsHint(level: CameraChatEffects): string {
  switch (level) {
    case "full": return t("obsLab.efekty_pelne_opis");
    case "gentle": return t("obsLab.efekty_delikatne_opis");
    case "still": return t("obsLab.efekty_bez_ruchu_opis");
  }
}

function backdropLabel(backdrop: CameraChatBackdrop): string {
  switch (backdrop) {
    case "theme": return t("obsLab.tlo_z_motywu");
    case "plain": return t("obsLab.tlo_gladkie");
    case "none": return t("obsLab.tlo_brak");
  }
}

function backdropHint(backdrop: CameraChatBackdrop): string {
  switch (backdrop) {
    case "theme": return t("obsLab.tlo_z_motywu_opis");
    case "plain": return t("obsLab.tlo_gladkie_opis");
    case "none": return t("obsLab.tlo_brak_opis");
  }
}

/**
 * A note where the effects or background setting hides what the options below pick, with a one-click way back.
 * Nothing switches back on its own.
 */
export function ChatDisplayNote({ kind, text, testId, update }: { kind: "effects" | "backdrop"; text: string; testId: string; update: ConfigUpdate }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border/70 bg-background/30 px-2 py-1.5 text-[11px] leading-4 text-muted-foreground" data-testid={`${testId}-note`}>
      <span className="min-w-0 flex-1">{text}</span>
      <button
        type="button"
        onClick={() => update((current) => (kind === "effects" ? { ...current, effects: "full" } : { ...current, backdrop: "theme" }))}
        className={`${choiceClass(false)} px-2 py-0.5`}
        data-testid={`${testId}-restore`}
      >
        {kind === "effects" ? t("obsLab.przywroc_pelne_efekty") : t("obsLab.przywroc_tlo_z_motywu")}
      </button>
    </div>
  );
}

/** The preset as a swatch shows it: with the streamer's effects and background settings applied. */
export function shownPreset(preset: ChatPresetId, config: Pick<CameraChatConfig, "effects" | "backdrop">): CameraChatConfig {
  return chatDisplayConfig({ ...chatPresetConfig(preset), effects: config.effects, backdrop: config.backdrop });
}

const SCENARIO_ICONS: Record<ChatScenarioId, LucideIcon> = {
  gaming: Gamepad2,
  talk: MessagesSquare,
  tournament: Trophy,
  podcast: Mic,
  vertical: Smartphone,
  cozy: Moon,
};

function scenarioLabel(id: ChatScenarioId): string {
  switch (id) {
    case "gaming": return t("obsLab.zestaw_gry");
    case "talk": return t("obsLab.zestaw_rozmowy");
    case "tournament": return t("obsLab.zestaw_turniej");
    case "podcast": return t("obsLab.zestaw_podcast");
    case "vertical": return t("obsLab.zestaw_pionowy");
    case "cozy": return t("obsLab.zestaw_wieczor");
  }
}

function scenarioHint(id: ChatScenarioId): string {
  switch (id) {
    case "gaming": return t("obsLab.zestaw_gry_opis");
    case "talk": return t("obsLab.zestaw_rozmowy_opis");
    case "tournament": return t("obsLab.zestaw_turniej_opis");
    case "podcast": return t("obsLab.zestaw_podcast_opis");
    case "vertical": return t("obsLab.zestaw_pionowy_opis");
    case "cozy": return t("obsLab.zestaw_wieczor_opis");
  }
}

function Step({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <div>
        <h3 className="text-sm font-bold text-foreground">{title}</h3>
        {hint && <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

export const choiceClass = (active: boolean) => [
  "rounded-lg border text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400/60",
  active
    ? "border-fuchsia-400 bg-fuchsia-500/15 text-foreground"
    : "border-border/70 bg-background/35 text-muted-foreground hover:border-fuchsia-400/60 hover:text-foreground",
].join(" ");

/** Numbered steps for adding the overlay as an OBS Browser Source. */
export function ObsSourceSteps({ width, height }: { width: number; height: number }) {
  return (
    <ol className="list-decimal space-y-1 pl-5 text-xs leading-5 text-muted-foreground">
      <li>{t("obsLab.obs_krok_1")}</li>
      <li>{t("obsLab.obs_krok_2")}</li>
      <li>{t("obsLab.obs_krok_3", { w: width, h: height })}</li>
      <li>{t("obsLab.obs_krok_4")}</li>
    </ol>
  );
}

type Props = {
  config: CameraChatConfig;
  update: ConfigUpdate;
  width: number;
  height: number;
  copied: boolean;
  onCopyUrl: () => void;
  onShowAll: () => void;
};

/** Five short steps that cover what most streamers change; everything else stays in "All options". */
export function ChatQuickSetup({ config, update, width, height, copied, onCopyUrl, onShowAll }: Props) {
  const [category, setCategory] = useState<ChatPresetCategory | "all">("all");
  return (
    <ToolPanel title={t("obsLab.szybkie_ustawienie")} description={t("obsLab.zestaw_lub_kroki_opis")}>
      <div className="space-y-6" data-testid="chat-quick-setup">
        <Step title={t("obsLab.krok_zestaw")} hint={t("obsLab.krok_zestaw_opis")}>
          <div className="grid grid-cols-2 gap-1.5">
            {CHAT_SCENARIO_IDS.map((scenario) => {
              const Icon = SCENARIO_ICONS[scenario];
              return (
                <button
                  key={scenario}
                  type="button"
                  onClick={() => update((current) => chatScenarioConfig(scenario, current, t("obsLab.czat_na_zywo")))}
                  className={`${choiceClass(false)} flex items-start gap-2 px-2 py-1.5 text-left`}
                  data-testid={`quick-scenario-${scenario}`}
                >
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-fuchsia-300" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block leading-tight text-foreground">{scenarioLabel(scenario)}</span>
                    <span className="mt-0.5 block text-[10px] font-normal leading-tight">{scenarioHint(scenario)}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Step>

        <Step title={t("obsLab.krok_gdzie_czat")}>
          <div className="grid grid-cols-3 gap-1.5">
            {LAYOUT_TILES.map((tile) => (
              <button
                key={tile.layout}
                type="button"
                aria-pressed={config.layout === tile.layout}
                onClick={() => update((current) => ({ ...current, layout: tile.layout }))}
                className={`${choiceClass(config.layout === tile.layout)} flex flex-col items-center gap-1 px-1 py-1.5`}
                data-testid={`quick-layout-${tile.layout}`}
              >
                <span aria-hidden="true" className="relative h-9 w-14 overflow-hidden rounded border border-white/10 bg-slate-950/60">
                  {tile.camera && <span className="absolute rounded-sm bg-slate-500/70" style={tile.camera} />}
                  <span className="absolute rounded-sm bg-fuchsia-400/80" style={tile.chat} />
                </span>
                <span className="leading-tight">{tile.label()}</span>
              </button>
            ))}
          </div>
          {config.layout === "overlay" && (
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-muted-foreground">{t("obsLab.miejsce_czatu_na_kamerce")}</div>
              <div className="grid w-40 grid-cols-3 gap-1 rounded-lg border border-border/70 bg-slate-950/40 p-1">
                {OVERLAY_GRID.map((position, index) => position
                  ? (
                    <button
                      key={position}
                      type="button"
                      aria-label={overlayPositionLabel(position)}
                      title={overlayPositionLabel(position)}
                      aria-pressed={config.overlayPosition === position}
                      onClick={() => update((current) => ({ ...current, overlayPosition: position }))}
                      className={`${choiceClass(config.overlayPosition === position)} h-7`}
                      data-testid={`quick-position-${position}`}
                    >
                      {config.overlayPosition === position && <Check className="mx-auto h-3.5 w-3.5" />}
                    </button>
                  )
                  : <span key={`camera-${index}`} aria-hidden="true" className="grid h-7 place-items-center text-[9px] font-black text-muted-foreground/60">{t("cameraChatWidget.cam")}</span>)}
              </div>
              <div className="mb-1.5 mt-3 text-[11px] font-semibold text-muted-foreground">{t("obsLab.albo_pas_przy_krawedzi")}</div>
              <div className="grid grid-cols-4 gap-1.5">
                {DOCK_TILES.map((tile) => (
                  <button
                    key={tile.position}
                    type="button"
                    aria-pressed={config.overlayPosition === tile.position}
                    onClick={() => update((current) => ({ ...current, overlayPosition: tile.position }))}
                    className={`${choiceClass(config.overlayPosition === tile.position)} flex flex-col items-center gap-1 px-1 py-1.5`}
                    data-testid={`quick-position-${tile.position}`}
                  >
                    <span aria-hidden="true" className="relative h-8 w-12 overflow-hidden rounded border border-white/10 bg-slate-500/50">
                      <span className="absolute rounded-sm bg-fuchsia-400/85" style={tile.chat} />
                    </span>
                    <span className="leading-tight">{tile.label()}</span>
                  </button>
                ))}
              </div>
              <div className="mt-3">
                <ToolRange
                  label={config.overlayPosition === "dock-top" || config.overlayPosition === "dock-bottom"
                    ? t("obsLab.wysokosc_pasa_czatu") : t("obsLab.szerokosc_czatu")}
                  value={config.chatWidth}
                  suffix="%"
                  min={15}
                  max={70}
                  onChange={(chatWidth) => update((current) => ({ ...current, chatWidth }))}
                />
              </div>
            </div>
          )}
        </Step>

        <Step title={t("obsLab.krok_styl")} hint={t("obsLab.styl_zachowuje_uklad")}>
          <ChatDisplayControls config={config} update={update} idPrefix="quick" />
          <PresetCategoryChips value={category} onChange={setCategory} />
          {category === "subtle" && <p className="text-[11px] leading-4 text-muted-foreground" data-testid="quick-subtle-hint">{t("obsLab.stonowane_opis")}</p>}
          <div className="grid grid-cols-2 gap-1.5">
            {chatPresetsIn(category).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => update((current) => applyChatPresetKeepingPlacement(current, preset))}
                className={`${choiceClass(false)} flex items-center gap-2 px-2 py-1.5 text-left`}
                data-testid={`quick-preset-${preset}`}
              >
                <PresetSwatch config={shownPreset(preset, config)} />
                <span className="min-w-0 leading-tight">{chatPresetLabel(preset)}</span>
              </button>
            ))}
          </div>
          <ToolButton type="button" variant="ghost" className="px-2 py-1 text-xs" onClick={() => update((current) => randomChatLook(current, Math.random, chatPresetsIn(category)))} data-testid="quick-random">
            <Shuffle className="h-3.5 w-3.5" />{" "}{t("obsLab.losuj_wyglad")}
          </ToolButton>
        </Step>

        <Step title={t("obsLab.krok_kolory")}>
          <div className="grid grid-cols-4 gap-1.5">
            {CHAT_COLOR_THEME_IDS.map((theme) => {
              const colors = CHAT_COLOR_THEMES[theme];
              return (
                <button
                  key={theme}
                  type="button"
                  onClick={() => update((current) => applyChatColorTheme(current, theme))}
                  className={`${choiceClass(false)} flex flex-col items-center gap-1 px-1 py-1.5 text-[10px]`}
                >
                  <span
                    aria-hidden="true"
                    className="h-5 w-full rounded"
                    style={{ background: `linear-gradient(90deg, ${colors.panelColor}, ${colors.panelColor2} 45%, ${colors.frameColor} 75%, ${colors.frameColor2})` }}
                  />
                  {chatColorThemeLabel(theme)}
                </button>
              );
            })}
          </div>
        </Step>

        <Step title={t("obsLab.krok_dodatki")} hint={t("obsLab.kliknij_aby_wlaczyc_lub_wylaczyc")}>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_EXTRAS.map((extra) => {
              const on = quickExtraOn(extra, config);
              return (
                <button
                  key={extra}
                  type="button"
                  aria-pressed={on}
                  onClick={() => update((current) => toggleQuickExtra(extra, current, t("obsLab.czat_na_zywo")))}
                  className={`${choiceClass(on)} inline-flex items-center gap-1 px-2.5 py-1.5 text-xs`}
                  data-testid={`quick-extra-${extra}`}
                >
                  {on && <Check className="h-3.5 w-3.5" />}
                  {quickExtraLabel(extra)}
                </button>
              );
            })}
          </div>
          {config.effects !== "full" && QUICK_MOVING_EXTRAS.some((extra) => quickExtraMoves(extra, config)) && (
            <ChatDisplayNote kind="effects" text={t("obsLab.dodatki_wyciszone")} testId="quick-display" update={update} />
          )}
          {config.backdrop === "none" && QUICK_BACKDROP_EXTRAS.some((extra) => quickExtraOn(extra, config)) && (
            <ChatDisplayNote kind="backdrop" text={t("obsLab.bez_tla_ukryte")} testId="quick-backdrop" update={update} />
          )}
        </Step>

        <Step title={t("obsLab.krok_obs")}>
          <ObsSourceSteps width={width} height={height} />
          <ToolButton type="button" variant="primary" onClick={onCopyUrl} className="w-full">
            <Copy className="h-4 w-4" /> {copied ? t("obsLab.skopiowano") : t("obsLab.kopiuj_adres_do_obs")}
          </ToolButton>
          <p className="text-[11px] leading-4 text-muted-foreground">{t("obsLab.wolisz_streamelements")}</p>
        </Step>

        <div className="rounded-xl border border-dashed border-border bg-background/30 p-3 text-xs leading-5 text-muted-foreground">
          {t("obsLab.wiecej_opcji_w_trybie")}
          <ToolButton type="button" variant="ghost" className="mt-1 px-2 py-1 text-xs" onClick={onShowAll}>
            {t("obsLab.pokaz_wszystkie_opcje")}
          </ToolButton>
        </div>
      </div>
    </ToolPanel>
  );
}
