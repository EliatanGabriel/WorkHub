import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  cancelFinanceTransactionAction,
  createFinanceCategoryAction,
  createFinanceSubcategoryAction,
  createFinanceTransactionAction,
  deleteFinanceCategoryAction,
  deleteFinanceSubcategoryAction,
  deleteFinanceTransactionAction,
  reverseFinanceTransactionAction,
  updateFinanceCategoryAction,
  updateFinanceSubcategoryAction,
  updateFinanceTransactionAction,
} from "@/modules/finance/actions";
import { formatMinor } from "@/modules/finance/money";
import {
  listFinanceAccounts,
  listFinanceCategories,
  listFinanceSubcategories,
  listFinanceTransactions,
  type FinanceAccount,
  type FinanceCategory,
  type FinanceSubcategory,
  type FinanceTransactionView,
} from "@/modules/finance/service";
import { todayKey } from "@/modules/personal/service";

const selectClass = "h-9 w-full rounded-md border bg-background px-3 text-sm";
const moneyValue = (value: number) => (value / 100).toFixed(2).replace(".", ",");


const statusLabels = { PENDING: "Pendente", CLEARED: "Efetivada", RECONCILED: "Reconciliada", CANCELED: "Cancelada" } as const;
const recurrenceLabels = { NONE: "Sem recorrência", DAILY: "Diária", WEEKLY: "Semanal", MONTHLY: "Mensal", YEARLY: "Anual" } as const;

