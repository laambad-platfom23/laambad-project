"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, ExternalLink, ImagePlus, Loader2, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CreateButton, PageHeader } from "@/components/dashboard/page-header";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { growthApi, type Provider } from "@/services/api/growth";
import { uploadsApi } from "@/services/api/uploads";
import { useAuthStore } from "@/store/auth-store";
import { userCan } from "@/lib/auth-routing";
import { getApiErrorMessage } from "@/lib/utils";

const EMPTY = { name: "", logo_url: "", website: "", description: "", is_active: true };

/** A25 — training providers: institutions offering courses (chosen per course in Course settings). */
export default function ProvidersAdminPage() {
  const user = useAuthStore((s) => s.user);
  const admin = userCan(user, "catalog");
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["staff-providers"], queryFn: () => growthApi.staffProviders().then((r) => r.data.data), enabled: admin });
  const [edit, setEdit] = useState<Provider | null>(null);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(EMPTY);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const start = (p: Provider | null) => {
    setEdit(p);
    setF(p ? { name: p.name, logo_url: p.logo_url ?? "", website: p.website ?? "", description: p.description ?? "", is_active: p.is_active } : EMPTY);
    setOpen(true);
  };
  const save = useMutation({
    mutationFn: () => (edit ? growthApi.updateProvider(edit.id, f) : growthApi.createProvider(f)),
    onSuccess: () => {
      toast.success(edit ? "Provider saved" : "Provider added");
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ["staff-providers"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not save")),
  });
  const del = useMutation({
    mutationFn: (id: string) => growthApi.deleteProvider(id),
    onSuccess: () => {
      toast.success("Provider removed");
      void qc.invalidateQueries({ queryKey: ["staff-providers"] });
    },
    onError: (e) => toast.error(getApiErrorMessage(e, "Could not remove")),
  });
  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const r = await uploadsApi.uploadMedia(file, "website");
      setF((x) => ({ ...x, logo_url: r.url }));
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Could not upload the logo"));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  if (user && !admin) return <p className="text-sm text-muted-foreground">Admins only.</p>;
  return (
    <div className="space-y-6">
      <PageHeader
        icon={Building2}
        title="Training providers"
        description={
          <>
            Institutions that offer courses. Choose a course&apos;s provider in its settings; the public sees them on{" "}
            <Link href="/providers" target="_blank" className="font-medium text-brand hover:underline">
              /providers
            </Link>
            .
          </>
        }
        actions={<CreateButton onClick={() => start(null)}>Add provider</CreateButton>}
      />
      {q.isLoading ? (
        <Skeleton className="h-48 rounded-2xl" />
      ) : !q.data?.length ? (
        <div className="rounded-2xl border border-dashed px-6 py-14 text-center">
          <Building2 className="mx-auto h-12 w-12 text-muted-foreground/30" />
          <p className="mt-3 font-semibold">No training providers yet</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {q.data.map((p) => (
            <div key={p.id} className="flex flex-col rounded-2xl border bg-card p-4 shadow-sm">
              <div className="flex items-center gap-3">
                {p.logo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.logo_url} alt="" className="h-14 w-14 rounded-xl border bg-white object-contain p-1" />
                ) : (
                  <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-brand-navy text-white">
                    <Building2 className="h-6 w-6" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.course_count ?? 0} published courses {p.is_active ? "" : "· hidden"}
                  </p>
                </div>
              </div>
              {p.description ? <p className="mt-3 line-clamp-2 text-sm text-muted-foreground">{p.description}</p> : null}
              <div className="mt-auto flex gap-1 pt-3">
                <Button size="sm" variant="outline" onClick={() => start(p)}>
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </Button>
                <Button size="sm" variant="ghost" asChild>
                  <Link href={`/providers/${encodeURIComponent(p.slug)}`} target="_blank">
                    <ExternalLink className="h-3.5 w-3.5" /> View
                  </Link>
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto text-destructive"
                  onClick={() => {
                    if (window.confirm(`Remove ${p.name}? Its courses will show no provider.`)) del.mutate(p.id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{edit ? "Edit training provider" : "Add training provider"}</DialogTitle>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              save.mutate();
            }}
          >
            <div className="flex items-center gap-3">
              {f.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.logo_url} alt="" className="h-16 w-16 rounded-xl border bg-white object-contain p-1" />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed text-muted-foreground">
                  <Building2 className="h-6 w-6" />
                </span>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={upload} />
              <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Logo
              </Button>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pv-name">Name</Label>
              <Input id="pv-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required maxLength={200} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pv-web">Website</Label>
              <Input id="pv-web" value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} placeholder="https://…" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pv-desc">About</Label>
              <Textarea id="pv-desc" rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} maxLength={5000} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={f.is_active} onCheckedChange={(v) => setF({ ...f, is_active: v })} /> Show on the website
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={save.isPending || !f.name.trim()}>
                {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
