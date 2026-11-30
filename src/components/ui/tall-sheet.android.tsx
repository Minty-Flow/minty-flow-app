import {
  Box,
  Host,
  ModalBottomSheet,
  type ModalBottomSheetRef,
  RNHostView,
} from "@expo/ui/jetpack-compose"
import { height as heightModifier } from "@expo/ui/jetpack-compose/modifiers"
import {
  type Context,
  type ReactNode,
  type Ref,
  useImperativeHandle,
  useRef,
} from "react"
import {
  ScrollView,
  useWindowDimensions,
  View,
  VirtualizedList,
} from "react-native"

export interface TallSheetProps {
  ref?: Ref<{ close: () => void }>
  /** Preferred height; Android shrinks it when the keyboard leaves less. */
  height: number
  backgroundColor: string
  showDragIndicator: boolean
  dismissable: boolean
  onDismiss: () => void
  children: ReactNode
}

// React Native does not type these, and either may be missing.
const { contextType: ListContext } = VirtualizedList as unknown as {
  contextType?: Context<null>
}
const { Context: ScrollContext } = ScrollView as unknown as {
  Context?: Context<null>
}

/**
 * A list in the sheet must not count as nested in a list on the screen behind
 * it, or it renders without scrolling. `@expo/ui` does this in its own sheet.
 */
function ResetListNesting({ children }: { children: ReactNode }) {
  let node = children
  if (ScrollContext) {
    node = <ScrollContext.Provider value={null}>{node}</ScrollContext.Provider>
  }
  if (ListContext) {
    node = <ListContext.Provider value={null}>{node}</ListContext.Provider>
  }
  return node
}

/**
 * A sheet of a set height that stays on screen with the keyboard open. The
 * community sheet sizes its content exactly, so Android can only push the whole
 * sheet up, past the top of the screen. Mount it only while open.
 */
export function TallSheet({
  ref,
  height,
  backgroundColor,
  showDragIndicator,
  dismissable,
  onDismiss,
  children,
}: TallSheetProps) {
  const { width } = useWindowDimensions()
  const sheetRef = useRef<ModalBottomSheetRef>(null)
  // A swipe during `close()` reports the same dismissal twice.
  const dismissed = useRef(false)
  const dismiss = () => {
    if (dismissed.current) return
    dismissed.current = true
    onDismiss()
  }
  useImperativeHandle(ref, () => ({
    close: () => {
      sheetRef.current?.hide().then(dismiss)
    },
  }))

  return (
    <Host style={{ position: "absolute", width }} pointerEvents="none">
      <ModalBottomSheet
        ref={sheetRef}
        onDismissRequest={dismiss}
        skipPartiallyExpanded
        showDragHandle={showDragIndicator}
        sheetGesturesEnabled={dismissable}
        containerColor={backgroundColor}
        properties={{
          shouldDismissOnBackPress: dismissable,
          shouldDismissOnClickOutside: dismissable,
        }}
      >
        {/* On a box: `RNHostView` ignores its own `modifiers`. */}
        <Box modifiers={[heightModifier(Math.round(height))]}>
          <RNHostView>
            {/* Fills the height Android settled on, whatever the content's. */}
            <View style={{ flexGrow: 1, height: 0 }}>
              <ResetListNesting>{children}</ResetListNesting>
            </View>
          </RNHostView>
        </Box>
      </ModalBottomSheet>
    </Host>
  )
}
