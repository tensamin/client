import { useEffect, useState } from "react";
import {
  Command,
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@nonanium/ui";
import { Activity, Bug, Check, Copy, Trash2 } from "lucide-react";
import { getConsoleOutput } from "./console";
import { clearSiteData } from "./clearSiteData";
import { toast } from "./log";

export function DeveloperMenuHint() {
  return (
    <button
      type="button"
      className="rounded px-2 py-1 hover:text-foreground"
      onClick={() => window.dispatchEvent(new Event("tensamin:developer-menu"))}
    >
      Press Ctrl+Shift+J to reset the app.
    </button>
  );
}

export default function DeveloperMenu({
  copyDiagnostics,
  readRuntimeInformation,
}: {
  copyDiagnostics(): Promise<void>;
  readRuntimeInformation(): Promise<Record<string, string>>;
}) {
  const [view, setView] = useState<"menu" | "runtime" | null>(null);
  const [busy, setBusy] = useState(false);
  const [diagnosticsCopied, setDiagnosticsCopied] = useState(false);
  useEffect(() => {
    if (!diagnosticsCopied) return;
    const timeout = window.setTimeout(() => setDiagnosticsCopied(false), 2000);
    return () => window.clearTimeout(timeout);
  }, [diagnosticsCopied]);

  useEffect(() => {
    const show = () => setView("menu");
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        !event.ctrlKey ||
        !event.shiftKey ||
        event.altKey ||
        event.metaKey ||
        event.key.toLowerCase() !== "j"
      )
        return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) setView((value) => (value ? null : "menu"));
    };
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("tensamin:developer-menu", show);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("tensamin:developer-menu", show);
    };
  }, []);

  async function run(action: () => void | Promise<void>, success?: string) {
    setBusy(true);
    try {
      await action();
      if (success) toast("success", success);
    } catch (error) {
      console.error("Developer menu action failed", error);
      toast(
        "error",
        "Developer action failed",
        error instanceof Error ? error.message : String(error),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <CommandDialog
      open={view !== null}
      onOpenChange={(open) => setView(open ? "menu" : null)}
      title={view === "runtime" ? "Runtime information" : "Developer menu"}
      description={
        view === "runtime"
          ? "Current MTP connection"
          : "Search for a developer tool."
      }
      showCloseButton={view === "runtime"}
    >
      {view === "runtime" ? (
        <RuntimeInformation read={readRuntimeInformation} />
      ) : (
        <Command>
          <CommandInput autoFocus placeholder="Search for tools..." />
          <CommandList>
            <CommandGroup>
              <CommandItem onSelect={() => setView("runtime")}>
                <Activity />
                Runtime information
              </CommandItem>
              <CommandItem
                disabled={busy}
                onSelect={() =>
                  // @ts-expect-error custom
                  void run(window.enableDev(), "Developer mode enabled.")
                }
              >
                <Bug />
                Enable developer mode
              </CommandItem>
              <CommandItem
                disabled={busy}
                onSelect={() => {
                  setDiagnosticsCopied(false);
                  void run(async () => {
                    await copyDiagnostics();
                    setDiagnosticsCopied(true);
                  });
                }}
              >
                {diagnosticsCopied ? <Check /> : <Copy />}
                Copy latest diagnostics
              </CommandItem>
              <CommandItem
                disabled={busy}
                onSelect={() =>
                  void run(
                    () => navigator.clipboard.writeText(getConsoleOutput()),
                    "Console copied.",
                  )
                }
              >
                <Copy />
                Copy entire console
              </CommandItem>
              <CommandItem
                disabled={busy}
                onSelect={() => void run(clearSiteData, "Site data cleared.")}
              >
                <Trash2 />
                Clear all site data now
              </CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      )}
    </CommandDialog>
  );
}

function RuntimeInformation({
  read,
}: {
  read(): Promise<Record<string, string>>;
}) {
  const [values, setValues] = useState<Record<string, string>>();
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;

    async function refresh() {
      try {
        const next = await read();
        if (!active) return;
        setValues(next);
        setError(false);
      } catch {
        if (!active) return;
        setError(true);
      }
      timer = setTimeout(refresh, 1000);
    }

    void refresh();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [read]);

  return (
    <div className="overflow-y-auto px-4 py-3">
      <h2 className="ps-2 pe-10 pt-1 text-base font-semibold">
        Runtime information
      </h2>
      {error || !values ? (
        <p className="px-2 py-3 text-sm text-muted-foreground">
          {error
            ? "Connection information is unavailable."
            : "Reading connection information…"}
        </p>
      ) : (
        <dl className="mt-2 divide-y divide-border text-sm">
          {Object.entries(values).map(([label, value]) => (
            <div
              key={label}
              className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-baseline gap-x-3 px-2 py-1.5"
            >
              <dt className="wrap-anywhere font-medium">{label}</dt>
              <dd className="wrap-anywhere text-muted-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
