import { sceneAsset } from "../../../../components/landscapes";
import { ThemedSwitch } from "../../../../components/ui/ThemedSwitch";
import { Image } from "expo-image";
import { useReducedMotion } from "react-native-reanimated";
import { uuidv4 } from "../../../../lib/uuid";
import * as Dialog from "../../../../components/ui/Dialog";
import {
  BACKDROP_CONTROLS,
  BACKDROP_LABELS,
  BACKDROP_PRESETS,
  backdropNeighbors,
  WALLPAPER_MAX_BYTES,
  WallpaperId,
  isWallpaperId,
  wallpaperFilename,
  type MobileBackdrop,
} from "@t3tools/client-runtime/chat-backdrop";
import { CHAT_WIDTH_CHOICES } from "@t3tools/client-runtime/chat-width";
import { msg, useGT, useMessages, type Msg } from "gt-react-native";
import { memo, useId, useState } from "react";
import { Pressable, View } from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import { ScopedTheme, ScopedVariables } from "uniwind";

import { mixThemePreviewBase, THEME_PREVIEW_RENDER_SPECS } from "@t3tools/shared/themePreview";

import { SymbolView } from "../../../../components/ui/AppSymbol";
import { AppText as Text } from "../../../../components/ui/AppText";
import {
  getMobileThemePreviewColors,
  MOBILE_THEME_OPTIONS,
  type MobileThemeAppearance,
  type MobileThemeId,
  type MobileThemeIds,
  type MobileThemeMode,
} from "../../../../lib/mobileTheme";
import { getMobileUniwindThemeName } from "../../../../lib/mobileThemeRuntime";
import type { MessageResolver } from "../../../../i18n/messages";
import { cn } from "../../../../lib/cn";
import { useAppearancePreferences } from "../AppearancePreferencesProvider";

const THEME_NAMES: Readonly<Record<string, string | Msg>> = {
  grove: msg({ context: "color theme name" })`Grove`,
  ocean: msg({ context: "color theme name" })`Ocean`,
  ember: msg({ context: "color theme name" })`Ember`,
  iris: msg({ context: "color theme name" })`Iris`,
};

function themeName(
  theme: { readonly id: string; readonly label: string },
  resolve: MessageResolver,
) {
  const name = THEME_NAMES[theme.id];
  return name === undefined ? theme.label : resolve(name);
}

const APPEARANCE_MODES: ReadonlyArray<{
  readonly id: MobileThemeMode;
  readonly label: string | Msg;
}> = [
  { id: "system", label: msg({ context: "appearance follows the system" })`System` },
  { id: "light", label: msg({ context: "light appearance" })`Light` },
  { id: "dark", label: msg({ context: "dark appearance" })`Dark` },
];

const previewPercentage = (value: number) => `${value * 100}%`;

