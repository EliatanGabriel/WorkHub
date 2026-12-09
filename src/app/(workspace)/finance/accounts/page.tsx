import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createFinanceAccountAction, deleteFinanceAccountAction, updateFinanceAccountAction } from "@/modules/finance/actions";
import { listFinanceAccounts, listFinanceTransactions, type FinanceTransactionView } from "@/modules/finance/service";
import { formatMinor } from "@/modules/finance/money";

const selectClass = "h-9 w-full rounded-md border bg-background px-3 text-sm";
const moneyValue = (value: number) => (value / 100).toFixed(2).replace(".", ",");
const kindOptions = [
  ["CASH", "Dinheiro em espécie"], ["CHECKING", "Conta corrente"], ["BANK", "Banco"], ["SAVINGS", "Conta poupança"], ["WALLET", "Carteira"], ["DIGITAL", "Carteira digital"], ["OTHER", "Outra"], ["CUSTOM", "Personalizada"],
] as const;
const kindLabels = new Map<string, string>(kindOptions);

function movementForAccount(transaction: FinanceTransactionView, accountId: string): number {
  const effective = transaction.status !== "CANCELED" && transaction.status !== "PENDING"; if (!effective) return 0;
  if (transaction.type === "INCOME") return transaction.accountId === accountId ? transaction.amountMinor : 0;
  if (transaction.type === "EXPENSE") return transaction.accountId === accountId ? -transaction.amountMinor : 0;
  if (transaction.type === "TRANSFER") return (transaction.accountId === accountId ? -transaction.amountMinor : 0) + (transaction.toAccountId === accountId ? transaction.amountMinor : 0);
  return 0;
}

export default async function FinanceAccountsPage() {
  const [accounts, transactions] = await Promise.all([listFinanceAccounts(), listFinanceTransactions()]);
  return <div className="space-y-6"><header><h1 className="text-2xl font-semibold">Contas e carteiras</h1><p className="text-sm text-muted-foreground">Conta corrente, poupança, dinheiro, banco, carteira, digital e personalizada; saldo e histórico reais em BRL.</p></header>

    <section className="rounded-xl border bg-card p-4" aria-labelledby="create-account"><h2 id="create-account" className="mb-3 font-semibold">Criar conta</h2><form action={createFinanceAccountAction} className="grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm"><span>Nome</span><Input name="name" required maxLength={160} placeholder="Nome" /></label><label className="space-y-1 text-sm"><span>Saldo inicial</span><Input name="initialBalance" inputMode="decimal" placeholder="0,00" defaultValue="0,00" /></label><label className="space-y-1 text-sm"><span>Tipo</span><select name="kind" defaultValue="CHECKING" className={selectClass}>{kindOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label className="space-y-1 text-sm"><span>Moeda</span><Input name="currency" defaultValue="BRL" maxLength={3} pattern="[A-Za-z]{3}" /></label><Button type="submit" className="sm:col-span-2">Criar conta</Button></form></section>

    <div className="grid gap-4 md:grid-cols-2">{accounts.map((account) => {
      const history = transactions.filter((transaction) => transaction.accountId === account.id || transaction.toAccountId === account.id);
      return <article key={account.id} className="rounded-xl border bg-card p-4"><form action={updateFinanceAccountAction.bind(null, account.id)} className="space-y-3"><div className="flex items-start justify-between gap-3"><h2 className="font-semibold">{account.name}</h2><span className="font-semibold">{formatMinor(account.currentBalanceMinor, account.currency)}</span></div><div className="grid grid-cols-1 gap-2 sm:grid-cols-2"><label className="space-y-1 text-sm"><span>Nome</span><Input name="name" defaultValue={account.name} required /></label><label className="space-y-1 text-sm"><span>Saldo inicial</span><Input name="initialBalance" defaultValue={moneyValue(account.initialBalanceMinor)} /></label><label className="space-y-1 text-sm"><span>Tipo</span><select name="kind" defaultValue={account.kind} className={selectClass}>{kindOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}{!kindLabels.has(account.kind) ? <option value={account.kind}>{account.kind}</option> : null}</select></label><label className="space-y-1 text-sm"><span>Moeda</span><Input name="currency" defaultValue={account.currency} maxLength={3} /></label></div><p className="text-xs text-muted-foreground">{kindLabels.get(account.kind) ?? account.kind} · Saldo inicial {formatMinor(account.initialBalanceMinor, account.currency)} · saldo atual {formatMinor(account.currentBalanceMinor, account.currency)} · criada {account.createdAt.toLocaleDateString("pt-BR")}</p><Button type="submit" size="sm">Salvar</Button></form>

      <section className="mt-4 border-t pt-3"><h3 className="text-xs font-medium">Histórico</h3>{history.slice(0, 12).map((transaction) => { const movement = movementForAccount(transaction, account.id); return <p key={transaction.id} className="flex justify-between gap-3 border-b py-1 text-xs last:border-0"><span className="min-w-0 truncate">{transaction.occurredOn} · {transaction.description} · {transaction.status}</span><span className={movement >= 0 ? "text-emerald-600" : "text-red-600"}>{movement > 0 ? "+" : ""}{formatMinor(movement, account.currency)}</span></p>; })}{!history.length && <p className="text-xs text-muted-foreground">Sem movimentações.</p>}</section><form action={deleteFinanceAccountAction.bind(null, account.id)}><Button type="submit" variant="ghost" size="sm">Excluir conta</Button></form></article>;
    })}{!accounts.length && <p className="text-sm text-muted-foreground">Nenhuma conta.</p>}</div></div>;
}
