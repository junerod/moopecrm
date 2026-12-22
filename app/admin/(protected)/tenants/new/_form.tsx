"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateTenant } from "@/hooks/useCreateTenant";
import { ApiError } from "@/lib/api/types";

// ---------------------------------------------------------------------------
// Schema (mirrors server Zod; client keeps it in sync)
// ---------------------------------------------------------------------------

const formSchema = z.object({
  display_name: z.string().min(2, "Mínimo 2 caracteres").max(120, "Máximo 120 caracteres"),
  slug: z
    .string()
    .min(2, "Mínimo 2 caracteres")
    .max(40, "Máximo 40 caracteres")
    .regex(/^[a-z0-9-]+$/, "Apenas letras minúsculas, números e hífens"),
  legal_name: z.string().min(2).max(255).optional().or(z.literal("")),
  cnpj: z.string().optional().or(z.literal("")),
  plan: z.enum(["standard", "pro", "enterprise"]),
  seat_limit: z.number().int().min(0).max(10000),
  assistant_limit: z.number().int().min(0).max(10000),
  bot_limit: z.number().int().min(0).max(10000),
  assistentes_habilitados: z.boolean(),
  owner_email: z.string().email("E-mail inválido"),
  owner_password: z
    .string()
    .refine((v) => v.length === 0 || v.length >= 8, "Mínimo 8 caracteres, ou deixe vazio"),
});

type FormValues = z.infer<typeof formSchema>;

// ---------------------------------------------------------------------------
// Slug helper
// ---------------------------------------------------------------------------

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

// ---------------------------------------------------------------------------
// CNPJ mask
// ---------------------------------------------------------------------------

function maskCnpj(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  if (digits.length <= 2) return digits;
  if (digits.length <= 5) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  if (digits.length <= 8)
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5)}`;
  if (digits.length <= 12)
    return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12)}`;
}

// ---------------------------------------------------------------------------
// Form component
// ---------------------------------------------------------------------------

