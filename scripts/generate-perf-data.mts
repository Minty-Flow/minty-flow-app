#!/usr/bin/env node
// Writes a backup of fake data for performance and upgrade testing, shaped like
// the data measured in issue #252. Restore it from the app's import screen.
//
//   pnpm perf-data /tmp/minty-10k.json
//   pnpm perf-data --count 50000 /tmp/minty-50k.json
//   pnpm perf-data --count 50000 --release-safe /tmp/minty-release.json
//
// Dates are relative to the run (or --now): the same --seed and --now give the
// same file. Soft-deleted rows are dated in the last two days, so the app's
// default 7-day trash retention keeps them for about five more.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

// Format v8 is what both v0.0.14 and the current app write. The test fails if
// the app's version or column lists move away from this file.
const SCHEMA_VERSION = 8;

// v0.0.14 restores with database change events on. Android aborts at 51,200
// queued ones, one per inserted row (#252, fixed after that release by #255).
// The margin is for the references the app already holds.
export const RELEASE_SAFE_RECORDS = 48_000;

const MIN_COUNT = 1000;
const HISTORY_MONTHS = 48;
const PENDING = 50;
const DELETED = 170;
const DELETED_TRANSFER_PAIRS = 5;
const GOAL_ROWS = 200;
const LOAN_REPAYMENTS = 100;
const RECURRING_MONTHS = 36;
const MAIN_ACCOUNT_MONTH_SHARE = 0.27;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

type Row = Record<string, string | number | null>;

export interface Options {
  count?: number;
  seed?: number;
  now?: Date;
  releaseSafe?: boolean;
}

/** Confirmed rows in the current month: 230 at 10,000 and 790 at 50,000. */
export const monthTarget = (count: number) =>
  Math.round(230 + (count - 10_000) * 0.014);

export function generateBackup({
  count = 10_000,
  seed = 1,
  now = new Date(),
  releaseSafe = false,
}: Options = {}) {
  if (!Number.isInteger(count) || count < MIN_COUNT) {
    throw new Error(`--count must be a whole number of at least ${MIN_COUNT}`);
  }
  let backup = build(count, seed, now);
  while (releaseSafe && countRecords(backup) > RELEASE_SAFE_RECORDS) {
    count = Math.floor(
      (count * RELEASE_SAFE_RECORDS) / countRecords(backup) - 50,
    );
    backup = build(count, seed, now);
  }
  return backup;
}

export const countRecords = (backup: ReturnType<typeof build>) =>
  Object.values(backup.data).reduce((sum, rows) => sum + rows.length, 0);

