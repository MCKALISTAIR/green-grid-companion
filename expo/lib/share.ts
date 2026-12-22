import { Share } from "react-native";

/** Opens the share sheet with `message`. False where the device has none to open. */
export async function shareText(message: string): Promise<boolean> {
  try {
    await Share.share({ message });
    return true;
  } catch {
    return false;
  }
}