function TransactionFields({ transaction, accounts, categories, subcategories }: { transaction?: FinanceTransactionView; accounts: FinanceAccount[]; categories: FinanceCategory[]; subcategories: FinanceSubcategory[] }) {
  return <div className="grid gap-3 sm:grid-cols-2">
    <label className="space-y-1 text-sm"><span>Tipo</span><select name="type" defaultValue={transaction?.type ?? "EXPENSE"} className={selectClass}><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option><option value="TRANSFER">Transferência</option></select></label>
    <label className="space-y-1 text-sm"><span>Status</span><select name="status" defaultValue={transaction?.status ?? "CLEARED"} className={selectClass}>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label className="space-y-1 text-sm"><span>Valor em BRL</span><Input name="amount" required inputMode="decimal" defaultValue={transaction ? moneyValue(transaction.amountMinor) : ""} placeholder="0,00" /></label>
    <label className="space-y-1 text-sm"><span>Descrição</span><Input name="description" required maxLength={240} defaultValue={transaction?.description} placeholder="Descrição" /></label>
    <label className="space-y-1 text-sm"><span>Data</span><Input name="occurredOn" type="date" required defaultValue={transaction?.occurredOn ?? todayKey()} /></label>
    <label className="space-y-1 text-sm"><span>Conta</span><select name="accountId" required defaultValue={transaction?.accountId ?? accounts[0]?.id ?? ""} className={selectClass}><option value="">Selecione</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
    <label className="space-y-1 text-sm"><span>Conta de destino</span><select name="toAccountId" defaultValue={transaction?.toAccountId ?? ""} className={selectClass}><option value="">Conta de destino</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select></label>
    <label className="space-y-1 text-sm"><span>Forma de pagamento</span><Input name="paymentMethod" maxLength={80} defaultValue={transaction?.paymentMethod ?? ""} placeholder="PIX, dinheiro, cartão…" /></label>
    <label className="space-y-1 text-sm"><span>Categoria</span><select name="categoryId" defaultValue={transaction?.categoryId ?? ""} className={selectClass}><option value="">Sem categoria</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
    <label className="space-y-1 text-sm"><span>Subcategoria</span><select name="subcategoryId" defaultValue={transaction?.subcategoryId ?? ""} className={selectClass}><option value="">Sem subcategoria</option>{subcategories.map((subcategory) => { const category = categories.find((item) => item.id === subcategory.categoryId); return <option key={subcategory.id} value={subcategory.id}>{category ? `${category.name} / ` : ""}{subcategory.name}</option>; })}</select></label>
    <label className="space-y-1 text-sm"><span>Recorrência</span><select name="recurrence" defaultValue={transaction?.recurrenceSourceId ? "NONE" : transaction?.recurrence ?? "NONE"} className={selectClass}>{Object.entries(recurrenceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label className="space-y-1 text-sm sm:col-span-2"><span>Observações</span><Input name="notes" maxLength={5000} defaultValue={transaction?.notes ?? ""} placeholder="Observações" /></label>
  </div>;
}

export default async function FinanceTransactionsPage({ searchParams }: { searchParams?: Promise<{ from?: string; to?: string; type?: string; q?: string; categoryId?: string; subcategoryId?: string; accountId?: string; status?: string }> }) {
  const sp = (await searchParams) ?? {};
  const [transactions, accounts, categories, subcategories] = await Promise.all([listFinanceTransactions(sp), listFinanceAccounts(), listFinanceCategories(), listFinanceSubcategories()]);
  return <div className="space-y-6">
    <header><h1 className="text-2xl font-semibold">Transações</h1><p className="text-sm text-muted-foreground">Receitas, despesas, transferências, recorrência, reversão, categorias e histórico em BRL.</p></header>

    <section className="rounded-xl border bg-card p-4" aria-labelledby="new-transaction"><h2 id="new-transaction" className="mb-3 font-semibold">Nova transação</h2><form action={createFinanceTransactionAction} className="space-y-3"><TransactionFields accounts={accounts} categories={categories} subcategories={subcategories} /><div className="flex flex-wrap items-center gap-3"><Button type="submit" disabled={!accounts.length}>Registrar</Button><label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" name="forceDuplicate" /> Permitir duplicata idêntica</label>{!accounts.length && <a className="text-sm text-primary underline" href="/finance/accounts">Criar conta primeiro</a>}</div></form></section>

    <section className="grid gap-4 lg:grid-cols-2"><details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Criar categoria</summary><form action={createFinanceCategoryAction} className="mt-3 grid gap-2"><Input name="name" required maxLength={120} /><input type="color" name="color" defaultValue="#f4511e" className="h-9" /><select name="kind" defaultValue="EXPENSE" className={selectClass}><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option><option value="BOTH">Ambos</option></select><Button type="submit" size="sm">Criar</Button></form></details><details className="rounded-lg border p-3"><summary className="cursor-pointer text-sm font-medium">Criar subcategoria</summary><form action={createFinanceSubcategoryAction} className="mt-3 grid gap-2"><select name="categoryId" required className={selectClass}>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select><Input name="name" required maxLength={120} /><Button type="submit" size="sm">Criar</Button></form></details></section>

    <section className="space-y-3" aria-labelledby="category-crud"><h2 id="category-crud" className="font-semibold">Categorias e subcategorias</h2><div className="grid gap-3 md:grid-cols-2">{categories.map((category) => <article key={category.id} className="rounded-lg border p-3"><form action={updateFinanceCategoryAction.bind(null, category.id)} className="space-y-2"><Input name="name" defaultValue={category.name} required /><input type="color" name="color" defaultValue={category.color} className="h-9 w-full" /><select name="kind" defaultValue={category.kind} className={selectClass}><option value="EXPENSE">Despesa</option><option value="INCOME">Receita</option><option value="BOTH">Ambos</option></select><div className="flex gap-2"><Button type="submit" size="sm" variant="outline">Salvar</Button></div></form><form action={deleteFinanceCategoryAction.bind(null, category.id)}><Button type="submit" size="sm" variant="ghost">Excluir categoria</Button></form><div className="mt-2 space-y-1">{subcategories.filter((subcategory) => subcategory.categoryId === category.id).map((subcategory) => <div key={subcategory.id} className="flex gap-1"><form action={updateFinanceSubcategoryAction.bind(null, subcategory.id)} className="flex flex-1 gap-1"><Input name="name" defaultValue={subcategory.name} /><Button type="submit" size="sm" variant="outline">Salvar</Button></form><form action={deleteFinanceSubcategoryAction.bind(null, subcategory.id)}><Button type="submit" size="sm" variant="ghost">×</Button></form></div>)}</div></article>)}</div></section>

    <form className="grid gap-2 rounded-xl border p-3 md:grid-cols-3 xl:grid-cols-8"><Input name="q" defaultValue={sp.q} placeholder="Pesquisar" /><Input name="from" type="date" defaultValue={sp.from} /><Input name="to" type="date" defaultValue={sp.to} /><select name="type" defaultValue={sp.type ?? ""} className={selectClass}><option value="">Todos os tipos</option><option value="INCOME">Receitas</option><option value="EXPENSE">Despesas</option><option value="TRANSFER">Transferências</option></select><select name="status" defaultValue={sp.status ?? ""} className={selectClass}><option value="">Todos os status</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><select name="categoryId" defaultValue={sp.categoryId ?? ""} className={selectClass}><option value="">Todas as categorias</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select><select name="subcategoryId" defaultValue={sp.subcategoryId ?? ""} className={selectClass}><option value="">Todas as subcategorias</option>{subcategories.map((subcategory) => <option key={subcategory.id} value={subcategory.id}>{subcategory.name}</option>)}</select><select name="accountId" defaultValue={sp.accountId ?? ""} className={selectClass}><option value="">Todas as contas</option>{accounts.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select><Button type="submit" variant="outline">Filtrar</Button></form>

    <div className="overflow-x-auto rounded-xl border"><table className="w-full min-w-[900px] text-sm"><thead className="bg-muted"><tr><th className="p-2 text-left">Data</th><th className="p-2 text-left">Descrição</th><th className="p-2 text-left">Categoria</th><th className="p-2 text-left">Conta</th><th className="p-2 text-left">Status</th><th className="p-2 text-right">Valor</th><th className="p-2">Ações</th></tr></thead><tbody>{transactions.map((transaction) => <tr key={transaction.id} className={`border-t ${transaction.status === "CANCELED" ? "opacity-60" : ""}`}><td className="p-2">{transaction.occurredOn}</td><td className="p-2"><span className="font-medium">{transaction.description}</span>{transaction.subcategoryName ? <span className="block text-xs text-muted-foreground">{transaction.subcategoryName}</span> : null}{transaction.reversalOfId ? <span className="block text-xs text-amber-600">Estorno</span> : transaction.reversedAt ? <span className="block text-xs text-amber-600">Estornado</span> : null}</td><td className="p-2">{transaction.categoryName ?? "—"}</td><td className="p-2">{transaction.accountName}{transaction.toAccountName ? ` → ${transaction.toAccountName}` : ""}</td><td className="p-2">{statusLabels[transaction.status]}{transaction.recurrence !== "NONE" ? <span className="block text-xs">{recurrenceLabels[transaction.recurrence]}</span> : null}</td><td className={`p-2 text-right ${transaction.amountMinor < 0 ? "text-emerald-600" : transaction.type === "INCOME" ? "text-emerald-600" : transaction.type === "EXPENSE" ? "text-red-600" : ""}`}>{formatMinor(transaction.amountMinor)}</td><td className="space-y-1 p-2"><details><summary className="cursor-pointer text-xs">Editar</summary><form action={updateFinanceTransactionAction.bind(null, transaction.id)} className="mt-3 space-y-3"><TransactionFields transaction={transaction} accounts={accounts} categories={categories} subcategories={subcategories} /><Button type="submit" size="sm">Salvar</Button></form></details>{!transaction.reversalOfId && transaction.status !== "CANCELED" && transaction.status !== "PENDING" && !transaction.reversedAt && <form action={reverseFinanceTransactionAction.bind(null, transaction.id)} className="space-y-1"><Input name="reversalOn" type="date" defaultValue={todayKey()} aria-label="Data do estorno" /><Button type="submit" variant="outline" size="sm">Estornar</Button></form>}{transaction.status !== "CANCELED" && <form action={cancelFinanceTransactionAction.bind(null, transaction.id)}><Button type="submit" variant="ghost" size="sm">Cancelar</Button></form>}<form action={deleteFinanceTransactionAction.bind(null, transaction.id)}><Button type="submit" variant="ghost" size="sm">Excluir</Button></form></td></tr>)}{!transactions.length && <tr><td colSpan={7} className="p-8 text-center text-muted-foreground">Nenhuma transação.</td></tr>}</tbody></table></div>
  </div>;
}