function build(count: number, seed: number, now: Date) {
  // mulberry32
  let state = seed >>> 0;
  const random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min: number, max: number) =>
    min + Math.floor(random() * (max - min + 1));
  const pick = <T,>(list: T[]) => list[int(0, list.length - 1)];
  const uuid = () =>
    "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
      int(0, 15).toString(16),
    );

  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const year = now.getFullYear();
  const month = now.getMonth();
  const monthStart = new Date(year, month, 1).getTime();
  const monthEnd = new Date(year, month + 1, 1).getTime();
  const historyStart = new Date(year, month - HISTORY_MONTHS, 1).getTime();
  // Keeps rows off the month edges, so a phone in a nearby time zone agrees.
  const margin = Math.min(12 * HOUR, (nowMs - monthStart) / 2);
  const pastDate = () => int(historyStart, monthStart - 12 * HOUR);
  const monthDate = () => int(Math.ceil(monthStart + margin), nowMs);
  const created = new Date(historyStart).toISOString();
  const stamps = { created_at: created, updated_at: created };

  // ── Reference rows ─────────────────────────────────────────────────────────
  const accounts: Row[] = (
    [
      ["Everyday", "checking", "USD", "credit-card"],
      ["Cash", "other", "USD", "wallet-outline"],
      ["Savings", "savings", "USD", "pig"],
      ["Credit card", "credit", "USD", "credit-card"],
      ["Euro travel", "other", "EUR", "plane"],
      ["Investments", "investment", "USD", "trending-up-outline"],
    ] as const
  ).map(([name, type, currency_code, icon], index) => ({
    id: uuid(),
    name,
    type,
    balance: 0,
    currency_code,
    icon,
    color_scheme_name: null,
    is_primary: index === 0 ? 1 : 0,
    exclude_from_balance: type === "investment" ? 1 : 0,
    is_archived: 0,
    sort_order: index,
    ...stamps,
  }));
  const [main, cash, savings, card, euro, invest] = accounts.map(
    (a) => a.id as string,
  );
  const otherAccounts = [cash, cash, card, card, card, euro, savings, invest];

  const category = (type: string) => (entry: string) => {
    const [name, icon] = entry.split(":");
    return { id: uuid(), name, type, icon, color_scheme_name: null, ...stamps };
  };
  const expenseCategories = [
    "Groceries:basket",
    "Eating out:tools-kitchen-3-outline",
    "Transport:bus",
    "Housing:home-dollar-outline",
    "Utilities:plug-outline",
    "Health:first-aid-kit-outline",
    "Shopping:shopping-cart",
    "Entertainment:movie-outline",
    "Subscriptions:repeat-outline",
    "Gifts:gift",
    "Fuel:gas-station",
    "Travel:plane",
    "Education:school",
    "Fitness:barbell",
  ].map(category("expense"));
  const incomeCategories = [
    "Salary:wallet-outline",
    "Refunds:receipt-refund-outline",
    "Cashback:coins-outline",
    "Freelance:briefcase",
    "Interest:percentage-outline",
  ].map(category("income"));
  const categories: Row[] = [...expenseCategories, ...incomeCategories];
  const expenseIds = expenseCategories.map((c) => c.id);
  const incomeIds = incomeCategories.map((c) => c.id);

  const tags: Row[] = [
    "Work",
    "Family",
    "Holiday",
    "Home",
    "Online",
    "Weekend",
    "Shared",
    "Reimbursable",
    "Project",
    "Essentials",
  ].map((name) => ({
    id: uuid(),
    name,
    type: "generic",
    color_scheme_name: null,
    icon: null,
    ...stamps,
  }));

  const goal = (name: string, goal_type: string, target: number): Row => ({
    id: uuid(),
    name,
    description: null,
    target_amount: target,
    currency_code: "USD",
    target_date: new Date(year + 1, month, 1).toISOString(),
    icon: "pig",
    color_scheme_name: null,
    goal_type,
    is_archived: 0,
    ...stamps,
  });
  const goals = [
    goal("Rainy day fund", "savings", 5_000_000),
    goal("Holiday", "expense", 300_000),
  ];
  const goal_accounts: Row[] = [
    { goal_id: goals[0].id, account_id: savings, created_at: created },
    { goal_id: goals[1].id, account_id: card, created_at: created },
  ];

  const loan = (name: string, loan_type: string, principal: number): Row => ({
    id: uuid(),
    name,
    description: null,
    principal_amount: principal,
    loan_type,
    term: "long_term",
    due_date: new Date(year + 1, month, 1).toISOString(),
    account_id: main,
    category_id: loan_type === "lent" ? expenseIds[9] : incomeIds[3],
    icon: "cash-banknote",
    color_scheme_name: null,
    ...stamps,
  });
  const loans = [
    loan("Sample loan given", "lent", 1_000_000),
    loan("Sample loan taken", "borrowed", 400_000),
  ];

  const budgets: Row[] = [];
  const budget_accounts: Row[] = [];
  const budget_categories: Row[] = [];
  for (const [name, amount, categoryIds] of [
    ["Food", 80_000, expenseIds.slice(0, 2)],
    ["Getting around", 30_000, [expenseIds[2], expenseIds[10]]],
    ["Everything", 500_000, expenseIds],
  ] as const) {
    const id = uuid();
    budgets.push({
      id,
      name,
      amount,
      currency_code: "USD",
      period: "monthly",
      start_date: new Date(year, month - 6, 1).toISOString(),
      end_date: null,
      alert_threshold: 80,
      is_active: 1,
      icon: "basket",
      color_scheme_name: null,
      ...stamps,
    });
    for (const account_id of [main, cash, card]) {
      budget_accounts.push({ budget_id: id, account_id, created_at: created });
    }
    for (const category_id of categoryIds) {
      budget_categories.push({
        budget_id: id,
        category_id: category_id as string,
        created_at: created,
      });
    }
  }

  // ── Transactions ───────────────────────────────────────────────────────────
  const transactions: Row[] = [];
  const transfers: Row[] = [];
  const transaction_tags: Row[] = [];
  const transaction_items: Row[] = [];
  const recurring_transactions: Row[] = [];

  function add(at: number, fields: Row): Row {
    const date = new Date(at).toISOString();
    const stamp = at > nowMs ? nowIso : date;
    const row: Row = {
      id: uuid(),
      account_id: main,
      category_id: null,
      amount: 0,
      type: "expense",
      kind: "default",
      transaction_date: date,
      title: null,
      description: null,
      is_deleted: 0,
      deleted_at: null,
      is_pending: 0,
      requires_manual_confirmation: 0,
      account_balance_before: 0,
      subtype: null,
      extra: null,
      has_attachments: 0,
      recurring_id: null,
      location: null,
      goal_id: null,
      budget_id: null,
      loan_id: null,
      created_at: stamp,
      updated_at: stamp,
      ...fields,
    };
    transactions.push(row);
    return row;
  }

  function addTransfer(
    at: number,
    from: string,
    to: string,
    amount: number,
    fields: Row = {},
  ) {
    const rate = to === euro ? 0.92 : from === euro ? 1.09 : 1;
    const shared = { type: "transfer", title: "Transfer", ...fields };
    const debit = add(at, { ...shared, account_id: from, amount: -amount });
    const credit = add(at, {
      ...shared,
      account_id: to,
      amount: Math.round((amount * Math.round(rate * 100)) / 100),
    });
    transfers.push({
      id: uuid(),
      from_transaction_id: debit.id,
      to_transaction_id: credit.id,
      from_account_id: from,
      to_account_id: to,
      conversion_rate: rate,
      created_at: debit.created_at,
      updated_at: debit.updated_at,
    });
    return [debit, credit];
  }

  // Monthly rules: the past occurrences, then the next one, pending, with the
  // cursor on it, which is where the app's own sync would have stopped.
  for (const [title, type, kind, amount, from, to] of [
    ["Salary", "income", "repetitive", 420_000, main, null],
    ["Streaming plan", "expense", "subscription", 1_499, card, null],
    ["Monthly saving", "transfer", "repetitive", 25_000, main, savings],
  ] as const) {
    const id = uuid();
    const day = int(1, 28);
    const dates: number[] = [];
    for (let k = -RECURRING_MONTHS; !dates.length || dates.at(-1)! <= nowMs; k++) {
      dates.push(new Date(year, month + k, day, 9).getTime());
    }
    const categoryId =
      type === "income"
        ? incomeIds[0]
        : type === "expense"
          ? expenseIds[8]
          : null;
    for (const at of dates) {
      const pending = at > nowMs ? 1 : 0;
      const fields: Row = {
        kind,
        title,
        recurring_id: id,
        extra: JSON.stringify({
          recurringId: id,
          recurringInitialDate: String(at),
        }),
        is_pending: pending,
        requires_manual_confirmation: pending,
      };
      if (to) addTransfer(at, from, to, amount, fields);
      else {
        add(at, {
          ...fields,
          account_id: from,
          category_id: categoryId,
          type,
          amount,
        });
      }
    }
    const stamp = new Date(dates[0]).toISOString();
    recurring_transactions.push({
      id,
      json_transaction_template: JSON.stringify({
        amount,
        type,
        accountId: from,
        categoryId,
        title,
        description: null,
        subtype: null,
        tags: null,
        extra: null,
        kind,
        conversionRate: null,
      }),
      transfer_to_account_id: to,
      range: JSON.stringify({
        from: dates[0],
        to: new Date(2099, 11, 31).getTime(),
      }),
      rules: JSON.stringify([
        `DTSTART:${stamp.replace(/[-:]|\.\d{3}/g, "")}\nRRULE:FREQ=MONTHLY;INTERVAL=1`,
      ]),
      last_generated_transaction_date: new Date(dates.at(-1)!).toISOString(),
      disabled: 0,
      created_at: stamp,
    });
  }
  const pendingRecurring = transactions.filter((t) => t.is_pending).length;

  for (let i = 0; i < GOAL_ROWS; i++) {
    add(pastDate(), {
      account_id: savings,
      category_id: incomeIds[4],
      type: "income",
      amount: int(1_000, 30_000),
      title: "Put aside",
      goal_id: goals[0].id,
    });
  }
  for (let i = 0; i < 12; i++) {
    add(pastDate(), {
      account_id: card,
      category_id: expenseIds[11],
      amount: int(2_000, 25_000),
      title: "Holiday cost",
      goal_id: goals[1].id,
    });
  }
  for (const [row, repayments] of [
    [loans[0], LOAN_REPAYMENTS],
    [loans[1], 4],
  ] as const) {
    const lent = row.loan_type === "lent";
    const principal = row.principal_amount as number;
    const shared = {
      kind: row.loan_type,
      loan_id: row.id,
      category_id: row.category_id,
    };
    add(historyStart + DAY, {
      ...shared,
      type: lent ? "expense" : "income",
      amount: principal,
      title: row.name,
    });
    // At most 80% repaid, so the loan stays open.
    const share = Math.floor((principal * 0.8) / repayments);
    for (let i = 0; i < repayments; i++) {
      add(int(historyStart + 2 * DAY, monthStart - 12 * HOUR), {
        ...shared,
        type: lent ? "income" : "expense",
        amount: int(Math.ceil(share / 2), share),
        title: "Repayment",
      });
    }
  }

  // Scheduled rows, all in this month. The past-due ones stay pending: the app
  // never auto-confirms a row that requires manual confirmation.
  for (let i = pendingRecurring; i < PENDING; i++) {
    add(int(Math.ceil(monthStart + margin), monthEnd - 12 * HOUR), {
      account_id: pick([main, cash, card]),
      category_id: pick(expenseIds),
      amount: int(500, 20_000),
      kind: "upcoming",
      title: "Planned payment",
      is_pending: 1,
      requires_manual_confirmation: 1,
    });
  }

  const randomTransfer = (at: number, from: string) =>
    addTransfer(
      at,
      from,
      pick([main, cash, savings, card, euro].filter((id) => id !== from)),
      int(1_000, 50_000),
    );

  function addPlain(at: number, account: string): Row {
    const income = random() < 0.09;
    const row = add(at, {
      account_id: account,
      category_id: pick(income ? incomeIds : expenseIds),
      type: income ? "income" : "expense",
      amount: income ? int(10_000, 110_000) : int(100, 8_000),
      subtype: !income && random() < 0.01 ? "refund" : null,
      title: pick(
        income
          ? ["Payment received", "Invoice", "Cashback"]
          : ["Supermarket", "Coffee", "Lunch", "Bus ticket", "Pharmacy"],
      ),
      description: random() < 0.05 ? "Generated test note" : null,
    });
    if (random() < 0.2) {
      transaction_tags.push({ transaction_id: row.id, tag_id: pick(tags).id });
    }
    if (!income && random() < 0.022) {
      let total = 0;
      for (let i = 0, n = int(2, 6); i < n; i++) {
        const unit_price = int(50, 1_500);
        const quantity = int(1, 3);
        total += unit_price * quantity;
        transaction_items.push({
          id: uuid(),
          transaction_id: row.id,
          name: pick(["Milk", "Bread", "Eggs", "Rice", "Apples", "Soap"]),
          unit_price,
          quantity,
          sort_order: i,
        });
      }
      row.amount = total;
    }
    return row;
  }

  // The current month, filled up to its target.
  let inMonth = transactions.filter(
    (t) =>
      !t.is_pending &&
      Date.parse(t.transaction_date as string) >= monthStart,
  ).length;
  const target = monthTarget(count);
  while (inMonth < target) {
    const account =
      random() < MAIN_ACCOUNT_MONTH_SHARE ? main : pick(otherAccounts);
    if (target - inMonth >= 2 && random() < 0.015) {
      randomTransfer(monthDate(), account);
      inMonth += 2;
    } else {
      addPlain(monthDate(), account);
      inMonth++;
    }
  }

  const trash = (rows: Row[]) => {
    const deleted_at = new Date(nowMs - int(0, 2 * DAY)).toISOString();
    for (const row of rows) {
      Object.assign(row, { is_deleted: 1, deleted_at, updated_at: deleted_at });
    }
  };
  const trashDate = () =>
    int(historyStart, Math.min(monthStart - 12 * HOUR, nowMs - 3 * DAY));
  for (let i = 0; i < DELETED_TRANSFER_PAIRS; i++) {
    trash(randomTransfer(trashDate(), main));
  }
  for (let i = 0; i < DELETED - 2 * DELETED_TRANSFER_PAIRS; i++) {
    trash([addPlain(trashDate(), pick([main, ...otherAccounts]))]);
  }

  // History fills the rest, with about 1.5% of all rows as transfer pairs.
  const pairs = Math.round(count * 0.015);
  while (transactions.length < count) {
    const account = pick([main, main, main, ...otherAccounts]);
    if (transfers.length < pairs && count - transactions.length >= 2) {
      randomTransfer(pastDate(), account);
    } else addPlain(pastDate(), account);
  }
  if (transactions.length !== count) {
    throw new Error(`--count ${count} is too small for the fixed rows`);
  }

  // Balances: every account starts at zero and holds the sum of its confirmed,
  // non-deleted rows, with the app's sign rules.
  transactions.sort((a, b) =>
    (a.transaction_date as string).localeCompare(b.transaction_date as string),
  );
  const balances = new Map(accounts.map((a) => [a.id, 0]));
  for (const t of transactions) {
    if (t.is_pending) continue;
    const before = balances.get(t.account_id as string)!;
    t.account_balance_before = before;
    if (t.is_deleted) continue;
    const sign = t.type === "expense" && t.subtype !== "refund" ? -1 : 1;
    balances.set(t.account_id as string, before + sign * (t.amount as number));
  }
  for (const a of accounts) a.balance = balances.get(a.id as string)!;

  return {
    meta: {
      version: 1 as const,
      schemaVersion: SCHEMA_VERSION,
      exportedAt: nowIso,
      appId: "minty-flow-app" as const,
    },
    data: {
      categories,
      tags,
      accounts,
      recurring_transactions,
      budgets,
      goals,
      loans,
      transactions,
      transfers,
      transaction_tags,
      transaction_items,
      budget_accounts,
      budget_categories,
      goal_accounts,
    },
  };
}

