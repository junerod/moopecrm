"use client";
import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Plus, PencilSimple, Trash } from "@/lib/ui/icons";
import { apiClient } from "@/lib/api/client";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { useMessageTemplates, type MessageTemplate } from "@/hooks/inbox/useMessageTemplates";
import { TemplateFormDialog } from "./TemplateFormDialog";

const TEMPLATES_KEY = ["message-templates"];

interface Props {
  canShare: boolean;
  currentUserId: string;
}

export function TemplatesClient({ canShare, currentUserId }: Props) {
  const { data: templates, isLoading } = useMessageTemplates();
  const qc = useQueryClient();
  const del = useMutation({
    mutationFn: async (id: string) => apiClient.delete(`/api/v1/message-templates/${id}`),
    onError: showApiError,
    onSuccess: () => qc.invalidateQueries({ queryKey: TEMPLATES_KEY }),
  });
  const [formOpen, setFormOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<MessageTemplate | null>(null);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (template: MessageTemplate) => {
    setEditing(template);
    setFormOpen(true);
  };

  if (isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-16 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex sm:justify-end">
        <Button type="button" onClick={openNew} className="h-11 w-full !bg-[#1677ff] !text-white sm:w-auto">
          <Plus /> Nova resposta
        </Button>
      </div>
      {!templates?.length ? (
        <p className="text-sm text-[var(--color-text-muted)]">Nenhuma resposta salva ainda.</p>
      ) : (
        <ul className="space-y-2">
          <li className="hidden px-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-text-muted)] md:grid md:grid-cols-[1fr_9rem_auto] md:gap-4">
            <span>Nome</span>
            <span>Quem usa</span>
            <span className="sr-only">Ações</span>
          </li>
          {templates.map((template) => {
            // Só quem pode editar/apagar pela RLS vê as ações: o dono do
            // pessoal, ou manager+ no compartilhado (owner null). Sem isto, um
            // agent veria botões que o backend rejeita (404/nada apagado).
            const canModify =
              template.owner_user_id === currentUserId ||
              (template.owner_user_id === null && canShare);
            return (
              <li
                key={template.id}
                className="flex flex-col gap-3 rounded-xl bg-[var(--color-surface)] p-4 ring-1 ring-[var(--color-border)] md:grid md:grid-cols-[1fr_9rem_auto] md:items-center md:gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <span className="text-xs font-semibold uppercase text-[var(--color-text-muted)] md:hidden">Nome</span>
                  <span className="block text-base font-semibold text-[var(--color-text)]">{template.title}</span>
                  <p className="line-clamp-2 text-sm text-[var(--color-text-muted)]">{template.body}</p>
                </div>
                <div>
                  <span className="text-xs font-semibold uppercase text-[var(--color-text-muted)] md:hidden">Quem usa</span>
                  <Badge
                    variant={template.owner_user_id ? "neutral" : "default"}
                    className={
                      template.owner_user_id
                        ? "!bg-[var(--faixa)] !text-white"
                        : "!bg-[#0f766e] !text-white"
                    }
                  >
                    {template.owner_user_id ? "Pessoal" : "Compartilhado"}
                  </Badge>
                </div>
                {canModify && (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Editar resposta"
                      className="!text-[var(--color-text)]"
                      onClick={() => openEdit(template)}
                    >
                      <PencilSimple />
                    </Button>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Excluir resposta"
                          className="!text-[var(--color-text)]"
                        >
                          <Trash />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Excluir este template?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Essa ação não pode ser desfeita.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() =>
                              del.mutate(template.id, {
                                onSuccess: () => toast.success("Template excluído."),
                              })
                            }
                          >
                            Excluir
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <TemplateFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        canShare={canShare}
        template={editing}
      />
    </div>
  );
}
