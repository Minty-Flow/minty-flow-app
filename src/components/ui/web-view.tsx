import type { ComponentType, Ref } from "react"
import {
  WebView as NativeWebView,
  type WebViewProps,
} from "react-native-webview"

export type WebViewInstance = InstanceType<typeof NativeWebView>

// shortcut: react-native-webview 14 types `ref` twice under React Native 0.88,
// which rejects every use; drop this file when the library's types are fixed.
export const WebView = NativeWebView as unknown as ComponentType<
  Omit<WebViewProps, "ref"> & { ref?: Ref<WebViewInstance> }
>
