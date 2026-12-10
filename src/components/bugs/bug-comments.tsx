"use client";

import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addBugCommentAction } from "@/modules/bugs/actions";
import { formatDateTime } from "@/lib/dates";

type BugComment = { id: string; authorName: string; content: string; createdAt: Date };

export function BugComments({ bugId, comments }: { bugId: string; comments: BugComment[] }) {
  return (
    <section className="rounded-xl border bg-card p-4" aria-label="Comentários e atualizações">
      <h3 className="flex items-center gap-2 text-base font-semibold"><CheckCircle2 className="size-4 text-muted-foreground" /> Comentários e atualizações da equipe</h3>
      {comments.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">Sem comentários ainda.</p> : (
        <ul className="mt-3 space-y-3">
          {comments.map((comment) => (
            <li key={comment.id} className="rounded-lg border border-border/60 bg-muted/20 p-3">
              <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold">{comment.authorName}</span><span className="text-[11px] text-muted-foreground">{formatDateTime(comment.createdAt)}</span></div>
              <p className="mt-1.5 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{comment.content}</p>
            </li>
          ))}
        </ul>
      )}

      <form action={addBugCommentAction.bind(null, bugId)} className="mt-4 space-y-2 border-t pt-4">
        <Textarea name="content" rows={3} placeholder="Adicionar comentário ou atualização..." required />
        <div className="flex items-center justify-between gap-2">
          <Input name="authorName" placeholder="Seu nome" defaultValue="Eliatan" className="h-8 max-w-[220px] text-xs" />
          <Button type="submit" size="sm">Comentar</Button>
        </div>
      </form>
    </section>
  );
}