const PreviewOrb = memo(function PreviewOrb(props: {
  readonly appearance: MobileThemeAppearance;
  readonly compact?: boolean;
  readonly themeId: MobileThemeId;
}) {
  const idPrefix = useId().replaceAll(":", "");
  const accentGradientId = `${idPrefix}-accent-glow`;
  const actionGradientId = `${idPrefix}-action-glow`;
  const { systemColorPalettes } = useAppearancePreferences();
  const palette = systemColorPalettes?.[props.appearance];
  const colors =
    props.themeId === "material-you" && palette
      ? { canvas: palette.surface, accent: palette.primary, messageAction: palette.tertiary }
      : getMobileThemePreviewColors(props.themeId, props.appearance);
  const spec = THEME_PREVIEW_RENDER_SPECS[props.appearance];
  const accentRadius = Math.hypot(
    Math.max(spec.accent.center[0], 1 - spec.accent.center[0]),
    Math.max(spec.accent.center[1], 1 - spec.accent.center[1]),
  );
  const actionRadius = Math.hypot(
    Math.max(spec.action.center[0], 1 - spec.action.center[0]),
    Math.max(spec.action.center[1], 1 - spec.action.center[1]),
  );
  return (
    <View
      className={`${props.compact ? "size-14" : "size-16"} overflow-hidden rounded-full border`}
      style={{
        borderColor:
          props.appearance === "dark" ? "rgba(255, 255, 255, 0.14)" : "rgba(0, 0, 0, 0.1)",
      }}
    >
      <Svg accessibilityElementsHidden height="100%" viewBox="0 0 64 64" width="100%">
        <Defs>
          <RadialGradient
            cx={previewPercentage(spec.accent.center[0])}
            cy={previewPercentage(spec.accent.center[1])}
            fx={previewPercentage(spec.accent.center[0])}
            fy={previewPercentage(spec.accent.center[1])}
            id={accentGradientId}
            r={previewPercentage(accentRadius)}
          >
            <Stop offset="0%" stopColor={colors.accent} stopOpacity={1} />
            <Stop
              offset={previewPercentage(spec.accent.middleOffset)}
              stopColor={colors.accent}
              stopOpacity={spec.accent.middleOpacity}
            />
            <Stop
              offset={previewPercentage(spec.accent.endOffset)}
              stopColor={colors.accent}
              stopOpacity={0}
            />
            <Stop offset="100%" stopColor={colors.accent} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient
            cx={previewPercentage(spec.action.center[0])}
            cy={previewPercentage(spec.action.center[1])}
            fx={previewPercentage(spec.action.center[0])}
            fy={previewPercentage(spec.action.center[1])}
            id={actionGradientId}
            r={previewPercentage(actionRadius)}
          >
            <Stop
              offset="0%"
              stopColor={colors.messageAction}
              stopOpacity={spec.action.startOpacity}
            />
            <Stop
              offset={previewPercentage(spec.action.endOffset)}
              stopColor={colors.messageAction}
              stopOpacity={0}
            />
            <Stop offset="100%" stopColor={colors.messageAction} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx="32" cy="32" fill={mixThemePreviewBase(colors, props.appearance)} r="32" />
        <Circle cx="32" cy="32" fill={`url(#${actionGradientId})`} r="32" />
        <Circle cx="32" cy="32" fill={`url(#${accentGradientId})`} r="32" />
      </Svg>
    </View>
  );
});

function ThemeCard(props: {
  readonly disabled: boolean;
  readonly darkSelected: boolean;
  readonly label: string;
  readonly lightSelected: boolean;
  readonly onSelectBoth: () => void;
  readonly onSelect: (appearance: MobileThemeAppearance) => void;
  readonly themeId: MobileThemeId;
}) {
  const gt = useGT();
  const choice = (appearance: MobileThemeAppearance, selected: boolean) => (
    <Pressable
      accessibilityHint={
        appearance === "light"
          ? gt`Sets the light appearance only`
          : gt`Sets the dark appearance only`
      }
      accessibilityLabel={
        appearance === "light"
          ? gt`${{ theme: props.label }} light theme`
          : gt`${{ theme: props.label }} dark theme`
      }
      accessibilityRole="button"
      accessibilityState={{ disabled: props.disabled, selected }}
      className={cn(
        "size-[66px] items-center justify-center rounded-full border-[3px] active:scale-[0.94]",
        selected ? "border-primary" : "border-transparent",
      )}
      disabled={props.disabled}
      onPress={() => props.onSelect(appearance)}
    >
      <PreviewOrb appearance={appearance} compact themeId={props.themeId} />
      {selected ? (
        <View className="absolute -bottom-0.5 -right-0.5 size-5 items-center justify-center rounded-full border border-border bg-card">
          <SymbolView
            name={appearance === "light" ? "sun.max" : "moon"}
            size={12}
            tintColorClassName="accent-icon"
            type="monochrome"
            weight="medium"
          />
        </View>
      ) : null}
    </Pressable>
  );

  return (
    <View className="min-w-36 flex-1 basis-[47%] gap-3 rounded-[24px] border border-border bg-grouped-card px-2 py-4">
      <Pressable
        accessibilityHint={gt`Sets both light and dark appearances`}
        accessibilityLabel={gt`${{ theme: props.label }} theme`}
        accessibilityRole="button"
        accessibilityState={{
          disabled: props.disabled,
          selected: props.lightSelected && props.darkSelected,
        }}
        className="absolute inset-0 rounded-[24px] active:bg-subtle"
        disabled={props.disabled}
        onPress={props.onSelectBoth}
      />
      <View className="flex-row items-center justify-center gap-2 py-1" pointerEvents="box-none">
        {choice("light", props.lightSelected)}
        {choice("dark", props.darkSelected)}
      </View>
      <Text
        className="min-w-0 flex-1 px-1 text-lg font-t3-medium"
        numberOfLines={1}
        pointerEvents="none"
      >
        {props.label}
      </Text>
    </View>
  );
}