export function NewTenantForm() {
  const router = useRouter();
  const createTenant = useCreateTenant();
  const [slugLocked, setSlugLocked] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      display_name: "",
      slug: "",
      legal_name: "",
      cnpj: "",
      plan: "standard",
      seat_limit: 5,
      assistant_limit: 5,
      bot_limit: 5,
      assistentes_habilitados: true,
      owner_email: "",
      owner_password: "",
    },
  });

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = form;

  // Auto-generate slug from display_name until user edits slug manually
  const handleDisplayNameChange = (value: string) => {
    setValue("display_name", value);
    if (!slugLocked) {
      setValue("slug", slugify(value), { shouldValidate: true });
    }
  };

  const handleSlugChange = (value: string) => {
    const clean = value.toLowerCase().replace(/[^a-z0-9-]/g, "");
    setValue("slug", clean, { shouldValidate: true });
    setSlugLocked(clean.length > 0);
  };

  const handleCnpjChange = (value: string) => {
    setValue("cnpj", maskCnpj(value));
  };

  const onSubmit = handleSubmit(async (values) => {
    try {
      const result = await createTenant.mutateAsync({
        display_name: values.display_name,
        slug: values.slug,
        legal_name: values.legal_name || undefined,
        cnpj: values.cnpj || undefined,
        plan: values.plan,
        seat_limit: values.seat_limit,
        assistant_limit: values.assistant_limit,
        bot_limit: values.bot_limit,
        assistentes_habilitados: values.assistant_limit > 0 || values.bot_limit > 0,
        owner_email: values.owner_email,
        owner_password: values.owner_password || undefined,
      });

      const dono = result.data.owner;
      if (dono && "erro" in dono && dono.erro) {
        toast.error(`Tenant criado, mas o dono não: ${dono.erro}`);
      } else if (dono?.emailEnviado) {
        toast.success(
          dono.senhaDefinidaAqui
            ? "Tenant criado. A senha inicial foi enviada no e-mail do responsável."
            : "Tenant criado. O responsável recebeu o e-mail para criar a senha.",
        );
      } else {
        toast.success(
          dono?.definirSenhaUrl
            ? "Tenant criado. O e-mail não saiu — copie o link de senha na tela do tenant."
            : "Tenant criado. Peça ao responsável para entrar com a senha combinada.",
        );
      }
      router.push(`/admin/tenants/${result.data.id}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === "conflict") {
          form.setError("slug", { message: "Este slug já está em uso" });
          return;
        }
        toast.error(`Erro ao criar tenant: ${err.message}`);
      } else {
        toast.error("Erro inesperado ao criar tenant");
      }
    }
  });

  const planValue = watch("plan");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Novo Tenant</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Cria a empresa e o login do responsável. A senha inicial vai no
          e-mail; se deixar a senha vazia, ele recebe um link para criar a
          própria.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dados do tenant</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            {/* display_name */}
            <div className="space-y-1.5">
              <Label htmlFor="display_name">
                Nome de exibição <span className="text-error-fg">*</span>
              </Label>
              <Input
                id="display_name"
                placeholder="Loja da Maria"
                {...register("display_name")}
                onChange={(e) => handleDisplayNameChange(e.target.value)}
                aria-invalid={!!errors.display_name}
              />
              {errors.display_name && (
                <p className="text-xs text-error-fg">{errors.display_name.message}</p>
              )}
            </div>

            {/* slug */}
            <div className="space-y-1.5">
              <Label htmlFor="slug">
                Slug <span className="text-error-fg">*</span>
              </Label>
              <Input
                id="slug"
                placeholder="loja-da-maria"
                {...register("slug")}
                onChange={(e) => handleSlugChange(e.target.value)}
                aria-invalid={!!errors.slug}
                className="font-mono"
              />
              <p className="text-xs text-muted-foreground">
                Apenas letras minúsculas, números e hífens. Gerado automaticamente.
              </p>
              {errors.slug && (
                <p className="text-xs text-error-fg">{errors.slug.message}</p>
              )}
            </div>

            {/* legal_name */}
            <div className="space-y-1.5">
              <Label htmlFor="legal_name">Razão social</Label>
              <Input
                id="legal_name"
                placeholder="Maria da Silva LTDA"
                {...register("legal_name")}
                aria-invalid={!!errors.legal_name}
              />
              {errors.legal_name && (
                <p className="text-xs text-error-fg">{errors.legal_name.message}</p>
              )}
            </div>

            {/* cnpj */}
            <div className="space-y-1.5">
              <Label htmlFor="cnpj">CNPJ</Label>
              <Input
                id="cnpj"
                placeholder="00.000.000/0000-00"
                {...register("cnpj")}
                onChange={(e) => handleCnpjChange(e.target.value)}
                inputMode="numeric"
                maxLength={18}
                aria-invalid={!!errors.cnpj}
                className="font-mono"
              />
              {errors.cnpj && (
                <p className="text-xs text-error-fg">{errors.cnpj.message}</p>
              )}
            </div>

            {/* plan */}
            <div className="space-y-1.5">
              <Label htmlFor="plan">Plano</Label>
              <Select
                value={planValue}
                onValueChange={(v) =>
                  setValue("plan", v as "standard" | "pro" | "enterprise")
                }
              >
                <SelectTrigger id="plan" aria-label="Plano">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="pro">Pro</SelectItem>
                  <SelectItem value="enterprise">Enterprise</SelectItem>
                </SelectContent>
              </Select>
              {errors.plan && (
                <p className="text-xs text-error-fg">{errors.plan.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="seat_limit">Atendentes liberados</Label>
              <Input
                id="seat_limit"
                type="number"
                min={0}
                max={10000}
                inputMode="numeric"
                {...register("seat_limit", { valueAsNumber: true })}
                aria-invalid={!!errors.seat_limit}
              />
              <p className="text-xs text-muted-foreground">
                Além do responsável. Empresa nova nasce com 5. Dá para mudar depois na ficha.
              </p>
              {errors.seat_limit && (
                <p className="text-xs text-error-fg">{errors.seat_limit.message}</p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="assistant_limit">Assistentes</Label>
                <Input
                  id="assistant_limit"
                  type="number"
                  min={0}
                  max={10000}
                  {...register("assistant_limit", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bot_limit">Bots</Label>
                <Input
                  id="bot_limit"
                  type="number"
                  min={0}
                  max={10000}
                  {...register("bot_limit", { valueAsNumber: true })}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Cliente novo nasce com 5 atendentes, 5 assistentes e 5 bots. Zero desliga a criação.
            </p>

            {/* owner_email */}
            <div className="space-y-1.5">
              <Label htmlFor="owner_email">
                E-mail do responsável <span className="text-error-fg">*</span>
              </Label>
              <Input
                id="owner_email"
                type="email"
                placeholder="responsavel@empresa.com"
                {...register("owner_email")}
                aria-invalid={!!errors.owner_email}
              />
              {errors.owner_email && (
                <p className="text-xs text-error-fg">{errors.owner_email.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="owner_password">Senha inicial do responsável</Label>
              <Input
                id="owner_password"
                type="password"
                autoComplete="new-password"
                placeholder="Vazio = ele cria a senha pelo e-mail"
                {...register("owner_password")}
                aria-invalid={!!errors.owner_password}
              />
              {errors.owner_password && (
                <p className="text-xs text-error-fg">{errors.owner_password.message}</p>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-2">
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Criando..." : "Criar tenant"}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => router.back()}
                disabled={isSubmitting}
              >
                Cancelar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
