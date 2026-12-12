import i18n, { type TranslationKey } from "~/i18n/config"
import type { AccountType } from "~/types/accounts"
import { AccountTypeEnum } from "~/types/accounts"

type AccountPreset = {
  name: TranslationKey
  icon: string
  type: AccountType
}

/** Identifies an account preset in the onboarding selection and its rows. */
export const accountPresetKey = (item: { icon: string | null; type: string }) =>
  `${item.icon}:${item.type}`

export const AccountPresets: AccountPreset[] = [
  {
    name: "onboarding.accounts.presets.main",
    icon: "credit-card",
    type: AccountTypeEnum.CHECKING,
  },
  {
    name: "onboarding.accounts.presets.cash",
    icon: "cash-banknote-outline",
    type: AccountTypeEnum.CHECKING,
  },
  {
    name: "onboarding.accounts.presets.savings",
    icon: "pig",
    type: AccountTypeEnum.SAVINGS,
  },
]

/** Presets by their key, to look up the preset an account pick names. */
export const accountPresetsByKey = new Map(
  AccountPresets.map((preset) => [accountPresetKey(preset), preset]),
)

/**
 * Whether a custom account is this preset: same icon, type and name. The
 * balance is left out, since a preset starts at zero and a real account may
 * already hold money. Names are compared trimmed and case-insensitively, as
 * users type them.
 */
export function isSameAccountAsPreset(
  preset: AccountPreset,
  account: { name: string; icon?: string | null; type: string },
) {
  return (
    account.icon === preset.icon &&
    account.type === preset.type &&
    account.name.trim().toLowerCase() ===
      i18n.t(preset.name).trim().toLowerCase()
  )
}
