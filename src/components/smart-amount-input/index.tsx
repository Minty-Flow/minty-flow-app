import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import { Keyboard, type TextInputInstance } from "react-native"

import { useScrollIntoView } from "~/hooks/use-scroll-into-view"
import { currencyRegistryService } from "~/services/currency-registry"
import type { TransactionType } from "~/types/transactions"
import {
  getMinorUnitDigits,
  minorUnitsToDecimalString,
  normalizeMajorUnitInput,
  parseMajorUnits,
} from "~/utils/money"
import { formatEditableNumber } from "~/utils/number-format"
import {
  exceedsFractionDigits,
  type MathErrorCode,
  parseScaledMathExpression,
  sanitizeAmountInput,
} from "~/utils/parse-math-expression"

import { Text } from "../ui/text"
import { View } from "../ui/view"
import { AmountInputRow } from "./amount-input-row"
import { AmountLabelRow } from "./amount-label-row"
import { AmountLivePreview } from "./amount-preview-chip"
import { formatAmountPreview, formatAmountText } from "./format-amount"
import { MathToolbar } from "./math-toolbar"
import {
  hasMathOperation,
  isOperator,
  maxAmountInputLength,
} from "./math-utils"
import { smartInputStyles } from "./styles"

interface SmartAmountInputProps {
  valueMinor: number
  onChangeMinor: (valueMinor: number) => void
  currencyCode: string
  /** Error message to show below input (e.g. form validation) */
  error?: string
  /** Label above input (e.g. "AMOUNT") */
  label?: string
  /** Placeholder when empty */
  placeholder?: string
  /** Transaction type (affects currency color) */
  type?: TransactionType
  /**
   * Reports whether the typed expression is currently unusable (e.g. "5/0"),
   * so the form can refuse to save instead of keeping the last good amount.
   */
  onInvalidChange?: (invalid: boolean) => void
}
/**
 * Parse what is typed, forgiving a dangling "." or operator: "12." is 12 and a
 * lone "-" is nothing, instead of OK silently doing nothing.
 */
function parseSettled(text: string, currencyCode: string): number {
  const settled = text.replace(/[.+\-*/]+$/, "")
  return settled === "" ? 0 : parseMajorUnits(settled, currencyCode)
}

/** `parseSettled`, or null while the text cannot become an amount yet. */
function tryParseSettled(text: string, currencyCode: string): number | null {
  try {
    return parseSettled(text, currencyCode)
  } catch {
    return null
  }
}

/** The minor units of a sanitized entry, or null while it is incomplete. */
function tryParseEntry(text: string, currencyCode: string): number | null {
  try {
    return text ? parseMajorUnits(text, currencyCode) : 0
  } catch {
    return null
  }
}

/** null for a missing or unknown currency, which has no known precision. */
function tryGetMinorUnitDigits(currencyCode: string): number | null {
  try {
    return getMinorUnitDigits(currencyCode)
  } catch {
    return null
  }
}

