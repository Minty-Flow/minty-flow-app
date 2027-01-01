import { useState } from "react"
import { useTranslation } from "react-i18next"
import { ScrollView } from "react-native"

import { DateFormatSheet } from "~/components/calendar-format/date-format-sheet"
import {
  SettingsOptionRow,
  SettingsRow,
  SettingsSection,
  settingsStyles,
} from "~/components/settings/settings-list"
import { ChevronIcon } from "~/components/ui/chevron-icon"
import { useDeviceWeekStartsOn } from "~/hooks/use-week-starts-on"
import type { TranslationKey } from "~/i18n/config"
import {
  type ClockFormatPreference,
  useCalendarFormatStore,
} from "~/stores/calendar-format.store"
import {
  useWeekStartStore,
  type WeekStartPreference,
} from "~/stores/week-start.store"
import { getWeekDayKey } from "~/utils/get-week-start-on"
import {
  formatClockPreview,
  formatDatePreview,
  resolveClockFormat,
} from "~/utils/time-utils"

const WEEK_DAY_OPTIONS: WeekStartPreference[] = [
  "auto",
  "saturday",
  "sunday",
  "monday",
]

export default function CalendarFormattingScreen() {
  const { t } = useTranslation()

  const clockFormat = useCalendarFormatStore((s) => s.clockFormat)
  const setClockFormat = useCalendarFormatStore((s) => s.setClockFormat)
  const dateStyle = useCalendarFormatStore((s) => s.dateStyle)
  const dateOrder = useCalendarFormatStore((s) => s.dateOrder)
  const [dateSheetVisible, setDateSheetVisible] = useState(false)
  const weekStart = useWeekStartStore((s) => s.weekStart)
  const setWeekStart = useWeekStartStore((s) => s.setWeekStart)
  const deviceWeekStartsOn = useDeviceWeekStartsOn()
  const now = new Date()
  // "auto" highlights the format the device resolves to; "Default" for the first
  // day always names the device day, whatever is currently selected.
  const activeClock = resolveClockFormat(clockFormat)
  const deviceWeekDay = getWeekDayKey(deviceWeekStartsOn)
  const calendarKey = (suffix: string) =>
    `screens.settings.preferences.calendarFormat.${suffix}` as TranslationKey

  return (
    <ScrollView
      style={settingsStyles.screen}
      contentContainerStyle={settingsStyles.content}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
    >
      <SettingsSection title={t(calendarKey("clock.label"))}>
        {(["auto", "12h", "24h"] as const).map((format) => (
          <SettingsOptionRow
            key={format}
            label={t(calendarKey(`clock.${format}`))}
            description={formatClockPreview(
              now,
              format === "auto" ? activeClock : format,
            )}
            selected={clockFormat === format}
            onPress={() => setClockFormat(format as ClockFormatPreference)}
          />
        ))}
      </SettingsSection>

      <SettingsSection title={t(calendarKey("date.label"))}>
        <SettingsRow
          label={t(calendarKey("date.label"))}
          description={formatDatePreview(now, dateStyle, dateOrder)}
          onPress={() => setDateSheetVisible(true)}
          trailing={<ChevronIcon direction="trailing" size={20} />}
        />
      </SettingsSection>

      <SettingsSection title={t(calendarKey("firstDay.label"))}>
        {WEEK_DAY_OPTIONS.map((option) => (
          <SettingsOptionRow
            key={option}
            label={
              option === "auto"
                ? t(calendarKey("firstDay.default"))
                : t(
                    `screens.settings.preferences.weekStart.${option}` as TranslationKey,
                  )
            }
            description={
              option === "auto"
                ? t(
                    `screens.settings.preferences.weekStart.${deviceWeekDay}` as TranslationKey,
                  )
                : undefined
            }
            selected={weekStart === option}
            onPress={() => setWeekStart(option)}
          />
        ))}
      </SettingsSection>

      <DateFormatSheet
        visible={dateSheetVisible}
        onClose={() => setDateSheetVisible(false)}
      />
    </ScrollView>
  )
}
