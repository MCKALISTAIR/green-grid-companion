import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ActivityIndicator, Keyboard, Pressable, View } from "react-native";

import { useShortScreen } from "@/lib/layout";
import { PermissionPrimer } from "@/components/os/PermissionPrimer";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { findGridArea, getGridNow } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { LOCATION_COPY, locationAvailable, locationPermission, roughPosition } from "@/lib/location";
import { checkPostcode, lookupProblem, positionProblem } from "@/lib/postcode";
import { chooseArea, type Area } from "@/lib/store";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

interface AreaEntryProps {
  /** After the area is set and saved. */
  onChosen?: (area: Area) => void;
  /** No "Area set" toast: the screen moves on instead. */
  quiet?: boolean;
}

/** The two ways to say where you are: a postcode, or the phone's rough location. */
export function AreaEntry({ onChosen, quiet }: AreaEntryProps) {
  const c = useThemeColors();
  const toast = useToast();
  // Short screens (folded Duo) keep 44 pt controls, so the Alerts description stays above the tab bar.
  const short = useShortScreen();
  const control = short ? "min-h-[44px]" : "min-h-[52px]";
  const [postcode, setPostcode] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<"postcode" | "location" | null>(null);
  const [priming, setPriming] = useState(false);
  const empty = postcode.trim().length === 0;

  const done = (area: Area) => {
    const undo = chooseArea(area);
    setPostcode("");
    Keyboard.dismiss();
    success();
    if (!quiet) toast.show({ message: `Area set to ${area.regionName}`, action: { label: "Undo", onPress: undo } });
    onChosen?.(area);
  };

  const submit = async () => {
    if (busy) return;
    const checked = checkPostcode(postcode);
    if (!checked.ok) return setProblem(checked.problem);
    const { outward } = checked;
    setProblem(null);
    setBusy("postcode");
    try {
      const reading = await getGridNow({ postcode: outward });
      done({ regionId: reading.regionId, regionName: reading.regionName, postcode: outward });
    } catch (error) {
      setProblem(lookupProblem(error, outward));
    } finally {
      setBusy(null);
    }
  };

  const locate = async () => {
    setProblem(null);
    setBusy("location");
    try {
      const position = await roughPosition();
      if (!position.ok) return setProblem(LOCATION_COPY[position.reason]);
      const found = await findGridArea({ latitude: position.latitude, longitude: position.longitude });
      done({ regionId: found.regionId, regionName: found.regionName, postcode: found.postcode });
    } catch (error) {
      setProblem(positionProblem(error));
    } finally {
      setBusy(null);
    }
  };

  const askLocation = async () => {
    if (busy) return;
    Keyboard.dismiss();
    // The system prompt is explained first; once answered, the button just works.
    if ((await locationPermission()) === "ask") setPriming(true);
    else void locate();
  };

  return (
    <View className={short ? "gap-stack" : "gap-item"}>
      <Input
        value={postcode}
        onChangeText={(t) => {
          setPostcode(t);
          setProblem(null);
        }}
        placeholder="Postcode"
        accessibilityLabel="Postcode"
        autoCapitalize="characters"
        autoCorrect={false}
        textContentType="postalCode"
        autoComplete="postal-code"
        returnKeyType="done"
        maxLength={12}
        editable={!busy}
        onSubmitEditing={() => void submit()}
        className={`${control} text-[17px]`}
      />
      {problem ? (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" className="text-[16px] text-destructive">
          {problem}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !!busy || empty, busy: busy === "postcode" }}
        disabled={!!busy || empty}
        onPress={() => void submit()}
        className={`${control} flex-row items-center justify-center gap-stack rounded-control bg-primary px-4 active:opacity-80 ${empty ? "opacity-50" : ""}`}
      >
        {busy === "postcode" ? <ActivityIndicator color={c.primaryForeground} /> : null}
        <Text className="font-semi text-[17px] text-primary-foreground">{busy === "postcode" ? "Finding your area" : "Use this postcode"}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !!busy || !locationAvailable, busy: busy === "location" }}
        disabled={!!busy || !locationAvailable}
        onPress={() => void askLocation()}
        className={`${control} flex-row items-center justify-center gap-stack rounded-control bg-primary/15 px-4 active:bg-primary/20 ${locationAvailable ? "" : "opacity-50"}`}
      >
        {busy === "location" ? (
          <ActivityIndicator color={c.primary} />
        ) : (
          <SymbolView {...symbolProps("location.fill")} size={18} tintColor={c.primary} />
        )}
        <Text className="font-semi text-[17px] text-primary">{busy === "location" ? "Finding your area" : "Use my location"}</Text>
      </Pressable>
      {locationAvailable ? null : <Text className="text-[13px] text-muted-foreground">{LOCATION_COPY.missing}</Text>}

      <PermissionPrimer
        open={priming}
        symbol="location.fill"
        title="Find your grid region"
        body="GridSense looks at roughly where you are, once, to pick your part of the grid. Your position isn't kept."
        onClose={() => setPriming(false)}
        onContinue={() => void locate()}
      />
    </View>
  );
}
