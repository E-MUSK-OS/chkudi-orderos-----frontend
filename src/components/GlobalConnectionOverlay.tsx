"use client";

import React, { useEffect, useRef } from "react";
import { useConnectionStore } from "@/store/useConnectionStore";
import { socket } from "@/lib/socket";
import { isPublicRoute } from "@/utils/auth";

export default function GlobalConnectionOverlay() {
  const { isOffline, isBackendDown, setOffline, setBackendDown } = useConnectionStore();
  const downTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 1. Monitor Browser Network Connectivity (Offline / Online)
  useEffect(() => {
    if (typeof navigator !== "undefined") {
      setOffline(!navigator.onLine);
    }

    const handleOffline = () => setOffline(true);
    const handleOnline = () => {
      setOffline(false);
      // Immediately retry socket connection when browser network restores (on protected routes)
      if (!isPublicRoute(window.location.pathname) && !socket.connected) {
        socket.connect();
      }
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [setOffline]);

  // 2. Monitor Backend / NAS Connectivity via Socket.io
  useEffect(() => {
    const clearDownTimer = () => {
      if (downTimerRef.current) {
        clearTimeout(downTimerRef.current);
        downTimerRef.current = null;
      }
    };

    const scheduleBackendDown = () => {
      if (typeof window !== "undefined" && isPublicRoute(window.location.pathname)) {
        setBackendDown(false);
        return;
      }
      clearDownTimer();
      // Brief 1200ms grace window so fast millisecond reconnects don't flash the overlay
      downTimerRef.current = setTimeout(() => {
        if (!socket.connected && !isPublicRoute(window.location.pathname)) {
          setBackendDown(true);
        }
      }, 1200);
    };

    const handleConnect = () => {
      clearDownTimer();
      setBackendDown(false);
    };

    const handleDisconnect = (reason: string) => {
      if (reason === "io client disconnect") return;
      // Reconnect within a few milliseconds if server closed the socket
      if (reason === "io server disconnect" && !isPublicRoute(window.location.pathname)) {
        setTimeout(() => {
          if (!socket.connected) {
            socket.connect();
          }
        }, 250);
      }
      scheduleBackendDown();
    };

    const handleConnectError = (err: Error) => {
      const msg = String(err?.message || "").toLowerCase();
      // Auth rejection means the server IS reachable (user just isn't logged in yet)
      if (msg.includes("unauthorized")) {
        clearDownTimer();
        setBackendDown(false);
        return;
      }
      scheduleBackendDown();
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);

    // Only auto-connect on protected routes (public routes have no auth cookie yet)
    if (typeof window !== "undefined" && !isPublicRoute(window.location.pathname)) {
      if (!socket.connected) {
        socket.connect();
      } else {
        setBackendDown(false);
      }
    } else {
      setBackendDown(false);
    }

    return () => {
      clearDownTimer();
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
    };
  }, [setBackendDown]);

  if (!isOffline && !isBackendDown) return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-[#F7F5F0]/80 backdrop-blur-sm flex items-center justify-center pointer-events-auto">
      <div className="bg-[#0A0E1A] shadow-2xl p-8 max-w-md w-full mx-4 flex flex-col items-center text-center animate-in fade-in zoom-in duration-300">
        <div className="text-6xl mb-4">
          {isOffline ? "📡" : "🖥️"}
        </div>
        
        <h1 className="text-3xl font-bold text-[#E8C16D] mb-3">
          {isOffline ? "No Internet Connection" : "Server Unreachable"}
        </h1>
        
        <p className="text-white mb-6 leading-relaxed text-sm">
          {isOffline 
            ? "Something went wrong with your network connection. Please check your internet and wait a moment. Your progress is paused and safe." 
            : "We are having trouble connecting to the backend or NAS server. Please wait for a moment while it reconnects. Your current progress is safe."}
        </p>

        <div className="flex justify-center space-x-2 mb-2">
          <div className="w-3 h-3 bg-[#E8C16D]/50 rounded-full animate-bounce"></div>
          <div className="w-3 h-3 bg-[#E8C16D]/80 rounded-full animate-bounce delay-100"></div>
          <div className="w-3 h-3 bg-[#E8C16D] rounded-full animate-bounce delay-200"></div>
        </div>
        
        <p className="text-xs text-[#E8C16D]/70 mt-4">
          Waiting for connection to restore...
        </p>
      </div>
    </div>
  );
}
