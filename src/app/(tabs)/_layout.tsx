import { useFocusEffect, useRouter } from "expo-router"
import {
  type ComponentProps,
  Fragment,
  startTransition,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react"
import { useTranslation } from "react-i18next"
import { Alert, BackHandler, View as RNView } from "react-native"
import PagerView, {
  type PagerViewOnPageSelectedEvent,
  type PageScrollStateChangedNativeEvent,
} from "react-native-pager-view"
import Animated, {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from "react-native-reanimated"
import { StyleSheet, useUnistyles } from "react-native-unistyles"

import { IconSvg, type IconSvgName } from "~/components/icons"
import { Button } from "~/components/ui/button"
import { Pressable } from "~/components/ui/pressable"
import { useTooltipTrigger } from "~/components/ui/tooltip"
import { View } from "~/components/ui/view"
import { FAB_BUTTON_STYLE } from "~/constants/fab-button"
import { ActiveTabContext, TabIndexContext } from "~/hooks/use-tab-visibility"
import { DirectionEnum } from "~/i18n/language.constants"
import { useButtonPlacementStore } from "~/stores/button-placement.store"
import {
  hideDevelopmentNoticeForSession,
  isDevelopmentNoticeHiddenForSession,
  useDevelopmentNoticeStore,
} from "~/stores/development-notice.store"
import { useLanguageStore } from "~/stores/language.store"
import { NewEnum } from "~/types/new"
import { TransactionTypeEnum } from "~/types/transactions"
import { createTabHighlight } from "~/utils/tab-highlight"

import AccountsScreen from "../accounts"
import SettingsScreen from "../settings"
import StatsScreen from "../stats"
import HomeScreen from "."

const AnimatedPressable = createAnimatedComponent(Pressable)
type FABOption = {
  icon: IconSvgName
  color: string
  iconColor: string
  label: string
  onPress: () => void
}
// The screens are built once, so mounting one tab re-renders none of the others.
const TABS = [
  {
    key: "home",
    icon: "circle-outline",
    label: "navigation.tabs.home",
    screen: <HomeScreen />,
  },
  {
    key: "stats",
    icon: "graph-outline",
    label: "navigation.tabs.statistics",
    screen: <StatsScreen />,
  },
  {
    key: "accounts",
    icon: "wallet-outline",
    label: "navigation.tabs.accounts",
    screen: <AccountsScreen />,
  },
  {
    key: "settings",
    icon: "settings-outline",
    label: "navigation.tabs.settings",
    screen: <SettingsScreen />,
  },
] as const

const CENTER_SPACER_INDEX = 2
const TAB_BAR_BOTTOM = 8
const TAB_BAR_HEIGHT = 54
const FAB_OPTIONS_BOTTOM = TAB_BAR_BOTTOM + TAB_BAR_HEIGHT / 2
const CENTER_FAB_BOTTOM = TAB_BAR_BOTTOM + 5
const FAB_OPTION_POSITIONS = [
  { left: 2, top: -78 },
  { left: 82, top: -38 },
  { left: -78, top: -38 },
]
const OPEN_SPRING = { stiffness: 260, damping: 18, mass: 0.7 }
const CLOSE_TIMING = {
  duration: 140,
  easing: Easing.in(Easing.quad),
}
const STAGGER_MS = 35
const AnimatedFABOption = ({
  option,
  index,
  isExpanded,
}: {
  option: FABOption
  index: number
  isExpanded: boolean
}) => {
  const progress = useSharedValue(0)
  const pos = FAB_OPTION_POSITIONS[index]
  const tooltipProps = useTooltipTrigger({ text: option.label })
  const isRTL = useLanguageStore((s) => s.isRTL)
  // `left` mirrors in RTL but translateX does not, so flip the fly-in too.
  const dir = isRTL ? -1 : 1
  useEffect(() => {
    if (isExpanded) {
      progress.value = withDelay(index * STAGGER_MS, withSpring(1, OPEN_SPRING))
    } else {
      progress.value = withTiming(0, CLOSE_TIMING)
    }
  }, [isExpanded, index, progress])
  const animatedStyle = useAnimatedStyle(() => {
    const p = progress.value
    return {
      opacity: p,
      // Only tappable once the option has visibly moved out from behind the
      // center "+" — otherwise a fast second tap right after expanding lands on
      // an invisible option stacked under the "+" and opens a transaction.
      pointerEvents: p > 0.6 ? "auto" : "none",
      transform: [
        { translateX: dir * pos.left * (p - 1) },
        { translateY: pos.top * (p - 1) },
        { scale: p },
      ],
    }
  })
  return (
    <AnimatedPressable
      {...tooltipProps}
      onPress={option.onPress}
      style={[
        styles.fabOptionWrapper,
        pos,
        styles.fabOption,
        { backgroundColor: option.color },
        animatedStyle,
      ]}
    >
      <IconSvg name={option.icon} size={24} color={option.iconColor} />
    </AnimatedPressable>
  )
}
type TabTooltipButtonProps = ComponentProps<typeof Button> & {
  tooltipText: string
}
const TabTooltipButton = ({
  tooltipText,
  children,
  ...props
}: TabTooltipButtonProps) => {
  const tooltipProps = useTooltipTrigger({ text: tooltipText })
  return (
    <Button {...tooltipProps} {...props}>
      {children}
    </Button>
  )
}
function useFabAnimation(isExpanded: boolean) {
  const rotation = useSharedValue(0)
  const overlayOpacity = useSharedValue(0)
  useEffect(() => {
    rotation.value = withSpring(isExpanded ? 45 : 0, {
      stiffness: 600,
      damping: 20,
      mass: 0.5,
    })
    overlayOpacity.value = withTiming(isExpanded ? 0.8 : 0, {
      duration: 150,
      easing: Easing.inOut(Easing.quad),
    })
  }, [isExpanded, overlayOpacity, rotation])
  const rotateStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }))
  const overlayStyle = useAnimatedStyle(() => ({
    opacity: overlayOpacity.value,
  }))
  return { rotateStyle, overlayStyle }
}
/**
 * Pager state. A tab mounts the first time it is needed (a swipe towards it or a
 * tab press) and stays mounted, so unvisited tabs run no queries.
 */