function main(): void {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      count: { type: "string", default: "10000" },
      seed: { type: "string", default: "1" },
      now: { type: "string" },
      "release-safe": { type: "boolean", default: false },
    },
  });
  if (positionals.length !== 1 || !positionals[0].endsWith(".json")) {
    throw new Error(
      "Usage: pnpm perf-data [--count 10000] [--seed 1] [--now <ISO date>] [--release-safe] <output.json>",
    );
  }
  // pnpm runs scripts from the repo root; INIT_CWD is where the user is.
  const out = path.resolve(process.env.INIT_CWD ?? ".", positionals[0]);
  const repo = fs.realpathSync(
    path.join(path.dirname(fileURLToPath(import.meta.url)), ".."),
  );
  const outDir = fs.realpathSync(path.dirname(out));
  if (outDir === repo || outDir.startsWith(repo + path.sep)) {
    throw new Error(`Write the file outside the repository, not to ${out}`);
  }

  const now = values.now ? new Date(values.now) : new Date();
  if (Number.isNaN(now.getTime())) throw new Error("--now is not a date");
  const backup = generateBackup({
    count: Number(values.count),
    seed: Number(values.seed),
    now,
    releaseSafe: values["release-safe"],
  });
  const json = JSON.stringify(backup);
  fs.writeFileSync(out, json);

  const records = countRecords(backup);
  for (const [table, rows] of Object.entries(backup.data)) {
    console.log(`${table.padEnd(24)}${rows.length}`);
  }
  console.log(
    `\n${records} records, ${(Buffer.byteLength(json) / 1e6).toFixed(1)} MB: ${out}`,
  );
  if (records > RELEASE_SAFE_RECORDS) {
    console.warn(
      "\nToo large for v0.0.14 on Android: its restore crashes near 51,200 records (#252). Use --release-safe for that version.",
    );
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error((error as Error).message);
    process.exit(1);
  }
}
