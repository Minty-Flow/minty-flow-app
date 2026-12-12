import { File, Paths } from "expo-file-system"
import { Image } from "expo-image"
import * as ImagePicker from "expo-image-picker"
import { Stack, useLocalSearchParams, useRouter } from "expo-router"
import { useMemo, useState, useTransition } from "react"
import { useTranslation } from "react-i18next"
import { ScrollView } from "react-native"
import { StyleSheet } from "react-native-unistyles"
import { useShallow } from "zustand/react/shallow"

import { ConfirmSheet } from "~/components/confirm-sheet"
import { FooterBar } from "~/components/footer-bar"
import { footerBarStyles } from "~/components/footer-bar.styles"
import { IconSvg } from "~/components/icons"
import { KeyboardStickyFooter } from "~/components/keyboard-sticky-footer"
import { Button } from "~/components/ui/button"
import { Input } from "~/components/ui/input"
import { Pressable } from "~/components/ui/pressable"
import { Text } from "~/components/ui/text"
import { View } from "~/components/ui/view"
import { commitOnboardingSelections } from "~/database/services/onboarding-service"
import { useNavigationGuard } from "~/hooks/use-navigation-guard"
import { useOnboardingResume } from "~/hooks/use-onboarding-resume"
import { useMoneyFormattingStore } from "~/stores/money-formatting.store"
import { useOnboardingStore } from "~/stores/onboarding.store"
import { useProfileStore } from "~/stores/profile.store"
import { logger } from "~/utils/logger"
import { deleteProfileImage, resolveProfileImage } from "~/utils/profile-image"
import { getInitials } from "~/utils/string-utils"
import { Toast } from "~/utils/toast"