function useTabPager() {
  const ref = useRef<PagerView>(null)
  const [activePage, setActivePage] = useState(0)
  // The bar highlights a pressed tab at once, before the pager gets there.
  const [highlightedPage, setHighlightedPage] = useState(0)
  const [highlight] = useState(createTabHighlight)
  const [mountedTabs, setMountedTabs] = useState<ReadonlySet<number>>(
    () => new Set([0]),
  )
  /** A tab press waiting for its screen to mount before the pager moves. */
  const pendingPage = useRef<number | null>(null)

  const mountTabs = useCallback((...pages: number[]) => {
    setMountedTabs((mounted) => {
      const missing = pages.filter(
        (page) => page >= 0 && page < TABS.length && !mounted.has(page),
      )
      return missing.length ? new Set([...mounted, ...missing]) : mounted
    })
  }, [])

  const setPage = useCallback(
    (page: number) => {
      highlight.press(page)
      setHighlightedPage(page)
      if (mountedTabs.has(page)) {
        pendingPage.current = null
        ref.current?.setPage(page)
      } else {
        pendingPage.current = page
        // Built after the highlight renders, so a first visit does not delay it.
        startTransition(() => mountTabs(page))
      }
    },
    [mountedTabs, mountTabs, highlight],
  )

  useEffect(() => {
    const page = pendingPage.current
    if (page === null || !mountedTabs.has(page)) return
    pendingPage.current = null
    ref.current?.setPage(page)
  }, [mountedTabs])

  return {
    ref,
    activePage,
    highlightedPage,
    mountedTabs,
    setPage,
    onPageSelected: (e: PagerViewOnPageSelectedEvent) => {
      const page = e.nativeEvent.position
      mountTabs(page)
      setActivePage(page)
      const shown = highlight.report(page)
      if (shown !== null) setHighlightedPage(shown)
    },
    onPageScrollStateChanged: (e: PageScrollStateChangedNativeEvent) => {
      if (e.nativeEvent.pageScrollState === "dragging") {
        highlight.drag()
        mountTabs(activePage - 1, activePage + 1)
      }
    },
  }
}