export const SmartAmountInput = ({
  valueMinor,
  onChangeMinor,
  currencyCode,
  error,
  label,
  placeholder = "0",
  type,
  onInvalidChange,
}: SmartAmountInputProps) => {
  const { wrapperRef, scrollIntoView } = useScrollIntoView()
  const [isEditing, setIsEditing] = useState(false)
  const [inputValue, setInputValue] = useState("")
  const [showMathToolbar, setShowMathToolbar] = useState(false)
  const inputRef = useRef<TextInputInstance>(null)
  const { t } = useTranslation()
  // Budget/goal/loan create screens render this before a currency is
  // chosen. getMinorUnitDigits throws on an unknown/empty code — that
  // throw is load-bearing elsewhere (backup/import validation), so it
  // can't be softened at the source; guard it here instead and fall back
  // to the common 2-decimal default until a real currency is selected.
  const minorUnitDigits = tryGetMinorUnitDigits(currencyCode)
  const hasCurrency = minorUnitDigits !== null
  const maximumFractionDigits = minorUnitDigits ?? 2
  // An amount cannot become minor units without a currency, so typing is
  // refused until one is chosen and this message says why.
  const [currencyHintShown, setCurrencyHintShown] = useState(false)
  // Set when a keystroke would pass the safe-integer cap and was refused.
  const [tooLarge, setTooLarge] = useState(false)
  const requireCurrency = () => {
    if (!hasCurrency) setCurrencyHintShown(true)
    return hasCurrency
  }
  const resolvedLabel =
    label ?? t("components.transactionForm.fields.amountLabel")
  const currencySymbol =
    currencyRegistryService.getCurrencySymbol(currencyCode) ?? currencyCode
  const displayValue = isEditing
    ? inputValue
    : formatAmountText(valueMinor, currencyCode)
  const previewResult = (() => {
    if (!hasMathOperation(displayValue)) return null
    const normalized = normalizeMajorUnitInput(displayValue)
    return normalized === null
      ? { error: "invalidExpression" }
      : parseScaledMathExpression(normalized, maximumFractionDigits)
  })()
  const isInMathOperation = hasMathOperation(displayValue)
  const previewMinor =
    previewResult && "value" in previewResult ? previewResult.value : null
  const previewErrorCode =
    previewResult && "error" in previewResult
      ? (previewResult.error as MathErrorCode)
      : null
  const previewErrorKeys = {
    invalidExpression:
      "components.transactionForm.amountInput.errors.invalidExpression",
    divisionByZero:
      "components.transactionForm.amountInput.errors.divisionByZero",
    invalidResult:
      "components.transactionForm.amountInput.errors.invalidResult",
  } as const satisfies Record<MathErrorCode, string>
  const previewError = previewErrorCode
    ? t(previewErrorKeys[previewErrorCode])
    : null
  // Keep the form on the live result, so Save never reads a stale amount while
  // an expression is still open (the same as pressing "=" then OK).
  const liveMinor = (() => {
    if (!isEditing || previewError) return null
    if (previewMinor !== null) return previewMinor
    return tryParseSettled(displayValue, currencyCode)
  })()
  // biome-ignore lint/correctness/useExhaustiveDependencies: sync only when the live result changes
  useEffect(() => {
    if (liveMinor !== null && liveMinor !== valueMinor) onChangeMinor(liveMinor)
  }, [liveMinor])
  const isInvalid = previewError !== null
  // biome-ignore lint/correctness/useExhaustiveDependencies: report only when validity changes
  useEffect(() => {
    onInvalidChange?.(isInvalid)
    return () => onInvalidChange?.(false)
  }, [isInvalid])
  const handleFocus = () => {
    if (!requireCurrency()) return
    if (!isEditing) {
      setIsEditing(true)
      setInputValue(
        valueMinor === 0
          ? ""
          : minorUnitsToDecimalString(valueMinor, currencyCode),
      )
    }
  }
  const handleTextChange = (text: string) => {
    if (!requireCurrency()) return
    const normalized = normalizeMajorUnitInput(text)
    if (normalized === null) return
    const sanitized = sanitizeAmountInput(normalized)
    if (exceedsFractionDigits(sanitized, maximumFractionDigits)) return
    if (sanitized.length > maxAmountInputLength(maximumFractionDigits)) {
      setTooLarge(true)
      return
    }
    setTooLarge(false)
    setIsEditing(true)
    setInputValue(sanitized)
    // An incomplete value stays in the field until it becomes valid.
    if (!showMathToolbar) {
      const parsed = tryParseEntry(sanitized, currencyCode)
      if (parsed !== null) onChangeMinor(parsed)
    }
  }
  const handleOperatorPress = (op: string) => {
    if (!requireCurrency()) return
    setIsEditing(true)
    const currentValue = isEditing
      ? inputValue
      : valueMinor === 0
        ? ""
        : minorUnitsToDecimalString(valueMinor, currencyCode)
    if (currentValue.length === 0) {
      setInputValue(op === "-" ? "-" : "")
      return
    }
    const last = currentValue.slice(-1)
    setInputValue(
      isOperator(last) ? currentValue.slice(0, -1) + op : currentValue + op,
    )
  }
  const commitValue = (): boolean => {
    if (!requireCurrency()) return false
    if (previewError) return false
    const finalValue =
      previewMinor ??
      (displayValue ? tryParseSettled(displayValue, currencyCode) : 0)
    if (finalValue === null) return false
    onChangeMinor(finalValue)
    setIsEditing(false)
    setInputValue("")
    return true
  }
  const handleSubmit = () => {
    if (!commitValue()) return
    if (!isInMathOperation) {
      setShowMathToolbar(false)
    }
    Keyboard.dismiss()
  }
  const handleBackspace = () => {
    if (!requireCurrency()) return
    setTooLarge(false)
    setIsEditing(true)
    const currentValue = isEditing
      ? inputValue
      : valueMinor === 0
        ? ""
        : minorUnitsToDecimalString(valueMinor, currencyCode)
    const newValue = currentValue.slice(0, -1)
    setInputValue(newValue)
    if (!showMathToolbar) {
      const parsed = tryParseEntry(newValue, currencyCode)
      if (parsed !== null) onChangeMinor(parsed)
    }
  }
  const handleClear = () => {
    setTooLarge(false)
    setIsEditing(true)
    setInputValue("")
    if (!showMathToolbar) {
      onChangeMinor(0)
    }
  }
  const handleBlur = () => {
    if (!isEditing) return
    if (previewError) {
      // Keep the incomplete value; the field will re-enter editing on focus.
      return
    }
    const finalValue =
      previewMinor ??
      (displayValue ? tryParseSettled(displayValue, currencyCode) : 0)
    if (finalValue === null) return
    onChangeMinor(finalValue)
    setIsEditing(false)
    setInputValue("")
  }
  const handleToggleMathToolbar = () => {
    if (showMathToolbar) {
      if (!commitValue()) return
      setInputValue("")
      setShowMathToolbar(false)
      return
    }
    setShowMathToolbar(true)
    scrollIntoView()
  }
  const shownError =
    !hasCurrency && currencyHintShown
      ? t("validation.required.currency")
      : tooLarge
        ? t("components.transactionForm.amountInput.errors.tooLarge")
        : error
  const displayPreview =
    previewMinor !== null
      ? formatAmountPreview(previewMinor, currencyCode)
      : null
  const formattedExpression = (() => {
    if (!isEditing || displayValue.trim() === "") return null
    return displayValue
      .replace(/\d+(?:\.\d*)?/g, formatEditableNumber)
      .replaceAll("*", " × ")
      .replaceAll("/", " ÷ ")
      .replaceAll("+", " + ")
      .replaceAll("-", " − ")
      .replace(/\s+/g, " ")
      .trim()
  })()
  return (
    <View ref={wrapperRef} style={smartInputStyles.container}>
      <AmountLabelRow
        label={resolvedLabel}
        showMathToolbar={showMathToolbar}
        onToggle={handleToggleMathToolbar}
      />
      <AmountInputRow
        currencySymbol={currencySymbol}
        type={type}
        displayValue={displayValue}
        placeholder={placeholder}
        inputRef={inputRef}
        maxLength={maxAmountInputLength(maximumFractionDigits)}
        onChangeText={handleTextChange}
        onSubmitEditing={handleSubmit}
        onFocus={handleFocus}
        onBlur={handleBlur}
      />
      {showMathToolbar ? (
        <MathToolbar
          isInMathOperation={isInMathOperation}
          previewError={previewError}
          onOperatorPress={handleOperatorPress}
          onBackspace={handleBackspace}
          onClear={handleClear}
          onSubmit={handleSubmit}
        />
      ) : null}
      <AmountLivePreview
        expression={formattedExpression}
        result={isInMathOperation ? displayPreview : null}
        error={previewError}
        onPress={handleSubmit}
      />
      {shownError ? (
        <Text style={smartInputStyles.fieldError}>{shownError}</Text>
      ) : null}
    </View>
  )
}