function PreviewPane(props: { readonly compact?: boolean }) {
  return (
    <View className="flex-1 overflow-hidden bg-screen">
      <View
        className={cn("bg-card", props.compact ? "h-[18px] gap-0.5 px-1" : "h-[18px] gap-1 px-1.5")}
      >
        <View className="mt-2 flex-row items-center gap-1">
          <View className="size-1.5 rounded-full bg-primary" />
          <View className="h-1 flex-1 rounded-full bg-foreground-muted" />
        </View>
      </View>
      <View
        className={
          props.compact ? "flex-1 justify-between px-1 py-2" : "flex-1 justify-between px-1.5 py-2"
        }
      >
        <View className="gap-1">
          <View className="h-1.5 w-[72%] rounded-full bg-subtle-strong" />
          <View className="h-1.5 w-[46%] rounded-full bg-subtle-strong" />
        </View>
        <View className="items-end gap-1 pb-2">
          <View className="h-3 w-[78%] rounded-full bg-user-bubble" />
          <View className="h-1 w-[38%] rounded-full bg-foreground-muted" />
        </View>
      </View>
    </View>
  );
}

function ModePreview(props: { readonly mode: MobileThemeMode; readonly themeIds: MobileThemeIds }) {
  const { themeVariablesByAppearance } = useAppearancePreferences();
  if (props.mode === "system") {
    return (
      <View className="h-24 w-14 self-center rounded-[16px] border-[1.5px] border-border bg-drawer p-[3px]">
        <View className="flex-1 flex-row overflow-hidden rounded-[11px]">
          <ScopedTheme theme={getMobileUniwindThemeName(props.themeIds.light, "light")}>
            <ScopedVariables variables={themeVariablesByAppearance.light}>
              <PreviewPane compact />
            </ScopedVariables>
          </ScopedTheme>
          <ScopedTheme theme={getMobileUniwindThemeName(props.themeIds.dark, "dark")}>
            <ScopedVariables variables={themeVariablesByAppearance.dark}>
              <PreviewPane compact />
            </ScopedVariables>
          </ScopedTheme>
        </View>
        <View className="absolute bottom-[6px] left-1/2 h-1 w-4 -translate-x-1/2 rounded-full bg-foreground-muted" />
      </View>
    );
  }

  return (
    <ScopedTheme theme={getMobileUniwindThemeName(props.themeIds[props.mode], props.mode)}>
      <View className="h-24 w-14 self-center rounded-[16px] border-[1.5px] border-border bg-drawer p-[3px]">
        <View className="flex-1 flex-row overflow-hidden rounded-[11px]">
          <ScopedVariables variables={themeVariablesByAppearance[props.mode]}>
            <PreviewPane />
          </ScopedVariables>
        </View>
        <View className="absolute bottom-[6px] left-1/2 h-1 w-4 -translate-x-1/2 rounded-full bg-foreground-muted" />
      </View>
    </ScopedTheme>
  );
}

function ModeCard(props: {
  readonly disabled: boolean;
  readonly label: string;
  readonly mode: MobileThemeMode;
  readonly onPress: () => void;
  readonly selected: boolean;
  readonly themeIds: MobileThemeIds;
}) {
  const gt = useGT();
  return (
    <Pressable
      accessibilityLabel={gt`${{ mode: props.label }} appearance`}
      accessibilityRole="radio"
      accessibilityState={{ checked: props.selected, disabled: props.disabled }}
      className={cn(
        "min-w-0 flex-1 gap-2 rounded-[24px] p-2 active:scale-[0.97]",
        props.selected
          ? "border-2 border-primary bg-subtle"
          : "border border-border bg-grouped-card",
      )}
      disabled={props.disabled}
      onPress={props.onPress}
    >
      <ModePreview mode={props.mode} themeIds={props.themeIds} />
      <Text
        className={
          props.selected
            ? "text-center text-base font-t3-bold text-foreground"
            : "text-center text-base text-foreground-muted"
        }
      >
        {props.label}
      </Text>
    </Pressable>
  );
}

function SectionLabel({ children }: { readonly children: string }) {
  return <Text className="px-2 text-sm font-t3-medium text-foreground-muted">{children}</Text>;
}

