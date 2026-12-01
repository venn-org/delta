import { StatusBar } from "expo-status-bar";
import { Text, View } from "react-native";

// Placeholder until the navigation shell lands. It exists to prove the theme:
// canvas background, ink text in Space Grotesk, the web's gutter.
export default function Index() {
  return (
    <View className="flex-1 items-center justify-center bg-canvas px-gutter">
      <Text className="font-display text-4xl text-ink">venn</Text>
      <Text className="mt-2 font-ui text-base text-slate">Android app scaffold</Text>
      <StatusBar style="dark" />
    </View>
  );
}
