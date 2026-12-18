import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

/** A reading that could not be fetched: what failed, and Retry. */
export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View className="items-start gap-item px-margin py-group">
      <Text className="font-semi text-[17px]">{`Couldn't load ${what}.`}</Text>
      <Text className="text-muted-foreground">Check your connection and try again.</Text>
      <Button variant="tinted" onPress={onRetry}>
        Retry
      </Button>
    </View>
  );
}
