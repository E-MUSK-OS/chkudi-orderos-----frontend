"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { socket } from "@/lib/socket";

interface RemoteCursorState {
  active: boolean;
  xPct: number;
  yPct: number;
  pathname?: string;
  clicking?: boolean;
}

interface FieldDescriptor {
  id?: string;
  name?: string;
  tagName: string;
  type?: string;
  placeholder?: string;
  fieldIndex: number;
}

interface SupportInputPayload {
  descriptor: FieldDescriptor;
  value: string;
  checked?: boolean;
  isCheckable?: boolean;
}

interface SupportScrollPayload {
  target: "main" | "window";
  xPct: number;
  yPct: number;
}

interface SupportLiveCursorProps {
  isSupportSender: boolean;
  supportActive: boolean;
  supportName?: string;
}

type FormFieldEl = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const FIELD_SELECTOR = "input, textarea, select";

function describeField(el: FormFieldEl): FieldDescriptor {
  const allFields = Array.from(document.querySelectorAll<FormFieldEl>(FIELD_SELECTOR));
  return {
    id: el.id || undefined,
    name: el.getAttribute("name") || undefined,
    tagName: el.tagName.toLowerCase(),
    type: el instanceof HTMLInputElement ? el.type : undefined,
    placeholder: "placeholder" in el && el.placeholder ? el.placeholder : undefined,
    fieldIndex: allFields.indexOf(el),
  };
}

function findMatchingField(desc: FieldDescriptor): FormFieldEl | null {
  if (desc.id) {
    const byId = document.getElementById(desc.id);
    if (byId && byId.tagName.toLowerCase() === desc.tagName) {
      return byId as FormFieldEl;
    }
  }
  if (desc.name) {
    const typeSel = desc.type ? `[type="${CSS.escape(desc.type)}"]` : "";
    const byName = document.querySelector<FormFieldEl>(
      `${desc.tagName}[name="${CSS.escape(desc.name)}"]${typeSel}`
    );
    if (byName) return byName;
  }
  if (desc.placeholder) {
    const byPlaceholder = document.querySelector<FormFieldEl>(
      `${desc.tagName}[placeholder="${CSS.escape(desc.placeholder)}"]`
    );
    if (byPlaceholder) return byPlaceholder;
  }
  if (desc.fieldIndex >= 0) {
    const allFields = document.querySelectorAll<FormFieldEl>(FIELD_SELECTOR);
    const byIdx = allFields[desc.fieldIndex];
    if (byIdx && byIdx.tagName.toLowerCase() === desc.tagName) {
      return byIdx;
    }
  }
  return null;
}