export default function EditProfileScreen() {
  const router = useRouter()
  const { t } = useTranslation()
  const { fromOnboarding } = useLocalSearchParams<{ fromOnboarding?: string }>()
  const isFromOnboarding = fromOnboarding === "true"
  useOnboardingResume(
    isFromOnboarding
      ? "/settings/edit-profile?fromOnboarding=true"
      : "/onboarding/start",
  )
  const setCompleted = useOnboardingStore((s) => s.setCompleted)
  const accountPicks = useOnboardingStore((s) => s.accountPicks)
  const categoryKeys = useOnboardingStore((s) => s.categoryKeys)
  const chosenCurrency = useOnboardingStore((s) => s.chosenCurrency)
  const preferredCurrency = useMoneyFormattingStore((s) => s.preferredCurrency)
  const [saving, startTransition] = useTransition()
  const { name, imageUri, setName, setImageUri } = useProfileStore(
    useShallow((s) => ({
      name: s.name,
      imageUri: s.imageUri,
      setName: s.setName,
      setImageUri: s.setImageUri,
    })),
  )

  const [localName, setLocalName] = useState(() => name)
  const [localImageUri, setLocalImageUri] = useState<string | null>(
    () => imageUri,
  )

  const [unsavedSheetVisible, setUnsavedSheetVisible] = useState(false)
  const isDirty = localName !== name || localImageUri !== imageUri
  const { allowNavigation } = useNavigationGuard({
    when: isDirty,
    onBlock: () => setUnsavedSheetVisible(true),
  })
  // Leaving without saving: drop the photo file that was copied in for it.
  const handleDiscard = () => {
    if (localImageUri && localImageUri !== imageUri) {
      deleteProfileImage(localImageUri)
    }
    allowNavigation()
    router.back()
  }

  const localImageSource = useMemo(
    () => resolveProfileImage(localImageUri),
    [localImageUri],
  )
  const displayName = localName || "?"
  const initials = getInitials(displayName)

  const handlePickImage = async () => {
    try {
      // 1. Request permission
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync()

      if (status !== "granted") {
        Toast.warn({
          title: t("profile.edit.permission.title"),
          description: t("profile.edit.permission.description"),
        })
        return
      }

      // 2. Pick image
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      })

      if (result.canceled || !result.assets?.[0]?.uri) return

      const pickedUri = result.assets[0].uri

      // 3. Create unique file name (prevents overwrite issues)
      const filename = `minty_profile_${Date.now()}.jpg`

      // 4. Create File instances
      const sourceFile = new File(pickedUri)
      const destinationFile = new File(Paths.document, filename)

      // 5. Copy to app storage (permanent)
      await sourceFile.copy(destinationFile)

      // 6. Point the local state at the new file. The previous persisted file
      // is only deleted in handleSave — deleting it here would leave the saved
      // avatar broken when the user backs out without saving (map §6.4).
      setLocalImageUri(filename)
    } catch (e) {
      logger.error("Failed to pick/save image:", { e })

      Toast.error({
        title: t("common.toast.error"),
        description: t("profile.edit.toast.failed"),
      })
    }
  }

  const handleRemoveImage = () => {
    // Backing out without saving must keep the persisted avatar intact, so the
    // file is deleted only in handleSave (map §6.4).
    setLocalImageUri(null)
  }

  const saveProfile = () => {
    // If the user picked a new image, delete the previously persisted file.
    if (localImageUri !== imageUri) deleteProfileImage(imageUri)
    setName(localName)
    setImageUri(localImageUri)
    allowNavigation()
  }

  const handleSave = () => {
    if (!isFromOnboarding) {
      saveProfile()
      router.back()
      return
    }
    startTransition(async () => {
      try {
        // Onboarding defers the preset writes to this last step.
        await commitOnboardingSelections(
          { accountPicks, categoryKeys },
          chosenCurrency ?? preferredCurrency,
        )
      } catch (error) {
        logger.error("Error committing onboarding selections", { error })
        Toast.error({
          title: t("common.toast.error"),
          description: t("onboarding.commitFailed"),
        })
        return
      }
      saveProfile()
      setCompleted()
      router.dismissAll()
      router.replace("/(tabs)")
    })
  }

  return (
    <View style={styles.container}>
      {isFromOnboarding && (
        <Stack.Screen options={{ title: t("onboarding.profile.title") }} />
      )}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
      >
        {/* Avatar Section */}
        <View style={styles.avatarSection}>
          <Pressable onPress={handlePickImage} style={styles.avatarContainer}>
            <View style={styles.avatar}>
              {localImageSource ? (
                <Image
                  source={{ uri: localImageSource }}
                  style={styles.avatarImage}
                  contentFit="cover"
                />
              ) : (
                <Text style={styles.avatarText}>{initials}</Text>
              )}
            </View>
            <View style={styles.cameraIconContainer}>
              <IconSvg name="camera-outline" size={20} />
            </View>
          </Pressable>
          {localImageUri && (
            <Pressable onPress={handleRemoveImage} style={styles.removeButton}>
              <Text style={styles.removeButtonText}>
                {t("profile.edit.removePhoto")}
              </Text>
            </Pressable>
          )}
        </View>

        {/* Name Input Section */}
        <View style={styles.inputSection}>
          <Text variant="small" style={styles.label}>
            {t("profile.edit.nameLabel")}
          </Text>
          <Input
            value={localName}
            onChangeText={setLocalName}
            placeholder={t("profile.edit.namePlaceholder")}
          />
        </View>
      </ScrollView>

      {/* Save Button */}
      <KeyboardStickyFooter>
        <FooterBar>
          <Button
            onPress={handleSave}
            disabled={saving}
            style={footerBarStyles.button}
          >
            <Text>
              {isFromOnboarding
                ? t("onboarding.actions.done")
                : t("common.actions.save")}
            </Text>
          </Button>
        </FooterBar>
      </KeyboardStickyFooter>
      <ConfirmSheet
        visible={unsavedSheetVisible}
        onRequestClose={() => setUnsavedSheetVisible(false)}
        onConfirm={handleDiscard}
        title={t("common.sheets.closeWithoutSaving")}
        description={t("common.sheets.unsavedDescription")}
        confirmLabel={t("common.actions.discard")}
        cancelLabel={t("common.actions.cancel")}
      />
    </View>
  )
}

const styles = StyleSheet.create((theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.surface,
  },
  content: {
    paddingTop: 40,
    paddingBottom: 20,
  },
  scrollView: {
    flex: 1,
  },
  avatarSection: {
    alignItems: "center",
    marginBottom: 32,
    paddingHorizontal: 20,
  },
  avatarContainer: {
    position: "relative",
    marginBottom: 16,
    padding: 10,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    borderRadius: theme.radius,
  },
  avatar: {
    width: 128,
    height: 128,
    borderRadius: theme.radius,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  avatarText: {
    ...theme.typography.displayLarge,
    fontWeight: "600",
    color: theme.colors.surface,
    lineHeight: 56,
    textAlign: "center",
    includeFontPadding: false,
  },
  cameraIconContainer: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 36,
    height: 36,
    borderRadius: theme.radius,
    backgroundColor: theme.colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  removeButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  removeButtonText: {
    fontSize: theme.typography.labelLarge.fontSize,
    color: theme.colors.error,
    fontWeight: "600",
  },
  inputSection: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  label: {
    ...theme.typography.labelMedium,
    fontWeight: "600",
    color: theme.colors.onSecondary,
    marginBottom: 8,
    letterSpacing: 0.5,
  },
}))
