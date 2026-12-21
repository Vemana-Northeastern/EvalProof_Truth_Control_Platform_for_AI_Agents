"use client";

import { useEffect } from "react";

/** Marks the page as interactive, which turns on scroll reveals; until then (or without JavaScript) all content shows. */
export function JsReady() {
  useEffect(() => {
    document.documentElement.classList.add("js");
  }, []);
  return null;
}