async function removeWallpaper(id: typeof WallpaperId.Type) {
  const { File, Paths } = await import("expo-file-system");
  const old = new File(Paths.document, wallpaperFilename(id));
  if (old.exists) old.delete();
}

async function pickWallpaper() {
  const { launchImageLibraryAsync } = await import("expo-image-picker");
  const selected = await launchImageLibraryAsync({
    mediaTypes: ["images"],
    quality: 1,
    allowsEditing: false,
  });
  const image = selected.assets?.[0];
  if (!image) return null;
  const { File, Paths } = await import("expo-file-system");
  const source = new File(image.uri);
  if (source.size > WALLPAPER_MAX_BYTES) throw new Error("Wallpaper too large");
  const id = WallpaperId.make(uuidv4());
  await source.copy(new File(Paths.document, wallpaperFilename(id)));
  return id;
}

export function ThemeAppearanceSection() {
  const gt = useGT();
  const m = useMessages();
  const {
    isReady,
    setThemeIdForAppearance,
    setThemeIdForBothAppearances,
    conversationWidths,
    setConversationWidths,
    chatBackdrop,
    setChatBackdrop,
    chatBackdropMotion,
    setChatBackdropMotion,
    setThemeMode,
    themeIds,
    themeMode,
    systemColorsAvailable,
  } = useAppearancePreferences();

  const [picking, setPicking] = useState(false);
  const [showBackgrounds, setShowBackgrounds] = useState(false);
  const { previous, next } = backdropNeighbors(chatBackdrop);
  const disabled = !isReady || picking;
  const reducedMotion = useReducedMotion();
  const animate = chatBackdropMotion && !reducedMotion;
  const currentLabel = m(BACKDROP_LABELS[isWallpaperId(chatBackdrop) ? "custom" : chatBackdrop]);
  const changeBackdrop = async (next: MobileBackdrop) => {
    setShowBackgrounds(false);
    setChatBackdrop(next);
    if (isWallpaperId(chatBackdrop) && next !== chatBackdrop) {
      await removeWallpaper(chatBackdrop);
    }
  };
  const chooseImage = async () => {
    if (picking) return;
    setPicking(true);
    try {
      const id = await pickWallpaper();
      if (id) await changeBackdrop(id);
    } catch {
      Dialog.alert(gt`Choose image`, gt`Choose a PNG, JPEG, WebP or GIF up to 32 MB.`);
    }
    setPicking(false);
  };

  return (
    <View className="gap-6">
      <View className="gap-2">
        <SectionLabel>{gt`Color scheme`}</SectionLabel>
        <View accessibilityRole="radiogroup" className="flex-row gap-2">
          {APPEARANCE_MODES.map((mode) => (
            <ModeCard
              disabled={!isReady}
              key={mode.id}
              label={m(mode.label)}
              mode={mode.id}
              onPress={() => setThemeMode(mode.id)}
              selected={mode.id === themeMode}
              themeIds={themeIds}
            />
          ))}
        </View>
      </View>

      {(["chatWidth", "botChatWidth"] as const).map((key) => (
        <View key={key} className="gap-2">
          <SectionLabel>{key === "chatWidth" ? gt`Chat width` : gt`Bot chat width`}</SectionLabel>
          <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
            {CHAT_WIDTH_CHOICES.map(({ id, label }) => (
              <Pressable
                key={id}
                accessibilityRole="radio"
                disabled={!isReady}
                accessibilityState={{ checked: conversationWidths[key] === id }}
                onPress={() => setConversationWidths({ ...conversationWidths, [key]: id })}
                className={cn(
                  "items-center justify-center rounded-xl border px-3 py-3",
                  id === conversationWidths[key]
                    ? "border-foreground bg-foreground/10"
                    : "border-border-subtle",
                )}
              >
                <Text className="text-sm text-foreground">{m(label)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
      <View className="gap-2">
        <SectionLabel>{gt`Chat background`}</SectionLabel>
        <View className="overflow-hidden rounded-xl border border-border-subtle bg-card">
          <Pressable
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={m(BACKDROP_CONTROLS.browse)}
            accessibilityValue={{ text: currentLabel }}
            accessibilityState={{ expanded: showBackgrounds }}
            onPress={() => setShowBackgrounds(!showBackgrounds)}
          >
            <View className="h-28 items-center justify-center bg-background">
              {chatBackdrop === "plain" ? (
                <SymbolView name="minus" size={16} tintColorClassName="accent-icon" />
              ) : (
                <Image
                  key={animate ? "live" : "still"}
                  accessible={false}
                  source={sceneAsset(chatBackdrop, animate)}
                  autoplay={animate}
                  contentFit="cover"
                  style={{ width: "100%", height: "100%" }}
                />
              )}
            </View>
            <View className="h-12 flex-row items-center gap-2 pl-3 pr-36">
              <SymbolView name="square.grid.2x2" size={16} tintColorClassName="accent-icon" />
              <Text className="shrink text-sm font-medium text-foreground" numberOfLines={2}>
                {currentLabel}
              </Text>
            </View>
          </Pressable>
          <View className="absolute bottom-0 right-1 h-12 flex-row items-center">
            {(
              [
                ["chevron.left", m(BACKDROP_CONTROLS.previous), previous],
                ["chevron.right", m(BACKDROP_CONTROLS.next), next],
                ["photo", gt`Choose image`, "custom"],
              ] as const
            ).map(([icon, label, id]) => (
              <Pressable
                key={icon}
                accessibilityRole="button"
                accessibilityLabel={label}
                disabled={disabled}
                className="size-11 items-center justify-center active:opacity-60"
                onPress={() => (id === "custom" ? void chooseImage() : void changeBackdrop(id))}
              >
                <SymbolView name={icon} size={17} tintColorClassName="accent-icon" />
              </Pressable>
            ))}
          </View>
        </View>
        {showBackgrounds && (
          <View
            accessibilityRole="radiogroup"
            className="flex-row flex-wrap justify-between gap-y-3"
          >
            {BACKDROP_PRESETS.map((id) => (
              <Pressable
                key={id}
                disabled={disabled}
                onPress={() => void changeBackdrop(id)}
                accessibilityRole="radio"
                accessibilityState={{ checked: id === chatBackdrop }}
                className="w-[48%] items-center gap-1"
              >
                <View
                  className={cn(
                    "h-14 w-full items-center justify-center overflow-hidden rounded-lg border bg-background",
                    id === chatBackdrop ? "border-foreground" : "border-border-subtle",
                  )}
                >
                  {id === "plain" ? (
                    <SymbolView name="minus" size={16} tintColorClassName="accent-icon" />
                  ) : (
                    <Image
                      accessible={false}
                      source={sceneAsset(id, false)}
                      contentFit="cover"
                      style={{ width: "100%", height: "100%" }}
                    />
                  )}
                  {id === chatBackdrop && (
                    <View className="absolute bottom-1 right-1 rounded-full bg-card">
                      <SymbolView
                        name="checkmark.circle.fill"
                        size={18}
                        tintColorClassName="accent-icon"
                      />
                    </View>
                  )}
                </View>
                <Text numberOfLines={1} className="text-xs text-foreground">
                  {m(BACKDROP_LABELS[id])}
                </Text>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              className="w-[48%] items-center gap-1"
              onPress={() => void chooseImage()}
            >
              <View className="h-14 w-full items-center justify-center rounded-lg border border-dashed border-border">
                <SymbolView name="photo" size={18} tintColorClassName="accent-icon" />
              </View>
              <Text className="text-xs text-foreground">{gt`Choose image`}</Text>
            </Pressable>
          </View>
        )}
        <View className="flex-row items-center justify-between gap-2 py-1">
          <Text className="text-sm text-foreground">{gt`Animate background`}</Text>
          <ThemedSwitch
            accessibilityLabel={gt`Animate background`}
            value={chatBackdropMotion}
            onValueChange={setChatBackdropMotion}
          />
        </View>
      </View>
      <View className="gap-3">
        <SectionLabel>{gt`Themes`}</SectionLabel>
        <View className="flex-row flex-wrap gap-3">
          {MOBILE_THEME_OPTIONS.filter(
            (theme) => theme.id !== "material-you" || systemColorsAvailable,
          ).map((theme) => (
            <ThemeCard
              disabled={!isReady}
              key={theme.id}
              label={themeName(theme, m)}
              darkSelected={theme.id === themeIds.dark}
              lightSelected={theme.id === themeIds.light}
              onSelect={(appearance) => setThemeIdForAppearance(appearance, theme.id)}
              onSelectBoth={() => setThemeIdForBothAppearances(theme.id)}
              themeId={theme.id}
            />
          ))}
        </View>
      </View>
    </View>
  );
}