const TabLayout = () => {
  const { theme } = useUnistyles()
  const { t } = useTranslation()
  const {
    ref,
    activePage,
    highlightedPage,
    mountedTabs,
    setPage,
    onPageSelected,
    onPageScrollStateChanged,
  } = useTabPager()
  const [fabExpanded, setFabExpanded] = useState(false)
  const { rotateStyle, overlayStyle } = useFabAnimation(fabExpanded)
  const router = useRouter()
  const buttonOrder = useButtonPlacementStore((s) => s.order)
  const developmentNoticeDismissed = useDevelopmentNoticeStore(
    (s) => s.dismissed,
  )
  const dismissDevelopmentNotice = useDevelopmentNoticeStore((s) => s.dismiss)
  const isRTL = useLanguageStore((s) => s.isRTL)
  const isActiveTab = (index: number) =>
    highlightedPage === index ? { opacity: 1 } : { opacity: 0.5 }
  const toggleFab = () => {
    setFabExpanded((prev) => !prev)
  }
  // Android Back: close the FAB fan first, then step to Home, and only then
  // leave the app. Only while this screen is focused, so a pushed screen keeps
  // its own back behaviour.
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener("hardwareBackPress", () => {
        if (fabExpanded) {
          setFabExpanded(false)
          return true
        }
        // The highlighted tab: a pressed tab counts before the pager gets there.
        if (highlightedPage !== 0) {
          setPage(0)
          return true
        }
        return false
      })
      return () => sub.remove()
    }, [fabExpanded, highlightedPage, setPage]),
  )
  const fabOptionsByType: Record<string, FABOption> = {
    income: {
      icon: "chevrons-down-outline",
      color: theme.colors.semantic.income,
      iconColor: theme.colors.onError,
      label: t("navigation.fab.income"),
      onPress: () => {
        router.push(
          `/transaction/${NewEnum.NEW}?type=${TransactionTypeEnum.INCOME}`,
        )
        toggleFab()
      },
    },
    expense: {
      icon: "chevrons-up-outline",
      color: theme.colors.semantic.expense,
      iconColor: theme.colors.onError,
      label: t("navigation.fab.expense"),
      onPress: () => {
        router.push(
          `/transaction/${NewEnum.NEW}?type=${TransactionTypeEnum.EXPENSE}`,
        )
        toggleFab()
      },
    },
    transfer: {
      icon: "arrows-right-left-outline",
      color: theme.colors.secondary,
      iconColor: theme.colors.onSecondary,
      label: t("navigation.fab.transfer"),
      onPress: () => {
        router.push(
          `/transaction/${NewEnum.NEW}?type=${TransactionTypeEnum.TRANSFER}`,
        )
        toggleFab()
      },
    },
  }
  const fabOptions: FABOption[] = buttonOrder.map(
    (type) => fabOptionsByType[type],
  )
  useEffect(() => {
    if (developmentNoticeDismissed || isDevelopmentNoticeHiddenForSession()) {
      return
    }
    // Once per session: this layout remounts after a restore/navigation, which
    // would otherwise show the notice again (the root upgrade gate does the same).
    hideDevelopmentNoticeForSession()
    Alert.alert(
      t("common.developmentNotice.title"),
      t("common.developmentNotice.message"),
      [
        {
          text: t("common.developmentNotice.dontShowAgain"),
          onPress: dismissDevelopmentNotice,
        },
        { text: t("common.actions.ok") },
      ],
    )
  }, [developmentNoticeDismissed, dismissDevelopmentNotice, t])

  return (
    <View style={styles.container}>
      {/* PAGER */}
      <ActiveTabContext.Provider value={activePage}>
        <PagerView
          collapsable={false}
          ref={ref}
          style={styles.pager}
          initialPage={0}
          layoutDirection={isRTL ? DirectionEnum.RTL : DirectionEnum.LTR}
          onPageSelected={onPageSelected}
          onPageScrollStateChanged={onPageScrollStateChanged}
        >
          {TABS.map((tab, i) =>
            mountedTabs.has(i) ? (
              <TabIndexContext.Provider key={tab.key} value={i}>
                {tab.screen}
              </TabIndexContext.Provider>
            ) : (
              <RNView key={tab.key} collapsable={false} />
            ),
          )}
        </PagerView>
      </ActiveTabContext.Provider>

      <RNView
        collapsable={false}
        pointerEvents="box-none"
        style={styles.floatingLayer}
      >
        {/* TAB CONTROLS */}
        <View style={styles.tabBarContainer} pointerEvents="box-none">
          <View
            style={[styles.tabBar, { backgroundColor: theme.colors.secondary }]}
          >
            {TABS.map((tab, i) => (
              <Fragment key={tab.key}>
                {i === CENTER_SPACER_INDEX && <View style={styles.tabSpacer} />}
                <TabTooltipButton
                  tooltipText={t(tab.label)}
                  variant="link"
                  size="icon"
                  onPress={() => setPage(i)}
                  style={styles.tabButton}
                >
                  <IconSvg name={tab.icon} style={isActiveTab(i)} />
                </TabTooltipButton>
              </Fragment>
            ))}
          </View>
        </View>

        {/* OVERLAY — sits between tab controls and FAB, press to close */}
        <AnimatedPressable
          native
          disableRipple
          onPress={toggleFab}
          pointerEvents={fabExpanded ? "auto" : "none"}
          style={[
            styles.overlay,
            { backgroundColor: theme.colors.surface },
            overlayStyle,
          ]}
        />

        {/* FAB LAYER */}
        <View style={styles.tabBarContainer} pointerEvents="box-none">
          <View
            pointerEvents={fabExpanded ? "box-none" : "none"}
            style={[styles.fabOptionsContainer, { bottom: FAB_OPTIONS_BOTTOM }]}
          >
            {fabOptions.map((option, index) => (
              <AnimatedFABOption
                key={option.label}
                option={option}
                index={index}
                isExpanded={fabExpanded}
              />
            ))}
          </View>

          <Animated.View
            pointerEvents="box-none"
            style={[
              styles.centerFabWrapper,
              { bottom: CENTER_FAB_BOTTOM },
              rotateStyle,
            ]}
          >
            <TabTooltipButton
              tooltipText={t("navigation.tabs.addTransaction")}
              size="icon"
              onPress={toggleFab}
              hitSlop={{ top: 16, left: 16, right: 16, bottom: 8 }}
              style={[
                styles.centerButton,
                { backgroundColor: theme.colors.primary },
              ]}
            >
              <IconSvg
                name="plus-outline"
                size={28}
                color={theme.colors.onPrimary}
              />
            </TabTooltipButton>
          </Animated.View>
        </View>
      </RNView>
    </View>
  )
}
export default TabLayout
const styles = StyleSheet.create((t) => ({
  container: {
    flex: 1,
  },
  pager: {
    flex: 1,
  },
  floatingLayer: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  overlay: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  tabBarContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    backgroundColor: "transparent",
    pointerEvents: "box-none",
  },
  fabOptionsContainer: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "box-none",
    width: 60,
    height: 60,
  },
  fabOptionWrapper: {
    position: "absolute",
    pointerEvents: "box-none",
  },
  fabOption: {
    ...FAB_BUTTON_STYLE,
    shadowColor: t.colors.shadow,
    pointerEvents: "auto",
  },
  tabBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    height: 54,
    width: "90%",
    borderRadius: t.radius,
    marginBottom: 8,
    pointerEvents: "auto",
    overflow: "visible",
  },
  tabButton: {
    alignItems: "center",
    justifyContent: "center",
  },
  tabSpacer: {
    width: 44,
  },
  centerButton: {
    borderRadius: t.radius,
    alignItems: "center",
    justifyContent: "center",
    width: 44,
    height: 44,
    flexShrink: 0,
  },
  centerFabWrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
}))
