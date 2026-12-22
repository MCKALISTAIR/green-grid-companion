import { SymbolView } from "expo-symbols";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { SFSymbol } from "sf-symbols-typescript";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { symbolProps } from "@/lib/symbols";
import { space, useThemeColors } from "@/lib/theme";

interface PermissionPrimerProps {
  open: boolean;
  symbol: SFSymbol;
  title: string;
  /** What the permission does for the person, in a sentence or two. */
  body: string;
  /** Runs once the sheet has gone, so the system prompt never sits on top of it. */
  onContinue: () => void;
  onClose: () => void;
}

/** The one screen before a system permission prompt: what it is for, and a single Continue. Tapping outside leaves. */
export function PermissionPrimer({ open, symbol, title, body, onContinue, onClose }: PermissionPrimerProps) {
  const c = useThemeColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable className="flex-1" onPress={onClose} accessibilityLabel="Close" />
      <View
        className="items-center gap-item bg-card px-group pt-group"
        style={{ paddingBottom: insets.bottom + space.group, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderColor: c.border }}
      >
        <SymbolView {...symbolProps(symbol)} size={46} tintColor={c.primary} />
        <Text className="text-center font-bold text-[22px]">{title}</Text>
        <Text className="pb-item text-center text-[17px] leading-[24px] text-muted-foreground">{body}</Text>
        <Button
          className="min-h-[52px] self-stretch"
          onPress={() => {
            onClose();
            setTimeout(onContinue, 400);
          }}
        >
          Continue
        </Button>
      </View>
    </Modal>
  );
}
