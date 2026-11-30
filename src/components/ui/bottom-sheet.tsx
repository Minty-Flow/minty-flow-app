import {
  type BottomSheetMethods,
  BottomSheet as NativeBottomSheet,
} from "@expo/ui/community/bottom-sheet"
import { type ReactNode, useEffect, useRef, useState } from "react"
import { ScrollView, useWindowDimensions, View } from "react-native"
import {
  KeyboardController,
  useKeyboardState,
} from "react-native-keyboard-controller"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { useUnistyles } from "react-native-unistyles"

import { TallSheet } from "./tall-sheet"

type Padding = number | { horizontal?: number; top?: number; bottom?: number }

interface BottomSheetProps {
  isPresented: boolean
  onDismiss: () => void
  /**
   * Fires once the sheet has finished closing (after the exit animation on iOS).
   * Run navigation or other work that would tear the sheet down here.
   */
  onDismissed?: () => void
  children: ReactNode
  /** Gorhom-style, e.g. ["50%", "90%"]. Omit to size to content. */
  snapPoints?: (string | number)[]
  showDragIndicator?: boolean
  /** Inset around children. Number = all sides; 0 for full-bleed content. */
  contentPadding?: Padding
  /** false blocks swipe-down, back press and scrim tap (e.g. while saving). */
  dismissable?: boolean
  /**
   * Default true: content sizes to its height, then scrolls. Set false for
   * sheets that own a virtualized list (FlatList). Give the list a bounded height:
   * either `snapPoints` + `flex: 1` content, or (no snapPoints, the only way to
   * get an exact height on Android) a content wrapper with an explicit `height`.
   */
  scrollable?: boolean
  /**
   * Sheet height as a fraction of the window (e.g. 0.75), the standard for
   * sheets that replaced full-screen modals. On Android it shrinks to the space
   * the keyboard leaves ({@link TallSheet}); iOS caps the content. Implies
   * `scrollable={false}`: children fill the height (`flex: 1`) and own any
   * scrolling (ScrollView / FlatList).
   */
  heightFraction?: number
}

function resolvePadding(p: Padding = {}) {
  if (typeof p === "number") {
    return { paddingHorizontal: p, paddingTop: p, paddingBottom: p }
  }
  return {
    paddingHorizontal: p.horizontal ?? 16,
    paddingTop: p.top ?? 0,
    paddingBottom: p.bottom ?? 16,
  }
}

/** Room kept for the drag handle and a little air under the status bar. */
const SHEET_CHROME = 48
/** Longest a sheet waits for the keyboard to report that it has closed. */
const KEYBOARD_CLOSE_TIMEOUT_MS = 400

type SheetBodyProps = Pick<
  BottomSheetProps,
  "children" | "snapPoints" | "contentPadding" | "scrollable" | "heightFraction"
>

/** The open sheet's content. Only it follows the keyboard, not closed sheets. */
function SheetBody({
  children,
  snapPoints,
  contentPadding,
  scrollable,
  heightFraction,
}: SheetBodyProps) {
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const keyboardHeight = useKeyboardState((state) => state.height)
  // The sheet sizes to its content, so there is no fixed height. Only when the
  // content outgrows the space left does it scroll inside this cap. The cap
  // shrinks with the keyboard, so an input near the bottom is never hidden
  // under it. `heightFraction` is the opt-in for a sheet that must be tall.
  const maxHeight =
    height - insets.top - insets.bottom - SHEET_CHROME - keyboardHeight

  if (heightFraction) {
    return (
      <View
        style={[
          // `TallSheet` sets the height natively, so the content only fills it.
          TallSheet
            ? { flex: 1 }
            : { height: Math.min(height * heightFraction, maxHeight) },
          resolvePadding(contentPadding),
        ]}
      >
        {children}
      </View>
    )
  }
  if (scrollable) {
    return (
      <ScrollView
        style={{ maxHeight }}
        contentContainerStyle={resolvePadding(contentPadding)}
        bounces={false}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
    )
  }
  return (
    <View
      style={[snapPoints ? { flex: 1 } : null, resolvePadding(contentPadding)]}
    >
      {children}
    </View>
  )
}

/**
 * Project-wide native bottom sheet: Material ModalBottomSheet on Android, SwiftUI
 * sheet on iOS (via `@expo/ui/community/bottom-sheet`, which hosts React Native
 * children correctly — the universal `BottomSheet` does not). Controlled: set
 * `isPresented` false in `onDismiss`. Height follows content up to the screen,
 * then scrolls — callers must not add their own outer ScrollView.
 *
 * Closing goes through the sheet's own `close()` (animated hide) rather than
 * `index={-1}`: on Android `index={-1}` unmounts the content at once while the
 * native sheet is still sliding out, leaving an empty sheet. The sheet stays at
 * index 0 until the native `onDismiss` fires, and the last presented children
 * stay on screen until then, so callers can clear the state behind the content
 * without the sheet emptying mid-animation.
 *
 * A sheet must stay mounted while it closes: never render it as
 * `{entity && <ConfirmSheet />}` when the confirm deletes `entity`.
 */
export function BottomSheet({
  isPresented,
  onDismiss,
  onDismissed,
  children,
  snapPoints,
  showDragIndicator = true,
  contentPadding,
  dismissable = true,
  scrollable = true,
  heightFraction,
}: BottomSheetProps) {
  const { theme } = useUnistyles()
  const { height } = useWindowDimensions()
  const sheetRef = useRef<BottomSheetMethods>(null)
  const retainedChildren = useRef<ReactNode>(children)
  if (isPresented) retainedChildren.current = children
  const content = isPresented ? children : retainedChildren.current
  // Open from the first presentation until the native dismiss completes.
  const [open, setOpen] = useState(false)
  useEffect(() => {
    if (!isPresented) {
      sheetRef.current?.close()
      return
    }
    // The sheet is its own window. Opened over a visible keyboard, the screen
    // behind never hears it close and its sticky footer stays raised.
    let cancelled = false
    const show = () => {
      if (!cancelled) setOpen(true)
    }
    const fallback = setTimeout(show, KEYBOARD_CLOSE_TIMEOUT_MS)
    KeyboardController.dismiss().then(show)
    return () => {
      cancelled = true
      clearTimeout(fallback)
    }
  }, [isPresented])
  const handleDismiss = () => {
    setOpen(false)
    retainedChildren.current = null
    onDismiss()
    onDismissed?.()
  }

  const body = open ? (
    <SheetBody
      snapPoints={snapPoints}
      contentPadding={contentPadding}
      scrollable={scrollable}
      heightFraction={heightFraction}
    >
      {content}
    </SheetBody>
  ) : null

  if (heightFraction && TallSheet) {
    return open ? (
      <TallSheet
        ref={sheetRef}
        height={height * heightFraction}
        backgroundColor={theme.colors.surface}
        showDragIndicator={showDragIndicator}
        dismissable={dismissable}
        onDismiss={handleDismiss}
      >
        {body}
      </TallSheet>
    ) : null
  }

  return (
    <NativeBottomSheet
      ref={sheetRef}
      index={open ? 0 : -1}
      snapPoints={snapPoints}
      enablePanDownToClose={dismissable}
      handleComponent={showDragIndicator ? undefined : null}
      backgroundStyle={{ backgroundColor: theme.colors.surface }}
      onDismiss={handleDismiss}
    >
      {body}
    </NativeBottomSheet>
  )
}
