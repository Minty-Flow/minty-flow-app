# Project Structure

```
./
├── __tests__/
│   ├── components/
│   │   ├── accounts/
│   │   │   └── account-update-payload.test.ts
│   │   ├── smart-amount-input/
│   │   │   ├── format-amount.test.ts
│   │   │   └── max-amount-input-length.test.ts
│   │   ├── transaction/
│   │   │   └── transaction-form/
│   │   │       ├── form-items.test.ts
│   │   │       ├── transfer-edit-from-credit-leg.test.ts
│   │   │       ├── transfer-rate.test.ts
│   │   │       └── with-primary-account.test.ts
│   │   ├── date-range-presets.test.ts
│   │   ├── icon-map.test.ts
│   │   └── transaction-form-payload.test.ts
│   ├── constants/
│   │   ├── category-presets.test.ts
│   │   └── trash-retention.test.ts
│   ├── database/
│   │   ├── backup/
│   │   │   ├── backup-format.test.ts
│   │   │   ├── backup-settings.test.ts
│   │   │   └── post-import-repairs.test.ts
│   │   ├── drizzle/
│   │   │   ├── read-models/
│   │   │   │   ├── budget-spend-query.test.ts
│   │   │   │   ├── list-conditions.test.ts
│   │   │   │   ├── list-relations.test.ts
│   │   │   │   ├── query-plans.test.ts
│   │   │   │   ├── recent-items.test.ts
│   │   │   │   ├── stats-data.test.ts
│   │   │   │   ├── stats-extras-data.test.ts
│   │   │   │   ├── transaction-row-reuse.test.ts
│   │   │   │   └── trash-by-deletion-date.test.ts
│   │   │   └── without-change-events.test.ts
│   │   ├── migrations/
│   │   │   └── rescale-low-price-crypto.test.ts
│   │   ├── services/
│   │   │   ├── account-archive.test.ts
│   │   │   ├── account-balance-adjustment.test.ts
│   │   │   ├── backup-after-account-delete.test.ts
│   │   │   ├── backup-has-user-data.test.ts
│   │   │   ├── balance-service.test.ts
│   │   │   ├── budget-category-delete.test.ts
│   │   │   ├── budget-period-bounds.test.ts
│   │   │   ├── bulk-delete-change-events.test.ts
│   │   │   ├── category-delete.test.ts
│   │   │   ├── category-move.test.ts
│   │   │   ├── color-clear.test.ts
│   │   │   ├── confirm-many.test.ts
│   │   │   ├── delete-recurring-keep-paid.test.ts
│   │   │   ├── destroy-account-large-history.test.ts
│   │   │   ├── destroy-account-transfer-partner.test.ts
│   │   │   ├── destroy-account-with-loans.test.ts
│   │   │   ├── destroy-attachment-files.test.ts
│   │   │   ├── detach-transfer-from-rule.test.ts
│   │   │   ├── edit-transfer-validation.test.ts
│   │   │   ├── empty-trash.test.ts
│   │   │   ├── import-recovery.test.ts
│   │   │   ├── insert-backup-data.test.ts
│   │   │   ├── loan-hold-guard.test.ts
│   │   │   ├── loan-type-switch.test.ts
│   │   │   ├── pending-transfer.test.ts
│   │   │   ├── recurring-failure-isolation.test.ts
│   │   │   ├── recurring-sync-concurrency.test.ts
│   │   │   ├── recurring-sync-cursor.test.ts
│   │   │   ├── recurring-sync.test.ts
│   │   │   ├── recurring-template-refs.test.ts
│   │   │   ├── recurring-transaction-service.test.ts
│   │   │   ├── transaction-items.test.ts
│   │   │   ├── trash-auto-purge.test.ts
│   │   │   └── trashed-transactions-read-only.test.ts
│   │   ├── utils/
│   │   │   ├── change-batcher.test.ts
│   │   │   ├── get-balance-delta.test.ts
│   │   │   └── result-cache.test.ts
│   │   ├── commit-events.test.ts
│   │   └── transaction-nesting.test.ts
│   ├── helpers/
│   │   ├── create-test-db.test.ts
│   │   └── create-test-db.ts
│   ├── i18n/
│   │   ├── language.constants.test.ts
│   │   ├── plural-rules.test.ts
│   │   └── week-start-labels.test.ts
│   ├── plugins/
│   │   └── with-android-release-apks.test.ts
│   ├── schemas/
│   │   ├── accounts.schema.test.ts
│   │   └── budgets.schema.test.ts
│   ├── scripts/
│   │   └── generate-perf-data.test.ts
│   ├── services/
│   │   ├── auto-confirmation-service.test.ts
│   │   ├── currency-registry.test.ts
│   │   ├── exchange-rate-sources.test.ts
│   │   ├── exchange-rates.test.ts
│   │   └── pending-transaction-notifications.test.ts
│   ├── stores/
│   │   ├── bill-splitter.store.test.ts
│   │   ├── export-history.store.test.ts
│   │   ├── onboarding.store.test.ts
│   │   └── whats-new.store.test.ts
│   └── utils/
│       ├── account-balances.test.ts
│       ├── chart-path.test.ts
│       ├── csv.test.ts
│       ├── detail-totals.test.ts
│       ├── device-calendar.test.ts
│       ├── get-week-start-on.test.ts
│       ├── live-progress.test.ts
│       ├── local-day-key.test.ts
│       ├── money.test.ts
│       ├── pace-alert.test.ts
│       ├── planning-progress.test.ts
│       ├── profile-image.test.ts
│       ├── recurrence.test.ts
│       ├── stats-date-range.test.ts
│       ├── tab-highlight.test.ts
│       ├── timestamp-scheduler.test.ts
│       ├── transaction-list-filters.test.ts
│       └── week-start-list-reactivity.test.ts
├── .github/
│   └── workflows/
│       ├── board-sync.yml
│       ├── ci.yml
│       └── notify-site.yml
├── .husky/
│   ├── _/
│   │   ├── .gitignore
│   │   ├── applypatch-msg
│   │   ├── commit-msg
│   │   ├── h
│   │   ├── husky.sh
│   │   ├── post-applypatch
│   │   ├── post-checkout
│   │   ├── post-commit
│   │   ├── post-merge
│   │   ├── post-rewrite
│   │   ├── pre-applypatch
│   │   ├── pre-auto-gc
│   │   ├── pre-commit
│   │   ├── pre-merge-commit
│   │   ├── pre-push
│   │   ├── pre-rebase
│   │   └── prepare-commit-msg
│   └── pre-commit
├── docs/
│   ├── adr/
│   │   ├── 0001-transaction-kind-axis.md
│   │   └── 0002-vitest-with-in-memory-sqlite.md
│   ├── agents/
│   │   ├── domain.md
│   │   ├── issue-tracker.md
│   │   └── triage-labels.md
│   ├── post-release-drizzle-architecture-plan.md
│   └── STRUCTURE.md
├── drizzle/
│   ├── meta/
│   │   ├── _journal.json
│   │   ├── 0000_snapshot.json
│   │   ├── 0001_snapshot.json
│   │   ├── 0002_snapshot.json
│   │   ├── 0003_snapshot.json
│   │   ├── 0004_snapshot.json
│   │   ├── 0005_snapshot.json
│   │   ├── 0006_snapshot.json
│   │   ├── 0007_snapshot.json
│   │   └── 0008_snapshot.json
│   ├── 0000_safe_maximus.sql
│   ├── 0001_deep_daredevil.sql
│   ├── 0002_famous_bastion.sql
│   ├── 0003_transaction_composite_indexes.sql
│   ├── 0004_repair_recurring_template_refs.sql
│   ├── 0005_align_loan_row_kind.sql
│   ├── 0006_transaction_items.sql
│   ├── 0007_rescale_low_price_crypto.sql
│   ├── 0008_transaction_state_indexes.sql
│   ├── migrations.d.ts
│   └── migrations.js
├── metro/
│   └── zod-locales.js
├── plugins/
│   ├── with-android-release-apks.mts
│   └── with-android-release-signing.mts
├── scripts/
│   ├── checks/
│   │   ├── verify-migration-0001.mts
│   │   ├── verify-recurrence.mts
│   │   └── verify-transaction-kind.mts
│   ├── check-missing-i18n-keys.mts
│   ├── check-number-formatting.mts
│   ├── ensure-dev-android.mts
│   ├── find-unused-styles.mts
│   ├── generate-icon-barrel.mts
│   ├── generate-perf-data.mts
│   └── generate-structure.mts
├── src/
│   ├── app/
│   │   ├── (tabs)/
│   │   │   ├── _layout.tsx
│   │   │   └── index.tsx
│   │   ├── accounts/
│   │   │   ├── [accountId]/
│   │   │   │   ├── index.tsx
│   │   │   │   └── modify.tsx
│   │   │   └── index.tsx
│   │   ├── onboarding/
│   │   │   ├── _layout.tsx
│   │   │   ├── accounts.tsx
│   │   │   ├── expense-categories.tsx
│   │   │   ├── income-categories.tsx
│   │   │   ├── index.tsx
│   │   │   ├── slides.tsx
│   │   │   └── start.tsx
│   │   ├── settings/
│   │   │   ├── backup/
│   │   │   │   ├── export-history.tsx
│   │   │   │   └── index.tsx
│   │   │   ├── bill-splitter/
│   │   │   │   ├── add-item.tsx
│   │   │   │   ├── index.tsx
│   │   │   │   ├── names.tsx
│   │   │   │   └── summary.tsx
│   │   │   ├── budgets/
│   │   │   │   ├── [budgetId]/
│   │   │   │   │   ├── index.tsx
│   │   │   │   │   └── modify.tsx
│   │   │   │   └── index.tsx
│   │   │   ├── categories/
│   │   │   │   ├── [categoryId]/
│   │   │   │   │   ├── index.tsx
│   │   │   │   │   └── modify.tsx
│   │   │   │   ├── add.tsx
│   │   │   │   └── index.tsx
│   │   │   ├── goals/
│   │   │   │   ├── [goalId]/
│   │   │   │   │   ├── index.tsx
│   │   │   │   │   └── modify.tsx
│   │   │   │   ├── archived.tsx
│   │   │   │   └── index.tsx
│   │   │   ├── loans/
│   │   │   │   ├── [loanId]/
│   │   │   │   │   ├── index.tsx
│   │   │   │   │   └── modify.tsx
│   │   │   │   └── index.tsx
│   │   │   ├── preferences/
│   │   │   │   ├── button-placement.tsx
│   │   │   │   ├── calendar-formatting.tsx
│   │   │   │   ├── exchange-rates.tsx
│   │   │   │   ├── home-screen.tsx
│   │   │   │   ├── index.tsx
│   │   │   │   ├── language.tsx
│   │   │   │   ├── money-formatting.tsx
│   │   │   │   ├── pending-transactions.tsx
│   │   │   │   ├── privacy.tsx
│   │   │   │   ├── reminder.tsx
│   │   │   │   ├── sound.tsx
│   │   │   │   ├── theme.tsx
│   │   │   │   ├── toast-style.tsx
│   │   │   │   ├── transaction-appearance.tsx
│   │   │   │   ├── transaction-location.tsx
│   │   │   │   ├── transfers.tsx
│   │   │   │   └── trash-bin.tsx
│   │   │   ├── restore/
│   │   │   │   └── index.tsx
│   │   │   ├── tags/
│   │   │   │   ├── [tagId].tsx
│   │   │   │   └── index.tsx
│   │   │   ├── all-accounts.tsx
│   │   │   ├── edit-profile.tsx
│   │   │   ├── index.tsx
│   │   │   ├── pending-transactions.tsx
│   │   │   └── trash.tsx
│   │   ├── stats/
│   │   │   ├── calendar.tsx
│   │   │   ├── cash-flow.tsx
│   │   │   ├── categories.tsx
│   │   │   ├── index.tsx
│   │   │   ├── insights.tsx
│   │   │   ├── net-worth.tsx
│   │   │   ├── recurring.tsx
│   │   │   ├── spending-map.tsx
│   │   │   └── wrapped.tsx
│   │   ├── transaction/
│   │   │   └── [id].tsx
│   │   ├── _layout.tsx
│   │   └── +html.tsx
│   ├── assets/
│   │   └── images/
│   │       ├── android-icon-background.png
│   │       ├── android-icon-foreground.png
│   │       ├── android-icon-monochrome.png
│   │       ├── favicon.png
│   │       ├── icon.png
│   │       └── splash-icon.png
│   ├── components/
│   │   ├── accounts/
│   │   │   ├── account-modify/
│   │   │   │   ├── account-delete-section.tsx
│   │   │   │   ├── account-form-sheets.tsx
│   │   │   │   ├── account-modify-content.tsx
│   │   │   │   ├── account-modify.styles.ts
│   │   │   │   ├── account-switches-section.tsx
│   │   │   │   ├── account-update-payload.ts
│   │   │   │   ├── types.ts
│   │   │   │   └── use-account-form.ts
│   │   │   ├── account-card.tsx
│   │   │   ├── account-delete-error.ts
│   │   │   ├── account-picker-sheet.tsx
│   │   │   ├── account-type-inline.tsx
│   │   │   ├── total-balance.styles.ts
│   │   │   └── total-balance.tsx
│   │   ├── backup/
│   │   │   └── use-backup-import.tsx
│   │   ├── bill-splitter/
│   │   │   ├── add-name-sheet.tsx
│   │   │   └── bill-item-card.tsx
│   │   ├── budgets/
│   │   │   ├── budget-modify/
│   │   │   │   ├── budget-form-sheets.tsx
│   │   │   │   ├── budget-modify-content.tsx
│   │   │   │   ├── budget-modify.styles.ts
│   │   │   │   └── types.ts
│   │   │   ├── budget-card.tsx
│   │   │   ├── budget-pace-sync.tsx
│   │   │   ├── home-pace-alerts.tsx
│   │   │   └── pace-warning.tsx
│   │   ├── calendar-format/
│   │   │   └── date-format-sheet.tsx
│   │   ├── categories/
│   │   │   ├── category-modify/
│   │   │   │   ├── category-form-sheets.tsx
│   │   │   │   ├── category-modify-content.tsx
│   │   │   │   ├── category-move-row.styles.ts
│   │   │   │   ├── category-move-row.tsx
│   │   │   │   └── types.ts
│   │   │   ├── add-category-content.tsx
│   │   │   ├── category-list.tsx
│   │   │   ├── category-presets-picker.tsx
│   │   │   ├── category-row.tsx
│   │   │   ├── category-screen-content.tsx
│   │   │   ├── category-type-inline.tsx
│   │   │   └── onboarding-categories-step.tsx
│   │   ├── category-picker/
│   │   │   ├── category-picker-sheet.tsx
│   │   │   └── most-used.ts
│   │   ├── change-icon-inline/
│   │   │   ├── change-icon-inline.styles.ts
│   │   │   ├── emoji-letter-mode.tsx
│   │   │   ├── icon-selection-sheet.tsx
│   │   │   ├── image-mode.tsx
│   │   │   ├── index.tsx
│   │   │   ├── mode-selector-list.tsx
│   │   │   └── types.ts
│   │   ├── currency-account-selector/
│   │   │   ├── accounts-sheet.tsx
│   │   │   ├── currency-account-selector.styles.ts
│   │   │   ├── currency-sheet.tsx
│   │   │   ├── index.tsx
│   │   │   └── types.ts
│   │   ├── date-range-preset-sheet/
│   │   │   ├── date-range-preset-sheet-content.tsx
│   │   │   ├── date-range-preset-sheet.styles.ts
│   │   │   ├── index.tsx
│   │   │   ├── presets.ts
│   │   │   └── types.ts
│   │   ├── goals/
│   │   │   ├── goal-modify/
│   │   │   │   ├── goal-form-sheets.tsx
│   │   │   │   ├── goal-modify-content.tsx
│   │   │   │   ├── goal-modify.styles.ts
│   │   │   │   └── types.ts
│   │   │   ├── goal-card.tsx
│   │   │   └── goal-display.ts
│   │   ├── inline-category-picker/
│   │   │   └── index.tsx
│   │   ├── loans/
│   │   │   ├── loan-modify/
│   │   │   │   ├── loan-form-sheets.tsx
│   │   │   │   ├── loan-modify-content.tsx
│   │   │   │   ├── loan-modify.styles.ts
│   │   │   │   └── types.ts
│   │   │   ├── loan-action-sheet.tsx
│   │   │   ├── loan-card.tsx
│   │   │   └── loan-display.ts
│   │   ├── location/
│   │   │   └── form-location-picker.tsx
│   │   ├── modify-form/
│   │   │   ├── form-fields.tsx
│   │   │   ├── modify-form-footer.tsx
│   │   │   └── modify-form.styles.ts
│   │   ├── planning/
│   │   │   └── planning-detail.styles.ts
│   │   ├── profile/
│   │   │   └── profile-section.tsx
│   │   ├── selectors/
│   │   │   ├── contact-selector-sheet.tsx
│   │   │   ├── currency-selector-sheet.tsx
│   │   │   ├── picker-sheet.tsx
│   │   │   ├── selector-parts.tsx
│   │   │   └── styles.ts
│   │   ├── settings/
│   │   │   └── settings-list.tsx
│   │   ├── smart-amount-input/
│   │   │   ├── amount-input-row.tsx
│   │   │   ├── amount-label-row.tsx
│   │   │   ├── amount-preview-chip.tsx
│   │   │   ├── format-amount.ts
│   │   │   ├── index.tsx
│   │   │   ├── math-toolbar.tsx
│   │   │   ├── math-utils.ts
│   │   │   └── styles.ts
│   │   ├── stats/
│   │   │   ├── dashboard/
│   │   │   │   ├── calendar-card.tsx
│   │   │   │   ├── cash-flow-card.tsx
│   │   │   │   ├── insights-section.tsx
│   │   │   │   ├── net-worth-card.tsx
│   │   │   │   ├── pace-card.tsx
│   │   │   │   ├── recurring-card.tsx
│   │   │   │   ├── spending-map-card.tsx
│   │   │   │   ├── stat-card.tsx
│   │   │   │   ├── top-categories-card.tsx
│   │   │   │   └── wrapped-card.tsx
│   │   │   ├── delta-badge.tsx
│   │   │   ├── get-category-color.ts
│   │   │   ├── insight-card.tsx
│   │   │   ├── mini-bars.tsx
│   │   │   ├── net-worth-chart.tsx
│   │   │   ├── rhythm-insight-card.tsx
│   │   │   ├── sankey-flow.tsx
│   │   │   ├── spending-heatmap.tsx
│   │   │   ├── spending-map.tsx
│   │   │   ├── stats-category-pie.tsx
│   │   │   ├── stats-currency-toggle.tsx
│   │   │   ├── stats-detail-shell.tsx
│   │   │   ├── stats-empty-state.tsx
│   │   │   ├── stats-pending-notice.tsx
│   │   │   └── stats-period-header.tsx
│   │   ├── tag/
│   │   │   ├── delete-section.tsx
│   │   │   ├── form-tag-fields.tsx
│   │   │   ├── form-tag-sheets.tsx
│   │   │   └── type-tabs.tsx
│   │   ├── tags/
│   │   │   └── tag-card.tsx
│   │   ├── theme/
│   │   │   ├── standalone-themes-section.tsx
│   │   │   ├── theme-category-segmented-control.tsx
│   │   │   ├── theme-color-grid.tsx
│   │   │   ├── theme-header.tsx
│   │   │   ├── theme-variant-pills.tsx
│   │   │   └── theme.styles.ts
│   │   ├── transaction/
│   │   │   ├── transaction-filter-header/
│   │   │   │   ├── panels/
│   │   │   │   │   ├── accounts-panel.tsx
│   │   │   │   │   ├── attachments-panel.tsx
│   │   │   │   │   ├── categories-panel.tsx
│   │   │   │   │   ├── chip-options-panel.tsx
│   │   │   │   │   ├── currency-panel.tsx
│   │   │   │   │   ├── group-by-panel.tsx
│   │   │   │   │   ├── index.ts
│   │   │   │   │   ├── pending-panel.tsx
│   │   │   │   │   ├── search-panel.tsx
│   │   │   │   │   ├── tags-panel.tsx
│   │   │   │   │   └── type-panel.tsx
│   │   │   │   ├── filter-header.styles.ts
│   │   │   │   ├── index.tsx
│   │   │   │   ├── panel-clear-button.tsx
│   │   │   │   ├── panel-done-button.tsx
│   │   │   │   ├── types.ts
│   │   │   │   └── utils.ts
│   │   │   ├── transaction-form/
│   │   │   │   ├── constants.ts
│   │   │   │   ├── form-account-picker.tsx
│   │   │   │   ├── form-attachments-section.tsx
│   │   │   │   ├── form-budget-picker.tsx
│   │   │   │   ├── form-category-picker.tsx
│   │   │   │   ├── form-conversion-section.tsx
│   │   │   │   ├── form-date-section.tsx
│   │   │   │   ├── form-delete-actions.tsx
│   │   │   │   ├── form-footer.tsx
│   │   │   │   ├── form-goal-picker.tsx
│   │   │   │   ├── form-items-section.tsx
│   │   │   │   ├── form-items.styles.ts
│   │   │   │   ├── form-kind-card.tsx
│   │   │   │   ├── form-kind-selector.tsx
│   │   │   │   ├── form-loan-picker.tsx
│   │   │   │   ├── form-notes-section.tsx
│   │   │   │   ├── form-overlays.tsx
│   │   │   │   ├── form-tags-picker.tsx
│   │   │   │   ├── form-utils.ts
│   │   │   │   ├── form.styles.ts
│   │   │   │   ├── index.tsx
│   │   │   │   ├── item-editor-sheet.tsx
│   │   │   │   ├── item-entry-row.tsx
│   │   │   │   ├── kind-info-sheet.tsx
│   │   │   │   ├── kind-info.ts
│   │   │   │   ├── on-kind-change.ts
│   │   │   │   ├── recurrence-card.tsx
│   │   │   │   ├── recurrence-unit-sheet.tsx
│   │   │   │   ├── save-transaction.ts
│   │   │   │   ├── step-button.tsx
│   │   │   │   ├── tag-picker-sheet.tsx
│   │   │   │   ├── transaction-top-tabs.tsx
│   │   │   │   ├── transfer-rate.ts
│   │   │   │   ├── types.ts
│   │   │   │   ├── upcoming-banner.tsx
│   │   │   │   ├── use-form-attachments.ts
│   │   │   │   ├── use-form-conversion-rate.ts
│   │   │   │   ├── use-form-date-picker.tsx
│   │   │   │   ├── use-form-location.ts
│   │   │   │   ├── use-transaction-form.submit.ts
│   │   │   │   └── use-transaction-form.ts
│   │   │   ├── transaction-item/
│   │   │   │   ├── index.tsx
│   │   │   │   ├── styles.ts
│   │   │   │   ├── swipe-action.tsx
│   │   │   │   ├── transaction-item-left.tsx
│   │   │   │   └── transaction-item-right.tsx
│   │   │   ├── upcoming-transactions-section/
│   │   │   │   ├── index.tsx
│   │   │   │   ├── parts.tsx
│   │   │   │   ├── types.ts
│   │   │   │   ├── upcoming-transactions-section.styles.ts
│   │   │   │   └── use-app-foreground.ts
│   │   │   ├── attachment-preview-modal.tsx
│   │   │   ├── delete-recurring-sheet.tsx
│   │   │   ├── edit-recurring-sheet.tsx
│   │   │   ├── location-picker-modal.tsx
│   │   │   ├── notes-modal.tsx
│   │   │   ├── transaction-row.tsx
│   │   │   └── transaction-section-list.tsx
│   │   ├── ui/
│   │   │   ├── date-time-picker/
│   │   │   │   ├── date-time-picker-sheet.tsx
│   │   │   │   ├── date-time-picker.tsx
│   │   │   │   ├── index.ts
│   │   │   │   ├── styles.ts
│   │   │   │   └── use-date-time-picker.tsx
│   │   │   ├── activity-indicator-minty.tsx
│   │   │   ├── bottom-sheet.tsx
│   │   │   ├── button.tsx
│   │   │   ├── checkbox.ios.tsx
│   │   │   ├── checkbox.styles.ts
│   │   │   ├── checkbox.tsx
│   │   │   ├── chevron-icon.tsx
│   │   │   ├── chips.tsx
│   │   │   ├── empty-state.tsx
│   │   │   ├── fab.tsx
│   │   │   ├── info-banner.tsx
│   │   │   ├── input.tsx
│   │   │   ├── list-item.tsx
│   │   │   ├── new-badge.tsx
│   │   │   ├── permission-banner.tsx
│   │   │   ├── pressable.tsx
│   │   │   ├── separator.tsx
│   │   │   ├── sheet-icon-header.tsx
│   │   │   ├── single-select-item.tsx
│   │   │   ├── switch.ios.tsx
│   │   │   ├── switch.tsx
│   │   │   ├── tall-sheet.android.tsx
│   │   │   ├── tall-sheet.tsx
│   │   │   ├── text.tsx
│   │   │   ├── toast.tsx
│   │   │   ├── tooltip.tsx
│   │   │   ├── view.tsx
│   │   │   └── web-view.tsx
│   │   ├── action-choice-sheet.tsx
│   │   ├── action-item.tsx
│   │   ├── app-lock-gate.tsx
│   │   ├── color-variant-inline.tsx
│   │   ├── confirm-sheet.tsx
│   │   ├── data-card.tsx
│   │   ├── development-notice.tsx
│   │   ├── dynamic-icon.tsx
│   │   ├── external-link.tsx
│   │   ├── filter-toggle-button.tsx
│   │   ├── footer-bar.styles.ts
│   │   ├── footer-bar.tsx
│   │   ├── info-sheet.tsx
│   │   ├── keyboard-sticky-footer.tsx
│   │   ├── keyboard-sticky-view-minty.tsx
│   │   ├── money.tsx
│   │   ├── month-picker-sheet.tsx
│   │   ├── month-year-picker.tsx
│   │   ├── onboarding-resume-sheet.tsx
│   │   ├── pre-update-backup-gate.tsx
│   │   ├── preset-list-item.tsx
│   │   ├── privacy-eye-control.tsx
│   │   ├── reorderable-list.tsx
│   │   ├── route-error-boundary.tsx
│   │   ├── route-load-state.tsx
│   │   ├── search-input.tsx
│   │   ├── summary-card.tsx
│   │   ├── tabs-minty.tsx
│   │   ├── toggle-item.tsx
│   │   ├── type-inline.tsx
│   │   └── year-picker-sheet.tsx
│   ├── constants/
│   │   ├── app-data.ts
│   │   ├── fab-button.ts
│   │   ├── list-window.ts
│   │   ├── maplibre.ts
│   │   ├── minty-icons-selection.ts
│   │   ├── notification-channels.ts
│   │   ├── pre-sets-accounts.ts
│   │   ├── pre-sets-categories.ts
│   │   └── trash-retention.ts
│   ├── contexts/
│   │   └── scroll-into-view-context.tsx
│   ├── database/
│   │   ├── backup/
│   │   │   ├── backup-format.ts
│   │   │   ├── backup-import-plan.ts
│   │   │   ├── backup-settings.ts
│   │   │   ├── import-marker.ts
│   │   │   └── upgrade-backup-data.ts
│   │   ├── drizzle/
│   │   │   ├── read-models/
│   │   │   │   ├── account-read-model.ts
│   │   │   │   ├── budget-read-model.ts
│   │   │   │   ├── budget-spend-query.ts
│   │   │   │   ├── category-counts-query.ts
│   │   │   │   ├── category-read-model.ts
│   │   │   │   ├── entity-read-model.ts
│   │   │   │   ├── goal-read-model.ts
│   │   │   │   ├── list-conditions.ts
│   │   │   │   ├── list-totals-read-model.ts
│   │   │   │   ├── loan-read-model.ts
│   │   │   │   ├── progress-read-model.ts
│   │   │   │   ├── stats-data.ts
│   │   │   │   ├── stats-extras-data.ts
│   │   │   │   ├── stats-read-model.ts
│   │   │   │   ├── tag-read-model.ts
│   │   │   │   ├── transaction-item-read-model.ts
│   │   │   │   └── transaction-read-model.ts
│   │   │   ├── db.ts
│   │   │   ├── schema.ts
│   │   │   └── use-live-query.ts
│   │   ├── mappers/
│   │   │   ├── account.mapper.ts
│   │   │   ├── category.mapper.ts
│   │   │   └── transaction.mapper.ts
│   │   ├── services/
│   │   │   ├── account-service.ts
│   │   │   ├── balance-service.ts
│   │   │   ├── budget-service.ts
│   │   │   ├── category-service.ts
│   │   │   ├── data-management-service.ts
│   │   │   ├── goal-service.ts
│   │   │   ├── ledger-rows.ts
│   │   │   ├── ledger-service.ts
│   │   │   ├── loan-service.ts
│   │   │   ├── recurring-instance-service.ts
│   │   │   ├── recurring-transaction-service.ts
│   │   │   ├── tag-service.ts
│   │   │   └── trash-service.ts
│   │   ├── types/
│   │   │   └── rows.ts
│   │   ├── utils/
│   │   │   ├── attachment-files.ts
│   │   │   ├── change-batcher.ts
│   │   │   ├── generate-id.ts
│   │   │   ├── get-balance-delta.ts
│   │   │   ├── has-attachments-from-extra.ts
│   │   │   ├── import-snapshot.ts
│   │   │   ├── recurring-template-refs.ts
│   │   │   ├── result-cache.ts
│   │   │   └── reuse-rows.ts
│   │   ├── change-events.ts
│   │   ├── commit-events.ts
│   │   ├── db.ts
│   │   ├── pending-migrations.ts
│   │   ├── transaction.ts
│   │   └── write-queue.ts
│   ├── domain/
│   │   ├── derive-kind.ts
│   │   ├── transaction-kind.assertions.ts
│   │   └── transaction-kind.ts
│   ├── hooks/
│   │   ├── exchange-rates-editor.reducer.ts
│   │   ├── use-balance-before.ts
│   │   ├── use-budget-pace-alert-sync.ts
│   │   ├── use-budget-pace.ts
│   │   ├── use-debounced-callback.ts
│   │   ├── use-import-recovery.ts
│   │   ├── use-loan-term-reconcile.ts
│   │   ├── use-modify-route-loader.ts
│   │   ├── use-month-account-totals.ts
│   │   ├── use-navigation-guard.ts
│   │   ├── use-notification-sync.ts
│   │   ├── use-onboarding-resume.ts
│   │   ├── use-permission-status.ts
│   │   ├── use-preferred-currency-sync.ts
│   │   ├── use-profile-image.ts
│   │   ├── use-recurring-rule.ts
│   │   ├── use-retention-cleanup.ts
│   │   ├── use-screen-transition-done.ts
│   │   ├── use-scroll-into-view.ts
│   │   ├── use-shake-listener.ts
│   │   ├── use-sheet-open-key.ts
│   │   ├── use-tab-visibility.tsx
│   │   ├── use-time-reactivity.ts
│   │   ├── use-transaction-lifecycle-sync.ts
│   │   ├── use-transaction-list-state.ts
│   │   └── use-week-starts-on.ts
│   ├── i18n/
│   │   ├── translation/
│   │   │   ├── ar.json
│   │   │   └── en.json
│   │   ├── config.ts
│   │   ├── language.constants.ts
│   │   └── plural-rules.ts
│   ├── schemas/
│   │   ├── accounts.schema.ts
│   │   ├── budgets.schema.ts
│   │   ├── categories.schema.ts
│   │   ├── goals.schema.ts
│   │   ├── loans.schema.ts
│   │   ├── tags.schema.ts
│   │   └── transactions.schema.ts
│   ├── services/
│   │   ├── auto-confirmation-service.ts
│   │   ├── currency-registry.ts
│   │   ├── exchange-rate-sources.ts
│   │   ├── exchange-rates.ts
│   │   └── pending-transaction-notifications.ts
│   ├── stores/
│   │   ├── android-sound.store.ts
│   │   ├── app-lock.store.ts
│   │   ├── bill-splitter.store.ts
│   │   ├── budget-pace.store.ts
│   │   ├── budgets-on-pace.store.ts
│   │   ├── button-placement.store.ts
│   │   ├── calendar-format.store.ts
│   │   ├── development-notice.store.ts
│   │   ├── exchange-rates-preferences.store.ts
│   │   ├── export-history.store.ts
│   │   ├── hidden-recent-items.store.ts
│   │   ├── language.store.ts
│   │   ├── money-formatting.store.ts
│   │   ├── notification.store.ts
│   │   ├── onboarding.store.ts
│   │   ├── pending-transactions.store.ts
│   │   ├── portable-settings.ts
│   │   ├── profile.store.ts
│   │   ├── theme.store.ts
│   │   ├── toast-style.store.ts
│   │   ├── toast.store.ts
│   │   ├── transaction-item-appearance.store.ts
│   │   ├── transaction-location.store.ts
│   │   ├── transfers-preferences.store.ts
│   │   ├── trash-bin.store.ts
│   │   ├── upcoming-section.store.ts
│   │   ├── week-start.store.ts
│   │   └── whats-new.store.ts
│   ├── styles/
│   │   ├── theme/
│   │   │   ├── schemes/
│   │   │   │   ├── catppuccin.ts
│   │   │   │   ├── minty.ts
│   │   │   │   └── standalone.ts
│   │   │   ├── base.ts
│   │   │   ├── colors.ts
│   │   │   ├── copy-with.ts
│   │   │   ├── factory.ts
│   │   │   ├── registry.ts
│   │   │   ├── types.ts
│   │   │   ├── typography.ts
│   │   │   ├── unistyles-themes.ts
│   │   │   └── utils.ts
│   │   ├── breakpoints.ts
│   │   ├── fonts.ts
│   │   └── unistyles.ts
│   ├── types/
│   │   ├── accounts.ts
│   │   ├── bill-splitter.ts
│   │   ├── budgets.ts
│   │   ├── categories.ts
│   │   ├── currency.ts
│   │   ├── goals.ts
│   │   ├── loans.ts
│   │   ├── new.ts
│   │   ├── stats.ts
│   │   ├── tags.ts
│   │   ├── transaction-filters.ts
│   │   └── transactions.ts
│   └── utils/
│       ├── account-balances.ts
│       ├── account-types-list.ts
│       ├── attachments.ts
│       ├── chart-path.ts
│       ├── csv.ts
│       ├── detail-totals.ts
│       ├── device-calendar.ts
│       ├── device-locale.ts
│       ├── file-icon.ts
│       ├── format-file-size.ts
│       ├── get-week-start-on.ts
│       ├── is-image-url.ts
│       ├── is-single-emoji-or-letter.ts
│       ├── live-progress.ts
│       ├── logger.ts
│       ├── mmkv-storage.ts
│       ├── money.ts
│       ├── notify-format-change.ts
│       ├── number-format.ts
│       ├── open-file.ts
│       ├── pace-alert.ts
│       ├── parse-math-expression.ts
│       ├── pending-transactions.ts
│       ├── planning-progress.ts
│       ├── profile-image.ts
│       ├── recurrence.ts
│       ├── reload-app.ts
│       ├── splash.ts
│       ├── stats-date-range.ts
│       ├── string-utils.ts
│       ├── tab-highlight.ts
│       ├── time-utils.ts
│       ├── timestamp-scheduler.ts
│       ├── toast.ts
│       ├── transaction-list-utils.ts
│       └── transaction-summary.ts
├── .env.local
├── .env.local.example
├── .gitignore
├── .nvmrc
├── .svgrrc
├── app.config.ts
├── app.json
├── babel.config.js
├── biome.json
├── CODE_OF_CONDUCT.md
├── CONTEXT.md
├── CONTRIBUTING.md
├── drizzle.config.ts
├── expo-env.d.ts
├── index.ts
├── LICENSE
├── metro.config.js
├── minty-flow-upload.keystore
├── mise.toml
├── package.json
├── pnpm-lock.yaml
├── pnpm-workspace.yaml
├── README.md
├── tsconfig.json
└── vitest.config.mts

```