function applyNativeFieldValue(el: FormFieldEl, payload: SupportInputPayload) {
  if (el instanceof HTMLInputElement && payload.isCheckable) {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "checked"
    )?.set;
    setter?.call(el, Boolean(payload.checked));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }

  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : el instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : HTMLInputElement.prototype;

  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  setter?.call(el, payload.value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  if (el instanceof HTMLSelectElement) {
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
}

/**
 * Co-browsing sync for Support Mode:
 * - Broadcasts Master Admin's cursor, clicks, route navigation, scroll, and typing.
 * - Mirrors them in real time on the viewed SuperAdmin's screen.
 */
export default function SupportLiveCursor({
  isSupportSender,
  supportActive,
  supportName = "NetuOrderOS Support",
}: SupportLiveCursorProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [remoteCursor, setRemoteCursor] = useState<RemoteCursorState | null>(null);
  const [clickPulse, setClickPulse] = useState(false);
  const lastCursorEmitRef = useRef(0);
  const lastScrollEmitRef = useRef(0);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sender side: emit route navigation changes
  useEffect(() => {
    if (!isSupportSender) return;
    const fullPath = `${window.location.pathname}${window.location.search || ""}`;
    socket.emit("support:navigate", { path: fullPath });
  }, [isSupportSender, pathname]);

  // Sender side: emit cursor, clicks, scroll, and live typing
  useEffect(() => {
    if (!isSupportSender) return;

    const emitCursor = (clientX: number, clientY: number, clicking: boolean) => {
      if (!window.innerWidth || !window.innerHeight) return;
      socket.emit("support:cursor", {
        active: true,
        xPct: Math.max(0, Math.min(100, (clientX / window.innerWidth) * 100)),
        yPct: Math.max(0, Math.min(100, (clientY / window.innerHeight) * 100)),
        pathname: window.location.pathname,
        clicking,
      });
    };

    const handleMouseMove = (e: MouseEvent) => {
      const now = Date.now();
      if (now - lastCursorEmitRef.current < 40) return;
      lastCursorEmitRef.current = now;
      emitCursor(e.clientX, e.clientY, false);
    };

    const handleMouseDown = (e: MouseEvent) => {
      lastCursorEmitRef.current = Date.now();
      emitCursor(e.clientX, e.clientY, true);
    };

    const handleScroll = (e: Event) => {
      const now = Date.now();
      if (now - lastScrollEmitRef.current < 50) return;
      lastScrollEmitRef.current = now;

      const target = e.target;
      if (
        target instanceof HTMLElement &&
        target.getAttribute("data-support-scroll") === "main"
      ) {
        const maxY = Math.max(1, target.scrollHeight - target.clientHeight);
        const maxX = Math.max(1, target.scrollWidth - target.clientWidth);
        socket.emit("support:scroll", {
          target: "main",
          yPct: target.scrollTop / maxY,
          xPct: target.scrollLeft / maxX,
        } satisfies SupportScrollPayload);
        return;
      }

      if (target === document || target === document.documentElement) {
        const docEl = document.documentElement;
        const maxY = Math.max(1, docEl.scrollHeight - window.innerHeight);
        const maxX = Math.max(1, docEl.scrollWidth - window.innerWidth);
        socket.emit("support:scroll", {
          target: "window",
          yPct: window.scrollY / maxY,
          xPct: window.scrollX / maxX,
        } satisfies SupportScrollPayload);
      }
    };

    const handleInput = (e: Event) => {
      const el = e.target;
      if (
        !(
          el instanceof HTMLInputElement ||
          el instanceof HTMLTextAreaElement ||
          el instanceof HTMLSelectElement
        )
      ) {
        return;
      }
      if (el instanceof HTMLInputElement && el.type === "password") {
        return;
      }
      const isCheckable =
        el instanceof HTMLInputElement &&
        (el.type === "checkbox" || el.type === "radio");

      socket.emit("support:input", {
        descriptor: describeField(el),
        value: el.value,
        checked: el instanceof HTMLInputElement ? el.checked : undefined,
        isCheckable,
      } satisfies SupportInputPayload);
    };

    window.addEventListener("mousemove", handleMouseMove, { passive: true });
    window.addEventListener("mousedown", handleMouseDown, { passive: true });
    document.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    document.addEventListener("input", handleInput, { capture: true, passive: true });
    document.addEventListener("change", handleInput, { capture: true, passive: true });

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("scroll", handleScroll, { capture: true });
      document.removeEventListener("input", handleInput, { capture: true });
      document.removeEventListener("change", handleInput, { capture: true });
      socket.emit("support:cursor", { active: false });
    };
  }, [isSupportSender]);

  // Receiver side: listen for cursor, navigation, scroll, and typing
  useEffect(() => {
    if (isSupportSender || !supportActive) {
      setRemoteCursor(null);
      return;
    }

    const onCursor = (payload: Partial<RemoteCursorState>) => {
      if (!payload?.active) {
        setRemoteCursor(null);
        return;
      }
      setRemoteCursor({
        active: true,
        xPct: typeof payload.xPct === "number" ? payload.xPct : 50,
        yPct: typeof payload.yPct === "number" ? payload.yPct : 50,
        pathname: payload.pathname,
        clicking: Boolean(payload.clicking),
      });

      if (payload.clicking) {
        setClickPulse(true);
        if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
        clickTimerRef.current = setTimeout(() => setClickPulse(false), 350);
      }
    };

    const onNavigate = (payload: { path?: string }) => {
      const nextPath = payload?.path;
      if (!nextPath || typeof nextPath !== "string") return;
      const currentFullPath = `${window.location.pathname}${window.location.search || ""}`;
      if (nextPath !== currentFullPath) {
        router.push(nextPath);
      }
    };

    const onScroll = (payload: SupportScrollPayload) => {
      if (!payload) return;
      if (payload.target === "main") {
        const el = document.querySelector<HTMLElement>('[data-support-scroll="main"]');
        if (!el) return;
        const maxY = Math.max(0, el.scrollHeight - el.clientHeight);
        const maxX = Math.max(0, el.scrollWidth - el.clientWidth);
        el.scrollTo({
          top: payload.yPct * maxY,
          left: payload.xPct * maxX,
          behavior: "auto",
        });
        return;
      }

      if (payload.target === "window") {
        const docEl = document.documentElement;
        const maxY = Math.max(0, docEl.scrollHeight - window.innerHeight);
        const maxX = Math.max(0, docEl.scrollWidth - window.innerWidth);
        window.scrollTo({
          top: payload.yPct * maxY,
          left: payload.xPct * maxX,
          behavior: "auto",
        });
      }
    };

    const onInput = (payload: SupportInputPayload) => {
      if (!payload?.descriptor) return;
      const targetEl = findMatchingField(payload.descriptor);
      if (!targetEl) return;
      applyNativeFieldValue(targetEl, payload);
    };

    socket.on("support:cursor", onCursor);
    socket.on("support:navigate", onNavigate);
    socket.on("support:scroll", onScroll);
    socket.on("support:input", onInput);

    return () => {
      socket.off("support:cursor", onCursor);
      socket.off("support:navigate", onNavigate);
      socket.off("support:scroll", onScroll);
      socket.off("support:input", onInput);
      if (clickTimerRef.current) clearTimeout(clickTimerRef.current);
    };
  }, [isSupportSender, supportActive, router]);

  if (isSupportSender || !supportActive || !remoteCursor?.active) {
    return null;
  }

  const isDifferentPage =
    remoteCursor.pathname && remoteCursor.pathname !== pathname;

  return (
    <div className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden">
      <div
        className="absolute transition-all duration-75 ease-out"
        style={{
          left: `${remoteCursor.xPct}%`,
          top: `${remoteCursor.yPct}%`,
        }}
      >
        {clickPulse && (
          <span className="absolute -left-3 -top-3 h-7 w-7 rounded-full border-2 border-emerald-500 bg-emerald-400/25 animate-ping" />
        )}
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]"
        >
          <path
            d="M4 3L19.5 11.2L12.6 13.4L9.8 20L4 3Z"
            fill="#059669"
            stroke="#FFFFFF"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
        </svg>
        <div className="ml-4 -mt-1 inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-md whitespace-nowrap border border-white/80">
          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          <span>{supportName}</span>
          {isDifferentPage && (
            <span className="opacity-85 font-medium">
              ({remoteCursor.pathname})
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
